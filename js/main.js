// Verbindet Spiellogik, 3D-Szene, Sound und Oberfläche.
import { CARDS, KINGS, MAPS, RULES, DIFFS, DIFF_ORDER, ECON, FUSE, RARITY, RARITY_NAME, baseOf } from './data.js';
import { Meta, ALL_CARDS, limitOf } from './meta.js';
import * as Game from './game.js';
import { Scene3D, PORTRAIT_SPECS } from './scene.js';
import { Sound } from './audio.js';
import { GLYPH, mapIcon } from './icons.js';

{
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const scene = new Scene3D($('c'));
  const sound = new Sound();
  let G = null, sel = null, choice = { map: 'kristall', king: 'aldric', mode: 'duel', diff: 'knappe' }, aiTimer = 0, lastLog = 0, dirty = true, toastT = 0, lastKey = '';
  let PORT = {};
  const img = id => { const k = baseOf(id); return PORT[k] ? `<img src="${PORT[k]}" alt="">` : ''; };
  Meta.load();

  // Ton startet mit der ersten Eingabe (Browser-Regel)
  const unlock = () => { sound.start(); removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); };
  addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
  const MODES = { all: 'Musik und Effekte', sfx: 'Nur Effekte', off: 'Ton aus' };
  const muteIcon = () => { const b = $('muteBtn'); b.innerHTML = sound.mode === 'off' ? GLYPH.soundOff : sound.mode === 'sfx' ? GLYPH.soundFx : GLYPH.soundOn; b.title = b.ariaLabel = 'Ton: ' + MODES[sound.mode]; };
  muteIcon();
  $('muteBtn').onclick = () => { sound.start(); const m = { all: 'sfx', sfx: 'off', off: 'all' }[sound.mode]; sound.setMode(m); muteIcon(); toast(MODES[m]); };
  // Grafikstufe: auf Touch-Geräten und kleinen Bildschirmen standardmäßig niedrig
  let quality = 'high';
  try { quality = localStorage.getItem('stacksiege-quality') || (matchMedia('(pointer:coarse)').matches || innerWidth < 820 ? 'low' : 'high'); } catch { /* egal */ }
  const applyQuality = () => { scene.setQuality(quality); const b = $('qualBtn'); b.textContent = quality === 'high' ? 'HQ' : 'LQ'; b.title = b.ariaLabel = 'Grafik: ' + (quality === 'high' ? 'hoch' : 'niedrig'); };
  applyQuality();
  $('qualBtn').onclick = () => { quality = quality === 'high' ? 'low' : 'high'; try { localStorage.setItem('stacksiege-quality', quality); } catch { /* egal */ } applyQuality(); toast('Grafik: ' + (quality === 'high' ? 'hoch' : 'niedrig')); };
  $('logBtn').innerHTML = GLYPH.log;
  document.addEventListener('click', e => { if (e.target.closest('button')) sound.play('click'); });

  // ---------- Startbildschirm ----------
  // Gespeicherter Fortschritt: höchste besiegte Stufe und Endlos-Rekorde je Feld
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('stacksiege-' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('stacksiege-' + k, JSON.stringify(v)); } catch { /* egal */ } },
  };
  const progress = () => store.get('progress', -1);
  const records = () => store.get('records', {});
  { const p = progress(); choice.diff = DIFF_ORDER[Math.min(DIFF_ORDER.length - 1, p + 1)]; if (!store.get('tutorialDone', false)) choice.mode = 'tutorial'; }

  const MODES_UI = {
    duel: { name: 'Feldzug', icon: '⚔', desc: 'Duell gegen den feindlichen König. Jeder Sieg schaltet die nächste Stufe frei.' },
    endless: { name: 'Endlose Belagerung', icon: '∞', desc: 'Welle für Welle stürmt die Horde. Baue das ganze Feld aus und halte durch.' },
    tutorial: { name: 'Tutorial', icon: '?', desc: 'Eine geführte erste Schlacht, Schritt für Schritt erklärt.' },
  };
  function renderChoices() {
    $('modeChoice').innerHTML = Object.entries(MODES_UI).map(([id, m]) => `
      <button class="choice ${choice.mode === id ? 'on' : ''}" data-mode="${id}" aria-pressed="${choice.mode === id}">
        <div class="mi" aria-hidden="true">${m.icon}</div><div><b>${m.name}</b><span>${m.desc}</span></div></button>`).join('');
    const won = progress();
    $('diffChoice').innerHTML = DIFF_ORDER.map((id, i) => `
      <button class="chip ${choice.diff === id ? 'on' : ''}" data-diff="${id}" aria-pressed="${choice.diff === id}"><b>${DIFFS[id].name}</b>${i <= won ? '<span class="won">besiegt</span>' : ''}<small>${DIFFS[id].desc}</small></button>`).join('');
    const rec = records();
    $('mapChoice').innerHTML = Object.entries(MAPS).map(([id, m]) => `
      <button class="choice ${choice.map === id ? 'on' : ''}" data-map="${id}" aria-pressed="${choice.map === id}">
        ${mapIcon(m.rows, m.lanes)}<div><b>${m.name}</b><em>${m.rows.join(' · ')}</em><br><span>${m.desc}${choice.mode === 'endless' ? ` Rekord: ${rec[id] ? 'Welle ' + rec[id] : '–'}` : ''}</span></div></button>`).join('');
    $('kingChoice').innerHTML = Object.entries(KINGS).map(([id, k]) => `
      <button class="choice ${choice.king === id ? 'on' : ''}" data-king="${id}" aria-pressed="${choice.king === id}">
        <div class="kp">${img('k_' + id)}</div><div><b>${k.name}</b><em>${k.special}</em><br><span>${choice.mode === 'endless' ? KING_DEF[id] : k.desc}</span></div></button>`).join('');
    $('diffBox').hidden = choice.mode !== 'duel';
    $('mapChoice').previousElementSibling.hidden = $('mapChoice').hidden = $('kingBox').hidden = choice.mode === 'tutorial';
    $('startBtn').textContent = choice.mode === 'tutorial' ? 'Tutorial starten' : choice.mode === 'endless' ? 'Belagerung beginnen' : 'In die Schlacht';
    $('goldStart').textContent = Meta.s.gold;
  }
  const KING_DEF = { aldric: 'Im Endlosmodus: Türme machen eine Welle lang 50 % mehr Schaden.', mira: 'Im Endlosmodus: Die nächste Welle verliert 35 % Leben.', vorn: 'Im Endlosmodus: 3 Skelette verstärken deine Garnison.' };
  $('modeChoice').addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b) { choice.mode = b.dataset.mode; renderChoices(); } });
  $('diffChoice').addEventListener('click', e => { const b = e.target.closest('[data-diff]'); if (b) { choice.diff = b.dataset.diff; renderChoices(); } });
  $('mapChoice').addEventListener('click', e => { const b = e.target.closest('[data-map]'); if (b) { choice.map = b.dataset.map; renderChoices(); scene.build({ mapId: choice.map, slots: [], fx: [] }); } });
  $('kingChoice').addEventListener('click', e => { const b = e.target.closest('[data-king]'); if (b) { choice.king = b.dataset.king; renderChoices(); } });
  function newFromChoice() {
    if (choice.mode === 'tutorial') return Game.newGame('kristall', 'aldric', { diff: 'knappe', tutorial: true, rig: { p: ['archer', 'goblin', 'orc', 'skeleton', 'rage', 'goblin', 'archer'], e: ['goblin', 'archer', 'goblin', 'bat', 'orc'] } });
    return Game.newGame(choice.map, choice.king, { mode: choice.mode, diff: choice.diff, deck: Meta.s.deck });
  }
  $('startBtn').onclick = () => {
    const err = choice.mode !== 'tutorial' && Meta.deckError();
    if (err) { toast(err + ' Stell es in der Sammlung fertig.'); sound.play('deny'); openColl('deck'); return; }
    start(newFromChoice());
  };
  $('againBtn').onclick = () => { $('over').classList.add('hidden'); $('start').classList.remove('hidden'); G = null; coachStop(); sound.setBattle(false); renderChoices(); };
  $('retryBtn').onclick = () => start(Game.newGame(G.mapId, G.players.p.king, { mode: G.mode, diff: G.diff, deck: Meta.s.deck }));
  $('nextBtn').onclick = () => {
    const i = DIFF_ORDER.indexOf(G.diff) + 1, maps = Object.keys(MAPS);
    choice.diff = DIFF_ORDER[Math.min(i, DIFF_ORDER.length - 1)];
    choice.map = maps[(maps.indexOf(G.mapId) + 1) % maps.length];
    start(Game.newGame(choice.map, G.players.p.king, { mode: 'duel', diff: choice.diff, deck: Meta.s.deck }));
  };
  $('rulesBtn').onclick = $('helpBtn').onclick = () => $('rules').classList.remove('hidden');
  $('rulesClose').onclick = () => $('rules').classList.add('hidden');
  $('logBtn').onclick = () => $('log').classList.toggle('on');

  function start(g) {
    G = g; sel = null; lastLog = G.log.length; lastKey = ''; knownHand = new Set();
    if (G.phase === 'over') G.shownOver = false;
    scene.build(G);
    scene.resetView();
    $('start').classList.add('hidden');
    $('over').classList.add('hidden');
    dirty = true;
    sound.play('turn');
    if (G.tutorial) coachStart(); else coachStop();
  }

  // ---------- Karten ----------
  const typeName = { monster: 'Monster', spell: 'Zauber', tower: 'Turm', king: 'König' };
  const tStats = id => Game.towerStats(baseOf(id), CARDS[id].level || 1);
  function badges(id) {
    const d = CARDS[id];
    if (d.type === 'monster') return `<span class="badge atk">${GLYPH.atk}${d.atk}${d.count ? '×' + d.count : ''}</span><span class="badge hp">${GLYPH.hp}${d.hp}</span>`;
    if (d.type === 'tower') { const t = tStats(id); return `<span class="badge atk">${GLYPH.atk}${t.dmg}</span><span class="badge rng">${GLYPH.rng}${t.range.toFixed(2).replace(/0$/, '')}</span>`; }
    return '';
  }
  function cardText(id) {
    const d = CARDS[id], extra = [];
    if (d.type === 'monster') { if (d.armor) extra.push(`Rüstung ${d.armor}`); if (d.fly) extra.push('Fliegend'); if (d.heal) extra.push(`Heilt ${d.heal}/s`); }
    if (d.type === 'tower') extra.push(`${+tStats(id).rate.toFixed(2)} Schuss/s`);
    return `${extra.length ? `<b>${extra.join(' · ')}</b><br>` : ''}${esc(d.desc)}`;
  }
  function cardHtml(c, P, i, n) {
    const d = CARDS[c.id];
    const off = d.cost > P.energy || (d.type !== 'tower' && (P.charged || P.stack.length >= RULES.stackMax));
    const mid = (n - 1) / 2, k = i - mid;
    return `<div class="card ${d.type} ${d.elite ? 'elite' : ''} r-${RARITY[c.id] || 'common'} ${sel === c.uid ? 'sel' : ''} ${off ? 'off' : ''}" style="--rot:${k * 4}deg;--lift:${Math.abs(k) * Math.abs(k) * 2.5}px" data-uid="${c.uid}" tabindex="0" role="button" aria-label="${esc(d.name)}, Kosten ${d.cost}: ${esc(d.desc)}">
      <div class="cost">${d.cost}</div><div class="art">${img(c.id)}</div>${d.elite ? '<div class="star" aria-hidden="true">★</div>' : ''}
      <div class="nm ${d.name.length > 13 ? 'long' : ''}">${esc(d.name)}</div><div class="tx">${cardText(c.id)}</div><div class="tp">${typeName[d.type]}</div>${badges(c.id)}</div>`;
  }
  function stackHtml(P) {
    return Array.from({ length: RULES.stackMax }, (_, i) => {
      const c = P.stack[i];
      if (!c) return `<div class="sock"></div>`;
      const d = CARDS[c.id];
      return `<div class="sock f ${d.type} ${d.elite ? 'elite' : ''}" title="${esc(d.name)}${d.type === 'monster' ? ' – Verteidigung ' + c.hp : ''}">${img(c.id)}${d.type === 'monster' ? `<span class="h">${c.hp}</span>` : ''}</div>`;
    }).join('');
  }
  function kingHtml(P, pid) {
    const k = KINGS[P.king];
    const en = Array.from({ length: G && G.mode === 'endless' ? 9 : RULES.energyCap }, (_, i) => `<i class="${i < P.energy ? 'on' : ''}"></i>`).join('');
    return `<div class="portrait">${img('k_' + P.king)}</div><div class="info">
      <div class="name">${k.name}</div><div class="vial"><i style="width:${P.hp / RULES.kingHp * 100}%"></i></div>
      <div class="meta"><span><b>${P.hp}</b> / ${RULES.kingHp}</span>${pid === 'p' ? `<span class="embers" title="Glut ${P.energy}">${en}</span>` : `<span>Hand <b>${P.hand.length}</b></span>`}<span>Deck <b>${P.deck.length}</b></span></div></div>`;
  }

  function waveHtml() {
    const NW = G.nextWave, n = G.phase === 'wave' ? G.waveNo : G.waveNo + 1;
    const cnt = NW ? NW.kinds.reduce((a, k) => a + (CARDS[k].count || 1), 0) + (NW.boss ? 1 : 0) : 0;
    const rec = records()[G.mapId];
    return `<div class="num">${n}</div><div><div class="lbl">${G.phase === 'wave' ? 'Welle läuft' : 'Nächste Welle'}</div>
      <div class="meta"><span><b>${cnt}</b> Monster</span><span>Leben <b>×${NW ? NW.hpMul.toFixed(2) : '1'}</b></span>${rec ? `<span>Rekord <b>${rec}</b></span>` : ''}</div></div>`;
  }
  function nextWaveHtml() {
    const NW = G.nextWave; if (!NW) return '';
    const groups = {};
    for (const k of NW.kinds) groups[k] = (groups[k] || 0) + (CARDS[k].count || 1);
    const items = Object.entries(groups).map(([k, n]) => `<div class="sock f monster" title="${esc(CARDS[k].name)}">${img(k)}<span class="cnt">${n}</span></div>`);
    if (NW.boss) items.push(`<div class="sock f monster boss" title="Kriegsherr der Horde">${img('troll')}<span class="cnt">Boss</span></div>`);
    return items.join('');
  }

  function render() {
    if (!G) return;
    const p = G.players.p, e = G.players.e;
    const key = JSON.stringify([G.turn, G.phase, G.round, G.waveNo, G.speed, sel, G.log.length, Object.keys(PORT).length, G.wave && [G.wave.attacker, G.wave.full],
      [p, e].map(P => [P.hp, P.energy, P.charged, P.deck.length, P.hand.map(c => c.uid), P.stack.map(c => c.id + c.hp)])]);
    dirty = false;
    if (key === lastKey) return;
    lastKey = key;
    const endless = G.mode === 'endless';
    $('eKing').className = endless ? 'wavebox' : 'kingbox e';
    $('eKing').innerHTML = endless ? waveHtml() : kingHtml(e, 'e');
    document.querySelector('#top .stacklabel').textContent = endless ? 'Nächste Welle' : 'Feindlicher Stack';
    $('release').hidden = endless;
    $('end').textContent = endless ? 'Welle rufen' : 'Zug beenden';
    $('pKing').innerHTML = kingHtml(p, 'p');
    $('eStack').innerHTML = endless ? nextWaveHtml() : stackHtml(e); $('eStack').classList.toggle('charged', e.charged);
    $('pStack').innerHTML = stackHtml(p); $('pStack').classList.toggle('charged', p.charged);
    if (endless) $('pStackInfo').innerHTML = `· Garnison ${p.stack.length} / ${RULES.stackMax} · Zauber wirken beim Wellenstart`;
    else $('pStackInfo').innerHTML = p.charged ? '<span class="charged">· geladen, stürmt nächsten Zug</span>' : `· ${p.stack.length} / ${RULES.stackMax}${p.stack.length === RULES.stackMax ? ' · Zug beenden lädt ihn' : ''}`;
    $('hand').innerHTML = p.hand.map((c, i) => cardHtml(c, p, i, p.hand.length)).join('');
    for (const el of $('hand').children) { const u = +el.dataset.uid; if (knownHand.size && !knownHand.has(u)) el.classList.add('new'); }
    knownHand = new Set(p.hand.map(c => c.uid));
    const mine = G.turn === 'p' && G.phase === 'play';
    $('end').disabled = !mine;
    $('release').disabled = !mine || !p.stack.length || p.charged || p.stack.length === RULES.stackMax;
    $('speed').textContent = `${G.speed}×`;
    const b = $('banner');
    b.className = '';
    if (endless) b.textContent = G.phase === 'wave' ? `Welle ${G.waveNo}${G.wave.full ? ' · Kriegsherr!' : ''}` : G.phase === 'over' ? '' : sel ? 'Wähle einen leuchtenden Sockel' : `Bauphase · Welle ${G.waveNo + 1} naht`;
    else if (G.phase === 'wave') b.textContent = G.wave.attacker === 'p' ? (G.wave.full ? 'Deine volle Welle stürmt!' : 'Deine Welle marschiert') : (G.wave.full ? 'Volle Feindwelle!' : 'Feindwelle!');
    else if (G.phase === 'over') b.textContent = '';
    else if (G.turn === 'e') b.textContent = 'Der Feind plant …';
    else if (e.charged) { b.textContent = 'Feindlicher Stack geladen – wappne dich!'; b.className = 'warn'; }
    else b.textContent = sel ? 'Wähle einen leuchtenden Sockel' : `Runde ${G.round} · Dein Zug`;
    b.style.display = b.textContent ? '' : 'none';
    $('log').innerHTML = '<h3>Chronik</h3>' + G.log.map(l => `<p class="${l.kind}">${esc(l.msg)}</p>`).join('');
    $('log').scrollTop = 1e6;
  }

  function toast(main) {
    $('toast').textContent = main;
    $('toast').classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 1900);
  }
  function checkLogToasts() {
    const n = G.log.length;
    if (lastLog > n) lastLog = 0;
    for (const l of G.log.slice(lastLog)) if (l.kind === 'big') toast(l.msg);
    lastLog = n;
  }

  // ---------- Animationen ----------
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let knownHand = new Set();
  function fly(srcEl, to) {
    if (reduced || !srcEl || !to) return;
    const r = srcEl.getBoundingClientRect(), f = srcEl.cloneNode(true);
    f.classList.add('flyer'); f.classList.remove('sel', 'new');
    Object.assign(f.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', transform: 'none' });
    document.body.appendChild(f);
    const dx = to.x - (r.left + r.width / 2), dy = to.y - (r.top + r.height / 2);
    f.animate([{ transform: 'translate(0,-20px) scale(1.1)', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) scale(${to.scale || 0.35}) rotate(${to.rot || 0}deg)`, opacity: 0.2 }], { duration: 480, easing: 'cubic-bezier(.5,0,.75,0)' }).onfinish = () => f.remove();
  }
  const center = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  function playFromHand(uid, slotId) {
    const el = document.querySelector(`#hand .card[data-uid="${uid}"]`);
    const P = G.players.p, idx = P.stack.length;
    const err = Game.playCard(G, 'p', uid, slotId);
    if (!err && el) {
      if (slotId) fly(el, { ...scene.slotScreen(slotId), scale: 0.25 });
      else { const sock = $('pStack').children[Math.min(idx, RULES.stackMax - 1)]; if (sock) fly(el, { ...center(sock), scale: 0.4 }); }
    }
    return err;
  }
  let revealT = 0;
  function revealEnemy(id) {
    const d = CARDS[id], el = $('reveal');
    el.innerHTML = `<span class="who">Der Feind spielt</span>` + cardHtml({ uid: 0, id }, { energy: 99, stack: [], charged: false }, 0, 1).replace('class="card', 'class="card big');
    clearTimeout(revealT); revealT = setTimeout(() => { el.innerHTML = ''; }, 1700);
    sound.play('card', { type: d.type });
  }

  // ---------- Tutorial ----------
  const towersOf = pid => G.slots.filter(s => s.side === pid && s.tower).length;
  const selId = () => G.players.p.hand.find(c => c.uid === sel)?.id;
  const TUT = [
    { text: 'Willkommen, Feldherr! Dein Ziel: Bring die feindliche Burg oben auf dem Feld zu Fall. Ich zeige dir die ersten Züge.', next: true },
    { text: 'Unten liegt deine Hand. Jede Karte kostet Glut – das sind die orangen Steine neben deinem König. Wähle zuerst den <b>Bogenturm</b>.', target: '#hand', until: () => selId() === 'archer' || towersOf('p') > 0 },
    { text: 'Jetzt leuchten deine freien Sockel. Klicke auf einen Sockel direkt am Weg – dort trifft der Turm am meisten.', until: () => towersOf('p') > 0, back: () => selId() !== 'archer' },
    { text: 'Der Turm steht. Monster und Zauber legst du in deinen <b>Stack</b>. Spiele den <b>Goblin</b>.', target: '#hand', until: () => G.players.p.stack.length > 0 },
    { text: 'Dein Stack ist Angriff <b>und</b> Verteidigung: Erreichen feindliche Monster deine Burg, kämpfen zuerst die Monster in deinem Stack. Beende jetzt deinen Zug.', target: '#end', until: () => G.turn === 'e' },
    { text: 'Der Feind ist am Zug. Seine Karten werden oben kurz eingeblendet – so siehst du, was er plant.', until: () => G.turn === 'p' && G.phase === 'play' },
    { text: 'Neuer Zug, mehr Glut. Lege den <b>Ork-Krieger</b> und die <b>Skelettschar</b> in deinen Stack.', target: '#hand', until: () => G.players.p.stack.length >= 3 || G.players.p.energy < 2 },
    { text: '<b>Stack auslösen</b> schickt die Welle sofort los, aber ohne Bonus. Beendest du einen Zug mit 7 Karten, ist der Stack geladen und stürmt mit +50 % – der Gegner bekommt aber einen Zug Vorwarnung. Löse jetzt aus!', target: '#release', until: () => G.phase === 'wave' && G.wave.attacker === 'p' },
    { text: 'Deine Monster marschieren! Feindliche Türme schießen auf sie, was durchkommt, trifft die Burg. Die Zahlen zeigen den Schaden.', until: () => G.phase !== 'wave' },
    { text: 'Noch zwei Tipps: Fahr über einen Turm, um Reichweite und Schaden zu sehen. Und liegt deine <b>Königskarte</b> in einem voll geladenen Stack, entfesselt dein König seinen Spezialangriff. Jetzt gehört die Schlacht dir!', next: true },
  ];
  let coachI = -1, coachEl = null;
  function coachShow() {
    if (coachEl) coachEl.classList.remove('coach-target');
    const st = TUT[coachI];
    if (!st) return coachStop();
    $('coach').hidden = false;
    $('coachText').innerHTML = st.text;
    $('coachNext').hidden = !st.next;
    $('coachNext').textContent = coachI === TUT.length - 1 ? 'Los geht’s' : 'Weiter';
    coachEl = st.target ? document.querySelector(st.target) : null;
    if (coachEl) coachEl.classList.add('coach-target');
  }
  function coachStart() { coachI = 0; coachShow(); }
  function coachStop() { coachI = -1; $('coach').hidden = true; if (coachEl) coachEl.classList.remove('coach-target'); coachEl = null; }
  function coachTick() {
    const st = TUT[coachI];
    if (!st || st.next || !G) return;
    if (st.until()) { coachI++; coachShow(); sound.play('turn'); }
    else if (st.back?.()) { coachI--; coachShow(); }
  }
  $('coachNext').onclick = () => { coachI++; if (coachI >= TUT.length) { store.set('tutorialDone', true); coachStop(); } else coachShow(); };
  $('coachSkip').onclick = () => { store.set('tutorialDone', true); coachStop(); };

  // ---------- Eingaben ----------
  function deselect() { sel = null; scene.highlight([]); if (G) scene.showRange(G, null); dirty = true; }
  function act(err) { if (err) { toast(err); sound.play('deny'); } else dirty = true; }
  function clickCard(uid) {
    if (!G || G.turn !== 'p' || G.phase !== 'play') return;
    const c = G.players.p.hand.find(c => c.uid === uid);
    if (!c) return;
    const d = CARDS[c.id];
    if (d.type === 'tower') {
      if (sel === uid) return deselect();
      if (d.cost > G.players.p.energy) { sound.play('deny'); return toast('Zu wenig Glut.'); }
      const ids = Game.validSlots(G, 'p', c.id);
      if (!ids.length) { toast('Kein freier Sockel für diesen Turm.'); return deselect(); }
      sel = uid; scene.highlight(ids); dirty = true; sound.play('card', { type: 'tower' });
    } else { deselect(); act(playFromHand(uid)); }
  }
  $('hand').addEventListener('click', e => { const el = e.target.closest('.card'); if (el) clickCard(+el.dataset.uid); });
  $('hand').addEventListener('keydown', e => { if (e.key === 'Enter') { const el = e.target.closest('.card'); if (el) { e.preventDefault(); clickCard(+el.dataset.uid); } } });

  let down = null;
  $('c').addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
  $('c').addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || !G) return;
    const id = scene.pick(e.clientX, e.clientY);
    if (sel && id) { const err = playFromHand(sel, id); if (!err) deselect(); act(err); }
    else if (sel) deselect();
    else if (e.pointerType !== 'mouse') { towerTip(e); clearTimeout(window.__tipT); window.__tipT = setTimeout(() => { $('tip').style.display = 'none'; scene.showRange(G, null); }, 2500); }
  });
  function towerTip(e) {
    const tip = $('tip');
    const id = G && G.phase !== 'over' ? scene.pick(e.clientX, e.clientY) : null;
    const s = id && G.slots.find(s => s.id === id);
    if (!s || !s.tower) { tip.style.display = 'none'; if (!sel && G) scene.showRange(G, null); return; }
    const st = Game.towerStats(s.tower.kind, s.tower.level);
    tip.innerHTML = `<b>${esc(s.tower.elite ? CARDS[s.tower.kind + '_e'].name : st.name)}</b><span class="lv">${s.tower.elite ? '★ Elite · ' : ''}Stufe ${s.tower.level} von ${RULES.maxLevel}</span> · ${s.side === 'p' ? 'deiner' : 'feindlich'}
      <dl><dt>Schaden</dt><dd>${st.dmg}</dd><dt>Schuss/s</dt><dd>${st.rate.toFixed(2)}</dd><dt>Reichweite</dt><dd>${st.range.toFixed(2)}</dd><dt>Ziele</dt><dd>${st.air ? 'Boden + Luft' : 'nur Boden'}</dd>${st.poison ? `<dt>Gift</dt><dd>${(st.poison * (1 + 0.7 * (s.tower.level - 1))).toFixed(1)}/s</dd>` : ''}</dl>`;
    tip.style.display = 'block';
    tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 16) + 'px';
    tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 12) + 'px';
    scene.showRange(G, id, s.tower.kind);
  }
  $('c').addEventListener('pointerleave', () => { $('tip').style.display = 'none'; });
  $('c').addEventListener('pointermove', e => {
    if (G && !sel && e.pointerType === 'mouse') towerTip(e);
    if (!G || !sel) return;
    const c = G.players.p.hand.find(c => c.uid === sel);
    scene.showRange(G, scene.pick(e.clientX, e.clientY), c && c.id);
  });
  $('end').onclick = () => { deselect(); act(Game.endTurn(G, 'p')); };
  $('release').onclick = () => { deselect(); act(Game.release(G, 'p')); };
  $('speed').onclick = () => { if (G) { G.speed = G.speed === 1 ? 2 : G.speed === 2 ? 4 : 1; dirty = true; } };
  addEventListener('keydown', e => {
    if (!G || e.target.closest('input,textarea')) return;
    if (e.key === 'Escape') deselect();
    if (e.key === ' ' && !e.target.closest('button,.card')) { e.preventDefault(); $('end').click(); }
    if (e.key === 'r' || e.key === 'R') $('release').click();
  });

  // ---------- Sammlung, Deck, Booster, Schmiede ----------
  const FILTERS = { all: 'Alle', monster: 'Monster', spell: 'Zauber', tower: 'Türme', elite: 'Elite', deck: 'Im Deck' };
  let collFilter = 'all', collTab = 'deck';
  const stub = { energy: 99, stack: [], charged: false };
  function openColl(tab) {
    collTab = tab || collTab;
    $('coll').classList.remove('hidden');
    renderColl();
  }
  $('collBtn').onclick = () => openColl('deck');
  $('packBtn').onclick = () => openColl('packs');
  $('collClose').onclick = () => { $('coll').classList.add('hidden'); renderChoices(); };
  $('coll').querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { collTab = b.dataset.tab; renderColl(); } });
  $('collFilter').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) { collFilter = b.dataset.f; renderColl(); } });
  $('autoDeck').onclick = () => { Meta.autoFill(true); renderColl(); toast('Deck neu zusammengestellt.'); };

  function renderColl() {
    for (const b of $('coll').querySelectorAll('[data-tab]')) { const on = b.dataset.tab === collTab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }
    $('tabDeck').hidden = collTab !== 'deck'; $('tabPacks').hidden = collTab !== 'packs';
    $('goldN').textContent = Meta.s.gold;
    if (collTab === 'packs') return renderPacks();
    const dc = Meta.deckCounts(), deck = Meta.s.deck;
    const types = { monster: 0, spell: 0, tower: 0 };
    for (const id of deck) types[CARDS[id].type]++;
    const err = Meta.deckError();
    $('deckInfo').innerHTML = `<b class="${err ? 'bad' : 'good'}">Deck ${deck.length} / ${ECON.deckSize}</b><span>${types.monster} Monster · ${types.spell} Zauber · ${types.tower} Türme</span>`;
    $('collFilter').innerHTML = Object.entries(FILTERS).map(([k, v]) => `<button class="chip ${collFilter === k ? 'on' : ''}" data-f="${k}" aria-pressed="${collFilter === k}">${v}</button>`).join('');
    const list = ALL_CARDS.filter(id => {
      const d = CARDS[id];
      if (collFilter === 'elite') return d.elite;
      if (collFilter === 'deck') return dc[id];
      if (collFilter !== 'all') return d.type === collFilter && !d.elite;
      return true;
    });
    $('collGrid').innerHTML = list.map(id => {
      const d = CARDS[id], own = Meta.owned(id), n = dc[id] || 0, seen = Meta.s.seen[id];
      const el = CARDS[id + '_e'];
      const forge = el ? `<button class="forge ${own >= FUSE ? 'ready' : ''}" data-act="forge" data-id="${id}" ${own >= FUSE ? '' : 'disabled'} title="${FUSE} × ${esc(d.name)} → ${esc(el.name)}">⚒ ${Math.min(own, FUSE)}/${FUSE}</button>` : '';
      const hint = d.elite && !own ? `<div class="lockhint">Schmiede aus ${FUSE} × ${esc(CARDS[d.base].name)}</div>` : !own ? `<div class="lockhint">${seen ? '' : 'Noch nicht gefunden · '}${RARITY_NAME[RARITY[id]]}</div>` : '';
      return `<div class="cell ${own ? '' : 'locked'} ${n ? 'indeck' : ''}" data-id="${id}">
        ${cardHtml({ uid: 0, id }, stub, 0, 1).replace('tabindex="0" role="button"', '')}
        ${hint}
        <div class="ctl">
          <button data-act="rem" data-id="${id}" ${n ? '' : 'disabled'} aria-label="${esc(d.name)} aus dem Deck">−</button>
          <span class="cnt"><b>${n}</b> / ${Math.min(own, limitOf(id))}<small>Besitz ${own}</small></span>
          <button data-act="add" data-id="${id}" ${Meta.canAdd(id) ? 'disabled' : ''} aria-label="${esc(d.name)} ins Deck">+</button>
        </div>${forge}</div>`;
    }).join('');
  }
  $('collGrid').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const id = b.dataset.id, act = b.dataset.act;
    if (act === 'add') { const err = Meta.add(id); if (err) toast(err); }
    if (act === 'rem') Meta.remove(id);
    if (act === 'forge') {
      const r = Meta.forge(id);
      if (r.err) { toast(r.err); sound.play('deny'); }
      else { sound.play('forge'); showBig($('forgeShow'), r.id, 'Geschmiedet!'); }
    }
    renderColl();
  });
  function showBig(box, id, title) {
    box.innerHTML = `<div class="bigwrap"><span class="who">${title}</span>${cardHtml({ uid: 0, id }, stub, 0, 1).replace('class="card', 'class="card big')}<button class="primary">Weiter</button></div>`;
    box.classList.add('on');
    box.querySelector('button').onclick = () => box.classList.remove('on');
  }

  function renderPacks() {
    const left = Meta.pityLeft();
    $('pityInfo').innerHTML = `Spätestens in <b>${left}</b> ${left === 1 ? 'Pack' : 'Packs'} ist eine <span class="r-epic">epische</span> Karte garantiert. Geöffnet: ${Meta.s.packs}.`;
    $('openPack').disabled = Meta.s.gold < ECON.packPrice || opening;
    $('openPack').textContent = Meta.s.gold < ECON.packPrice ? `Zu wenig Gold (${Meta.s.gold}/${ECON.packPrice})` : `Öffnen · ${ECON.packPrice} Gold`;
  }
  let opening = false;
  function openPack() {
    if (opening) return;
    const r = Meta.openPack();
    if (r.err) { toast(r.err); sound.play('deny'); return; }
    opening = true;
    sound.play('pack');
    $('packArt').classList.remove('burst'); void $('packArt').offsetWidth; $('packArt').classList.add('burst');
    const out = $('packOut');
    out.innerHTML = r.cards.map((c, i) => `<div class="pslot" style="--i:${i}"><div class="flip"><div class="back r-${c.rarity}"><span>S&amp;S</span></div><div class="front">${cardHtml({ uid: 0, id: c.id }, stub, 0, 1).replace('tabindex="0" role="button"', '')}${c.isNew ? '<span class="newtag">Neu</span>' : ''}<span class="rtag r-${c.rarity}">${RARITY_NAME[c.rarity]}</span></div></div></div>`).join('');
    renderColl();
    const slots = [...out.children];
    slots.forEach((el, i) => setTimeout(() => {
      el.classList.add('open', 'r-' + r.cards[i].rarity);
      sound.play('reveal', { rarity: r.cards[i].rarity });
      if (i === slots.length - 1) { opening = false; renderPacks(); }
    }, 450 + i * (reduced ? 120 : 420)));
  }
  $('openPack').onclick = openPack;
  $('packArt').onclick = openPack;
  $('packOut').addEventListener('click', e => { const el = e.target.closest('.pslot'); if (el && !el.classList.contains('open')) el.classList.add('open'); });

  // ---------- Gegner-KI ----------
  function aiTick(dt) {
    if (G.turn !== 'e' || G.phase !== 'play') { aiTimer = 1.0; return; }
    aiTimer -= dt;
    if (aiTimer > 0) return;
    aiTimer = 1.1;
    const a = Game.aiAction(G);
    if (a.type === 'play') {
      const c = G.players.e.hand.find(c => c.uid === a.uid);
      if (Game.playCard(G, 'e', a.uid, a.slot)) Game.endTurn(G, 'e');
      else if (c) revealEnemy(c.id);
    }
    else if (a.type === 'release') { if (Game.release(G, 'e')) Game.endTurn(G, 'e'); }
    else Game.endTurn(G, 'e');
    dirty = true;
  }

  // ---------- Zustand über Neuladen hinweg ----------
  window.__stackSiege = { scene, get G() { return G; } };
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => (G ? { G: { ...G, fx: [] } } : {}));
  function boot(data) {
    renderChoices();
    scene.build({ mapId: choice.map, slots: [], fx: [] });
    if (data && data.G && data.G.players) start(data.G);
    // Kartenbilder aus den 3D-Modellen rendern, sobald die Seite steht
    setTimeout(() => {
      try { PORT = Scene3D.portraits(PORTRAIT_SPECS()); } catch (err) { console.warn('Kartenbilder fehlgeschlagen', err); }
      $('loading').style.display = 'none';
      renderChoices(); dirty = true; lastKey = '';
    }, 60);
  }
  hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {});

  // ---------- Hauptschleife ----------
  let prev = performance.now(), wasPhase = '', wasTurn = '';
  function frame(now) {
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    if (G) {
      if (G.phase === 'wave') {
        let left = dt * G.speed;
        while (left > 0 && G.phase === 'wave') { const s = Math.min(0.02, left); Game.step(G, s); left -= s; }
        dirty = true;
      }
      if (G.phase === 'play') aiTick(dt);
      sound.setBattle(G.phase === 'wave');
      if (G.phase !== wasPhase || G.turn !== wasTurn) {
        if (G.phase === 'play' && G.turn === 'p' && wasTurn === 'e') { toast('Dein Zug'); sound.play('turn'); }
        wasPhase = G.phase; wasTurn = G.turn; dirty = true;
      }
      checkLogToasts();
      if (coachI >= 0) coachTick();
      if (G.phase === 'over' && !G.shownOver) {
        G.shownOver = true;
        const won = G.winner === 'p';
        const foe = KINGS[G.players.e.king].name;
        let title, text, next = false;
        if (G.mode === 'endless') {
          const rec = records(), best = rec[G.mapId] || 0, survived = Math.max(0, G.waveNo - 1);
          if (survived > best) { rec[G.mapId] = survived; store.set('records', rec); }
          title = 'Die Burg ist gefallen';
          text = `Du hast ${survived} ${survived === 1 ? 'Welle' : 'Wellen'} gehalten. ${survived > best ? 'Neuer Rekord!' : `Rekord auf diesem Feld: ${best}.`}`;
        } else if (won) {
          const i = DIFF_ORDER.indexOf(G.diff);
          if (!G.tutorial && i > progress()) store.set('progress', i);
          if (G.tutorial) store.set('tutorialDone', true);
          next = !G.tutorial && i < DIFF_ORDER.length - 1;
          title = 'Sieg!';
          text = G.tutorial ? 'Du hast deine erste Schlacht gewonnen. Jetzt wartet der Feldzug.' : `Die Burg von ${foe} liegt in Trümmern – nach ${G.round} Runden auf Stufe ${DIFFS[G.diff].name}.${next ? ` Als Nächstes: ${DIFFS[DIFF_ORDER[i + 1]].name}.` : ' Du hast den Feldzug gemeistert!'}`;
        } else {
          title = 'Gefallen';
          text = `${foe} hat deine Burg erobert. Sammle dein Heer und versuch es erneut.`;
        }
        // Gold-Belohnung
        let gold = 0, why = '';
        if (G.mode === 'endless') { const sv = Math.max(0, G.waveNo - 1), bosses = Math.floor(sv / 5); gold = sv * ECON.perWave + bosses * ECON.perBoss; why = `${sv} Wellen${bosses ? `, ${bosses} Boss` : ''}`; }
        else if (G.tutorial) { if (won && !Meta.s.tutorialPaid) { gold = ECON.tutorial; Meta.s.tutorialPaid = true; why = 'Tutorial geschafft'; } }
        else if (won) {
          const i = DIFF_ORDER.indexOf(G.diff); gold = ECON.duelWin[i]; why = `Sieg auf ${DIFFS[G.diff].name}`;
          if (!Meta.s.cleared.includes(G.diff)) { Meta.s.cleared.push(G.diff); gold += ECON.firstClear; why += ', erster Sieg'; }
        } else { gold = ECON.duelLoss; why = 'Trostpreis'; }
        if (gold) Meta.earn(gold); else Meta.save();
        $('overGold').innerHTML = gold ? `<span class="goldchip big">+${gold}</span> ${why} · <button id="overPacks" class="linkish">Booster öffnen (${Meta.s.gold} Gold)</button>` : '';
        const op = $('overPacks'); if (op) op.onclick = () => openColl('packs');
        sound.play(won ? 'win' : 'lose');
        coachStop();
        $('overTitle').textContent = title; $('overText').textContent = text;
        $('nextBtn').hidden = !next;
        if (next) $('nextBtn').textContent = `Nächste Stufe: ${DIFFS[DIFF_ORDER[DIFF_ORDER.indexOf(G.diff) + 1]].name}`;
        $('retryBtn').hidden = !!G.tutorial;
        setTimeout(() => $('over').classList.remove('hidden'), 1400);
      }
      if (dirty) render();
      sound.handle(G.fx);
    }
    document.body.classList.toggle('nogame', !G);
    scene.sync(G, dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------- Als App installierbar und offline spielbar ----------
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && window.top === window) {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(err => console.warn('Offline-Modus nicht verfügbar', err)));
  }
  let installEvt = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('installBtn').hidden = false; });
  $('installBtn').onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('installBtn').hidden = true; };
  addEventListener('appinstalled', () => { $('installBtn').hidden = true; toast('Stack & Siege ist installiert.'); });
}
