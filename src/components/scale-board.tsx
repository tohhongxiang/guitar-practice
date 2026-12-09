import { useMemo } from "react";
import { boxSpan, cx, FAINT, Neck, NoteDot, PositionBox, y } from "@/components/fretboard";
import { Fretboard } from "@/components/fretboard-frame";
import { nameIn, positionsOf, type Root, type ScaleShape, scaleKey, scalePosition, TUNING } from "@/lib/music";

export function ScaleBoard({
  root,
  scale,
  runs,
  current,
  next,
  playing,
  faint = FAINT,
  follow,
  label,
}: {
  root: Root;
  scale: ScaleShape;
  runs: number[];
  current: number;
  next?: number;
  playing?: { string: number; fret: number | null };
  faint?: number;
  follow?: boolean;
  label: string;
}) {
  const neckNotes = useMemo(
    () =>
      positionsOf(root, scale, "all")
        .flatMap((n) => scalePosition(root.key, scale, n))
        .filter((note, i, all) => all.findIndex((o) => o.string === note.string && o.fret === note.fret) === i),
    [root, scale],
  );
  const tonic = scaleKey(root.key, scale).replace(/m$/, "");
  const notesOf = (n: number) => scalePosition(root.key, scale, n);
  const on = runs[current];
  const lit = on === undefined ? [] : notesOf(on);
  const rank = (n: number) => (n === on ? 2 : n === next ? 1 : 0);

  return (
    <Fretboard focus={boxSpan(notesOf(on ?? runs[0]).map((n) => n.fret))} follow={follow} label={label}>
      <Neck bare={neckNotes.map((n) => n.fret)} />
      {[...new Set(runs)]
        .sort((a, b) => rank(a) - rank(b))
        .map((n) => (
          <PositionBox key={n} notes={notesOf(n)} label={`${n + 1}`} active={n === on} next={n === next} />
        ))}
      {neckNotes.map((n) => {
        const dim = !lit.some((o) => o.string === n.string && o.fret === n.fret);
        return (
          <g key={`${n.string},${n.fret}`} data-slot="scale-note" data-dim={dim || undefined}>
            {dim && <circle cx={cx(n.fret)} cy={y(n.string)} r={13} className="fill-paper" />}
            <g opacity={dim ? faint : undefined}>
              <NoteDot
                s={n.string}
                f={n.fret}
                root={n.root}
                name={nameIn(tonic, scale, TUNING[n.string] + n.fret)}
                active={playing?.string === n.string && playing?.fret === n.fret}
              />
            </g>
          </g>
        );
      })}
    </Fretboard>
  );
}
