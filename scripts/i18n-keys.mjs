// Sammelt alle übersetzbaren Texte (t('…') im Code, data-i18n in index.html)
// und meldet, welche in einer Sprachtabelle fehlen: node scripts/i18n-keys.mjs en
import fs from 'node:fs';
const root = new URL('..', import.meta.url).pathname;
const keys = new Set();
const files = ['js/data.js', 'js/game.js', 'js/main.js', 'js/meta.js', 'js/story.js', 'js/scene.js', 'js/achievements.js', 'js/backup.js', 'js/diag.js', 'js/daily.js', 'js/clean.js', 'js/resume.js'].filter(f => fs.existsSync(root + f));
const unesc = s => s.replace(/\\(.)/g, '$1');
for (const f of files) {
  const src = fs.readFileSync(root + f, 'utf8');
  for (const m of src.matchAll(/\b[tN]\('((?:[^'\\]|\\.)*)'/g)) keys.add(unesc(m[1]));
}
const html = fs.readFileSync(root + 'index.html', 'utf8');
for (const m of html.matchAll(/<(\w+)\b([^>]*)>/g)) {
  if (!/\sdata-i18n(\s|=|$)/.test(m[2]) || /\sdata-i18n=/.test(m[2])) continue;
  const tag = m[1], start = m.index + m[0].length;
  // passendes Ende suchen (Verschachtelung gleicher Tags berücksichtigen)
  let depth = 1, i = start; const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g'); re.lastIndex = start;
  let mm; while ((mm = re.exec(html))) { depth += mm[1] ? -1 : 1; if (!depth) { i = mm.index; break; } }
  keys.add(html.slice(start, i).replace(/\s+/g, ' ').trim());
}
for (const m of html.matchAll(/<[^>]*data-i18n-attr="([^"]+)"[^>]*>/g)) for (const a of m[1].split(',')) { const v = new RegExp(`\\s${a}="([^"]*)"`).exec(m[0]); if (v) keys.add(v[1]); }
const lang = process.argv[2];
if (lang) {
  const table = (await import(root + `js/lang/${lang}.js`)).default;
  const miss = [...keys].filter(k => !(k in table));
  const extra = Object.keys(table).filter(k => !keys.has(k));
  if (miss.length) process.exitCode = 1; // für release:check
  console.log(JSON.stringify({ total: keys.size, missing: miss, unused: extra }, null, 1));
} else console.log(JSON.stringify([...keys], null, 1));
