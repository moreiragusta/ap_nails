// Confere o build do MOSTRUÁRIO (dist-modelo/) antes de publicar:
// nada da cliente real (nome, marca, WhatsApp, fotos) pode ir junto.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = 'dist-modelo';
// "Penteado" sozinho é serviço de salão/maquiagem; o que não pode é o nome completo.
// Isabel(l)a/Bella: nome vetado pelo Gustavo para o mostruário (14/12/2026).
const FORBIDDEN = [/amanda/i, /amanda\s+penteado/i, /isabell?a/i, /\bbella\b/i, /ap nails/i, /apnails/i, /5518988095805/, /98809-5805/];
const FORBIDDEN_FILES = [/[\\/]brand[\\/]/, /trabalho-\d\.webp$/, /manifest\.webmanifest$/, /[\\/]sw\.js$/];

const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p); else files.push(p);
  }
})(ROOT);

const problems = [];
for (const f of files) {
  if (FORBIDDEN_FILES.some((re) => re.test(f))) problems.push(`arquivo da cliente: ${f}`);
  if (!/\.(js|css|html|json|txt|svg|map)$/.test(f) || /[\\/]wrangler\.json$/.test(f)) continue;
  const text = readFileSync(f, 'utf8');
  for (const re of FORBIDDEN) {
    const m = text.match(re);
    if (m) problems.push(`${f}: contém "${text.slice(Math.max(0, m.index - 30), m.index + 30).replace(/\s+/g, ' ')}"`);
  }
}

if (problems.length) {
  console.error('\n✗ O build do mostruário tem dados da cliente real:\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log(`✓ Mostruário conferido: ${files.length} arquivos, nenhum dado da cliente real.`);
