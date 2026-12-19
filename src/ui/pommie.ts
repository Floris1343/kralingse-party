/**
 * Pommie de pompoenbeer, de host (§12): een tekstballon met berengebrabbel. De tekst komt soepel
 * tevoorschijn, letter voor letter met een zachte fade, in het tempo van het gebrabbel. De ballon
 * houdt meteen zijn volle maat, zodat er niets verspringt.
 * Elke ballon kun je wegtikken (§11).
 */
import { brabbelPlan, letterTijden } from '../audio/gebrabbel';
import { brabbel } from '../audio/geluid';
import { asset } from './asset';
import { maak } from './onderdelen';

/** Het geluid begint iets later dan nu (zie brabbel in geluid.ts); de letters lopen daarmee gelijk. */
const GELUID_VERTRAGING = 0.03;

/**
 * Laat de tekst in `p` soepel tevoorschijn komen, meelopend met het gebrabbel. Elke letter is
 * een eigen span met een fade (alleen opacity, via CSS); de vertraging per letter volgt het
 * gebrabbel. Woorden blijven heel, zodat de regels niet anders afbreken dan gewone tekst.
 * Geeft een functie terug die het stopt en meteen de hele tekst laat zien.
 */
export function brabbelIn(p: HTMLElement, tekst: string): () => void {
  const plan = brabbelPlan(tekst);
  const tijden = letterTijden(plan, tekst.length);
  const delen: Node[] = [];
  let woord: HTMLElement | null = null;
  [...tekst].forEach((teken, i) => {
    if (teken === ' ') {
      woord = null;
      delen.push(document.createTextNode(' '));
      return;
    }
    if (!woord) {
      woord = maak('span', 'ballon-woord');
      delen.push(woord);
    }
    const letter = maak('span', 'ballon-letter', teken);
    letter.style.animationDelay = `${Math.round((tijden[i] + GELUID_VERTRAGING) * 1000)}ms`;
    woord.append(letter);
  });
  p.classList.remove('ballon-klaar');
  p.replaceChildren(...delen);
  const stop = brabbel(tekst, plan);
  return () => {
    stop();
    p.classList.add('ballon-klaar');
  };
}

export interface PommieOpties {
  /** Hoe lang de ballon blijft staan als niemand tikt (standaard: lang genoeg om te lezen). */
  autoMs?: number;
  /** Extra klasse, bijvoorbeeld voor een andere plek op het scherm. */
  klasse?: string;
}

/** Hoe lang je nodig hebt om een tekst te lezen: ongeveer 1,6 s plus 45 ms per teken, hoogstens 6 s. */
export const leestijd = (tekst: string) => Math.min(6000, 1600 + tekst.length * 45);

/**
 * Pommie komt in beeld met een tekstballon. Klaar als hij weg is: na de leestijd, of zodra je
 * ergens op het scherm tikt (dan gaat het meteen door naar de volgende tekst). Een doorzichtige
 * laag over het hele scherm vangt die tik op, zodat hij niet per ongeluk een knop eronder raakt.
 */
export function pommieZegt(laag: HTMLElement, tekst: string, opties: PommieOpties = {}): Promise<void> {
  const vang = maak('div', `pommie-vang${opties.klasse ? ` ${opties.klasse}` : ''}`);
  const el = maak('div', 'pommie-moment');
  el.innerHTML = `
    <img class="pommie-plaatje" src="${asset('personages/pommie.svg')}" alt="Pommie">
    <div class="ballon ballon-links"><div class="ballon-naam">Pommie</div><p></p></div>`;
  vang.append(el);
  laag.append(vang);
  const stop = brabbelIn(el.querySelector('p')!, tekst);
  return new Promise((r) => {
    const weg = () => {
      clearTimeout(t);
      stop();
      vang.remove();
      r();
    };
    const t = setTimeout(weg, opties.autoMs ?? leestijd(tekst));
    vang.addEventListener('click', weg, { once: true });
  });
}
