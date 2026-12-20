// Verbindet Spiellogik, 3D-Szene und Oberfläche.
import { CARDS, KINGS, MAPS, RULES } from './data.js';
import * as Game from './game.js';
import { Scene3D } from './scene.js';
import { ICONS, KING_ICONS, mapIcon } from './icons.js';

{
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const scene = new Scene3D($('c'));
  let G = null, sel = null, choice = { map: 'kristall', king: 'aldric' }, aiTimer = 0, lastLog = 0, dirty = true, toastT = 0;

  // ---------- Startbildschirm ----------
  function renderChoices() {
    $('mapChoice').innerHTML = Object.entries(MAPS).map(([id, m]) => `
      <button class="choice ${choice.map === id ? 'on' : ''}" data-map="${id}" aria-pressed="${choice.map === id}">
        ${mapIcon(m.rows, m.lanes)}<div><b>${m.name}</b><em>${m.rows.join(' · ')}</em><br><span>${m.desc}</span></div></button>`).join('');
    $('kingChoice').innerHTML = Object.entries(KINGS).map(([id, k]) => `
      <button class="choice ${choice.king === id ? 'on' : ''}" data-king="${id}" aria-pressed="${choice.king === id}">
        <div class="kp">${KING_ICONS[id]}</div><div><b>${k.name}</b><em>${k.special}</em><br><span>${k.desc}</span></div></button>`).join('');
  }
  $('mapChoice').addEventListener('click', e => { const b = e.target.closest('[data-map]'); if (b) { choice.map = b.dataset.map; renderChoices(); } });
  $('kingChoice').addEventListener('click', e => { const b = e.target.closest('[data-king]'); if (b) { choice.king = b.dataset.king; renderChoices(); } });
  $('startBtn').onclick = () => start(Game.newGame(choice.map, choice.king));
  $('againBtn').onclick = () => { $('over').classList.add('hidden'); $('start').classList.remove('hidden'); G = null; save(); };
  $('rulesBtn').onclick = $('helpBtn').onclick = () => $('rules').classList.remove('hidden');
  $('rulesClose').onclick = () => $('rules').classList.add('hidden');
  $('logBtn').onclick = () => $('log').classList.toggle('on');

  function start(g) {
    G = g; sel = null; lastLog = G.log.length; lastKey = '';
    if (G.phase === 'over') G.shownOver = false;
    scene.build(G);
    $('start').classList.add('hidden');
    $('over').classList.add('hidden');
    $('log').innerHTML = '';
    dirty = true;
  }

  // ---------- Karten ----------
  function stats(id) {
    const d = CARDS[id];
    if (d.type === 'monster') return `${d.count ? d.count + '× ' : ''}♥${d.hp} ⚔${d.atk}${d.armor ? ' ⛨' + d.armor : ''}${d.fly ? ' ✈' : ''}`;
    if (d.type === 'tower') return `⚔${d.dmg} · ${d.rate}/s · ◎${d.range}`;
    return '';
  }
  const typeName = { monster: 'Monster', spell: 'Zauber', tower: 'Turm', king: 'König' };
  function cardHtml(c, P) {
    const d = CARDS[c.id];
    const off = d.cost > P.energy || (d.type !== 'tower' && (P.charged || P.stack.length >= RULES.stackMax));
    return `<div class="card ${d.type} ${sel === c.uid ? 'sel' : ''} ${off ? 'off' : ''}" data-uid="${c.uid}" tabindex="0" role="button" aria-label="${esc(d.name)}, Kosten ${d.cost}">
      <div class="cost">${d.cost}</div><div class="art">${ICONS[c.id]}</div>
      <div class="nm">${esc(d.name)}</div><div class="st">${stats(c.id)}</div><div class="ds">${esc(d.desc)}</div><div class="tp">${typeName[d.type]}</div></div>`;
  }
  function stackHtml(P) {
    return Array.from({ length: RULES.stackMax }, (_, i) => {
      const c = P.stack[i];
      if (!c) return `<div class="mini"></div>`;
      const d = CARDS[c.id];
      return `<div class="mini f ${d.type}" title="${esc(d.name)}${d.type === 'monster' ? ' – Verteidigung ' + c.hp : ''}">${ICONS[c.id]}${d.type === 'monster' ? `<span class="h">${c.hp}</span>` : ''}</div>`;
    }).join('');
  }
  function kingHtml(P, pid) {
    const k = KINGS[P.king];
    const en = Array.from({ length: RULES.energyCap }, (_, i) => `<i class="${i < P.energy ? 'on' : ''}"></i>`).join('');
    return `<div class="portrait">${KING_ICONS[P.king]}</div><div class="info">
      <div class="name">${k.name}</div><div class="hp"><i style="width:${P.hp / RULES.kingHp * 100}%"></i></div>
      <div class="meta"><span><b>${P.hp}</b>/${RULES.kingHp} ♥</span>${pid === 'p' ? `<span class="energy" title="Energie ${P.energy}">${en}</span>` : `<span>Hand <b>${P.hand.length}</b></span>`}<span>Deck <b>${P.deck.length}</b></span></div></div>`;
  }

  let lastKey = '';
  function render() {
    if (!G) return;
    const p = G.players.p, e = G.players.e;
    const key = JSON.stringify([G.turn, G.phase, G.round, G.speed, sel, G.log.length, G.wave && [G.wave.attacker, G.wave.full],
      [p, e].map(P => [P.hp, P.energy, P.charged, P.deck.length, P.hand.map(c => c.uid), P.stack.map(c => c.id + c.hp)])]);
    dirty = false;
    if (key === lastKey) return;
    lastKey = key;
    $('eKing').className = 'kingbox e'; $('eKing').innerHTML = kingHtml(e, 'e');
    $('pKing').className = 'kingbox p'; $('pKing').innerHTML = kingHtml(p, 'p');
    $('eStack').innerHTML = stackHtml(e); $('eStack').classList.toggle('charged', e.charged);
    $('pStack').innerHTML = stackHtml(p); $('pStack').classList.toggle('charged', p.charged);
    $('pStackInfo').innerHTML = p.charged ? '<span class="charged">· voll geladen, startet nächsten Zug</span>' : `· ${p.stack.length}/${RULES.stackMax}${p.stack.length === RULES.stackMax ? ' – Zug beenden lädt ihn' : ''}`;
    $('hand').innerHTML = p.hand.map(c => cardHtml(c, p)).join('');
    const mine = G.turn === 'p' && G.phase === 'play';
    $('end').disabled = !mine;
    $('release').disabled = !mine || !p.stack.length || p.charged || p.stack.length === RULES.stackMax;
    $('speed').textContent = `${G.speed}×`;
    const b = $('banner');
    b.className = '';
    if (G.phase === 'wave') b.textContent = G.wave.attacker === 'p' ? (G.wave.full ? 'Deine volle Welle greift an!' : 'Deine Welle greift an') : (G.wave.full ? 'Volle Feindwelle!' : 'Feindwelle!');
    else if (G.phase === 'over') b.textContent = '';
    else if (G.turn === 'e') b.textContent = 'Gegner ist am Zug …';
    else if (e.charged) { b.textContent = 'Gegner-Stack voll geladen – dein Verteidigungszug!'; b.className = 'warn'; }
    else b.textContent = sel ? 'Wähle einen blauen Turmplatz' : `Runde ${G.round} – dein Zug`;
    b.style.display = b.textContent ? '' : 'none';
    const logs = G.log.map(l => `<p class="${l.kind}">${esc(l.msg)}</p>`).join('');
    $('log').innerHTML = logs; $('log').scrollTop = 1e6;
  }

  function toast(main, sub = '') {
    $('toast').innerHTML = `${esc(main)}${sub ? `<small>${esc(sub)}</small>` : ''}`;
    $('toast').classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 1800);
  }
  function checkLogToasts() {
    // Wichtige Ereignisse groß einblenden
    const n = G.log.length;
    if (lastLog > n) lastLog = 0;
    for (const l of G.log.slice(lastLog)) if (l.kind === 'big') toast(l.msg);
    lastLog = n;
  }

  // ---------- Eingaben ----------
  function deselect() { sel = null; scene.highlight([]); scene.showRange(G, null); dirty = true; }
  function act(err) { if (err) toast(err); else { dirty = true; save(); } }
  function clickCard(uid) {
    if (!G || G.turn !== 'p' || G.phase !== 'play') return;
    const c = G.players.p.hand.find(c => c.uid === uid);
    if (!c) return;
    const d = CARDS[c.id];
    if (d.type === 'tower') {
      if (sel === uid) return deselect();
      if (d.cost > G.players.p.energy) return toast('Zu wenig Energie.');
      sel = uid;
      const ids = Game.validSlots(G, 'p', c.id);
      if (!ids.length) { toast('Kein freier Platz für diesen Turm.'); return deselect(); }
      scene.highlight(ids); dirty = true;
    } else { deselect(); act(Game.playCard(G, 'p', uid)); }
  }
  $('hand').addEventListener('click', e => { const el = e.target.closest('.card'); if (el) clickCard(+el.dataset.uid); });
  $('hand').addEventListener('keydown', e => { if (e.key === 'Enter') { const el = e.target.closest('.card'); if (el) { e.preventDefault(); clickCard(+el.dataset.uid); } } });

  let down = null;
  $('c').addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
  $('c').addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || !G) return;
    const id = scene.pick(e.clientX, e.clientY);
    if (sel && id) {
      const err = Game.playCard(G, 'p', sel, id);
      if (!err) deselect();
      act(err);
    } else if (sel) deselect();
  });
  $('c').addEventListener('pointermove', e => {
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

  // ---------- Gegner-KI ----------
  function aiTick(dt) {
    if (G.turn !== 'e' || G.phase !== 'play') { aiTimer = 0.9; return; }
    aiTimer -= dt;
    if (aiTimer > 0) return;
    aiTimer = 0.75;
    const a = Game.aiAction(G);
    if (a.type === 'play') {
      const err = Game.playCard(G, 'e', a.uid, a.slot);
      if (err) Game.endTurn(G, 'e');
    } else if (a.type === 'release') { if (Game.release(G, 'e')) Game.endTurn(G, 'e'); }
    else Game.endTurn(G, 'e');
    dirty = true; save();
  }

  // ---------- Speichern über Neuladen hinweg ----------
  const hot = window.claude?.hot;
  function save() { /* Zustand wird beim Snapshot gelesen */ }
  hot?.snapshot?.(() => (G ? { G: { ...G, fx: [] } } : {}));
  function boot(data) {
    renderChoices();
    if (data && data.G && data.G.players) start(data.G);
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
      if (G.phase !== wasPhase || G.turn !== wasTurn) {
        if (G.phase === 'play' && G.turn === 'p' && wasTurn === 'e') toast('Dein Zug');
        wasPhase = G.phase; wasTurn = G.turn; dirty = true;
      }
      checkLogToasts();
      if (G.phase === 'over' && !G.shownOver) {
        G.shownOver = true;
        const won = G.winner === 'p';
        $('overTitle').textContent = won ? 'Sieg!' : 'Niederlage';
        $('overText').textContent = won ? `Die Burg von ${KINGS[G.players.e.king].name} ist gefallen – nach ${G.round} Runden.` : `${KINGS[G.players.e.king].name} hat deine Burg erobert. Versuch es noch einmal.`;
        setTimeout(() => $('over').classList.remove('hidden'), 1200);
      }
      if (dirty) render();
      scene.sync(G, dt);
    } else scene.renderer.render(scene.scene, scene.camera);
    requestAnimationFrame(frame);
  }
  // Hintergrund für den Startbildschirm
  scene.build({ mapId: 'kristall', slots: [], fx: [] });
  requestAnimationFrame(frame);
}
