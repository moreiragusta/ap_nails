// Backup completo da PRODUÇÃO: banco (D1), fotos dos serviços e da galeria (R2) e marcador do Time Travel.
// Roda sozinho antes de `npm run deploy` e `npm run db:migrate:remote`.
//
// Uso:  npm run db:backup
//
// Gera backups/AAAA-MM-DD_HHMM/ com:
//   banco.sql         export completo do D1 (esquema + dados)
//   photos/           fotos dos serviços e da galeria
//   time-travel.json  marcador para restaurar o banco a este instante (wrangler d1 time-travel restore)
//   resumo.txt        quantidade de registros por tabela
//
// A pasta backups/ tem dados pessoais das clientes (LGPD): NUNCA versionar nem compartilhar.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DB = 'ap-nails';
const BUCKET = 'ap-nails-photos';

const pad = (n) => String(n).padStart(2, '0');
const d = new Date();
const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
const dir = join('backups', stamp);
mkdirSync(join(dir, 'photos'), { recursive: true });

const run = (args, { capture = false } = {}) => {
  const r = spawnSync('npx', ['wrangler', ...args], { shell: true, encoding: 'utf8', stdio: capture ? 'pipe' : 'inherit' });
  if (r.status !== 0) {
    if (capture) console.error(r.stdout, r.stderr);
    console.error(`\n✖ Falhou: wrangler ${args.join(' ')}`);
    console.error('  Backup INCOMPLETO. Não publique nem migre até resolver.');
    process.exit(1);
  }
  return r.stdout ?? '';
};
const query = (sql) => {
  const out = run(['d1', 'execute', DB, '--remote', '--json', `--command="${sql}"`], { capture: true });
  return JSON.parse(out.slice(out.indexOf('[')))[0].results;
};

console.log(`\nBackup da produção → ${dir}\n`);

// 1. Marcador do Time Travel (restauração do banco a este instante, sem precisar do arquivo)
const tt = run(['d1', 'time-travel', 'info', DB, '--json'], { capture: true });
writeFileSync(join(dir, 'time-travel.json'), tt.slice(tt.indexOf('{')));

// 2. Banco completo
run(['d1', 'export', DB, '--remote', `--output="${join(dir, 'banco.sql')}"`]);
if (!existsSync(join(dir, 'banco.sql')) || statSync(join(dir, 'banco.sql')).size < 1000) {
  console.error('✖ O arquivo do banco ficou vazio. Backup INCOMPLETO.');
  process.exit(1);
}

// 3. Fotos dos serviços, da galeria do site (a partir da migração 0004) e do "Sobre mim"
const hasGallery = query("SELECT count(*) AS n FROM sqlite_master WHERE type = 'table' AND name = 'gallery_photos'")[0].n > 0;
const keys = query(
  'SELECT photo_key FROM services WHERE photo_key IS NOT NULL'
  + (hasGallery ? ' UNION SELECT photo_key FROM gallery_photos WHERE photo_key IS NOT NULL' : '')
  // A foto do "Sobre mim" fica nos ajustes, guardada como texto JSON ("about/…").
  + " UNION SELECT json_extract(value, '$') FROM settings WHERE key = 'about_photo_key' AND json_extract(value, '$') <> ''",
).map((r) => r.photo_key);
for (const k of keys) {
  run(['r2', 'object', 'get', `"${BUCKET}/${k}"`, '--remote', `--file="${join(dir, 'photos', k.replace(/\//g, '_'))}"`], { capture: true });
}
writeFileSync(join(dir, 'photo_keys.txt'), keys.join('\n') + '\n');

// 4. Resumo
const tables = ['services', 'combo_items', 'clients', 'appointments', 'expenses', 'weekly_hours', 'date_exceptions', 'settings', 'push_subscriptions', 'security_events', ...(hasGallery ? ['gallery_photos'] : [])];
const [counts] = query(`SELECT ${tables.map((t) => `(SELECT count(*) FROM ${t}) AS ${t}`).join(', ')}`);
const resumo = [`Backup ${stamp}`, `Fotos: ${keys.length}`, ...tables.map((t) => `${t}: ${counts[t]}`)].join('\n');
writeFileSync(join(dir, 'resumo.txt'), resumo + '\n');

const sql = readFileSync(join(dir, 'banco.sql'), 'utf8');
console.log(`\n✔ Backup completo (${(sql.length / 1024).toFixed(0)} KB de banco, ${keys.length} fotos)`);
console.log(resumo.split('\n').map((l) => '  ' + l).join('\n'));
console.log(`\n  Pasta: ${dir}  (dados pessoais — não versionar)\n`);
