// Prüft das Versionsschema. Ohne Abhängigkeiten.
// version.txt = X.Y.Z, package.json hat dieselbe Version, CHANGELOG.md hat "## X.Y.Z",
// und ein vorhandener Service Worker trägt die Version im Cache-Namen.
import { readFileSync, existsSync } from 'node:fs';

const fail = (m) => { console.error(`check-version: ${m}`); process.exit(1); };
const v = readFileSync('version.txt', 'utf8').trim();
if (!/^\d+\.\d+\.\d+$/.test(v)) fail(`version.txt muss die Form 1.2.3 haben, ist: ${v}`);
if (existsSync('package.json')) {
  const p = JSON.parse(readFileSync('package.json', 'utf8'));
  if (p.version !== v) fail(`package.json hat ${p.version}, version.txt hat ${v}`);
}
// Stack & Siege: Die Diagnose und die Regeln zeigen die Version aus js/diag.js
if (!readFileSync('js/diag.js', 'utf8').includes(`VERSION = '${v}'`)) fail(`js/diag.js hat nicht Version ${v}`);
for (const f of ['README.md', 'docs/spiel.md', 'docs/architektur.md']) if (!readFileSync(f, 'utf8').includes(`ersion ${v}`)) fail(`${f} nennt nicht Version ${v}`);
const log = readFileSync('CHANGELOG.md', 'utf8');
if (!new RegExp(`^## ${v.replace(/\./g, '\\.')}( |$)`, 'm').test(log)) fail(`CHANGELOG.md hat keinen Abschnitt "## ${v}"`);
for (const sw of ['public/sw.js', 'sw.js']) {
  if (existsSync(sw) && !readFileSync(sw, 'utf8').includes(`v${v}'`)) fail(`${sw}: Cache-Name enthält nicht v${v}`);
}
console.log(`check-version: ${v} ok`);
