/**
 * De startworp (§2): iedereen gooit op zijn eigen blok, in welke volgorde ook. De hoogste begint. Gooien spelers hetzelfde,
 * dan gooien alleen die spelers opnieuw, tot alles beslist is. De volgorde blijft het hele spel.
 */
import type { GameState } from './gameState';
import { metKopie, spelerAanZet, trek, vereisFase } from './regels';

/** De eerste die bij de startworp nog moet gooien. */
export function startwerper(state: GameState): number {
  const fase = vereisFase(state, 'startworp');
  return fase.teGooien[0];
}

/** Vergelijkt de worpen van twee spelers: eerst de eerste worp, bij gelijk de tweede, enzovoort. */
function vergelijk(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (b[i] ?? 0) - (a[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/**
 * `speler` gooit 1–10 (standaard: de eerste die nog moet). Iedereen die nog moet gooien, mag dat
 * in welke volgorde ook. Als iedereen van dit rondje gegooid heeft, wordt het beslist.
 */
export function gooiStartworp(state: GameState, speler = vereisFase(state, 'startworp').teGooien[0]): GameState {
  const fase = vereisFase(state, 'startworp');
  if (!fase.teGooien.includes(speler)) throw new Error(`Speler ${speler} hoeft nu niet te gooien`);
  return metKopie(state, (s) => {
    const waarde = trek(s, 1, 10);
    s.startworpen[speler].push(waarde);
    s.verslag.push({ soort: 'startworp', speler, waarde });
    const rest = fase.teGooien.filter((i) => i !== speler);
    if (rest.length) {
      s.fase = { soort: 'startworp', teGooien: rest };
      return;
    }
    beslis(s);
  });
}

/** Iedereen van het rondje heeft gegooid: wie staat er nog gelijk? Anders ligt de volgorde vast. */
function beslis(s: GameState): void {
  const alle = s.spelers.map((_, i) => i);
  const gelijk = alle.filter((i) => alle.some((j) => j !== i && vergelijk(s.startworpen[i], s.startworpen[j]) === 0));
  if (gelijk.length) {
    s.verslag.push({ soort: 'startworpGelijk', spelers: gelijk });
    s.fase = { soort: 'startworp', teGooien: gelijk };
    return;
  }
  s.volgorde = alle.sort((a, b) => vergelijk(s.startworpen[a], s.startworpen[b]));
  s.fase = { soort: 'startVolgorde' };
}

/** "Start!": ronde 1 begint met de eerste in de volgorde. */
export function startSpel(state: GameState): GameState {
  vereisFase(state, 'startVolgorde');
  return metKopie(state, (s) => {
    s.aanZet = 0;
    s.verslag = [];
    s.fase = { soort: 'dobbelen' };
  });
}

/** Wie is er aan zet in de startworp of het spel? (Voor het scherm.) */
export function wieGooit(state: GameState): number {
  return state.fase.soort === 'startworp' ? state.fase.teGooien[0] : spelerAanZet(state);
}
