/**
 * De startworp (§2): het scherm is verdeeld in een vak per speler, elk met een eigen dobbelblok.
 * Mensen tikken op hun eigen vak om te gooien, in welke volgorde ook; bots gooien zelf, kort na
 * elkaar. Gooien spelers hetzelfde, dan komt Pommie in beeld en gooien alleen die vakken opnieuw.
 * Als alles beslist is, tik je om verder te gaan (daarna volgt de volgorde met "Start!").
 */
import { figuur } from '../data/figuren';
import type { GameState } from '../logic';
import { dobbelGeluid, tokGeluid, woesjGeluid, worpGeluid } from '../audio/geluid';
import { WORP_BOT, WORP_MENS } from './dobbelBeweging';
import { maakBlok } from './dobbelscherm';
import { figuurPlaatje, maak } from './onderdelen';
import { TEMPO } from './tempo';

const wacht = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export interface StartworpActies {
  /** De spelstand van nu. */
  state(): GameState;
  /** Doe de worp van `speler` in de spellogica; geeft de waarde terug. */
  gooi(speler: number): number;
  /** Er werd gelijk gegooid door `spelers`: Pommie zegt het. */
  gelijk(spelers: number[]): Promise<void>;
}

type Staat = 'wacht' | 'gooit' | 'klaar' | 'uit';

interface Vak {
  el: HTMLElement;
  plek: HTMLElement;
  info: HTMLElement;
  blok: ReturnType<typeof maakBlok> | null;
  staat: Staat;
  bot: boolean;
}

/** Bij de laatste startworp-ronde: wie deed er mee? (Na een gelijkspel alleen de gelijken.) */
function huidigeRonde(s: GameState): number[] {
  const gelijk = s.verslag.findLast((g) => g.soort === 'startworpGelijk');
  return gelijk?.soort === 'startworpGelijk' ? gelijk.spelers : s.spelers.map((_, i) => i);
}

