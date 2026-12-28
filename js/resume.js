// Laufende Partie sichern: nach jeder Aktion und beim Start jeder Welle in localStorage['stacksiege-battle'].
// Der Startbildschirm bietet sie mit „Schlacht fortsetzen“ an. Sie gehört nicht zur Sicherung des Spielstands.
import { cleanGame } from './clean.js';

export const GAME_KEY = 'stacksiege-battle';

/** coach: Nummer des aktuellen Hinweises im Story-Modus, -1 = keiner. */
export function saveGame(G, coach = -1, storage = localStorage) {
  if (!G || G.phase === 'over') return;
  try { storage.setItem(GAME_KEY, JSON.stringify({ v: 1, coach, G: { ...G, fx: [] } })); } catch { /* Speicher voll oder gesperrt */ }
}

/** Gesicherte Partie { G, coach } oder null. */
export function loadGame(storage = localStorage) {
  try {
    const d = JSON.parse(storage.getItem(GAME_KEY)), G = d?.v === 1 ? cleanGame(d.G) : null;
    return G && { G, coach: Number.isInteger(d.coach) ? d.coach : -1 };
  } catch { return null; }
}

export function clearGame(storage = localStorage) { try { storage.removeItem(GAME_KEY); } catch { /* egal */ } }
