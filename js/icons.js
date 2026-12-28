// Kleine UI-Glyphen und die Map-Vorschau für den Startbildschirm.
export const GLYPH = {
  more: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
  atk: '<svg viewBox="0 0 16 16"><path d="M13.5 1.5 6 9l1 1-1.5 1.5-1-1L3 12l1 1-1.5 1.5L1 13l1.5-1.5 1 1L5 11l-1-1L5.5 8.5l1 1L14 2z"/></svg>',
  hp: '<svg viewBox="0 0 16 16"><path d="M8 14.5S1.5 10.4 1.5 5.8A3.3 3.3 0 0 1 8 4.2a3.3 3.3 0 0 1 6.5 1.6C14.5 10.4 8 14.5 8 14.5z"/></svg>',
  rng: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="8" r="2.5"/></svg>',
  soundOn: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  soundFx: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9.5a3.5 3.5 0 0 1 0 5"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="m17 9 5 6m0-6-5 6"/></svg>',
  vibOn: '<svg viewBox="0 0 24 24"><rect x="8" y="4" width="8" height="16" rx="1.5"/><path d="M4.5 9v6M1.5 10.5v3M19.5 9v6M22.5 10.5v3"/></svg>',
  vibOff: '<svg viewBox="0 0 24 24"><rect x="8" y="4" width="8" height="16" rx="1.5"/><path d="M4 4l16 16"/></svg>',
  undo: '<svg viewBox="0 0 24 24"><path d="M9 5 4 10l5 5"/><path d="M4 10h10a5.5 5.5 0 0 1 0 11h-4"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z"/></svg>',
  log: '<svg viewBox="0 0 24 24"><path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6"/><path d="M6 3a2 2 0 0 0-2 2v1h4V5a2 2 0 0 0-2-2zM6 21a2 2 0 0 1-2-2v-1h4v1a2 2 0 0 1-2 2zM10 8h6M10 12h6M10 16h4"/></svg>',
};

// Map-Vorschau in Goldlinien
export function mapIcon(rows, lanes) {
  const W = 120, H = 90, sx = 15, sz = 14, cx = W / 2, cz = H / 2;
  const paths = lanes.map(l => `<polyline points="${l.map(([x, z]) => `${cx + x * sx},${cz + z * sz}`).join(' ')}" fill="none" stroke="#8a6d40" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><polyline points="${l.map(([x, z]) => `${cx + x * sx},${cz + z * sz}`).join(' ')}" fill="none" stroke="#d6ae62" stroke-width="1.4" stroke-dasharray="3 3" stroke-linejoin="round"/>`).join('');
  const cells = rows.map((n, r) => Array.from({ length: n }, (_, i) => {
    const x = cx + (i - (n - 1) / 2) * sx, y = cz + (r - 2.5) * sz;
    const king = r === 0 || r === rows.length - 1;
    return king ? `<path d="M${x - 7} ${y + 5}v-7l3 2 4-5 4 5 3-2v7z" fill="${r === 0 ? '#d0473b' : '#6f9fd8'}" stroke="#d6ae62" stroke-width="1"/>`
      : `<polygon points="${[0, 1, 2, 3, 4, 5, 6, 7].map(k => `${x + Math.cos(k * Math.PI / 4 + Math.PI / 8) * 4.6},${y + Math.sin(k * Math.PI / 4 + Math.PI / 8) * 4.6}`).join(' ')}" fill="#3a3530" stroke="${r < rows.length / 2 ? '#d0473b' : '#6f9fd8'}" stroke-width="1.2"/>`;
  }).join('')).join('');
  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${paths}${cells}</svg>`;
}
