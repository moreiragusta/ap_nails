// Recria o ambiente de TESTE (staging) a partir do backup mais recente da produção.
// Os dados pessoais são ANONIMIZADOS e nada que dê acesso é copiado.
//
// Uso:  npm run staging:refresh            (usa o backup mais recente em backups/)
//       npm run staging:refresh -- --novo  (faz um backup novo da produção antes)
//
// O que acontece no banco de teste:
//   - todas as tabelas são apagadas e recriadas com o conteúdo do backup;
//   - em seguida, as migrações que só o teste tem são aplicadas de novo;
//   - clientes viram "Cliente 1", "Cliente 2"… com WhatsApp fictício; observações são apagadas;
//   - sessões, aparelhos com notificação, registro de segurança, bloqueios e a senha da
//     Amanda NÃO vão para o teste (a NUKKI cria uma senha própria com o link de primeiro acesso).
// Só toca o ambiente "staging" (banco ap-nails-staging e bucket ap-nails-photos-staging).
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const STAGING_BUCKET = 'ap-nails-photos-staging';
const STAGING_DB_NAME = 'ap-nails-staging';

const wr = (args, capture = false) => {
  const r = spawnSync('npx', ['wrangler', ...args], { shell: true, encoding: 'utf8', stdio: capture ? 'pipe' : 'inherit' });
  if (r.status !== 0) {
    if (capture) console.error(r.stdout, r.stderr);
    console.error(`\n✖ Falhou: wrangler ${args.join(' ')}`);
    process.exit(1);
  }
  return r.stdout ?? '';
};

if (process.argv.includes('--novo')) {
  const r = spawnSync('node', ['scripts/backup.mjs'], { stdio: 'inherit', shell: true });
  if (r.status !== 0) process.exit(1);
}

const dirs = existsSync('backups') ? readdirSync('backups').filter((d) => existsSync(join('backups', d, 'banco.sql'))).sort() : [];
if (!dirs.length) {
  console.error('Nenhum backup encontrado. Rode: npm run staging:refresh -- --novo');
  process.exit(1);
}
const dir = join('backups', dirs.at(-1));
console.log(`\nRecriando o TESTE a partir de ${dir}\n`);

const dump = readFileSync(join(dir, 'banco.sql'), 'utf8');
const dumpTables = [...dump.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?"?(\w+)"?/g)].map((m) => m[1]);
// Apaga TODAS as tabelas do teste, não só as do backup: o teste pode estar à frente da
// produção (migração nova ainda não publicada), e tabela sobrando faria a migração falhar.
const stagingOut = wr(['d1', 'execute', 'DB', '--remote', '--env', 'staging', '--json',
  `--command="SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'"`], true);
const stagingTables = JSON.parse(stagingOut.slice(stagingOut.indexOf('[')))[0].results.map((r) => r.name);
const tables = [...new Set([...dumpTables, ...stagingTables])];

const sql = [
  'PRAGMA defer_foreign_keys=TRUE;',
  ...tables.slice().reverse().map((t) => `DROP TABLE IF EXISTS "${t}";`),
  dump.replace(/^PRAGMA defer_foreign_keys=TRUE;\s*/m, ''),
  // --- anonimização (LGPD) e remoção de tudo que dá acesso ---
  "UPDATE clients SET name = 'Cliente ' || id, phone = '5511900' || printf('%06d', id), notes = '';",
  "UPDATE appointments SET notes = '';",
  'DELETE FROM sessions;',
  'DELETE FROM push_subscriptions;',
  'DELETE FROM security_events;',
  'DELETE FROM rate_hits;',
  'DELETE FROM ip_blocks;',
  "DELETE FROM settings WHERE key IN ('_password_hash', '_recovery', '_lock', '_setup');",
].join('\n');

const file = join(tmpdir(), `apn-staging-${Date.now()}.sql`);
writeFileSync(file, sql);
try {
  wr(['d1', 'execute', 'DB', '--remote', '--env', 'staging', `--file="${file}"`, '-y']);
} finally {
  unlinkSync(file);
}

// Fotos
const keysFile = join(dir, 'photo_keys.txt');
const keys = existsSync(keysFile) ? readFileSync(keysFile, 'utf8').split('\n').filter(Boolean) : [];
for (const k of keys) {
  const local = join(dir, 'photos', k.replace(/\//g, '_'));
  if (!existsSync(local)) { console.warn(`  (sem arquivo para ${k})`); continue; }
  const type = k.endsWith('.png') ? 'image/png' : k.endsWith('.jpg') || k.endsWith('.jpeg') ? 'image/jpeg' : 'image/webp';
  wr(['r2', 'object', 'put', `"${STAGING_BUCKET}/${k}"`, `--file="${local}"`, '--content-type', type, '--remote'], true);
}

// O teste volta ao esquema da produção; aplica as migrações novas (que ainda só existem no teste).
console.log('\nAplicando no teste as migrações que a produção ainda não tem…');
wr(['d1', 'migrations', 'apply', 'DB', '--remote', '--env', 'staging']);

const out = wr(['d1', 'execute', STAGING_DB_NAME, '--remote', '--json', '--command="SELECT (SELECT count(*) FROM services) AS servicos, (SELECT count(*) FROM clients) AS clientes, (SELECT count(*) FROM appointments) AS agendamentos, (SELECT count(*) FROM settings WHERE key = \'_password_hash\') AS senha"'], true);
const [c] = JSON.parse(out.slice(out.indexOf('[')))[0].results;
console.log(`\n✔ Teste recriado: ${c.servicos} serviços, ${c.clientes} clientes (anonimizadas), ${c.agendamentos} agendamentos, ${keys.length} fotos.`);
console.log('  Sem senha: gere o acesso da NUKKI com');
console.log('  npm run setup-link -- --staging https://ap-nails-staging.nukkitech.workers.dev\n');
