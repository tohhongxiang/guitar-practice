import { expect, test } from "bun:test";
import { drawBars, stubMeasurements } from "../../test/score";
import { type NoteMark, PLACES } from "./score-places";

stubMeasurements();

/** Each mark in a bar, and the same bar without it. */
const SAMPLES: Record<NoteMark, [string, string]> = {
  staccato: ["G7.:4", "G7:4"],
  accent: ["G7a:4", "G7:4"],
  palmMute: ["G7m:4", "G7:4"],
  letRing: ["G7l:4", "G7:4"],
  down: ["G7d:4", "G7:4"],
  up: ["G7U:4", "G7:4"],
  tap: ["G7t:4", "G7:4"],
  fretTap: ["G7T:4", "G7:4"],
  scrape: ["ps:4", "Ex:4"],
  repick: ["G5:4 G7S:4", "G5:4 G7s:4"],
  shown: ["G5:4 G5~=:4", "G5:4 G5~:4"],
  bend: ["G7b:4", "G7:4"],
  halfBend: ["G7u:4", "G7:4"],
  quarterBend: ["G7q:4", "G7:4"],
  preBend: ["G7p:4", "G7:4"],
  release: ["G7b:4 G7r:4", "G7b:4 G7:4"],
  tie: ["G5:4 G5~:4", "G5:4 G5:4"],
  hammer: ["G5:4 G7h:4", "G5:4 G7:4"],
  slide: ["G5:4 G7s:4", "G5:4 G7:4"],
  slideIn: ["G7/:4", "G7:4"],
  slideOut: ["G7>:4", "G7:4"],
  slideUp: ["G7<:4", "G7:4"],
  vibrato: ["G7v:4", "G7:4"],
  trill: ["G7-9:4", "G7:4"],
  tremolo: ["G7z:4", "G7:4"],
  roll: ["G5w+B5:4", "G5+B5:4"],
  grace: ["G(5)7:4", "G7:4"],
  graceSlide: ["G(5s)7:4", "G(5)7:4"],
  harmonic: ["G12n:4", "G12:4"],
  artificial: ["G7N:4", "G7:4"],
  pinch: ["G7P:4", "G7:4"],
  touch: ["G7P12:4", "G7P:4"],
};

const NUMBER = /-?\d+(\.\d+)?(e-?\d+)?/g;
// In a staff, the heights stay: they give the pitch on the notation and the string on the tab. Texts stay: they give
// the fret.
const placesOut = (html: string) =>
  html.replace(/ ([\w:-]+)="([^"]*)"/g, (attr, name: string, value: string) =>
    name === "y" ? attr : ` ${name}="${value.replace(NUMBER, "#")}"`,
  );
// Over the staves, a height comes from how far the tab moves down to clear the notation, so no number stays.
const numbersOut = (html: string) => html.replace(NUMBER, "#");
const firstY = (el: Element) =>
  Number(el.tagName.toLowerCase() === "path" ? el.getAttribute("d")?.match(/-?[\d.]+/g)?.[1] : el.getAttribute("y"));

/** What each staff draws, with the x places left out: a mark that only moves notes sideways changes nothing here. The
 * marks laid over the row belong to the staff they are over. */
async function staves(bar: string, notation: boolean) {
  const used = bar.split(" ").reduce((sum, e) => sum + Number(e.split(":")[1]), 0);
  const score = await drawBars([used < 16 ? `${bar} r:${16 - used}` : bar], { notation });
  const svg = score.querySelector("[data-row] svg") as SVGSVGElement;
  const notationBottom = Math.max(0, ...[...svg.querySelectorAll(".vf-notation .vf-stave > path")].map(firstY));
  const over = [...svg.querySelectorAll(":scope > path, :scope > text, :scope > rect")];
  const html = (group: string, onIt: (y: number) => boolean) =>
    placesOut(svg.querySelector(group)?.outerHTML ?? "") +
    numbersOut(
      over
        .filter((el) => onIt(firstY(el)))
        .map((el) => el.outerHTML)
        .join(""),
    );
  const drawn = {
    notation: html(".vf-notation", (y) => y <= notationBottom),
    tab: html(".vf-tabmarks", (y) => y > notationBottom),
  };
  score.remove();
  return drawn;
}

test.each(Object.entries(PLACES) as [NoteMark, (typeof PLACES)[NoteMark]][])(
  "%s is drawn on the staves PLACES gives it: %s",
  async (mark, place) => {
    const [marked, plain] = SAMPLES[mark];
    const [on, off] = [await staves(marked, true), await staves(plain, true)];
    expect({ notation: on.notation !== off.notation, tab: on.tab !== off.tab }).toEqual({
      notation: place !== "tab",
      tab: place !== "notation",
    });
    // With the notation off, the tab shows every mark.
    const [tabOn, tabOff] = [await staves(marked, false), await staves(plain, false)];
    expect(tabOn.tab).not.toBe(tabOff.tab);
  },
);
