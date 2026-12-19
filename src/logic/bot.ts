/**
 * Bots doen dezelfde acties als mensen, maar beslissen meteen zelf.
 * `botActie` doet één stap (voor animaties); `speelBotsAf` alles tot er een mens nodig is (turbo).
 */
import { dobbelen, nachtwinkelKeuze, ratjeKeuze, splitsingKeuze, stap, sterKeuze, winkelKeuze } from './beurt';
import { botItemDoel, botItemGebruik, botItemKoop, botKiesWorp, botNachtKoop } from './botKeuzes';
import { splitsingBij } from './bord';
import type { Bord } from './bord';
import { draaiEindspelRad } from './eindspel';
import type { GameState } from './gameState';
import { gebruikItem, heeftDoel } from './items';
import { botRatjeKeuze } from './ratje';
import { spelerAanZet } from './regels';
import { gooiStartworp } from './startworp';
import { botKiestZijpad } from './splitsing';

/** Moet er nu een bot iets doen? (De minigame-uitslag vult altijd een mens in.) */
export function wachtOpBot(state: GameState): boolean {
  switch (state.fase.soort) {
    case 'startworp':
      return state.fase.teGooien.some((i) => state.spelers[i].isBot);
    case 'dobbelen':
    case 'lopen':
    case 'sterKopen':
    case 'splitsing':
    case 'winkel':
    case 'nachtwinkel':
    case 'ratje':
      return state.spelers[spelerAanZet(state)].isBot;
    case 'eindspelRad':
      return state.spelers[state.fase.speler].isBot;
    default:
      return false;
  }
}

/** Eén actie van een bot, of null als er geen bot aan de beurt is. */
export function botActie(state: GameState, bord: Bord): GameState | null {
  if (!wachtOpBot(state)) return null;
  switch (state.fase.soort) {
    case 'startworp':
      return gooiStartworp(state, state.fase.teGooien.find((i) => state.spelers[i].isBot));
    case 'dobbelen': {
      const speler = spelerAanZet(state);
      if (!state.fase.gebruikt) {
        const item = botItemGebruik(state, bord, speler);
        if (item) return gebruikItem(state, item, heeftDoel(item) ? botItemDoel(state, speler, item)! : undefined);
      }
      return dobbelen(state, state.fase.gebruikt === 'kiesWorp' ? botKiesWorp(state, bord, speler) : undefined);
    }
    case 'lopen':
      return stap(state, bord);
    case 'sterKopen':
      return sterKeuze(state, bord, true);
    case 'winkel':
      return winkelKeuze(state, bord, botItemKoop(state, bord, spelerAanZet(state)));
    case 'nachtwinkel':
      return nachtwinkelKeuze(state, bord, botNachtKoop(state, spelerAanZet(state)));
    case 'ratje':
      return ratjeKeuze(state, bord, botRatjeKeuze(structuredClone(state), spelerAanZet(state)));
    case 'splitsing': {
      // Normaal kiest een bot al in `stap`; dit is voor als een mens tijdens zijn keuze bot werd.
      const speler = spelerAanZet(state);
      const splitsing = splitsingBij(bord, state.spelers[speler].vakje)!;
      return splitsingKeuze(state, bord, botKiestZijpad(state, bord, splitsing, speler));
    }
    case 'eindspelRad':
      return draaiEindspelRad(state, bord);
    default:
      return null;
  }
}

/** Speelt alle botacties af tot er een mens (of de minigame-uitslag) nodig is. */
export function speelBotsAf(state: GameState, bord: Bord): GameState {
  let s = state;
  for (let volgende = botActie(s, bord); volgende; volgende = botActie(s, bord)) s = volgende;
  return s;
}
