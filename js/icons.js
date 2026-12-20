// Kleine SVG-Bilder für die Karten (viewBox 0 0 64 48).
const svg = body => `<svg viewBox="0 0 64 48" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  goblin: svg(`<ellipse cx="32" cy="34" rx="11" ry="10" fill="#6dbf4b"/><circle cx="32" cy="20" r="9" fill="#6dbf4b"/><path d="M23 18 10 12l12 10M41 18l13-6-12 10" fill="#5aa83c"/><circle cx="29" cy="19" r="1.8" fill="#1a1a1a"/><circle cx="35" cy="19" r="1.8" fill="#1a1a1a"/><path d="M28 24q4 3 8 0" stroke="#1a1a1a" stroke-width="1.5" fill="none"/><rect x="44" y="22" width="3" height="20" fill="#8a5a32"/>`),
  bat: svg(`<path d="M32 22 6 14q4 10 2 18l8-4 4 6 6-6h12l6 6 4-6 8 4q-2-8 2-18Z" fill="#3b2a4a"/><circle cx="32" cy="25" r="7" fill="#4b3660"/><path d="m27 19 2-6 2 5m2 0 2-5 2 6" fill="#4b3660"/><circle cx="29.5" cy="25" r="1.3" fill="#ff5a4a"/><circle cx="34.5" cy="25" r="1.3" fill="#ff5a4a"/>`),
  skeleton: svg(`${[14, 32, 50].map(x => `<circle cx="${x}" cy="16" r="6" fill="#eae4d3"/><rect x="${x - 3}" y="22" width="6" height="12" rx="2" fill="#eae4d3"/><rect x="${x - 4}" y="34" width="2.5" height="8" fill="#eae4d3"/><rect x="${x + 1.5}" y="34" width="2.5" height="8" fill="#eae4d3"/><circle cx="${x - 2}" cy="15" r="1.4" fill="#222"/><circle cx="${x + 2}" cy="15" r="1.4" fill="#222"/>`).join('')}`),
  orc: svg(`<rect x="20" y="24" width="24" height="18" rx="4" fill="#7d8c3a"/><circle cx="32" cy="17" r="9" fill="#7d8c3a"/><path d="m27 22 1 4 1-4m6 0 1 4 1-4" fill="#eae4d3"/><circle cx="28.5" cy="15" r="1.6" fill="#e33"/><circle cx="35.5" cy="15" r="1.6" fill="#e33"/><rect x="47" y="14" width="3" height="28" fill="#8a5a32"/><path d="M50 12h8v10h-8z" fill="#5f646b"/>`),
  knight: svg(`<rect x="22" y="24" width="20" height="18" rx="3" fill="#b8c0c8"/><path d="M24 10h16v14H24z" fill="#b8c0c8"/><rect x="27" y="15" width="10" height="2.5" fill="#222"/><path d="M32 4q8 2 4 8" stroke="#c0392b" stroke-width="4" fill="none"/><path d="M12 22h10v14l-5 4-5-4z" fill="#3d8bff"/><rect x="45" y="8" width="3" height="32" fill="#c9d1d9"/>`),
  troll: svg(`<ellipse cx="32" cy="30" rx="17" ry="14" fill="#7a8aa0"/><circle cx="32" cy="14" r="7" fill="#7a8aa0"/><circle cx="29.5" cy="13" r="1.5" fill="#ffde59"/><circle cx="34.5" cy="13" r="1.5" fill="#ffde59"/><rect x="10" y="24" width="6" height="16" rx="3" fill="#6b7b91"/><rect x="48" y="24" width="6" height="16" rx="3" fill="#6b7b91"/><path d="M52 16l6 26h-6z" fill="#8a5a32"/>`),
  fireball: svg(`<path d="M8 40q10-6 18-12" stroke="#ffb347" stroke-width="4" stroke-linecap="round" opacity=".6"/><circle cx="36" cy="22" r="13" fill="#ff7a1a"/><circle cx="38" cy="20" r="8" fill="#ffc247"/><circle cx="40" cy="18" r="3.5" fill="#fff4c2"/>`),
  frost: svg(`<g stroke="#bff3ff" stroke-width="3" stroke-linecap="round"><path d="M32 6v36M16 15l32 18M48 15 16 33"/><path d="m27 9 5 4 5-4M27 39l5-4 5 4" fill="none"/></g><circle cx="32" cy="24" r="5" fill="#8fe8ff"/>`),
  rage: svg(`<path d="M14 18h6l10-8v28l-10-8h-6z" fill="#f2c14e"/><path d="M38 14q8 10 0 20M44 9q13 15 0 30" stroke="#ff5a4a" stroke-width="3.5" fill="none" stroke-linecap="round"/>`),
  shield: svg(`<path d="M32 5 50 12v12q0 14-18 20Q14 38 14 24V12Z" fill="#3d8bff"/><path d="M32 12v26M22 22h20" stroke="#f2c14e" stroke-width="3.5"/>`),
  haste: svg(`<path d="M30 6 16 28h12l-4 16 22-26H34l6-12z" fill="#ffe14d"/><path d="M6 20h8M4 28h8M8 36h6" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>`),
  archer: svg(`<rect x="24" y="18" width="16" height="26" fill="#8d8f8a"/><rect x="22" y="14" width="20" height="8" fill="#8a5a32"/><path d="M20 15 32 2l12 13z" fill="#3d8bff"/><path d="M48 8q8 14 0 28" stroke="#8a5a32" stroke-width="2.5" fill="none"/><path d="M48 8v28" stroke="#ddd" stroke-width="1"/><path d="M38 22h16" stroke="#ddd" stroke-width="1.5"/>`),
  cannon: svg(`<path d="M16 44V30h32v14z" fill="#5d605c"/><circle cx="30" cy="26" r="9" fill="#3a3d42"/><rect x="30" y="16" width="22" height="8" rx="3" fill="#3a3d42" transform="rotate(-20 30 20)"/><circle cx="56" cy="8" r="3" fill="#ff8a2a"/>`),
  frosttower: svg(`<path d="M26 44 28 22h8l2 22z" fill="#8d8f8a"/><path d="M32 2 42 14 32 24 22 14z" fill="#8fe8ff"/><path d="M32 2v22" stroke="#e6fbff" stroke-width="1.5"/><circle cx="14" cy="12" r="2" fill="#bff3ff"/><circle cx="50" cy="18" r="2" fill="#bff3ff"/>`),
  mage: svg(`<path d="M26 44 29 20h6l3 24z" fill="#5a3a8c"/><path d="M24 22 32 6l8 16z" fill="#4a2f75"/><circle cx="32" cy="5" r="5" fill="#d59cff"/><circle cx="32" cy="5" r="9" fill="#d59cff" opacity=".25"/>`),
  king: svg(`<path d="M12 36 8 12l12 10 12-16 12 16 12-10-4 24z" fill="#f2c14e"/><rect x="12" y="36" width="40" height="6" fill="#d9a531"/><circle cx="32" cy="22" r="3" fill="#ff4d3d"/><circle cx="20" cy="27" r="2.2" fill="#3d8bff"/><circle cx="44" cy="27" r="2.2" fill="#3d8bff"/>`),
};

export const KING_ICONS = {
  aldric: svg(`<circle cx="32" cy="28" r="12" fill="#e8c39e"/><path d="M20 18 18 6l7 6 7-8 7 8 7-6-2 12z" fill="#f2c14e"/><path d="M21 32q11 16 22 0v6q-11 10-22 0z" fill="#8a5a32"/><circle cx="28" cy="27" r="1.5" fill="#222"/><circle cx="36" cy="27" r="1.5" fill="#222"/>`),
  mira: svg(`<path d="M18 26q0-18 14-18t14 18v18H18z" fill="#2b1f4a"/><circle cx="32" cy="27" r="11" fill="#f0d2b4"/><path d="M22 16l3-10 7 6 7-6 3 10z" fill="#c9d1ff"/><circle cx="32" cy="10" r="2.5" fill="#d59cff"/><circle cx="28" cy="27" r="1.5" fill="#222"/><circle cx="36" cy="27" r="1.5" fill="#222"/>`),
  vorn: svg(`<path d="M16 46q0-30 16-30t16 30z" fill="#1f2a24"/><circle cx="32" cy="26" r="10" fill="#d9d4c4"/><circle cx="28" cy="25" r="2.6" fill="#38ff9c"/><circle cx="36" cy="25" r="2.6" fill="#38ff9c"/><path d="M28 32h8" stroke="#555" stroke-width="2"/><path d="M21 17 20 5l6 6 6-8 6 8 6-6-1 12z" fill="#7a8a7f"/>`),
};

// Mini-Vorschau einer Map-Form für den Startbildschirm
export function mapIcon(rows, lanes) {
  const W = 120, H = 90, sx = 15, sz = 15, cx = W / 2, cz = H / 2;
  const cells = rows.map((n, r) => Array.from({ length: n }, (_, i) => {
    const x = cx + (i - (n - 1) / 2) * sx, y = cz + (r - 2.5) * sz;
    const king = r === 0 || r === rows.length - 1;
    return king ? `<rect x="${x - 6}" y="${y - 5}" width="12" height="10" rx="2" fill="${r === 0 ? '#ff4d3d' : '#3d8bff'}"/>` : `<circle cx="${x}" cy="${y}" r="4.5" fill="#8d8f8a"/>`;
  }).join('')).join('');
  const paths = lanes.map(l => `<polyline points="${l.map(([x, z]) => `${cx + x * sx},${cz + z * sz}`).join(' ')}" fill="none" stroke="#c9a66b" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${paths}${cells}</svg>`;
}
