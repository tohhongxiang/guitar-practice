import { midiName, pretty, TUNING } from "@/lib/music";

/** How far the outline of a scale position stands from the centre of a note: its radius of 12, then 10 of space. */
const BOX_PAD = 22;
/** The width of the outline of the position that plays, the widest outline. */
const BOX_LINE = 5;
/** How strong the notes and the boxes that do not play are drawn. They show where the scale goes on: they are not
 * for reading until they play. */
export const FAINT = 0.5;
/** On a phone the string names are a column over the left edge of the board, 10 wide (finder.css). */
export const PHONE_NAMES = 10;
/** The centre of an open note, from the left edge of the board: clear of the string names on a phone, with room for
 * the outline of a position around it. */
const OPEN = PHONE_NAMES + BOX_PAD + BOX_LINE / 2 + 1.5;

// The neck of the chord finder: its sizes, and its strings, frets and inlays. The home page and the scales draw it too.
export const FRETS = 15,
  LABEL = 30,
  NUT = LABEL + OPEN + 24,
  FW = 65,
  SG = 36;
const TOP = 26;
const INLAYS = [3, 5, 7, 9, 15];
/** The y of a string: string 0 is the low E, at the bottom. */
export const y = (s: number) => TOP + (5 - s) * SG;
/** The x of a note on a fret: fret 0 is an open string, left of the nut. */
export const cx = (f: number) => (f === 0 ? LABEL + OPEN : NUT + (f - 0.5) * FW);
export const width = (frets = FRETS) => NUT + frets * FW + 12;
/** The x-range of the outline around notes at these frets, for a frame that keeps it in view. */
export const boxSpan = (frets: number[]): [number, number] => [
  cx(Math.min(...frets)) - BOX_PAD - BOX_LINE,
  cx(Math.max(...frets)) + BOX_PAD + BOX_LINE,
];
export const HEIGHT = y(0) + 40;

/** The neck from the nut to the last fret, with the fret numbers under it. Notes go on top, as children of the same SVG.
 * The design gives the inlays, the fret numbers, the ring of a note and the outline of a position their ink.
 * `bare` frets have no inlay dots: a dot between two notes reads as a stray mark. */
export function Neck({ frets = FRETS, bare = [] }: { frets?: number; bare?: number[] }) {
  return (
    <>
      {INLAYS.filter((f) => f <= frets && !bare.includes(f)).map((f) => (
        <circle key={f} data-slot="inlay" cx={cx(f)} cy={(y(2) + y(3)) / 2} r={6} />
      ))}
      {frets >= 12 &&
        !bare.includes(12) &&
        [y(1) + SG / 2, y(4) - SG / 2].map((cy) => <circle key={cy} data-slot="inlay" cx={cx(12)} cy={cy} r={6} />)}
      {Array.from({ length: frets }, (_, i) => (
        <line
          key={i}
          x1={NUT + (i + 1) * FW}
          x2={NUT + (i + 1) * FW}
          y1={y(5)}
          y2={y(0)}
          stroke="var(--string)"
          strokeWidth={1.5}
        />
      ))}
      <line x1={NUT} x2={NUT} y1={y(5) - 1} y2={y(0) + 1} stroke="currentColor" strokeWidth={5} />
      {Array.from({ length: 6 }, (_, s) => (
        <line
          key={s}
          x1={NUT}
          x2={width(frets) - 12}
          y1={y(s)}
          y2={y(s)}
          stroke="var(--string)"
          strokeWidth={2.6 - s * 0.3}
        />
      ))}
      {Array.from({ length: frets + 1 }, (_, f) => (
        <text key={f} data-slot="fret-number" x={cx(f)} y={HEIGHT - 8} fontSize="14" textAnchor="middle">
          {f}
        </text>
      ))}
    </>
  );
}

/** A note on the board, with its name in it (sharps, unless a `name` spells it, and none for `null`). The root is
 * solid. The note that plays has a ring around it. */
export function NoteDot({
  s,
  f,
  root = false,
  active = false,
  name = midiName(TUNING[s] + f),
}: {
  s: number;
  f: number;
  root?: boolean;
  active?: boolean;
  name?: string | null;
}) {
  return (
    <>
      {active && <circle data-slot="note-ring" cx={cx(f)} cy={y(s)} r={16.5} strokeWidth={3} className="fill-none" />}
      <circle
        cx={cx(f)}
        cy={y(s)}
        r={12}
        strokeWidth={2}
        className={root ? "fill-ink stroke-ink" : "fill-paper stroke-ink"}
      />
      {name !== null && (
        <text
          x={cx(f)}
          y={y(s) + 4.5}
          fontSize="12.5"
          fontWeight="700"
          textAnchor="middle"
          className={root ? "fill-paper" : "fill-ink"}
        >
          {pretty(name)}
        </text>
      )}
    </>
  );
}

type Point = [number, number];

/** A closed path through `points`, with each corner rounded by up to `r`. Points where the line goes straight on are
 * left out, so they get no corner. */
function roundedPath(points: Point[], r: number) {
  const corners = points.filter((p, i) => {
    const [a, b] = [points.at(i - 1)!, points[(i + 1) % points.length]];
    return !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1]));
  });
  const toward = (p: Point, q: Point): Point => {
    const k = Math.min(r, Math.hypot(q[0] - p[0], q[1] - p[1]) / 2) / Math.hypot(q[0] - p[0], q[1] - p[1]);
    return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  };
  return `${corners
    .map((p, i) => {
      const [from, to] = [toward(p, corners.at(i - 1)!), toward(p, corners[(i + 1) % corners.length])];
      return `${i ? "L" : "M"}${from} Q${p} ${to}`;
    })
    .join(" ")}Z`;
}

/** The outline of a position of a scale. On each string it runs from the lowest note to the highest, so the outline
 * steps where one string reaches further than the next. The number of the position is on its top edge. */
export function PositionBox({
  notes,
  label,
  active = false,
}: {
  notes: { string: number; fret: number }[];
  label: string;
  active?: boolean;
}) {
  const strings = [0, 1, 2, 3, 4, 5].filter((s) => notes.some((n) => n.string === s));
  const right: Point[] = [];
  const left: Point[] = [];
  strings.forEach((s, i) => {
    const xs = notes.filter((n) => n.string === s).map((n) => cx(n.fret));
    const [lo, hi] = [Math.min(...xs) - BOX_PAD, Math.max(...xs) + BOX_PAD];
    // Between two strings the outline steps at the line halfway between them.
    const below = i === 0 ? y(s) + BOX_PAD : (y(strings[i - 1]) + y(s)) / 2;
    const above = i === strings.length - 1 ? y(s) - BOX_PAD : (y(s) + y(strings[i + 1])) / 2;
    right.push([hi, below], [hi, above]);
    left.unshift([lo, above], [lo, below]);
  });
  const [top] = left;
  return (
    <g data-slot="position-box" data-active={active || undefined} opacity={active ? undefined : FAINT}>
      <path d={roundedPath([...right, ...left], 8)} strokeWidth={active ? BOX_LINE : 1.5} className="fill-none" />
      <text
        x={(top[0] + right.at(-1)![0]) / 2}
        y={Math.max(top[1] + 4.5, 10)}
        fontSize="13"
        fontWeight="700"
        textAnchor="middle"
        strokeWidth={5}
        // Round: a mitre gives the paper around the number a spike at a sharp corner of a "5".
        strokeLinejoin="round"
        paintOrder="stroke"
        className="fill-ink stroke-paper"
      >
        {label}
      </text>
    </g>
  );
}
