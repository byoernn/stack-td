// Verbindet Spiellogik, 3D-Szene, Sound und Oberfläche.
import { diag, startDiag, exportDiag, summary, frameCost, setSituation, ONLINE, VERSION } from './diag.js';
import * as Backup from './backup.js';
import * as Resume from './resume.js';
import * as Daily from './daily.js';
import { cleanProgress, cleanQuality, cleanRecords } from './clean.js';
import { CARDS, KINGS, MAPS, RULES, DIFFS, DIFF_ORDER, ECON, FUSE, MAX_STAR, STAR_KEY, STAR_NAME, baseOf, starOf, starId } from './data.js';
import { Meta, BASES, canStar } from './meta.js';
import { CHAPTERS } from './story.js';
import { ACHIEVEMENTS, achTitle, checkAchievements, onAchievement, progress as xpProgress } from './achievements.js';
import * as Game from './game.js';
import { Scene3D, PORTRAIT_SPECS } from './scene.js';
import { cardArt } from './gfx/art.js';
import { loadDioramaAssets } from './gfx/diorama-glb.js';
import { Sound } from './audio.js';
import { AutoQuality } from './autoquality.js';
import { Haptics } from './haptics.js';
import { watchUpdates } from './update.js';
import { GLYPH, mapIcon } from './icons.js';
import { createNavigation } from '../vendor/truegames-core/client/navigation.js';
import { saveFile, openFile } from '../vendor/truegames-core/client/files.js';
import { t, num, LANG, LANGS, setLang, translateDom } from './i18n.js';