export function toonStartworp(laag: HTMLElement, acties: StartworpActies): Promise<void> {
  const begin = acties.state();
  if (begin.fase.soort !== 'startworp') return Promise.resolve();

  const scherm = maak('div', 'startworp-scherm');
  const banner = maak('div', 'sw-banner');
  const raster = maak('div', `sw-raster aantal-${begin.spelers.length}`);
  scherm.append(raster, banner);
  laag.append(scherm);

  const vakken: Vak[] = begin.spelers.map((sp, i) => {
    const f = figuur(sp.figuur);
    const el = maak('div', 'sw-vak');
    el.style.setProperty('--kleur', f.kleur);
    el.style.background = f.kleurLicht;
    el.style.animationDelay = `${i * 70}ms`;
    const naam = maak('div', 'sw-naam');
    naam.append(maak('span', '', sp.naam));
    if (sp.isBot) naam.append(maak('span', 'bot-label donker', 'BOT'));
    const fig = maak('div', 'sw-figuur');
    fig.append(figuurPlaatje(f, sp.naam, 'sw-plaatje'));
    const rechts = maak('div', 'sw-rechts');
    const plek = maak('div', 'sw-blokplek');
    const info = maak('div', 'sw-info');
    rechts.append(plek, info);
    el.append(naam, fig, rechts);
    raster.append(el);
    return { el, plek, info, blok: null, staat: 'uit' as Staat, bot: sp.isBot };
  });

  const zetStaat = (v: Vak, staat: Staat) => {
    v.staat = staat;
    for (const k of ['wacht', 'gooit', 'klaar', 'uit'] as const) v.el.classList.toggle(k, k === staat);
  };

  /** Een vers blok dat rustig draait, klaar om te gooien. */
  const zetWacht = (v: Vak, opnieuw: boolean) => {
    v.el.classList.remove('gelijk');
    v.blok = maakBlok(10, 0.85 + Math.random() * 0.3);
    v.plek.replaceChildren(v.blok.el);
    v.blok.start();
    v.info.textContent = v.bot ? (opnieuw ? 'Gooit opnieuw…' : 'Gooit…') : opnieuw ? 'Opnieuw! Tik om te gooien' : 'Tik om te gooien!';
    zetStaat(v, 'wacht');
  };

  /** Het getal groot over het blok. */
  const zetUitslag = (v: Vak, waarde: number, met: boolean) => {
    if (!v.blok) {
      v.blok = maakBlok(10, 1);
      v.plek.replaceChildren(v.blok.el);
    }
    v.blok.zet(waarde);
    const getal = maak('div', `sw-uitslag${met ? ' pop' : ''}`, String(waarde));
    v.plek.append(getal);
    v.info.textContent = `gooide ${waarde}`;
  };

  let ronde: number[] = [];
  let bezig = 0;
  let klaar: () => void = () => {};

  const gooi = async (i: number) => {
    const v = vakken[i];
    if (v.staat !== 'wacht' || !scherm.isConnected) return;
    zetStaat(v, 'gooit');
    bezig++;
    dobbelGeluid();
    const waarde = acties.gooi(i);
    const tijden = v.bot ? WORP_BOT : WORP_MENS;
    woesjGeluid(tijden.versnel, tijden.top + tijden.rem);
    v.info.textContent = '…';
    await v.blok!.gooi(waarde, tijden);
    tokGeluid();
    zetUitslag(v, waarde, true);
    worpGeluid(waarde >= 7);
    zetStaat(v, 'klaar');
    bezig--;
    if (bezig === 0 && ronde.every((j) => vakken[j].staat === 'klaar')) void rondeKlaar();
  };

  const startRonde = (spelers: number[], opnieuw: boolean) => {
    ronde = spelers;
    banner.textContent = opnieuw ? 'Startworp · opnieuw gooien' : 'Startworp · wie het hoogst gooit, begint';
    const s = acties.state();
    const teGooien = s.fase.soort === 'startworp' ? s.fase.teGooien : [];
    vakken.forEach((v, i) => {
      const worpen = s.startworpen[i];
      if (teGooien.includes(i)) zetWacht(v, opnieuw);
      else {
        // Al gegooid (bij verder spelen), of doet niet mee aan dit gelijkspel.
        if (worpen.length) zetUitslag(v, worpen.at(-1)!, false);
        zetStaat(v, spelers.includes(i) ? 'klaar' : 'uit');
      }
    });
    // Bots gooien zelf, kort na elkaar.
    teGooien.filter((i) => vakken[i].bot).forEach((i, k) => {
      setTimeout(() => void gooi(i), TEMPO.botGooit + 500 + k * 450);
    });
  };

  const rondeKlaar = async () => {
    await wacht(700);
    if (!scherm.isConnected) return;
    const s = acties.state();
    if (s.fase.soort === 'startworp') {
      const gelijk = s.fase.teGooien;
      gelijk.forEach((i) => vakken[i].el.classList.add('gelijk'));
      banner.textContent = 'Gelijk gegooid!';
      await acties.gelijk(gelijk);
      if (scherm.isConnected) startRonde(gelijk, true);
      return;
    }
    // Wie het hoogst gooide, mag beginnen.
    const eerste = vakken[s.volgorde[0]];
    eerste.el.classList.add('begint');
    eerste.info.textContent = `gooide ${s.startworpen[s.volgorde[0]].at(-1)} · begint!`;
    banner.textContent = 'Tik om verder te gaan';
    banner.classList.add('verder');
    await new Promise<void>((r) => scherm.addEventListener('pointerdown', () => r(), { once: true }));
    await scherm.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-in', fill: 'forwards' }).finished;
    scherm.remove();
    klaar();
  };

  vakken.forEach((v, i) => {
    if (!v.bot) v.el.addEventListener('pointerdown', () => void gooi(i));
  });

  return new Promise<void>((r) => {
    klaar = r;
    const ronde0 = huidigeRonde(begin);
    startRonde(ronde0, ronde0.length < begin.spelers.length);
  });
}
