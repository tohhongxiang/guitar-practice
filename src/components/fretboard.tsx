import { midiName, pretty, TUNING } from "@/lib/music";

const NOTE_RADIUS = 12;
const BOX_GAP = 10;
const BOX_PAD = NOTE_RADIUS + BOX_GAP;
const BOX_LINE = 5;
const NEXT_LINE = 3;
export const FAINT = 0.5;
export const PHONE_NAMES = 10;
const OPEN = PHONE_NAMES + BOX_PAD + BOX_LINE / 2 + 1.5;

export const FRETS = 15,
  LABEL = 30,
  NUT = LABEL + OPEN + 24,
  FRET_WIDTH = 65,
  STRING_GAP = 36;
const TOP = 26;
const INLAYS = [3, 5, 7, 9, 15];
export const y = (s: number) => TOP + (5 - s) * STRING_GAP;
export const cx = (f: number) => (f === 0 ? LABEL + OPEN : NUT + (f - 0.5) * FRET_WIDTH);
export const width = (frets = FRETS) => NUT + frets * FRET_WIDTH + 12;
export const boxSpan = (frets: number[]): [number, number] => [
  cx(Math.min(...frets)) - BOX_PAD - BOX_LINE,
  cx(Math.max(...frets)) + BOX_PAD + BOX_LINE,
];
export const HEIGHT = y(0) + 40;

export function Neck({ frets = FRETS, bare = [] }: { frets?: number; bare?: number[] }) {
  return (
    <>
      {INLAYS.filter((f) => f <= frets && !bare.includes(f)).map((f) => (
        <circle key={f} data-slot="inlay" cx={cx(f)} cy={(y(2) + y(3)) / 2} r={6} />
      ))}
      {frets >= 12 &&
        !bare.includes(12) &&
        [y(1) + STRING_GAP / 2, y(4) - STRING_GAP / 2].map((cy) => (
          <circle key={cy} data-slot="inlay" cx={cx(12)} cy={cy} r={6} />
        ))}
      {Array.from({ length: frets }, (_, i) => (
        <line
          key={i}
          x1={NUT + (i + 1) * FRET_WIDTH}
          x2={NUT + (i + 1) * FRET_WIDTH}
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
        r={NOTE_RADIUS}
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

export function PositionBox({
  notes,
  label,
  active = false,
  next = false,
}: {
  notes: { string: number; fret: number }[];
  label: string;
  active?: boolean;
  next?: boolean;
}) {
  const strings = [0, 1, 2, 3, 4, 5].filter((s) => notes.some((n) => n.string === s));
  const right: Point[] = [];
  const left: Point[] = [];
  strings.forEach((s, i) => {
    const xs = notes.filter((n) => n.string === s).map((n) => cx(n.fret));
    const [lo, hi] = [Math.min(...xs) - BOX_PAD, Math.max(...xs) + BOX_PAD];
    const below = i === 0 ? y(s) + BOX_PAD : (y(strings[i - 1]) + y(s)) / 2;
    const above = i === strings.length - 1 ? y(s) - BOX_PAD : (y(s) + y(strings[i + 1])) / 2;
    right.push([hi, below], [hi, above]);
    left.unshift([lo, above], [lo, below]);
  });
  const [top] = left;
  return (
    <g
      data-slot="position-box"
      data-active={active || undefined}
      data-next={next || undefined}
      opacity={active || next ? undefined : FAINT}
    >
      <path
        d={roundedPath([...right, ...left], 8)}
        strokeWidth={active ? BOX_LINE : next ? NEXT_LINE : 1.5}
        className="fill-none"
      />
      <text
        x={(top[0] + right.at(-1)![0]) / 2}
        y={Math.max(top[1] + 4.5, 10)}
        fontSize="13"
        fontWeight="700"
        textAnchor="middle"
        strokeWidth={5}
        strokeLinejoin="round"
        paintOrder="stroke"
        className="fill-ink stroke-paper"
      >
        {label}
      </text>
    </g>
  );
}
