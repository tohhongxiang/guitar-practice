import { STRING_NAMES, type TabNote } from "@/lib/music";

const COL = 34,
  PAD = 40,
  TOP = 18,
  GAP = 22,
  PER_BAR = 4;

export function TabStaff({ notes, label, active }: { notes: TabNote[]; label: string; active: number | null }) {
  const bars = Math.ceil(notes.length / PER_BAR);
  const width = PAD + bars * PER_BAR * COL;
  const y = (string: number) => TOP + (5 - string) * GAP;
  const barX = (b: number) => (b ? PAD + b * PER_BAR * COL - 17 : 20);
  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${TOP * 2 + 5 * GAP}`} className="w-full min-w-[720px]" role="img" aria-label={label}>
        {[...STRING_NAMES].reverse().map((n, i) => (
          <g key={i}>
            <text x={4} y={TOP + i * GAP + 4.5} fontSize="13" className="fill-muted-foreground">
              {n}
            </text>
            <line
              x1={20}
              x2={barX(bars)}
              y1={TOP + i * GAP}
              y2={TOP + i * GAP}
              stroke="var(--string)"
              strokeWidth={1}
            />
          </g>
        ))}
        {Array.from({ length: bars + 1 }, (_, b) => (
          <line
            key={b}
            x1={barX(b)}
            x2={barX(b)}
            y1={y(5)}
            y2={y(0)}
            stroke={b === 0 || b === bars ? "currentColor" : "var(--string)"}
            strokeWidth={b === bars ? 3 : 1.25}
          />
        ))}
        {notes.map((n, i) => {
          const x = PAD + i * COL;
          const on = i === active;
          return (
            <g key={i}>
              <rect
                x={x - 14}
                y={y(n.string) - 10}
                width={28}
                height={20}
                rx={10}
                fill={on ? "var(--primary)" : undefined}
                className={on ? undefined : n.root ? "fill-foreground" : "fill-background"}
              />
              <text
                x={x}
                y={y(n.string) + 5.5}
                fontSize="16"
                fontWeight={n.root || on ? 700 : 500}
                textAnchor="middle"
                fill={on ? "white" : undefined}
                className={on ? undefined : n.root ? "fill-background" : "fill-foreground"}
              >
                {n.fret}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