{
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const scene = new Scene3D($('c'));
  const sound = new Sound(), haptics = new Haptics();
  let G = null, sel = null, choice = { map: 'kristall', king: 'aldric', mode: 'duel', diff: 'knappe' }, aiTimer = 0, lastLog = 0, dirty = true, toastT = 0, lastKey = '', savedPhase = '';
  let peek = null;        // Karte aus einem Stack oder der nächsten Welle, die gerade groß zu sehen ist
  let tow = null;         // eigener Turm, der gerade groß zu sehen ist (Sockel-ID)
  let undoStack = [];     // Zustände vor jeder Karte und jedem Abriss dieses Zugs
  let paused = false;
  let PORT = {};
  const img = id => { const k = baseOf(id); return PORT[k] ? `<img src="${PORT[k]}" alt="">` : ''; };
  Meta.load();
  translateDom();
  // Erfolge: nach jedem Speichern prüfen und neu Erreichtes kurz anzeigen
  const fmtDate = iso => new Date(iso).toLocaleDateString(LANG);
  Meta.onSave = () => checkAchievements().length;
  onAchievement(a => setTimeout(() => toast(t('Erfolg: {title}', { title: achTitle(a) })), 2600));

  // Ton startet mit der ersten Eingabe (Browser-Regel)
  const unlock = () => { sound.start(); removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); };
  addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
  const MODES = { all: t('Musik und Effekte'), sfx: t('Nur Effekte'), off: t('Ton aus') };
  const muteIcon = () => { const b = $('muteBtn'); b.innerHTML = sound.mode === 'off' ? GLYPH.soundOff : sound.mode === 'sfx' ? GLYPH.soundFx : GLYPH.soundOn; b.title = b.ariaLabel = t('Ton: {mode}', { mode: MODES[sound.mode] }); };
  muteIcon();
  $('muteBtn').onclick = () => { sound.start(); const m = { all: 'sfx', sfx: 'off', off: 'all' }[sound.mode]; sound.setMode(m); muteIcon(); toast(MODES[m]); };
  // Vibration: Schalter nur auf Geräten, die es können
  const VIB = () => (haptics.on ? t('Vibration: an') : t('Vibration: aus'));
  const vibIcon = () => { const b = $('vibBtn'); b.innerHTML = haptics.on ? GLYPH.vibOn : GLYPH.vibOff; b.title = b.ariaLabel = VIB(); b.setAttribute('aria-pressed', haptics.on); };
  $('vibBtn').hidden = !haptics.supported || !matchMedia('(pointer:coarse)').matches;
  vibIcon();
  $('vibBtn').onclick = () => { haptics.set(!haptics.on); vibIcon(); toast(VIB()); };
  $('version').textContent = t('Version {v}', { v: VERSION });
  // Grafikstufe: auf Touch-Geräten und kleinen Bildschirmen standardmäßig niedrig
  let quality = 'high';
  try { quality = cleanQuality(localStorage.getItem('stacksiege-quality')) || (matchMedia('(pointer:coarse)').matches || innerWidth < 820 ? 'mid' : 'high'); } catch { /* egal */ }
  const QUAL = { high: ['HQ', t('Grafik: hoch')], mid: ['MQ', t('Grafik: mittel')], low: ['LQ', t('Grafik: niedrig')] };
  const applyQuality = (detail = 0) => { scene.setQuality(quality, detail); const b = $('qualBtn'); b.textContent = QUAL[quality][0]; b.title = b.ariaLabel = QUAL[quality][1]; };
  applyQuality();
  $('qualBtn').onclick = () => { quality = { high: 'mid', mid: 'low', low: 'high' }[quality]; autoQ.set(quality, true); try { localStorage.setItem('stacksiege-quality', quality); } catch { /* egal */ } applyQuality(); toast(QUAL[quality][1]); };
  // Automatisch: Handys starten auf „mittel“. Dort sinkt zuerst die Schärfe, siehe js/autoquality.js.
  // Eine selbst gewählte Stufe bleibt. Nur „niedrig“ wird gemerkt.
  let chosen = false;
  try { chosen = !!cleanQuality(localStorage.getItem('stacksiege-quality')); } catch { /* egal */ }
  const autoQ = new AutoQuality(quality, chosen);
  function autoQuality(dtMs) {
    if (document.hidden) return autoQ.reset();
    const next = autoQ.add(dtMs);
    if (!next) return;
    const stage = next.quality !== quality;
    quality = next.quality;
    if (quality === 'low') { try { localStorage.setItem('stacksiege-quality', 'low'); } catch { /* egal */ } }
    applyQuality(next.detail);
    if (stage) toast(quality === 'mid' ? t('Grafik automatisch auf mittel gestellt') : t('Grafik automatisch auf niedrig gestellt'));
    diag.log('INFO', 'quality.auto', `Bildzeit ${next.ms} ms, Grafik ${quality}, Pixeldichte ${scene.ratio}`);
  }
  // Menü oben rechts: Auf dem Handy liegen Ton, Grafik, Chronik und Regeln hinter einem Knopf
  $('moreBtn').innerHTML = GLYPH.more;
  const openMore = on => { $('more').classList.toggle('on', on); $('moreBtn').setAttribute('aria-expanded', on); };
  $('moreBtn').onclick = () => openMore(!$('more').classList.contains('on'));
  addEventListener('pointerdown', e => { if (!e.target.closest('#menu')) openMore(false); });
  for (const id of ['logBtn', 'helpBtn']) $(id).addEventListener('click', () => openMore(false));
  // Freier Bereich fürs Spielfeld: zwischen den Leisten, im niedrigen Querformat rechts neben der eigenen Leiste
  scene.freeRect = () => {
    const W = innerWidth, H = innerHeight;
    if (document.body.classList.contains('nogame')) return { l: 0, t: H * 0.05, r: W, b: H * 0.95 };
    const T = $('top').getBoundingClientRect(), B = $('bottom').getBoundingClientRect();
    if (matchMedia('(orientation:landscape) and (max-height:520px)').matches) {
      const R = document.querySelector('#bottom .row').getBoundingClientRect(), hand = $('hand').getBoundingClientRect();
      return { l: R.right + 4, t: 6, r: W - 6, b: hand.top + 16 };
    }
    return { l: 2, t: T.bottom + (W < 820 ? 4 : 20), r: W - 2, b: B.top + 6 };
  };
  $('logBtn').innerHTML = GLYPH.log;
  // Sprachwahl: wird gespeichert und lädt die Seite neu
  $('langSel').innerHTML = Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === LANG ? 'selected' : ''}>${v}</option>`).join('');
  $('langSel').onchange = e => setLang(e.target.value);
  document.addEventListener('click', e => { if (e.target.closest('button')) sound.play('click'); });

  // ---------- Startbildschirm ----------
  // Gespeicherter Fortschritt: höchste besiegte Stufe und Endlos-Rekorde je Feld
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('stacksiege-' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('stacksiege-' + k, JSON.stringify(v)); } catch { /* egal */ } },
  };
  const progress = () => cleanProgress(store.get('progress', -1));
  const records = () => cleanRecords(store.get('records', {}));
  { const p = progress(); choice.diff = DIFF_ORDER[Math.min(DIFF_ORDER.length - 1, p + 1)]; }

  // Weiche Trennstellen für lange Namen in schmalen Kacheln
  const soft = s => s.replace(/(Tages|Steinmetz|Fleder|Skelett|Höhlen|Scha|Ramm|Spuk|Stein|Drachen|Feuer|Kriegs|Schutz|Ketten|Nebel|Bogen|Kanonen|Magier|Flammen|Königs|Häupt|Vampir|Knochen|Todes|Hohe|Belage|rungs|prie|Donner|Zita|Arkan|Pest|Sturm|Höllen|Skele|Gob)(?=[a-zß-ü])/g, '$1\u00AD');
  const MODES_UI = {
    story: { name: t('Story'), icon: '✦', desc: t('Die Grenzwacht: acht Kapitel, die dir Schritt für Schritt alles zeigen und freischalten.') },
    duel: { name: t('Feldzug'), icon: '⚔', desc: t('Duell gegen den feindlichen König. Jeder Sieg schaltet die nächste Stufe frei.') },
    daily: { name: t('Tagesherausforderung'), icon: '☀', desc: t('Jeden Tag ein neues Rätsel: festes Deck, feste Gegner, eine Sonderregel. Gleich für alle.') },
    endless: { name: t('Endlose Belagerung'), icon: '∞', desc: t('Welle für Welle stürmt die Horde. Baue das ganze Feld aus und halte durch.') },
  };
  if (!Meta.s.storyDone) choice.mode = 'story';
  const nextChapter = () => Math.min(Meta.s.story, CHAPTERS.length - 1);
  let chapterSel = nextChapter();
  function renderChoices() {
    const U = Meta.unlocks();
    if (!U.modes && choice.mode !== 'story') choice.mode = 'story';
    // Vor dem Ende der Story gibt es nur sie: keine Auswahl, keine Schlösser
    $('modeBox').hidden = !U.modes;
    $('lead').hidden = Meta.s.story > 0 || Meta.s.storyDone;
    $('modeChoice').innerHTML = Object.entries(MODES_UI).map(([id, m]) => `
      <button class="choice ${choice.mode === id ? 'on' : ''}" data-mode="${id}" aria-pressed="${choice.mode === id}">
        <div class="mi" aria-hidden="true">${m.icon}</div><b>${soft(m.name)}</b></button>`).join('');
    $('modeDesc').textContent = MODES_UI[choice.mode].desc;
    // Story-Kapitel
    const story = choice.mode === 'story';
    $('storyBox').hidden = !story;
    if (story) {
      // Nur offene Kapitel zeigen. Das erste braucht keine Auswahl.
      const open = Meta.s.storyDone ? CHAPTERS.length : nextChapter() + 1, left = CHAPTERS.length - open;
      $('chapters').hidden = $('chapHead').hidden = open < 2;
      $('later').hidden = Meta.s.storyDone;
      $('later').textContent = (left > 1 ? t('Danach warten noch {n} Kapitel.', { n: left }) + ' ' : left ? t('Danach wartet noch 1 Kapitel.') + ' ' : '') + t('Nach der Story öffnen sich Feldzug, Tagesherausforderung und Endlose Belagerung.');
      $('chapters').innerHTML = CHAPTERS.slice(0, open).map((c, i) => {
        const done = i < Meta.s.story || Meta.s.storyDone;
        return `<button class="chap ${chapterSel === i ? 'on' : ''} ${done ? 'done' : ''}" data-chap="${i}" aria-pressed="${chapterSel === i}">
          <span class="cn">${done ? '✓' : i + 1}</span><span><b>${soft(c.title)}</b><small>${c.sub}</small></span></button>`;
      }).join('');
      const c = CHAPTERS[chapterSel];
      $('chapIntro').innerHTML = `<h3>${t('Kapitel {n}: {title}', { n: chapterSel + 1, title: c.title })}</h3><p>${c.intro}</p>${c.prep ? `<p class="prep">${c.prep === 'packs' ? t('Vorbereitung: Öffne in der <b>Kriegskammer</b> deine Booster und prüfe dein Deck.') : t('Vorbereitung: Schau in der <b>Kriegskammer</b> in die Schmiede und stell dein Deck zusammen.')}</p>` : ''}`;
      $('skipStory').hidden = Meta.s.storyDone;
    }
    const won = progress();
    // Meisterstufen erscheinen erst, wenn die vorige Stufe besiegt ist
    $('diffChoice').innerHTML = DIFF_ORDER.filter((id, i) => !DIFFS[id].master || i <= won + 1).map((id, i) => `
      <button class="chip ${choice.diff === id ? 'on' : ''}${DIFFS[id].master ? ' master' : ''}" data-diff="${id}" aria-pressed="${choice.diff === id}"><b>${DIFFS[id].name}</b>${i <= won ? `<span class="won">${t('besiegt')}</span>` : ''}</button>`).join('');
    $('diffDesc').textContent = DIFFS[choice.diff].desc;
    const rec = records();
    $('mapChoice').innerHTML = Object.entries(MAPS).map(([id, m]) => `
      <button class="choice ${choice.map === id ? 'on' : ''}" data-map="${id}" aria-pressed="${choice.map === id}">
        ${mapIcon(m.rows, m.lanes)}<b>${m.name}</b></button>`).join('');
    $('mapDesc').textContent = MAPS[choice.map].desc + (choice.mode === 'endless' ? ' ' + t('Rekord: {r}', { r: rec[choice.map] ? t('Welle {n}', { n: rec[choice.map] }) : '–' }) : '');
    $('kingChoice').innerHTML = Object.entries(KINGS).map(([id, k]) => `
      <button class="choice ${choice.king === id ? 'on' : ''}" data-king="${id}" aria-pressed="${choice.king === id}">
        <div class="kp">${img('k_' + id)}</div><b>${k.name}</b></button>`).join('');
    $('kingDesc').innerHTML = `<b>${KINGS[choice.king].special}:</b> ${choice.mode === 'endless' ? KING_DEF[choice.king] : KINGS[choice.king].desc}`;
    const daily = choice.mode === 'daily';
    $('dailyBox').hidden = !daily;
    if (daily) renderDaily();
    $('diffBox').hidden = choice.mode !== 'duel';
    $('mapHead').hidden = $('mapChoice').hidden = $('mapDesc').hidden = story || daily;
    $('kingBox').hidden = (story && chapterSel < 4) || daily;
    $('startBtn').textContent = story ? t('Kapitel {n} spielen', { n: chapterSel + 1 }) : daily ? t('Herausforderung annehmen') : choice.mode === 'endless' ? t('Belagerung beginnen') : t('In die Schlacht');
    $('goldStart').textContent = num(Meta.s.gold);
    $('collBtn').hidden = story && Meta.s.story < 5 && !Meta.s.storyDone;
    $('packBtn').hidden = !U.booster;
    renderResume();
  }
  // ---------- Unterbrochene Partie (js/resume.js) ----------
  function gameName(g) {
    const where = g.story !== null ? t('Kapitel {n}: {title}', { n: g.story + 1, title: CHAPTERS[g.story].title }) : g.daily ? MODES_UI.daily.name : `${MODES_UI[g.mode].name}, ${MAPS[g.mapId].name}`;
    return `${where} · ${g.mode === 'endless' ? t('Welle {n}', { n: Math.max(1, g.waveNo) }) : t('Runde {n}', { n: g.round })}`;
  }
  function renderResume() {
    const s = Resume.loadGame();
    $('resumeInfo').hidden = $('resumeBtn').hidden = !s;
    $('startBtn').classList.toggle('primary', !s);
    if (s) $('resumeInfo').textContent = gameName(s.G);
  }
  $('resumeBtn').onclick = () => { const s = Resume.loadGame(); if (s) start(s.G, s.coach); else renderResume(); };
  // ---------- Tagesherausforderung (js/daily.js) ----------
  function renderDaily() {
    const c = Daily.challenge(), d = Meta.s.daily, best = d?.best?.[c.date], tries = d?.tries?.[c.date] || 0, streak = Daily.streakNow(Meta.s, c.date);
    const counts = {};
    for (const id of c.deck) counts[id] = (counts[id] || 0) + 1;
    const order = { monster: 0, spell: 1, tower: 2 };
    const deck = Object.keys(counts).sort((a, b) => order[CARDS[a].type] - order[CARDS[b].type] || CARDS[a].cost - CARDS[b].cost)
      .map(id => `<li class="s${starOf(id)}">${counts[id]}× ${esc(CARDS[id].name)}${starOf(id) > 1 ? ' ★★' : ''}</li>`).join('');
    const done = d?.last === c.date;
    $('dailyIntro').innerHTML = `<h3>${t('Herausforderung vom {date}', { date: new Date(c.date + 'T12:00:00').toLocaleDateString(LANG, { weekday: 'long', day: 'numeric', month: 'long' }) })}</h3>
      <p><b>${esc(c.rule.name)}:</b> ${esc(c.rule.desc)}</p>
      <p>${t('{map} · {king} gegen {foe} · Stufe {diff}', { map: MAPS[c.map].name, king: KINGS[c.king].name, foe: KINGS[c.eKing].name, diff: DIFFS[c.diff].name })}</p>
      <p>${t('Dein Deck heute (deine Sammlung zählt nicht):')}</p><ul class="dailydeck">${deck}</ul>
      <p class="dailystat">${done && best ? t('Heute geschafft! Bestwert: Sieg in {n} Runden mit {hp} Leben.', { n: esc(best.rounds), hp: esc(best.hp) }) : t('Erster Sieg heute: {gold} Gold.', { gold: Daily.DAILY.gold + Daily.DAILY.streakGold * Math.min(Daily.DAILY.streakMax, streak) })}
        ${streak > 1 ? ' · ' + t('Serie: {n} Tage', { n: streak }) : ''}${tries ? ' · ' + t('Versuche heute: {n}', { n: tries }) : ''}</p>`;
  }
  function dailyGame() {
    const c = Daily.challenge();
    return Game.newGame(c.map, c.king, Daily.gameOpts(c, DIFFS[c.diff].kingHp));
  }
  const KING_DEF = { aldric: t('Im Endlosmodus: Türme machen eine Welle lang 50 % mehr Schaden.'), mira: t('Im Endlosmodus: Die nächste Welle verliert 35 % Leben.'), vorn: t('Im Endlosmodus: 3 Skelette verstärken deine Garnison.'), ysolde: t('Im Endlosmodus: Burg +6 Leben, Türme feuern eine Welle lang 25 % schneller.') };
  $('modeChoice').addEventListener('click', e => {
    const b = e.target.closest('[data-mode]'); if (!b) return;
    choice.mode = b.dataset.mode; renderChoices();
  });
  $('chapters').addEventListener('click', e => { const b = e.target.closest('[data-chap]'); if (b) { chapterSel = +b.dataset.chap; renderChoices(); } });
  $('skipStory').onclick = () => {
    if (!confirm(t('Story überspringen? Alle Funktionen werden sofort freigeschaltet.'))) return;
    Meta.sync(); Meta.s.storyDone = true; Meta.s.story = CHAPTERS.length; Meta.save(); choice.mode = 'duel'; renderChoices(); toast(t('Alles freigeschaltet.'));
  };
  $('diffChoice').addEventListener('click', e => { const b = e.target.closest('[data-diff]'); if (b) { choice.diff = b.dataset.diff; renderChoices(); } });
  $('mapChoice').addEventListener('click', e => { const b = e.target.closest('[data-map]'); if (b) { choice.map = b.dataset.map; renderChoices(); scene.build({ mapId: choice.map, slots: [], fx: [] }); } });
  $('kingChoice').addEventListener('click', e => { const b = e.target.closest('[data-king]'); if (b) { choice.king = b.dataset.king; renderChoices(); } });
  function storyGame(i) {
    const o = CHAPTERS[i].opts(Meta);
    return Game.newGame(o.map, i < 4 ? 'aldric' : choice.king, { ...o, story: i, eKing: 'vorn' });
  }
  function newFromChoice() {
    if (choice.mode === 'story') return storyGame(chapterSel);
    if (choice.mode === 'daily') return dailyGame();
    const U = Meta.unlocks();
    return Game.newGame(choice.map, choice.king, { mode: choice.mode, diff: choice.diff, deck: Meta.playDeck(), maxLevel: U.maxLevel, stackMax: U.stackMax });
  }
  $('startBtn').onclick = () => {
    const err = choice.mode !== 'daily' && (choice.mode !== 'story' || CHAPTERS[chapterSel].prep) && Meta.deckError();
    if (err) { toast(err + ' ' + t('Stell es in der Sammlung fertig.')); sound.play('deny'); openColl('deck'); return; }
    if (Resume.loadGame() && !confirm(t('Neue Partie beginnen? Deine unterbrochene Partie geht dabei verloren.'))) return;
    start(newFromChoice());
  };
  $('againBtn').onclick = () => { $('over').classList.add('hidden'); $('start').classList.remove('hidden'); G = null; coachStop(); sound.setBattle(false); renderChoices(); };
  $('retryBtn').onclick = () => {
    if (G.story !== null) return start(storyGame(G.story));
    if (G.daily) return start(dailyGame());
    const U = Meta.unlocks();
    start(Game.newGame(G.mapId, G.players.p.king, { mode: G.mode, diff: G.diff, deck: Meta.playDeck(), maxLevel: U.maxLevel, stackMax: U.stackMax }));
  };
  $('nextBtn').onclick = () => {
    if (G.story !== null) {
      const i = G.story + 1;
      if (i >= CHAPTERS.length) return $('againBtn').click();
      chapterSel = i;
      if (CHAPTERS[i].prep) { $('againBtn').click(); return; }
      return start(storyGame(i));
    }
    const i = DIFF_ORDER.indexOf(G.diff) + 1, maps = Object.keys(MAPS);
    choice.diff = DIFF_ORDER[Math.min(i, DIFF_ORDER.length - 1)];
    choice.map = maps[(maps.indexOf(G.mapId) + 1) % maps.length];
    start(Game.newGame(choice.map, G.players.p.king, { mode: 'duel', diff: choice.diff, deck: Meta.playDeck() }));
  };
  const showRules = () => { $('leaveBtn').hidden = !G || G.phase === 'over' || !$('start').classList.contains('hidden'); $('rules').classList.remove('hidden'); };
  $('rulesBtn').onclick = $('helpBtn').onclick = showRules;
  // Partie ohne Belohnung verlassen und zurück zum Startbildschirm
  $('leaveBtn').onclick = () => { $('rules').classList.add('hidden'); $('log').classList.remove('on'); G = null; sel = null; coachStop(); sound.setBattle(false); Resume.clearGame(); $('start').classList.remove('hidden'); renderChoices(); };
  setSituation(() => {
    const where = !G ? 'Menü' : G.phase === 'wave' ? 'Welle' : G.phase === 'over' ? 'Ende' : 'Zug';
    return `${where}, Leinwand ${scene.canvas.width}×${scene.canvas.height}, Grafik ${quality}${autoQ.fixed ? ' (selbst gewählt)' : ''}, laufende Effekte ${document.getAnimations().filter(a => a.playState === 'running').length}`;
  });
  // ---------- Diagnose nach TrueGames-Standard (js/diag.js): einschalten, Band, Datei ----------
  const diagJson = () => JSON.stringify(diag.exportRequest(), null, 1);
  function diagRender() {
    const on = diag.active;
    $('diagBand').hidden = !on; document.body.classList.toggle('diagon', on);
    if (on) $('diagBandText').textContent = t('Diagnose aktiv · {run}', { run: diag.run });
    if ($('diag').classList.contains('hidden')) return;
    $('diagPrivacy').textContent = ONLINE ? t('Diagnose (freiwillig, standardmäßig aus): Wenn du sie einschaltest, speichert das Spiel technische Einträge in diesem Browser, zum Beispiel Fehlermeldungen, Ladezeiten und die Bildrate. Solange sie läuft, sendet es diese Einträge an den Diagnosedienst von TrueGames bei Cloudflare. Gespeichert sind nur eine zufällige Lauf-ID, die Version, der Browsertyp, Gerät und Grafikchip und die technischen Einträge. Keine IP-Adresse, keine Namen, keine Eingaben, kein Spielstand. Cloudflare löscht die Einträge nach höchstens 7 Tagen. Nach 24 Stunden schaltet sich die Diagnose selbst aus. „Beenden“ schaltet sie aus und löscht die Einträge in diesem Browser.') : t('Diagnose (freiwillig, standardmäßig aus): Wenn du sie einschaltest, speichert das Spiel technische Einträge in diesem Browser, zum Beispiel Fehlermeldungen, Ladezeiten und die Bildrate. Stack & Siege sendet diese Einträge an keinen Server. Sie verlassen das Gerät nur, wenn du die Datei selbst speicherst und teilst. In der TrueGames-App gehen sie an das Diagnoseprotokoll der App. Gespeichert sind nur eine zufällige Lauf-ID, die Version, der Browsertyp, Gerät und Grafikchip und die technischen Einträge. Keine Namen, keine Eingaben, kein Spielstand. Nach 24 Stunden schaltet sich die Diagnose selbst aus. „Beenden“ schaltet sie aus und löscht die Einträge in diesem Browser.');
    $('diagState').textContent = on ? t('Aktiv · Lauf-ID {run} · {n} Einträge', { run: diag.run, n: diag.count }) : t('Die Diagnose ist aus.');
    $('diagToggle').textContent = on ? t('Beenden') : t('Diagnose einschalten');
    $('diagToggle').classList.toggle('primary', !on);
    for (const id of ['diagSave', 'diagCopy']) $(id).hidden = !on;
    $('diagShare').hidden = !on || !navigator.share;
    $('diagText').textContent = summary();
  }
  diag.on(diagRender);
  const diagStart = () => {
    if (diag.active) return;
    startDiag();
    diag.log('INFO', 'gfx.quality', `Grafik ${quality}, Pixeldichte ${scene.ratio}${scene.floatRT ? '' : ', 8-Bit-Rückfall ohne Bloom'}`);
  };
  // Ergebnis von saveFile() aus dem Kern: Erfolg nur melden, wenn die Datei wirklich ankam
  function fileToast(how, failed = t('Die Datei wurde nicht gespeichert. Versuche es noch einmal.')) {
    if (['saved', 'shared', 'download'].includes(how)) toast(t('Datei gespeichert'));
    else if (how === 'app' || how === 'sent') toast(t('An die TrueGames-App übergeben'));
    else if (how === 'cancelled') toast(t('Speichern abgebrochen'));
    else if (how) toast(failed);
  }
  const diagSaveFile = async () => fileToast(await exportDiag());
  const diagStop = () => { diag.stop(); toast(t('Diagnose beendet')); };
  $('diagBtn').onclick = () => { $('rules').classList.add('hidden'); $('diag').classList.remove('hidden'); diagRender(); };
  $('diagClose').onclick = () => $('diag').classList.add('hidden');
  $('diagToggle').onclick = () => { if (diag.active) diagStop(); else { diagStart(); toast(t('Diagnose eingeschaltet')); } diagRender(); };
  $('diagSave').onclick = $('diagBandSave').onclick = diagSaveFile;
  $('diagBandStop').onclick = diagStop;
  $('diagShare').onclick = async () => {
    try { await navigator.share({ title: 'Stack & Siege – Diagnose ' + diag.run, text: diagJson() }); } catch { /* abgebrochen */ }
  };
  $('diagCopy').onclick = async () => {
    try { await navigator.clipboard.writeText(diagJson()); toast(t('Einträge kopiert')); }
    catch { toast(t('Kopieren nicht möglich. Speichere die Datei.')); }
  };
  // ?diag=1 in der Adresse: einmal nachfragen
  if (/[?&]diag=1\b/.test(location.search) && !diag.active && confirm(t('Diagnose einschalten? Das Spiel speichert dann technische Einträge auf diesem Gerät.'))) diagStart();
  diagRender();

  // Im Hintergrund (Tab gewechselt, App pausiert): Ton anhalten
  const pauseAudio = hidden => { try { if (sound.ctx) hidden ? sound.ctx.suspend() : sound.ctx.resume(); } catch { /* egal */ } };
  document.addEventListener('visibilitychange', () => { pauseAudio(document.hidden); if (document.hidden) Resume.saveGame(G, coachI); });
  addEventListener('pagehide', () => Resume.saveGame(G, coachI));
  // ---------- Zurück-Taste (truegames-core, Kapitel 8.12): Fenster und Schlacht liegen als Stapel über dem Startbildschirm ----------
  // In der Schlacht öffnet „Zurück“ die Regeln mit „Partie verlassen“. Erst das nächste „Zurück“ verlässt das Spiel.
  const nav = createNavigation({ home: '', links: null });
  const isOpen = id => !$(id).classList.contains('hidden');
  let asked = false;
  const watchBattle = nav.watch($('start'), { isOpen: () => !!G && !isOpen('start') && !isOpen('over') && !asked, onBack: () => { if (sel || peek) return deselect(); asked = true; showRules(); } });
  nav.watch($('over'), { isOpen: () => isOpen('over'), onBack: () => $('againBtn').click() });
  nav.watch($('coll'), { onBack: () => $('collClose').click() });
  nav.watch($('cardInfo'), { onBack: closeInfo });
  nav.watch($('rules'), { isOpen: () => isOpen('rules') && !asked, onBack: () => $('rules').classList.add('hidden') });
  nav.watch($('diag'), { onBack: () => $('diag').classList.add('hidden') });
  nav.watch($('more'), { isOpen: () => $('more').classList.contains('on'), onBack: () => openMore(false) });
  nav.watch($('log'), { isOpen: () => $('log').classList.contains('on'), onBack: () => $('log').classList.remove('on') });
  new MutationObserver(() => { if (!isOpen('rules')) asked = false; watchBattle(); }).observe($('rules'), { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(watchBattle).observe($('over'), { attributes: true, attributeFilter: ['class'] });
  $('rulesClose').onclick = () => $('rules').classList.add('hidden');
  $('logBtn').onclick = () => $('log').classList.toggle('on');

  // Banner beim Spezialangriff eines Königs
  let royalT = 0;
  function royalBanner(e) {
    const k = KINGS[e.king]; if (!k) return;
    const b = $('royalBanner');
    b.querySelector('.rb-port').innerHTML = img('k_' + e.king);
    b.querySelector('.rb-name').textContent = k.special + '!';
    b.querySelector('.rb-special').textContent = k.name;
    b.classList.toggle('e', e.pid === 'e');
    b.hidden = true; void b.offsetWidth; b.hidden = false;
    clearTimeout(royalT); royalT = setTimeout(() => { b.hidden = true; }, 2300);
  }

  function start(g, coachAt = 0) {
    G = g; sel = peek = tow = null; undoStack = []; paused = false; frameKey = ''; lastLog = G.log.length; lastKey = ''; knownHand = new Set();
    diag.log('INFO', 'game.start', `${G.mode} ${G.mapId}${G.mode === 'duel' ? ' ' + G.diff : ''}${G.story !== null ? ' Kapitel ' + (G.story + 1) : ''}${G.daily ? ' Tagesherausforderung' : ''}`);
    if (G.phase === 'over') G.shownOver = false;
    scene.build(G);
    document.body.classList.remove('nogame');
    scene.resetView();
    $('start').classList.add('hidden');
    $('over').classList.add('hidden');
    dirty = true;
    sound.play('turn');
    if (G.story !== null && CHAPTERS[G.story]) coachStart(CHAPTERS[G.story].coach, coachAt); else coachStop();
  }

  // ---------- Karten ----------
  const typeName = { monster: t('Monster'), spell: t('Zauber'), tower: t('Turm'), king: t('König') };
  const tStats = id => Game.towerStats(baseOf(id), 1, starOf(id));
  const stackMax = () => (G ? G.stackMax : RULES.stackMax);
  const starsHtml = id => { const n = starOf(id); return canStar(id) ? `<div class="stars s${n}" aria-label="${t('{n} Sterne', { n })}">${'★'.repeat(n)}</div>` : ''; };
  function badges(id) {
    const d = CARDS[id];
    if (d.type === 'monster') return `<span class="badge atk">${GLYPH.atk}${d.atk}${d.count ? '×' + d.count : ''}</span><span class="badge hp">${GLYPH.hp}${d.hp}</span>`;
    if (d.type === 'tower') { const t = tStats(id); return `<span class="badge atk">${GLYPH.atk}${t.dmg}</span><span class="badge rng">${GLYPH.rng}${num(+t.range.toFixed(2))}</span>`; }
    return '';
  }
  function cardText(id) {
    const d = CARDS[id], extra = [];
    if (d.type === 'monster') { if (d.armor) extra.push(t('Rüstung {n}', { n: d.armor })); if (d.fly) extra.push(t('Fliegend')); if (d.heal) extra.push(t('Heilt {n}/s', { n: d.heal })); if (d.dodge) extra.push(t('Ausweichen {n} %', { n: Math.round(d.dodge * 100) })); }
    if (d.type === 'tower') extra.push(t('{n} Schuss/s', { n: num(+tStats(id).rate.toFixed(2)) }));
    return `${extra.length ? `<b>${extra.join(' · ')}</b><br>` : ''}${esc(d.desc)}`;
  }
  // Große Ansicht: Bild, Werte und Text. In der Endlosen Belagerung wirken Zauber und Königskarte anders.
  function bigCard(id, mode) {
    const d = CARDS[id], st = starOf(id), facts = [];
    if (d.type === 'monster') facts.push([GLYPH.atk, t('Angriff'), d.atk + (d.count ? ' ×' + d.count : '')], [GLYPH.hp, t('Leben'), d.hp + (d.count ? ' ×' + d.count : '')]);
    if (d.type === 'tower') { const s = tStats(id); facts.push([GLYPH.atk, t('Schaden'), num(s.dmg)], [GLYPH.rng, t('Reichweite'), num(s.range)]); }
    const rate = d.type === 'tower' ? ' · ' + t('{n} Schuss/s', { n: num(+tStats(id).rate.toFixed(2)) }) : '';
    const king = G?.players.p.king, lines = [];
    if (id === 'king' && king) lines.push(mode === 'endless' ? KING_DEF[king] : `${esc(d.desc)} <b>${KINGS[king].special}:</b> ${KINGS[king].desc}`);
    else if (mode === 'endless' && d.defend) lines.push(esc(d.defend));
    else { lines.push(rate ? esc(d.desc) : cardText(id)); if (d.defend && mode !== 'duel') lines.push(`<b>${t('Endlose Belagerung')}:</b> ${esc(d.defend)}`); }
    return `<div class="bc ${d.type} r-${STAR_KEY[st - 1]}"><div class="bcart">${img(id)}</div><div class="bcmain">
      <h3>${esc(d.name)}</h3><p class="bcmeta"><span class="bccost">${t('{n} Glut', { n: d.cost })}</span> · ${typeName[d.type]}${rate}${st > 1 ? ` · <span class="bcstars">${'★'.repeat(st)}</span>` : ''}</p>
      ${facts.length ? `<p class="bcfacts">${facts.map(([g, k, v]) => `<span>${g}${k} <b>${v}</b></span>`).join('')}</p>` : ''}</div>
      <div class="bctext">${lines.map(l => `<p>${l}</p>`).join('')}</div></div>`;
  }
  function cardHtml(c, P, i, n) {
    const d = CARDS[c.id];
    const off = d.cost > P.energy || (d.type !== 'tower' && (P.charged || P.stack.length >= stackMax()));
    const mid = (n - 1) / 2, k = i - mid;
    const st = starOf(c.id);
    return `<div class="card ${d.type} ${st > 1 ? 'starred' : ''} r-${STAR_KEY[st - 1]} ${sel === c.uid ? 'sel' : ''} ${off ? 'off' : ''}" style="--rot:${k * 4}deg;--lift:${Math.abs(k) * Math.abs(k) * 2.5}px" data-uid="${c.uid}" tabindex="0" role="button" aria-label="${esc(d.name)}${st > 1 ? ', ' + t('{n} Sterne', { n: st }) : ''}, ${t('Kosten {n}', { n: d.cost })}: ${esc(d.desc)}">
      <div class="cost">${d.cost}</div><div class="art">${img(c.id)}</div>${starsHtml(c.id)}
      <div class="nm ${d.name.length > 13 ? 'long' : ''}">${soft(esc(d.name))}</div><div class="tx">${cardText(c.id)}</div><div class="tp">${typeName[d.type]}</div>${badges(c.id)}</div>`;
  }
  function stackHtml(P) {
    return Array.from({ length: stackMax() }, (_, i) => {
      const c = P.stack[i];
      if (!c) return `<div class="sock"></div>`;
      const d = CARDS[c.id];
      return `<div class="sock f ${d.type} r-${STAR_KEY[starOf(c.id) - 1]}" data-id="${c.id}" role="button" tabindex="0" title="${esc(d.name)}${starOf(c.id) > 1 ? ' ' + '★'.repeat(starOf(c.id)) : ''}${d.type === 'monster' ? ' – ' + t('Verteidigung {n}', { n: c.hp }) : ''}">${img(c.id)}${d.type === 'monster' ? `<span class="h">${c.hp}</span>` : ''}</div>`;
    }).join('');
  }
  function kingHtml(P, pid) {
    const k = KINGS[P.king];
    const pips = G && G.mode === 'endless' ? 9 : RULES.energyCap; // mehr Glut gibt es nur durch Abriss
    const en = Array.from({ length: pips }, (_, i) => `<i class="${i < P.energy ? 'on' : ''}"></i>`).join('');
    return `<div class="portrait">${img('k_' + P.king)}</div><div class="info">
      <div class="name">${k.name}</div><div class="vial"><i style="width:${Math.min(100, P.hp / (G.maxHp?.[pid] || RULES.kingHp) * 100)}%"></i></div>
      <div class="meta"><span><b>${P.hp}</b> / ${G.maxHp?.[pid] || RULES.kingHp}</span>${pid === 'p' ? `<span class="embers" title="${t('Glut {n}', { n: P.energy })}">${en}${P.energy > pips ? `<b>+${P.energy - pips}</b>` : ''}</span>` : `<span>${t('Hand')} <b>${P.hand.length}</b></span>`}<span>${t('Deck')} <b>${P.deck.length}</b></span></div></div>`;
  }

  function waveHtml() {
    const NW = G.nextWave, n = G.phase === 'wave' ? G.waveNo : G.waveNo + 1;
    const cnt = NW ? NW.kinds.reduce((a, k) => a + (CARDS[k].count || 1), 0) + (NW.boss ? 1 : 0) : 0;
    const rec = records()[G.mapId];
    return `<div class="num">${n}</div><div><div class="lbl">${G.phase === 'wave' ? t('Welle läuft') : t('Nächste Welle')}</div>
      <div class="meta"><span>${t('<b>{n}</b> Monster', { n: cnt })}</span><span>${t('Leben')} <b>×${NW ? NW.hpMul.toFixed(2) : '1'}</b></span>${rec ? `<span>${t('Rekord')} <b>${esc(rec)}</b></span>` : ''}</div></div>`;
  }
  function nextWaveHtml() {
    const NW = G.nextWave; if (!NW) return '';
    const groups = {};
    for (const k of NW.kinds) groups[k] = (groups[k] || 0) + (CARDS[k].count || 1);
    const items = Object.entries(groups).map(([k, n]) => `<div class="sock f monster" data-id="${k}" role="button" tabindex="0" title="${esc(CARDS[k].name)}">${img(k)}<span class="cnt">${n}</span></div>`);
    if (NW.boss) items.push(`<div class="sock f monster boss" data-id="troll" role="button" tabindex="0" title="${t('Kriegsherr der Horde')}">${img('troll')}<span class="cnt">${t('Boss')}</span></div>`);
    return items.join('');
  }

  function render() {
    if (!G) return;
    const p = G.players.p, e = G.players.e;
    const key = JSON.stringify([G.turn, G.phase, G.round, G.waveNo, G.speed, sel, peek, tow, paused, undoStack.length, G.log.length, Object.keys(PORT).length, G.wave && [G.wave.attacker, G.wave.full],
      [p, e].map(P => [P.hp, P.energy, P.charged, P.deck.length, P.hand.map(c => c.uid), P.stack.map(c => c.id + c.hp)])]);
    dirty = false;
    if (key === lastKey) return;
    lastKey = key;
    // Nach jeder Aktion sichern, während einer Welle nur ihren Start
    if (G.phase === 'play' || savedPhase !== G.phase) Resume.saveGame(G, coachI);
    savedPhase = G.phase;
    const endless = G.mode === 'endless';
    $('eKing').className = endless ? 'wavebox' : 'kingbox e';
    $('eKing').innerHTML = endless ? waveHtml() : kingHtml(e, 'e');
    document.querySelector('#top .stacklabel').textContent = endless ? t('Nächste Welle') : t('Feindlicher Stack');
    $('release').hidden = endless;
    $('end').textContent = endless ? t('Welle rufen') : t('Zug beenden');
    $('pKing').innerHTML = kingHtml(p, 'p');
    $('eStack').innerHTML = endless ? nextWaveHtml() : stackHtml(e); $('eStack').classList.toggle('charged', e.charged);
    $('pStack').innerHTML = stackHtml(p); $('pStack').classList.toggle('charged', p.charged);
    if (endless) $('pStackInfo').innerHTML = '· ' + t('Garnison {n} / {max} · Zauber wirken beim Wellenstart', { n: p.stack.length, max: stackMax() });
    else $('pStackInfo').innerHTML = p.charged ? `<span class="charged">· ${t('geladen, stürmt nächsten Zug')}</span>` : `· ${p.stack.length} / ${stackMax()}${p.stack.length === stackMax() ? ' · ' + t('Zug beenden lädt ihn') : ''}`;
    const focused = document.activeElement?.closest?.('#hand .card')?.dataset.uid;
    $('hand').style.setProperty('--n', Math.max(5, p.hand.length)); $('hand').classList.toggle('many', innerWidth < 820 && innerHeight > innerWidth && (innerWidth - 38) / Math.max(5, p.hand.length) < 61);   // schmale Karten: Werte ohne Symbole
    $('hand').innerHTML = p.hand.map((c, i) => cardHtml(c, p, i, p.hand.length)).join('');
    for (const el of $('hand').children) { const u = +el.dataset.uid; if (knownHand.size && !knownHand.has(u)) el.classList.add('new'); }
    knownHand = new Set(p.hand.map(c => c.uid));
    if (focused) document.querySelector(`#hand .card[data-uid="${focused}"]`)?.focus({ preventScroll: true });
    renderView();
    const mine = G.turn === 'p' && G.phase === 'play';
    $('end').disabled = !mine;
    $('release').disabled = !mine || !p.stack.length || p.charged || p.stack.length === stackMax();
    // Ein Platz, zwei Knöpfe: im eigenen Zug „Zurücknehmen“, sonst „Pause“
    $('undoBtn').hidden = !mine; $('undoBtn').disabled = !undoStack.length;
    $('pauseBtn').hidden = mine || G.phase === 'over'; $('pauseBtn').innerHTML = paused ? GLYPH.play : GLYPH.pause; $('pauseBtn').setAttribute('aria-pressed', paused);
    $('speed').textContent = `${G.speed}×`;
    const b = $('banner');
    b.className = '';
    if (paused) b.textContent = t('Pause');
    else if (endless) b.textContent = G.phase === 'wave' ? t('Welle {n}', { n: G.waveNo }) + (G.wave.full ? ' · ' + t('Kriegsherr!') : '') : G.phase === 'over' ? '' : selTower() ? t('Wähle einen leuchtenden Sockel') : t('Bauphase · Welle {n} naht', { n: G.waveNo + 1 });
    else if (G.phase === 'wave') b.textContent = G.wave.attacker === 'p' ? (G.wave.full ? t('Deine volle Welle stürmt!') : t('Deine Welle marschiert')) : (G.wave.full ? t('Volle Feindwelle!') : t('Feindwelle!'));
    else if (G.phase === 'over') b.textContent = '';
    else if (G.turn === 'e') b.textContent = t('Der Feind plant …');
    else if (e.charged) { b.textContent = t('Feindlicher Stack geladen – wappne dich!'); b.className = 'warn'; }
    else b.textContent = selTower() ? t('Wähle einen leuchtenden Sockel') : t('Runde {n} · Dein Zug', { n: G.round }) + (Game.surge(G) ? ' · ' + t('Ansturm +{n} %', { n: Math.round(Game.surge(G) * 100) }) : '');
    b.style.display = b.textContent ? '' : 'none';
    $('log').innerHTML = `<h3>${t('Chronik')}</h3>` + G.log.map(l => `<p class="${l.kind}">${esc(l.msg)}</p>`).join('');
    $('log').scrollTop = 1e6;
    // Ändern sich die Leisten, rückt die Kamera nach
    const fr = scene.freeRect(), fk = [fr.l, fr.t, fr.r, fr.b].map(v => Math.round(v / 6)).join();
    if (fk !== frameKey) { frameKey = fk; document.documentElement.style.setProperty('--field', fr.t + 'px'); scene.frame(); }
  }

  let frameKey = '';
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
  const snapshot = () => ({ G: JSON.stringify({ ...G, fx: [] }), coach: coachI });
  function playFromHand(uid, slotId, quiet) {
    const el = document.querySelector(`#hand .card[data-uid="${uid}"]`);
    const P = G.players.p, idx = P.stack.length;
    const before = snapshot();
    const err = Game.playCard(G, 'p', uid, slotId);
    if (!err) undoStack.push(before);
    if (!err && el && !quiet) {
      if (slotId) fly(el, { ...scene.slotScreen(slotId), scale: 0.25 });
      else { const sock = $('pStack').children[Math.min(idx, stackMax() - 1)]; if (sock) fly(el, { ...center(sock), scale: 0.4 }); }
    }
    return err;
  }
  // Karte zurücknehmen: Eine gespielte Karte deckt nichts Neues auf. Darum geht es bis zum Zugende oder Auslösen.
  function undo() {
    if (!G || G.turn !== 'p' || G.phase !== 'play' || !undoStack.length) return;
    const last = undoStack.pop(), speed = G.speed;
    G = JSON.parse(last.G); G.speed = speed;
    lastLog = G.log.length; deselect(); sound.play('card', { type: 'tower' });
    if (coachI >= 0 && last.coach >= 0) { coachI = last.coach; coachShow(); }
  }
  function togglePause() { if (G && G.phase !== 'over' && !(G.turn === 'p' && G.phase === 'play')) { paused = !paused; dirty = true; } }
  $('undoBtn').innerHTML = GLYPH.undo;
  $('undoBtn').onclick = undo;
  $('pauseBtn').onclick = togglePause;
  let slowT = 0;
  let revealT = 0;
  function revealEnemy(id) {
    const d = CARDS[id], el = $('reveal');
    el.innerHTML = `<span class="who">${t('Der Feind spielt')}</span>` + cardHtml({ uid: 0, id }, { energy: 99, stack: [], charged: false }, 0, 1).replace('class="card', 'class="card big');
    document.body.classList.add('revealing');
    clearTimeout(revealT); revealT = setTimeout(() => { el.innerHTML = ''; document.body.classList.remove('revealing'); }, 1700);
    sound.play('card', { type: d.type });
  }

  // ---------- Coach (Hinweise im Story-Modus) ----------
  const towersOf = pid => G.slots.filter(s => s.side === pid && s.tower).length;
  const selId = () => G.players.p.hand.find(c => c.uid === sel)?.id;
  const H = { get G() { return G; }, selId: () => baseOf(selId()), towers: () => towersOf('p'), stack: () => G.players.p.stack.length };
  let coachI = -1, coachEl = null, TUT = [];
  function coachShow() {
    if (coachEl) coachEl.classList.remove('coach-target');
    const st = TUT[coachI];
    if (!st) return coachStop();
    $('coach').hidden = false;
    $('coachText').innerHTML = st.text;
    $('coachNext').hidden = !st.next;
    $('coachNext').textContent = coachI === TUT.length - 1 ? t('Los geht’s') : t('Weiter');
    coachEl = st.target ? document.querySelector(st.target) : null;
    if (coachEl) coachEl.classList.add('coach-target');
  }
  function coachStart(steps, at = 0) { TUT = steps || []; coachI = at; coachShow(); }
  function coachStop() { coachI = -1; $('coach').hidden = true; if (coachEl) coachEl.classList.remove('coach-target'); coachEl = null; }
  function coachTick() {
    const st = TUT[coachI];
    if (!st || st.next || !G) return;
    if (st.until(H)) { coachI++; coachShow(); sound.play('turn'); }
    else if (st.back?.(H)) { coachI--; coachShow(); }
  }
  $('coachNext').onclick = () => { coachI++; if (coachI >= TUT.length) coachStop(); else coachShow(); };
  $('coachSkip').onclick = () => coachStop();

  // ---------- Eingaben ----------
  function deselect() { sel = peek = tow = null; scene.highlight([]); if (G) scene.showRange(G, null); dirty = true; }
  function act(err) { if (err) { toast(err); sound.play('deny'); } else dirty = true; }
  function clickCard(uid) {
    const c = G && G.phase !== 'over' && G.players.p.hand.find(c => c.uid === uid);
    if (!c) return;
    const d = CARDS[c.id];
    // Erster Tipp: Karte groß zeigen. Zweiter Tipp: ausspielen, ein Turm braucht dafür einen Sockel
    if (sel !== uid) { deselect(); sel = uid; sound.play('card', { type: d.type }); return; }
    if (d.type === 'tower') return deselect();
    playSel();
  }
  const selCard = () => G?.players.p.hand.find(c => c.uid === sel);
  const selTower = () => { const c = selCard(); return !!c && CARDS[c.id].type === 'tower' && !whyNot(c); };
  /** Grund, warum die Karte gerade nicht spielbar ist, sonst ''. */
  function whyNot(c) {
    if (CARDS[c.id].type !== 'tower') return Game.canPlay(G, 'p', c.uid);
    const ids = Game.validSlots(G, 'p', c.id);
    return ids.length ? Game.canPlay(G, 'p', c.uid, ids[0]) : t('Kein freier Sockel für diesen Turm.');
  }
  function playSel(slotId, quiet) { const err = playFromHand(sel, slotId, quiet); if (!err) deselect(); act(err); }
  function sell() {
    const before = snapshot(), err = Game.sellTower(G, 'p', tow);
    if (!err) { undoStack.push(before); haptics.play('build'); deselect(); }
    act(err);
  }
  const ownTower = id => (G?.phase === 'play' && G.turn === 'p' && G.slots.find(s => s.id === id && s.side === 'p')?.tower) || null;
  /** Eigener Turm groß, mit den Werten seiner Stufe und dem Knopf zum Abreißen. */
  function towerView(tw) {
    const s = Game.towerStats(tw.kind, tw.level, tw.star || 1), id = starId(tw.kind, tw.star || 1), n = Game.sellValue(tw);
    return `<div class="bc tower r-${STAR_KEY[(tw.star || 1) - 1]}"><div class="bcart">${img(id)}</div><div class="bcmain">
      <h3>${esc(CARDS[id].name)}</h3><p class="bcmeta">${t('Stufe {n} von {max}', { n: tw.level, max: G.maxLevel })} · ${t('{n} Schuss/s', { n: num(+s.rate.toFixed(2)) })}${tw.star > 1 ? ` · <span class="bcstars">${'★'.repeat(tw.star)}</span>` : ''}</p>
      <p class="bcfacts"><span>${GLYPH.atk}${t('Schaden')} <b>${num(s.dmg)}</b></span><span>${GLYPH.rng}${t('Reichweite')} <b>${num(+s.range.toFixed(2))}</b></span></p></div>
      <div class="bctext"><p>${esc(CARDS[id].desc)}</p></div></div><button class="sellbtn" data-view="sell">${t('Abreißen: {n} Glut zurück', { n })}</button>`;
  }
  // Kartenansicht in der Partie: über der feindlichen Hälfte, damit die eigenen Sockel frei bleiben
  function renderView() {
    const c = selCard(), id = c ? c.id : peek, box = $('cardView');
    if (!c) sel = null;
    scene.highlight(selTower() ? Game.validSlots(G, 'p', c.id) : []);
    const tw = ownTower(tow);
    if (tow && !tw) { tow = null; scene.showRange(G, null); }
    box.hidden = !(id || tw) || G.phase === 'over';
    document.body.classList.toggle('viewing', !box.hidden);
    if (box.hidden) { box.innerHTML = ''; return; }
    if (tw) { box.innerHTML = `<button class="icon bcclose" data-view="close" aria-label="${t('Schließen')}">✕</button>${towerView(tw)}`; return; }
    const why = c ? whyNot(c) : '', tower = CARDS[id].type === 'tower';
    box.innerHTML = `<button class="icon bcclose" data-view="close" aria-label="${t('Schließen')}">✕</button>${bigCard(id, G.mode)}
      ${!c ? '' : why ? `<p class="bcwhy">${why}</p>` : tower ? `<p class="bchint">${t('Tippe auf einen leuchtenden Sockel.')}</p>` : `<button class="primary" data-view="play">${t('In den Stack legen')}</button>`}`;
  }
  $('cardView').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (!b) return; if (b.dataset.view === 'play') playSel(); else if (b.dataset.view === 'sell') sell(); else deselect(); });
  for (const id of ['pStack', 'eStack']) {
    const show = e => { const s = e.target.closest('[data-id]'); if (!s || !G) return; const next = peek === s.dataset.id ? null : s.dataset.id; deselect(); peek = next; };
    $(id).addEventListener('click', show);
    $(id).addEventListener('keydown', e => { if (e.key === 'Enter') show(e); });
  }

  // Karte ziehen: nach oben aus der Hand. Seitlich wischen blättert weiter durch die Hand (touch-action: pan-x).
  let drag = null, draggedAt = 0;
  const hand = $('hand');
  const dropDrag = () => { drag?.ghost?.remove(); hand.classList.remove('dragging'); drag = null; dirty = true; };
  hand.addEventListener('dragstart', e => e.preventDefault());
  hand.addEventListener('pointerdown', e => { const el = e.target.closest('.card'); if (el && e.isPrimary && e.button === 0) drag = { uid: +el.dataset.uid, el, x: e.clientX, y: e.clientY, pointer: e.pointerId }; });
  hand.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.ghost) {
      if (dy > -12 || Math.abs(dy) < Math.abs(dx) * 0.7 || !G || G.turn !== 'p' || G.phase !== 'play') return;
      const c = G.players.p.hand.find(c => c.uid === drag.uid); if (!c) { drag = null; return; }
      deselect(); sel = drag.uid;
      const g = drag.ghost = drag.el.cloneNode(true);
      g.className += ' flyer ghost'; g.removeAttribute('tabindex'); g.classList.remove('sel', 'new');
      document.body.appendChild(g);
      hand.setPointerCapture(e.pointerId); hand.classList.add('dragging');
      drag.tower = CARDS[c.id].type === 'tower'; drag.id = c.id; drag.why = whyNot(c);
      if (selTower()) scene.highlight(Game.validSlots(G, 'p', c.id));
    }
    const g = drag.ghost;
    g.style.left = e.clientX - g.offsetWidth / 2 + 'px'; g.style.top = e.clientY - g.offsetHeight - (e.pointerType === 'mouse' ? 0 : 18) + 'px';
    drag.over = e.clientY < $('bottom').getBoundingClientRect().top;
    const slot = drag.tower && drag.over ? scene.pick(e.clientX, e.clientY) : null;
    g.classList.toggle('ready', !drag.why && (drag.tower ? !!slot && Game.validSlots(G, 'p', drag.id).includes(slot) : e.clientY < hand.getBoundingClientRect().top));
    if (drag.tower) scene.showRange(G, slot, drag.id);
  });
  hand.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const d = drag; if (!d.ghost) { drag = null; return; }
    draggedAt = performance.now(); dropDrag(); scene.showRange(G, null);
    if (sel !== d.uid) return;
    if (d.tower) { const slot = d.over && scene.pick(e.clientX, e.clientY); if (slot) playSel(slot, true); }
    else if (e.clientY < hand.getBoundingClientRect().top) playSel(undefined, true);
  });
  hand.addEventListener('pointercancel', () => { if (drag) dropDrag(); });
  $('hand').addEventListener('click', e => { if (performance.now() - draggedAt < 300) return; const el = e.target.closest('.card'); if (el) clickCard(+el.dataset.uid); });
  $('hand').addEventListener('keydown', e => { if (e.key === 'Enter') { const el = e.target.closest('.card'); if (el) { e.preventDefault(); clickCard(+el.dataset.uid); } } });

  let down = null;
  $('c').addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
  $('c').addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || !G) return;
    const id = scene.pick(e.clientX, e.clientY);
    if (id && selTower()) playSel(id);
    else if (ownTower(id) && tow !== id) { deselect(); tow = id; $('tip').style.display = 'none'; scene.showRange(G, id, ownTower(id).kind); }
    else if (sel || peek || tow) deselect();
    else if (e.pointerType !== 'mouse') { towerTip(e); clearTimeout(window.__tipT); window.__tipT = setTimeout(() => { $('tip').style.display = 'none'; scene.showRange(G, null); }, 2500); }
  });
  function towerTip(e) {
    const tip = $('tip');
    const id = G && G.phase !== 'over' ? scene.pick(e.clientX, e.clientY) : null;
    const s = id && G.slots.find(s => s.id === id);
    if (!s || !s.tower) { tip.style.display = 'none'; if (!sel && G) scene.showRange(G, null); return; }
    const star = s.tower.star || 1, st = Game.towerStats(s.tower.kind, s.tower.level, star);
    tip.innerHTML = `<b>${esc(CARDS[starId(s.tower.kind, star)].name)}</b> <span class="tipstars s${star}">${'★'.repeat(star)}</span><span class="lv">${STAR_NAME[star - 1]} · ${t('Stufe {n} von {max}', { n: s.tower.level, max: G.maxLevel })}</span> · ${s.side === 'p' ? t('deiner') : t('feindlich')}
      <dl><dt>${t('Schaden')}</dt><dd>${st.dmg}</dd><dt>${t('Schuss/s')}</dt><dd>${st.rate.toFixed(2)}</dd><dt>${t('Reichweite')}</dt><dd>${st.range.toFixed(2)}</dd><dt>${t('Ziele')}</dt><dd>${st.air ? t('Boden + Luft') : t('nur Boden')}</dd>${st.poison ? `<dt>${t('Gift')}</dt><dd>${st.poison.toFixed(1)}/s</dd>` : ''}</dl>`;
    tip.style.display = 'block';
    tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 16) + 'px';
    tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 12) + 'px';
    scene.showRange(G, id, s.tower.kind);
  }
  $('c').addEventListener('pointerleave', () => { $('tip').style.display = 'none'; });
  $('c').addEventListener('pointermove', e => {
    if (G && !sel && !tow && e.pointerType === 'mouse') towerTip(e);
    if (!G || !selTower()) return;
    const c = G.players.p.hand.find(c => c.uid === sel);
    scene.showRange(G, scene.pick(e.clientX, e.clientY), c && c.id);
  });
  $('end').onclick = () => { deselect(); const err = Game.endTurn(G, 'p'); if (!err) undoStack = []; act(err); };
  $('release').onclick = () => { deselect(); const err = Game.release(G, 'p'); if (!err) undoStack = []; act(err); };
  $('speed').onclick = () => { if (G) { G.speed = G.speed === 1 ? 2 : G.speed === 2 ? 4 : 1; dirty = true; } };
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && isOpen('cardInfo')) return closeInfo();
    if (!G || e.target.closest('input,textarea')) return;
    if (e.key === 'Escape') deselect();
    if ((e.key === 'z' || e.key === 'Z') && !e.repeat) undo();
    if ((e.key === 'p' || e.key === 'P') && !e.repeat) togglePause();
    if (e.key === ' ' && !e.target.closest('button,.card,.sock')) { e.preventDefault(); $('end').click(); }
    if (e.key === 'r' || e.key === 'R') $('release').click();
  });

  // ---------- Sammlung, Deck, Booster, Schmiede ----------
  const FILTERS = { all: t('Alle'), monster: t('Monster|pl'), spell: t('Zauber|pl'), tower: t('Türme'), starred: t('★★ und mehr'), deck: t('Im Deck') };
  let collFilter = 'all', collTab = 'deck';
  const stub = { energy: 99, stack: [], charged: false };
  const SND_RAR = ['common', 'rare', 'epic', 'epic', 'legend'];
  function openColl(tab) {
    const U = Meta.unlocks();
    collTab = !U.booster ? 'deck' : tab || collTab;
    $('coll').classList.remove('hidden');
    renderColl();
  }
  $('collBtn').onclick = () => openColl('deck');
  $('packBtn').onclick = () => openColl('packs');
  $('collClose').onclick = () => { $('coll').classList.add('hidden'); renderChoices(); };
  $('coll').querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { collTab = b.dataset.tab; renderColl(); } });
  $('collFilter').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) { collFilter = b.dataset.f; renderColl(); } });
  $('autoDeck').onclick = () => { Meta.autoFill(true); renderColl(); toast(t('Deck neu zusammengestellt.')); };

  // Zellen: jede Grundkarte (★1, auch wenn nicht im Besitz) plus alle Sternstufen, die man hat oder schon gesehen hat
  function collCells() {
    const ids = [];
    for (const b of BASES) {
      ids.push(b);
      if (canStar(b)) for (let st = 2; st <= MAX_STAR; st++) { const id = starId(b, st); if (Meta.owned(id) || Meta.s.seen[id] || Meta.owned(starId(b, st - 1)) >= FUSE) ids.push(id); }
    }
    return ids;
  }
  function renderColl() {
    const U = Meta.unlocks();
    $('coll').querySelector('[data-tab=packs]').hidden = !U.booster;
    for (const b of $('coll').querySelectorAll('[data-tab]')) { const on = b.dataset.tab === collTab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }
    $('tabDeck').hidden = collTab !== 'deck'; $('tabPacks').hidden = collTab !== 'packs'; $('tabAch').hidden = collTab !== 'ach'; $('tabSave').hidden = collTab !== 'save';
    $('goldN').textContent = num(Meta.s.gold);
    if (collTab === 'packs') return renderPacks();
    if (collTab === 'ach') return renderAch();
    if (collTab === 'save') return renderSave();
    const dc = Meta.deckCounts(), deck = Meta.s.deck, rec = Meta.recruits();
    const types = { monster: 0, spell: 0, tower: 0 }, curve = Array(8).fill(0);
    for (const id of deck) { types[CARDS[id].type]++; curve[Math.min(7, CARDS[id].cost)]++; }
    const err = Meta.deckError(), top = Math.max(1, ...curve);
    $('deckInfo').innerHTML = `<b class="${err ? 'bad' : rec ? 'warn' : 'good'}">${t('Deck')} ${deck.length} / ${ECON.deckSize}</b>
      <span>${t('{n} Monster', { n: types.monster })} · ${t('{n} Zauber', { n: types.spell })} · ${t('{n} Türme', { n: types.tower })}${rec ? ` · <em>${t('+{n} Rekruten füllen auf', { n: rec })}</em>` : ''}</span>
      <div class="curve" aria-label="${t('Glut-Kurve')}">${curve.slice(1).map((n, k) => `<i style="--h:${n / top}" title="${t('{n} Karten mit Kosten {c}', { n, c: k + 1 })}"><span>${k + 1}</span></i>`).join('')}</div>`;
    $('collFilter').innerHTML = Object.entries(FILTERS).map(([k, v]) => `<button class="chip ${collFilter === k ? 'on' : ''}" data-f="${k}" aria-pressed="${collFilter === k}">${v}</button>`).join('');
    const list = collCells().filter(id => {
      const d = CARDS[id];
      if (collFilter === 'starred') return starOf(id) > 1;
      if (collFilter === 'deck') return dc[id];
      if (collFilter !== 'all') return d.type === collFilter;
      return true;
    });
    $('collGrid').innerHTML = list.map(id => {
      const d = CARDS[id], own = Meta.owned(id), n = dc[id] || 0, st = starOf(id);
      const up = st < MAX_STAR && canStar(id) ? starId(baseOf(id), st + 1) : null;
      const forge = up && U.forge ? `<button class="forge ${own >= FUSE ? 'ready' : ''}" data-act="forge" data-id="${id}" ${own >= FUSE ? '' : 'disabled'} title="${FUSE} × ${'★'.repeat(st)} → 1 × ${'★'.repeat(st + 1)}">⚒ ${Math.min(own, FUSE)}/${FUSE} → ${'★'.repeat(st + 1)}</button>` : '';
      const hint = !own ? `<div class="lockhint">${st > 1 ? t('Schmiede aus {n} × {stars}', { n: FUSE, stars: '★'.repeat(st - 1) }) : Meta.s.seen[id] ? t('Nicht mehr im Besitz') : t('Noch nicht gefunden')}</div>` : '';
      return `<div class="cell ${own ? '' : 'locked'} ${n ? 'indeck' : ''}" data-id="${id}">
        ${cardHtml({ uid: 0, id }, stub, 0, 1)}
        ${hint}
        <div class="ctl">
          <button data-act="rem" data-id="${id}" ${n ? '' : 'disabled'} aria-label="${t('{card} aus dem Deck', { card: esc(d.name) })}">−</button>
          <span class="cnt"><b>${n}</b> / ${own}<small>${t('im Deck / Besitz')}</small></span>
          <button data-act="add" data-id="${id}" ${Meta.canAdd(id) ? 'disabled' : ''} aria-label="${t('{card} ins Deck', { card: esc(d.name) })}">+</button>
        </div>${forge}</div>`;
    }).join('');
  }
  // ---------- Spielstand sichern und wiederherstellen (js/backup.js) ----------
  const saveName = () => `stack-siege-spielstand-${new Date().toISOString().slice(0, 10)}.json`;
  function renderSave() {
    $('saveShare').hidden = !navigator.share;
  }
  async function showCode() { const code = await Backup.toCode(); $('saveCode').value = code; $('saveCode').hidden = false; return code; }
  $('saveCopy').onclick = async () => {
    const code = await showCode();
    try { await navigator.clipboard.writeText(code); toast(t('Code kopiert')); }
    catch { $('saveCode').select(); toast(t('Code markiert – jetzt kopieren')); }
  };
  // saveFile() aus dem Kern: In der TrueGames-App gehen Blob-Downloads nicht
  $('saveFile').onclick = async () => fileToast(await saveFile({ name: saveName(), mime: 'application/json', data: JSON.stringify(Backup.collect(), null, 1) }), t('Speichern nicht möglich. Kopiere den Code.'));
  $('saveShare').onclick = async () => {
    const code = await showCode();
    try { await navigator.share({ title: t('Stack & Siege – Spielstand'), text: code }); } catch { /* abgebrochen */ }
  };
  async function restore(text) {
    let b;
    try { b = await Backup.fromText(text); } catch (e) { toast(t(e.message)); return; }
    const s = Backup.summarize(b);
    const when = s.at ? new Date(s.at).toLocaleString(LANG) : '?';
    const msg = t('Spielstand vom {when} laden? Gold {gold}, {cards} Karten, Story {story}/8, {ach} Erfolge. Dein aktueller Spielstand wird ersetzt.', { when, gold: num(s.gold), cards: s.cards, story: s.story, ach: s.ach });
    if (!confirm(msg)) return;
    Backup.apply(b);
    diag.log('INFO', 'save.restore', 'Spielstand wiederhergestellt');
    location.reload();
  }
  $('loadBtn').onclick = () => { if ($('loadCode').value.trim()) restore($('loadCode').value); else toast(t('Füge zuerst einen Code ein.')); };
  $('loadFileBtn').onclick = async () => { const f = await openFile({ accept: '.json,.txt,application/json,text/plain', as: 'text' }); if (f) restore(f.data); };

  // Karte groß mit Text: aus der Sammlung mit Deck-Knöpfen, aus einem Booster ohne
  let infoId = null, infoDeck = false;
  function showInfo(id, deck) {
    infoId = id; infoDeck = deck;
    const n = Meta.inDeck(id), own = Meta.owned(id), name = esc(CARDS[id].name);
    $('cardInfoBox').innerHTML = `${bigCard(id)}
      ${deck ? `<div class="bcctl"><button data-act="rem" data-id="${id}" ${n ? '' : 'disabled'} aria-label="${t('{card} aus dem Deck', { card: name })}">−</button><span><b>${n}</b> / ${own}<small>${t('im Deck / Besitz')}</small></span><button data-act="add" data-id="${id}" ${Meta.canAdd(id) ? 'disabled' : ''} aria-label="${t('{card} ins Deck', { card: name })}">+</button></div>` : ''}
      <button class="primary" data-act="close">${t('Schließen')}</button>`;
    $('cardInfo').classList.remove('hidden');
  }
  function closeInfo() { $('cardInfo').classList.add('hidden'); infoId = null; }
  $('cardInfo').addEventListener('click', e => { if (e.target === $('cardInfo') || e.target.closest('[data-act=close]')) closeInfo(); else collAct(e); });
  const cellCard = e => { const c = e.target.closest('.cell .card'); if (c) { showInfo(c.closest('.cell').dataset.id, true); $('cardInfoBox').querySelector('[data-act=close]').focus(); } return !!c; };
  $('collGrid').addEventListener('keydown', e => { if (e.key === 'Enter' && cellCard(e)) e.preventDefault(); });
  $('collGrid').addEventListener('click', e => { if (!cellCard(e)) collAct(e); });
  function collAct(e) {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const id = b.dataset.id, act = b.dataset.act;
    if (act === 'add') { const err = Meta.add(id); if (err) toast(err); }
    if (act === 'rem') Meta.remove(id);
    if (act === 'forge') {
      const r = Meta.forge(id);
      if (r.err) { toast(r.err); sound.play('deny'); }
      else { sound.play('forge'); showBig($('forgeShow'), r.id, `${STAR_NAME[starOf(r.id) - 1]}!`); }
    }
    renderColl();
    if (infoId) showInfo(infoId, infoDeck);
  }
  function showBig(box, id, title) {
    box.innerHTML = `<div class="bigwrap"><span class="who">${title}</span>${cardHtml({ uid: 0, id }, stub, 0, 1).replace('class="card', 'class="card big')}<button class="primary">${t('Weiter')}</button></div>`;
    box.classList.add('on');
    box.querySelector('button').onclick = () => box.classList.remove('on');
  }

  function renderAch() {
    const p = xpProgress(), span = p.next ? p.next - p.floor : 1, pct = p.next ? Math.min(100, (p.xp - p.floor) / span * 100) : 100;
    $('achHead').innerHTML = `<div class="lvl"><b>${t('Rang {n}', { n: p.level })} · ${t(p.title)}</b><span>${num(p.xp)} XP${p.next ? ' / ' + num(p.next) : ''}</span></div>
      <div class="xpbar"><i style="width:${pct}%"></i></div><p class="hint">${t('{got} von {total} Erfolgen · XP gibt es für jedes verdiente Gold und 100 je Erfolg.', { got: p.got, total: p.total })}</p>`;
    $('achList').innerHTML = ACHIEVEMENTS.map(a => { const at = Meta.s.ach?.[a.id];
      return `<li class="${at ? 'got' : ''}"><span class="ai">${at ? '✓' : '🔒'}</span><b>${esc(achTitle(a))}</b><small>${at ? fmtDate(at) : ''}</small></li>`; }).join('');
  }
  function renderPacks() {
    const left = Meta.pityLeft();
    $('pityInfo').innerHTML = (left === 1 ? t('Spätestens im <b>nächsten</b> Pack ist eine Karte mit <span class="r-unique">★★★</span> garantiert.') : t('Spätestens in <b>{n}</b> Packs ist eine Karte mit <span class="r-unique">★★★</span> garantiert.', { n: left })) + ' ' + t('Geöffnet: {n}.', { n: num(Meta.s.packs) });
    $('openPack').disabled = Meta.s.gold < ECON.packPrice || opening;
    $('openPack').textContent = Meta.s.gold < ECON.packPrice ? t('Zu wenig Gold ({n}/{price})', { n: num(Meta.s.gold), price: ECON.packPrice }) : t('Öffnen · {price} Gold', { price: ECON.packPrice });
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
    out.innerHTML = r.cards.map((c, i) => `<div class="pslot" data-id="${c.id}" style="--i:${i}"><div class="flip"><div class="back r-${STAR_KEY[c.star - 1]}"><span>S&amp;S</span></div><div class="front">${cardHtml({ uid: 0, id: c.id }, stub, 0, 1).replace('tabindex="0" role="button"', '')}${c.isNew ? `<span class="newtag">${t('Neu')}</span>` : ''}<span class="rtag r-${STAR_KEY[c.star - 1]}">${STAR_NAME[c.star - 1]}</span></div></div></div>`).join('');
    renderColl();
    const slots = [...out.children];
    slots.forEach((el, i) => setTimeout(() => {
      el.classList.add('open', 'r-' + STAR_KEY[r.cards[i].star - 1]);
      sound.play('reveal', { rarity: SND_RAR[r.cards[i].star - 1] });
      if (i === slots.length - 1) { opening = false; renderPacks(); }
    }, 450 + i * (reduced ? 120 : 420)));
  }
  $('openPack').onclick = openPack;
  $('packArt').onclick = openPack;
  $('packOut').addEventListener('click', e => { const el = e.target.closest('.pslot'); if (!el) return; if (el.classList.contains('open')) showInfo(el.dataset.id, false); else el.classList.add('open'); });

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
  // Zwei Fenster: Speichert das andere, zeigt dieses gleich den neuen Stand
  const follow = () => {
    if (document.hidden || !Meta.sync()) return;
    if (!$('coll').classList.contains('hidden')) renderColl();
    renderChoices();
  };
  addEventListener('storage', follow); addEventListener('focus', follow); document.addEventListener('visibilitychange', follow);
  async function boot(data) {
    await loadDioramaAssets();
    checkAchievements();
    renderChoices();
    scene.build({ mapId: choice.map, slots: [], fx: [] });
    if (data && data.G && data.G.players) start(data.G);
    // Fertige Kartenillustrationen laden; nur fehlende Bilder prozedural rendern.
    setTimeout(async () => {
      try {
        PORT = await cardArt();
        const missing = PORTRAIT_SPECS().filter(spec => !PORT[spec.id]);
        if (missing.length) Object.assign(PORT, Scene3D.portraits(missing));
      } catch (err) { console.warn('Kartenbilder fehlgeschlagen', err); }
      $('loading').style.display = 'none';
      renderChoices(); dirty = true; lastKey = '';
    }, 60);
  }
  hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {});

  // ---------- Hauptschleife ----------
  let prev = performance.now(), wasPhase = '', wasTurn = '';
  function frame(now) {
    const begin = performance.now();
    autoQuality(now - prev);
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    // Offene Regeln oder Diagnose halten die Partie an, genau wie „Pause“
    const hold = !!G && (paused || isOpen('rules') || isOpen('diag'));
    if (G) {
      if (G.phase === 'wave' && !hold) {
        let left = dt * G.speed;
        while (left > 0 && G.phase === 'wave') { const s = Math.min(0.02, left); Game.step(G, s); left -= s; }
        dirty = true;
      }
      if (G.phase === 'play' && !hold) aiTick(dt);
      sound.setBattle(G.phase === 'wave' && !hold);
      if (G.phase !== wasPhase || G.turn !== wasTurn) {
        if (G.phase === 'play' && G.turn === 'p' && wasTurn === 'e') { toast(t('Dein Zug')); sound.play('turn'); }
        wasPhase = G.phase; wasTurn = G.turn; dirty = true;
      }
      checkLogToasts();
      if (coachI >= 0) coachTick();
      if (G.phase === 'over' && !G.shownOver) {
        G.shownOver = true;
        Meta.sync();   // Die Belohnung kommt zum neuesten Stand dazu, auch wenn ein anderes Fenster gespeichert hat
        Resume.clearGame();
        const won = G.winner === 'p';
        diag.log('INFO', 'game.end', `${won ? 'Sieg' : 'Niederlage'} nach ${G.round} Runden${G.mode === 'endless' ? ', Welle ' + G.waveNo : ''}`);
        const foe = KINGS[G.players.e.king].name;
        let title, text, next = false, nextLabel = '', gold = 0, why = '';
        const story = G.story !== null ? CHAPTERS[G.story] : null;
        if (story) {
          const first = won && G.story >= Meta.s.story && !Meta.s.storyDone;
          if (won) {
            title = t('Kapitel {n} geschafft!', { n: G.story + 1 });
            if (!Meta.s.chaptersWon.includes(G.story)) Meta.s.chaptersWon.push(G.story);
            text = story.title + (first ? ' – ' + story.unlock : '.');
            if (first) {
              gold = story.reward; why = t('Story-Belohnung');
              for (const id of story.gift || []) { Meta.s.coll[id] = (Meta.s.coll[id] || 0) + 1; Meta.s.seen[id] = 1; }
              Meta.s.story = G.story + 1;
              if (Meta.s.story >= CHAPTERS.length) { Meta.s.storyDone = true; choice.mode = 'duel'; }
            }
            next = true;
            nextLabel = G.story + 1 >= CHAPTERS.length ? t('Zum Feldzug') : CHAPTERS[G.story + 1].prep ? t('Weiter zur Vorbereitung') : t('Kapitel {n}: {title}', { n: G.story + 2, title: CHAPTERS[G.story + 1].title });
            chapterSel = Math.min(G.story + 1, CHAPTERS.length - 1);
          } else {
            title = G.mode === 'endless' ? t('Die Grenze ist gefallen') : t('Gefallen');
            text = t('Versuch es gleich noch einmal – du hast alles, was du brauchst.');
          }
        } else if (G.daily) {
          const me = G.players.p, r = Daily.record(Meta.s, G.daily, won, G.round, me.hp);
          title = won ? t('Herausforderung gemeistert!') : t('Gefallen');
          if (won) {
            text = t('Sieg in {n} Runden mit {hp} Leben.', { n: G.round, hp: me.hp }) + ' ' + (r.better ? t('Neuer Bestwert für heute!') : t('Bestwert heute: {n} Runden mit {hp} Leben.', { n: r.best.rounds, hp: r.best.hp }));
            if (r.first) { gold = r.gold; why = r.streak > 1 ? t('Tagessieg, Serie {n}', { n: r.streak }) : t('Tagessieg'); }
          } else text = t('{foe} hat deine Burg erobert. Die Herausforderung gilt bis Mitternacht – versuch es erneut.', { foe });
        } else if (G.mode === 'endless') {
          const rec = records(), best = rec[G.mapId] || 0, survived = Math.max(0, G.waveNo - 1);
          if (survived > best) { rec[G.mapId] = survived; store.set('records', rec); }
          title = t('Die Burg ist gefallen');
          text = (survived === 1 ? t('Du hast 1 Welle gehalten.') : t('Du hast {n} Wellen gehalten.', { n: survived })) + ' ' + (survived > best ? t('Neuer Rekord!') : t('Rekord auf diesem Feld: {n}.', { n: best }));
          const bosses = Math.floor(survived / 5); gold = survived * ECON.perWave + bosses * ECON.perBoss; why = t('{n} Wellen', { n: survived }) + (bosses ? ', ' + t('{n} Boss', { n: bosses }) : '');
        } else if (won) {
          const i = DIFF_ORDER.indexOf(G.diff);
          if (i > progress()) store.set('progress', i);
          next = i < DIFF_ORDER.length - 1;
          if (next) nextLabel = t('Nächste Stufe: {diff}', { diff: DIFFS[DIFF_ORDER[i + 1]].name });
          title = t('Sieg!');
          text = t('Die Burg von {foe} liegt in Trümmern – nach {n} Runden auf Stufe {diff}.', { foe, n: G.round, diff: DIFFS[G.diff].name }) + ' ' + (next ? t('Als Nächstes: {diff}.', { diff: DIFFS[DIFF_ORDER[i + 1]].name }) : t('Du hast den Feldzug gemeistert!'));
          gold = ECON.duelWin[i]; why = t('Sieg auf {diff}', { diff: DIFFS[G.diff].name });
          if (!Meta.s.cleared.includes(G.diff)) { Meta.s.cleared.push(G.diff); gold += ECON.firstClear; why += ', ' + t('erster Sieg'); }
        } else {
          title = t('Gefallen');
          text = t('{foe} hat deine Burg erobert. Sammle dein Heer und versuch es erneut.', { foe });
          gold = ECON.duelLoss; why = t('Trostpreis');
        }
        // Siege je König und Feld (Feldzug und Tagesherausforderung) für die Erfolge
        if (won && G.mode === 'duel' && !story) { const w = Meta.s.wins ||= { kings: {}, maps: {} }; w.kings[G.players.p.king] = (w.kings[G.players.p.king] || 0) + 1; w.maps[G.mapId] = (w.maps[G.mapId] || 0) + 1; }
        if (gold) Meta.earn(gold); else Meta.save();
        const U = Meta.unlocks();
        $('overGold').innerHTML = gold ? `<span class="goldchip big">+${num(gold)}</span> ${why}${U.booster ? ` · <button id="overPacks" class="linkish">${t('Booster öffnen ({n} Gold)', { n: num(Meta.s.gold) })}</button>` : ''}` : '';
        const op = $('overPacks'); if (op) op.onclick = () => openColl('packs');
        sound.play(won ? 'win' : 'lose'); haptics.play(won ? 'win' : 'lose');
        coachStop();
        $('overTitle').textContent = title; $('overText').textContent = text;
        $('nextBtn').hidden = !next;
        if (next) $('nextBtn').textContent = nextLabel;
        $('retryBtn').hidden = false;
        // Höhepunkt: Die Burg stürzt in Zeitlupe ein, dann erscheint das Ergebnis und das Gold zählt hoch
        const ended = G; slowT = reduced ? 0 : 1.6;
        setTimeout(() => {
          if (G !== ended) return;
          $('over').classList.remove('hidden');
          const chip = gold && !reduced && document.querySelector('#overGold .goldchip');
          if (!chip) return;
          const t0 = performance.now(), step = now => { const k = Math.min(1, (now - t0) / 900); chip.textContent = '+' + num(Math.round(gold * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(step); };
          chip.textContent = '+0'; requestAnimationFrame(step);
        }, 2600);
      }
      if (dirty && !drag?.ghost) render();
      for (const e of G.fx) if (e.t === 'royal') royalBanner(e);
      sound.handle(G.fx); haptics.handle(G.fx);
    }
    document.body.classList.toggle('nogame', !G);
    slowT = Math.max(0, slowT - dt);
    scene.sync(G, hold ? 0 : slowT > 0 ? dt * 0.55 : dt);
    frameCost(performance.now() - begin);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------- Als App installierbar und offline spielbar ----------
  // In der Android-App liegen alle Dateien schon lokal, dort braucht es keinen Service Worker
  // Lokal nur mit ?sw=1: Sonst zeigt der Cache beim Entwickeln alte Dateien
  if ('serviceWorker' in navigator && window.top === window && (location.protocol === 'https:' || (location.hostname === 'localhost' && new URLSearchParams(location.search).has('sw')))) {
    const busy = () => !!G || !!document.querySelector('.overlay:not(.hidden):not(#start)');
    addEventListener('load', () => watchUpdates({ busy }));
  }
  let installEvt = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('installBtn').hidden = false; });
  $('installBtn').onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('installBtn').hidden = true; };
  addEventListener('appinstalled', () => { $('installBtn').hidden = true; toast(t('Stack & Siege ist installiert.')); });
}
