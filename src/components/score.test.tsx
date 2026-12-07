import { expect, mock, spyOn, test } from "bun:test";
import { act, createEvent, fireEvent, render, waitFor } from "@testing-library/react";
import { SONGS } from "@/lib/library";
import { eventAt, loadSong, type Section, timeline } from "@/lib/songs";
import { Score } from "./score";
import * as engine from "./score-engine";
import * as vexflow from "./score-vexflow";
import { fitWidths } from "./score-render";
import { at, stubMeasurements } from "../../test/score";

stubMeasurements();

const noSection = { section: null, onSection: () => {}, onClear: () => {} };
const song = SONGS.find((s) => s.slug === "on-broadway") ?? SONGS[0];
const bars = song.parts[0].bars;

test("draws the part in rows, marks the playing note and seeks to the note clicked", async () => {
  const onSeek = mock<(index: number) => void>(() => {});
  const { container, rerender } = render(
    <Score song={song} bars={bars} notation {...at(-1)} follow={false} onSeek={onSeek} {...noSection} />,
  );
  // The first drawing goes row by row: it is whole when the skeleton is gone.
  await waitFor(
    () => {
      expect(container.querySelectorAll("[data-row] svg").length).toBeGreaterThan(1);
      // A boolean: a failed check that prints the whole skeleton, on every change of the page, never ends.
      expect(container.querySelector("[data-slot=score-skeleton]") === null).toBe(true);
    },
    { timeout: 10_000 },
  );
  expect(container.textContent).toContain("♩︎ = 120Soul");
  expect(container.querySelector(".vf-active")).toBeNull();

  const notes = timeline(bars);
  const first = notes.findIndex(({ event }) => event.notes.length > 0);
  rerender(<Score song={song} bars={bars} notation {...at(first)} follow={false} onSeek={onSeek} {...noSection} />);
  const firstMarks = [...container.querySelectorAll(".vf-active")];
  expect(firstMarks.length).toBeGreaterThan(0);
  // The next note takes the mark: the note before it is no longer marked.
  const second = notes.findIndex(({ event }, i) => i > first && event.notes.length > 0);
  rerender(<Score song={song} bars={bars} notation {...at(second)} follow={false} onSeek={onSeek} {...noSection} />);
  const secondMarks = [...container.querySelectorAll(".vf-active")];
  expect(secondMarks.length).toBeGreaterThan(0);
  expect(firstMarks.some((el) => el.classList.contains("vf-active"))).toBe(false);
  rerender(<Score song={song} bars={bars} notation {...at(first)} follow={false} onSeek={onSeek} {...noSection} />);

  const row = container.querySelector("[data-row]");
  if (!row) throw new Error("no rows drawn");
  // The test page has no layout: every row and bar is at the same place, so a point is in the first bar.
  const pointer = { isPrimary: true, button: 0, pointerId: 1, clientY: 0 };
  // A press that does not move is a click on a note.
  fireEvent.pointerDown(row, { ...pointer, clientX: 0 });
  fireEvent.pointerMove(row, { ...pointer, clientX: 3 });
  fireEvent.pointerUp(row, { ...pointer, clientX: 3 });
  expect(onSeek).toHaveBeenCalledWith(0);

  // A drag across bars marks a section, and does not move the playhead.
  const onSection = mock<(section: Section) => void>(() => {});
  const onClear = mock(() => {});
  const withSection = (section: Section | null) => (
    <Score
      song={song}
      bars={bars}
      notation
      {...at(first)}
      follow={false}
      onSeek={onSeek}
      section={section}
      onSection={onSection}
      onClear={onClear}
    />
  );
  rerender(withSection(null));
  onSeek.mockClear();
  fireEvent.pointerDown(row, { ...pointer, clientX: 0 });
  fireEvent.pointerMove(row, { ...pointer, clientX: 40 });
  expect(container.querySelectorAll("[data-slot=section]")).toHaveLength(1);
  fireEvent.pointerUp(row, { ...pointer, clientX: 40 });
  expect(onSection).toHaveBeenCalledWith({ from: 0, to: 0 });
  expect(onSeek).not.toHaveBeenCalled();
  expect(container.querySelector("[data-slot=section]")).toBeNull();

  // A fast drag: its end comes before the page draws its first move.
  act(() => {
    for (const [type, clientX] of [
      ["pointerDown", 0],
      ["pointerMove", 40],
      ["pointerUp", 40],
    ] as const)
      row.dispatchEvent(createEvent[type](row, { ...pointer, clientX }));
  });
  expect(onSection).toHaveBeenCalledTimes(2);
  expect(onSeek).not.toHaveBeenCalled();
  onSection.mockClear();

  // While a drag is on, the page does not follow the playhead to another row: the bars stay under the pointer.
  const scrolled = spyOn(HTMLElement.prototype, "scrollIntoView");
  const follow = (active: number) => (
    <Score
      song={song}
      bars={bars}
      notation
      {...at(active)}
      follow
      onSeek={onSeek}
      section={null}
      onSection={onSection}
      onClear={() => {}}
    />
  );
  fireEvent.pointerDown(row, { ...pointer, clientX: 0 });
  fireEvent.pointerMove(row, { ...pointer, clientX: 40 });
  rerender(follow(notes.length - 1));
  expect(scrolled).not.toHaveBeenCalled();
  fireEvent.pointerUp(row, { ...pointer, clientX: 40 });
  rerender(follow(first));
  expect(scrolled).toHaveBeenCalled();
  onSection.mockClear();
  rerender(withSection(null));

  // Another part has no drawing yet when its first note is the playhead: the page does not go to a row of the old
  // drawing.
  scrolled.mockClear();
  const other = loadSong({
    slug: "o",
    title: "O",
    artist: "T",
    bpm: 100,
    key: "C",
    parts: [{ name: "G", bars: ["e0:16"] }],
  });
  const otherBars = other.parts[0].bars;
  rerender(<Score song={other} bars={otherBars} notation {...at(0)} follow onSeek={onSeek} {...noSection} />);
  expect(scrolled).not.toHaveBeenCalled();
  // Its notes are not the notes of the old drawing that is still in view: a click there goes nowhere.
  const oldRow = container.querySelector("[data-row]") as Element;
  fireEvent.pointerDown(oldRow, { ...pointer, clientX: 0 });
  fireEvent.pointerUp(oldRow, { ...pointer, clientX: 0 });
  expect(onSeek).not.toHaveBeenCalled();
  rerender(withSection(null));
  // The new drawing takes the place of the old one when it is whole.
  await waitFor(() => expect(container.querySelector("[aria-busy]") === null).toBe(true));
  expect(container.querySelectorAll("[data-row]").length).toBeGreaterThan(1);

  // A press that the browser takes away, to scroll the page, does nothing.
  fireEvent.pointerDown(row, { ...pointer, clientX: 0 });
  fireEvent.pointerMove(row, { ...pointer, clientX: 40 });
  fireEvent.pointerCancel(row, { ...pointer, clientX: 40 });
  expect(onSection).not.toHaveBeenCalled();
  expect(onSeek).not.toHaveBeenCalled();

  // A section has one box for each row that holds a bar of it, and a button that clears it.
  rerender(withSection({ from: 1, to: bars.length - 1 }));
  const rows = container.querySelectorAll("[data-row]").length;
  expect(container.querySelectorAll("[data-slot=section]")).toHaveLength(rows);
  fireEvent.click(container.querySelector("[data-slot=section-clear]") as Element);
  expect(onClear).toHaveBeenCalledTimes(1);

  // A new section brings the row of its playhead into view, also when the playhead did not move. A cleared section
  // leaves the page where it is. Here every row is under the view.
  const rect = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 0, width: 0, height: bottom - top });
  const placed = spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return (this.hasAttribute("data-row") ? rect(900, 1100) : rect(0, 800)) as DOMRect;
  });
  rerender(withSection(null));
  scrolled.mockClear();
  rerender(withSection({ from: 0, to: 0 }));
  expect(scrolled).toHaveBeenCalledTimes(1);
  rerender(withSection(null));
  expect(scrolled).toHaveBeenCalledTimes(1);
  placed.mockRestore();
}, 30_000);

test("the rows of the first drawing work while the rows under them still draw", async () => {
  const long = SONGS.find((s) => s.slug === "welcome-to-the-black-parade");
  if (!long) throw new Error("the test needs a long song");
  const longBars = long.parts[0].bars;
  const onSeek = mock<(index: number) => void>(() => {});
  const score = (active: number) => (
    <Score song={long} bars={longBars} notation {...at(active)} follow={false} onSeek={onSeek} {...noSection} />
  );
  const { container, rerender } = render(score(-1));
  await waitFor(
    () => {
      expect(container.querySelector("[data-row]") === null).toBe(false);
      expect(container.querySelector("[data-slot=score-skeleton]") === null).toBe(false);
    },
    { timeout: 10_000 },
  );
  const row = container.querySelector("[data-row]") as Element;
  const pointer = { isPrimary: true, button: 0, pointerId: 1, clientX: 0, clientY: 0 };
  fireEvent.pointerDown(row, pointer);
  fireEvent.pointerUp(row, pointer);
  expect(onSeek).toHaveBeenCalledWith(0);
  rerender(score(0));
  expect(container.querySelector("[data-slot=playhead]")?.hasAttribute("hidden")).toBe(false);
  // Still drawing, and the skeleton still stands for the rows to come.
  expect(container.querySelector("[aria-busy]") === null).toBe(false);
  expect(container.querySelector("[data-slot=score-skeleton]") === null).toBe(false);
  await waitFor(() => expect(container.querySelector("[data-slot=score-skeleton]") === null).toBe(true), {
    timeout: 10_000,
  });
}, 30_000);

test("only the rows near the view have their drawing in the page, and a scroll brings the next ones", async () => {
  const long = SONGS.find((s) => s.slug === "welcome-to-the-black-parade");
  if (!long) throw new Error("the test needs a long song");
  // The test page has no layout: here each row is 300px under the one before, and the page is scrolled this far.
  let scrolled = 0;
  spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const row = this.hasAttribute("data-row");
    const top = row && this.parentElement ? [...this.parentElement.children].indexOf(this) * 300 - scrolled : 0;
    return { top, bottom: row ? top + 290 : 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: top } as DOMRect;
  });
  const { container } = render(
    <Score
      song={long}
      bars={long.parts[0].bars}
      notation
      {...at(-1)}
      follow={false}
      onSeek={() => {}}
      {...noSection}
    />,
  );
  await waitFor(() => expect(container.querySelector("[data-slot=score-skeleton]") === null).toBe(true), {
    timeout: 20_000,
  });
  const drawn = () =>
    [...container.querySelectorAll("[data-row]")].flatMap((row, i) => (row.querySelector("svg") ? [i] : []));
  // The view is 768px high: a row shows up to one and a half views from it.
  await waitFor(() => expect(drawn()).toEqual([0, 1, 2, 3, 4, 5, 6]), { timeout: 10_000 });
  scrolled = 9000;
  fireEvent.scroll(document);
  await waitFor(() => expect(drawn()).toEqual([26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36]), { timeout: 10_000 });
}, 30_000);

test("a score of one bar a row gives each row its place at once, and asks for the rows in view first", async () => {
  const long = SONGS.find((s) => s.slug === "welcome-to-the-black-parade");
  if (!long) throw new Error("the test needs a long song");
  const longBars = long.parts[0].bars;
  const firstNote = (bar: number) => longBars.slice(0, bar).reduce((sum, b) => sum + b.events.length, 0);
  // A phone: the score is 358px wide.
  const wide = globalThis.ResizeObserver;
  class Narrow extends wide {
    constructor(report: (entries: { contentRect: { width: number } }[]) => void) {
      super((() => report([{ contentRect: { width: 358 } }])) as unknown as ResizeObserverCallback);
    }
  }
  Object.assign(globalThis, { ResizeObserver: Narrow });
  // Each row is 300px under the one before, and the page is scrolled this far.
  let scrolled = 0;
  const placed = spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const row = this.hasAttribute("data-row");
    const top = row && this.parentElement ? [...this.parentElement.children].indexOf(this) * 300 - scrolled : 0;
    return { top, bottom: row ? top + 290 : 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: top } as DOMRect;
  });
  // The engine of this test draws the rows that the test asks it for.
  let give: engine.OnRows = () => {};
  let fail = () => {};
  const look = mock<(bar: number) => void>(() => {});
  const draws = spyOn(engine, "drawScore").mockImplementation((_input, _score, onRows, onFail) => {
    give = onRows;
    fail = onFail;
    return { stop: () => {}, look };
  });
  const row = (bar: number) => ({
    bar,
    svg: `<svg><g id="n${bar}"></g></svg>`,
    height: 200,
    bars: [{ x: 8, width: 349 }],
    notes: longBars[bar].events.map((_, k) => ({ x: 100 + 10 * k, ids: [`n${bar}`] })),
  });
  const onSeek = mock<(index: number) => void>(() => {});
  try {
    const score = (notation: boolean, note = -1) => (
      <Score
        song={long}
        bars={longBars}
        notation={notation}
        {...at(note)}
        follow={false}
        onSeek={onSeek}
        {...noSection}
      />
    );
    const { container, rerender } = render(score(true));
    const rows = () => [...container.querySelectorAll<HTMLElement>("[data-row]")];
    const skeleton = () => container.querySelector("[data-slot=score-skeleton]") !== null;
    await waitFor(() => expect(draws).toHaveBeenCalled());
    // Each bar has its row before the engine gives a drawing, under the skeleton.
    expect([rows().length, skeleton()]).toEqual([longBars.length, true]);
    // An engine that fails before its first row: the message stands in place of the rows, and Try again brings them.
    act(() => fail());
    expect([rows().length, container.querySelector("[role=alert]") !== null]).toEqual([0, true]);
    fireEvent.click(container.querySelector("[data-slot=empty] button") as Element);
    await waitFor(() => expect(rows().length).toBe(longBars.length));

    act(() => give([row(0)], false));
    // Each row is as high as a row of the skeleton until its drawing comes. The score still draws.
    await waitFor(() => expect(skeleton()).toBe(false));
    expect(rows().length).toBe(longBars.length);
    expect(container.querySelector("[aria-busy]") === null).toBe(false);
    expect(rows().map((r) => r.style.height)).toEqual(["200px", ...longBars.slice(1).map(() => "290px")]);
    expect(rows().flatMap((r, i) => (r.querySelector("svg") ? [i] : []))).toEqual([0]);

    // The page goes to row 30: the engine hears of the row over it.
    scrolled = 9000;
    fireEvent.scroll(document);
    expect(look).toHaveBeenLastCalledWith(29);
    // A press on a row with no drawing yet goes to the first note of its bar.
    const pointer = { isPrimary: true, button: 0, pointerId: 1, clientX: 120, clientY: 0 };
    fireEvent.pointerDown(rows()[30], pointer);
    fireEvent.pointerUp(rows()[30], pointer);
    expect(onSeek).toHaveBeenLastCalledWith(firstNote(30));
    // The playhead waits for the drawing: the notes of the row are not at their places yet.
    const playhead = container.querySelector("[data-slot=playhead]") as HTMLElement;
    rerender(score(true, firstNote(30)));
    expect(playhead.hidden).toBe(true);

    // Its drawing comes before those of the rows over it, and the row works.
    act(() => give([row(30), row(31)], false));
    await waitFor(() => expect(rows()[30].querySelector("#n30") === null).toBe(false));
    expect(playhead.hidden).toBe(false);
    expect(rows()[30].style.height).toBe("200px");
    expect(rows()[29].querySelector("svg")).toBeNull();
    fireEvent.pointerDown(rows()[30], pointer);
    fireEvent.pointerUp(rows()[30], pointer);
    expect(onSeek).toHaveBeenLastCalledWith(firstNote(30) + 2);

    // Another view before the score is whole: the rows of the new drawing take the place of the old rows at once,
    // so the page keeps its length, and the engine starts where the page is.
    rerender(score(false));
    expect(rows().length).toBe(longBars.length);
    expect(rows().every((r) => r.style.height === "165px")).toBe(true);
    expect(draws.mock.calls.at(-1)?.[4]).toBe(29);

    act(() =>
      give(
        longBars.map((_, bar) => row(bar)),
        true,
      ),
    );
    await waitFor(() => expect(container.querySelector("[aria-busy]") === null).toBe(true));
    expect(rows().every((r) => r.style.height === "200px")).toBe(true);
  } finally {
    Object.assign(globalThis, { ResizeObserver: wide });
    placed.mockRestore();
    draws.mockRestore();
  }
}, 30_000);

test("a worker that cannot draw leaves the score to the page", async () => {
  // A browser with workers and a canvas for them, and a worker that fails each drawing, as one with no fonts does.
  class NoFonts {
    onmessage?: (event: { data: object }) => void;
    postMessage({ job, draw }: { job: number; draw?: object }) {
      if (draw) queueMicrotask(() => this.onmessage?.({ data: { job, rows: [], done: true, failed: true } }));
    }
    terminate() {}
  }
  const real = globalThis.Worker;
  Object.assign(globalThis, { Worker: NoFonts, OffscreenCanvas: class {} });
  try {
    const { container } = render(
      <Score song={song} bars={bars} notation {...at(-1)} follow={false} onSeek={() => {}} {...noSection} />,
    );
    await waitFor(() => expect(container.querySelector("[data-slot=score-skeleton]") === null).toBe(true), {
      timeout: 10_000,
    });
    expect(container.querySelectorAll("[data-row] svg").length).toBeGreaterThan(1);
    expect(container.querySelector("[role=alert]")).toBeNull();
  } finally {
    Object.assign(globalThis, { Worker: real });
    Reflect.deleteProperty(globalThis, "OffscreenCanvas");
  }
});

test("a score whose VexFlow did not load says so, and draws after Try again, with the focus on the score", async () => {
  const load = spyOn(vexflow, "loadVexFlow")
    .mockRejectedValueOnce(new Error("offline"))
    .mockRejectedValueOnce(new Error("offline"));
  try {
    const { container, findByRole } = render(
      <Score song={song} bars={bars} notation {...at(-1)} follow={false} onSeek={() => {}} {...noSection} />,
    );
    const alert = await findByRole("alert");
    expect(alert.textContent).toBe("The score did not load.");
    expect(container.querySelector("[aria-busy]") === null).toBe(true);
    // A try that fails again says so again: a new alert.
    fireEvent.click(await findByRole("button", { name: "Try again" }));
    await waitFor(() => expect(container.querySelector("[role=alert]") !== alert).toBe(true));
    const retry = await findByRole("button", { name: "Try again" });
    retry.focus();
    fireEvent.click(retry);
    expect(retry.textContent).toBe("Loading…");
    await waitFor(() => expect(container.querySelector("[data-row] svg") !== null).toBe(true), { timeout: 10_000 });
    expect(container.querySelector("[role=alert]")).toBeNull();
    expect(document.activeElement?.getAttribute("data-slot")).toBe("score");
  } finally {
    load.mockRestore();
  }
});

test("a grace note's slur joins the chord note on its own string", async () => {
  const graced = loadSong({
    slug: "grace",
    title: "Grace",
    artist: "Test",
    bpm: 100,
    key: "C",
    parts: [{ name: "Guitar", bars: ["e(3)5+A2:16"] }],
  });
  const { container } = render(
    <Score
      song={graced}
      bars={graced.parts[0].bars}
      notation
      {...at(-1)}
      follow={false}
      onSeek={() => {}}
      {...noSection}
    />,
  );
  const slurs = () => [...container.querySelectorAll(".vf-stavetie path")];
  await waitFor(() => expect(slurs().length).toBe(2), { timeout: 10_000 });
  for (const slur of slurs()) {
    // "M x y Q cx cy x y ...": the slur's two ends.
    const [, from, , , , to] = (slur.getAttribute("d") ?? "").match(/-?[\d.]+/g)!.map(Number);
    expect(Math.abs(from - to)).toBeLessThan(15);
  }
}, 30_000);

test("each slide of a chord ends at the fret number of its own string", async () => {
  const slid = loadSong({
    slug: "slide",
    title: "Slide",
    artist: "Test",
    bpm: 100,
    key: "C",
    parts: [{ name: "Guitar", bars: ["B8+G6:1 B10s+G8s:1 B8:2 B8:4 B8:8"] }],
  });
  const { container } = render(
    <Score
      song={slid}
      bars={slid.parts[0].bars}
      notation={false}
      {...at(-1)}
      follow={false}
      onSeek={() => {}}
      {...noSection}
    />,
  );
  await waitFor(() => expect(container.querySelector("[data-slot=score-skeleton]") === null).toBe(true), {
    timeout: 10_000,
  });
  // A slide is a slanted line, 6px high: "M x y L x y".
  const ends = [...container.querySelectorAll("[data-row] path")]
    .map((path) => (path.getAttribute("d") ?? "").match(/-?[\d.]+/g)?.map(Number) ?? [])
    .filter((d) => d.length === 4 && d[0] !== d[2] && Math.abs(d[1] - d[3]) === 6)
    .map((d) => d[2]);
  // The numbers in the order of the page: 6 and 8, then 8 and 10 that the slides go to.
  const lefts = [...container.querySelectorAll(".vf-tabnote > text")].map((text) => Number(text.getAttribute("x")));
  expect(ends.sort()).toEqual([lefts[2] - 2, lefts[3] - 2].sort());
}, 30_000);

test("a row holds fewer bars where fast notes at two-digit frets need the room", async () => {
  const run = (fret: number) =>
    loadSong({
      slug: "run",
      title: "Run",
      artist: "Test",
      bpm: 100,
      key: "C",
      parts: [{ name: "Guitar", bars: Array<string>(4).fill(`e${fret}:1*16`) }],
    });
  const firstBars = async (song: ReturnType<typeof run>) => {
    const { container, unmount } = render(
      <Score
        song={song}
        bars={song.parts[0].bars}
        notation
        {...at(-1)}
        follow={false}
        onSeek={() => {}}
        {...noSection}
      />,
    );
    await waitFor(() => expect(container.querySelector("[data-slot=score-skeleton]") === null).toBe(true), {
      timeout: 10_000,
    });
    const starts = [...container.querySelectorAll<HTMLElement>("[data-row]")].map((row) => row.dataset.bar);
    unmount();
    return starts;
  };
  // Four bars fit one row of 1100px at one digit a note. At two digits a bar needs more than a quarter of the row.
  expect(await firstBars(run(5))).toEqual(["0"]);
  expect((await firstBars(run(12))).length).toBeGreaterThan(1);
}, 30_000);

test("fitWidths widens a crowded bar and keeps the others even", () => {
  expect(fitWidths([100, 300, 100, 100], 800)).toEqual([
    166.66666666666666, 300, 166.66666666666666, 166.66666666666666,
  ]);
  expect(fitWidths([100, 100], 400)).toEqual([200, 200]);
  // Too little room for all: each bar keeps its part of the need.
  expect(fitWidths([300, 100], 200)).toEqual([150, 50]);
});

test("draws section letters, texts, repeat counts, slashes, repeat-bar signs and grace slides, with and without notation", async () => {
  const marked = loadSong({
    slug: "t",
    title: "T",
    artist: "A",
    bpm: 90,
    key: "Bb",
    parts: [
      {
        name: "Gtr",
        bars: [
          { notes: "r:4", pickup: true },
          { notes: "G(4s)6:8 B5<:8", section: "A", text: "Develop", repeat: "start" },
          { simile: true },
          { notes: "/:4*4", repeat: "end", times: 3 },
          "/:16",
          "/~:16",
          "B7:4 B7~u:4 B7r:8",
          // A grace chord with one slur, vibrato over a tie, a tied note in brackets, triplets.
          { notes: "e(4)5+G(5)6:8/3*3 G6v:4 G6~=v:4", tabText: "w/pick" },
        ],
      },
    ],
  });
  for (const notation of [true, false]) {
    const { container, unmount } = render(
      <Score
        song={marked}
        bars={marked.parts[0].bars}
        notation={notation}
        {...at(-1)}
        follow={false}
        onSeek={() => {}}
        {...noSection}
      />,
    );
    await waitFor(() => expect(container.querySelector("[data-slot=score-skeleton]") === null).toBe(true), {
      timeout: 10_000,
    });
    const texts = [...container.querySelectorAll("[data-row] text")].map((el) => el.textContent);
    // The repeat-bar sign is Bravura's, and the pickup has no number.
    for (const text of ["A", "Develop", "Play 3 times", "", "1", "w/pick", "[6]"]) expect(texts).toContain(text);
    // A bend in steps prints the frets it sounds at, in brackets, under BU and BD.
    for (const text of ["BU", "(8)", "BD", "(7)"]) expect(texts).toContain(text);
    unmount();
  }
});

test("the playhead moves on through a note to the next, and the lead shows where a count-in is", async () => {
  const song = loadSong({
    slug: "t",
    title: "T",
    artist: "A",
    bpm: 100,
    key: "C",
    parts: [{ name: "G", bars: ["e0:8 e0:8", "e0:16"] }],
  });
  // A position here is a note and how far into it the song is: 0.5 is halfway through the first note.
  const score = (
    pos: number,
    lead: number | null = null,
    nextAt?: (pos: number) => number,
    section = null as Section | null,
  ) => (
    <Score
      song={song}
      bars={song.parts[0].bars}
      notation
      playhead={{ getPos: () => pos, getLead: () => lead, subscribe: () => () => {} }}
      noteAt={Math.floor}
      passed={(p) => p % 1}
      nextAt={nextAt}
      follow={false}
      onSeek={() => {}}
      {...noSection}
      section={section}
    />
  );
  const { container, rerender } = render(score(0));
  await waitFor(() => expect(container.querySelector("[data-slot=score-skeleton]") === null).toBe(true), {
    timeout: 10_000,
  });
  const left = (slot: string) => {
    const { style } = container.querySelector(`[data-slot=${slot}]`) as HTMLElement;
    return parseFloat(style.left) + (parseFloat(style.translate) || 0);
  };
  const first = left("playhead");
  rerender(score(1));
  const second = left("playhead");
  expect(second).toBeGreaterThan(first);
  rerender(score(0.5));
  expect(left("playhead")).toBeCloseTo((first + second) / 2);
  expect(container.querySelector("[data-slot=lead]")?.hasAttribute("hidden")).toBe(true);
  rerender(score(1, 0));
  expect(container.querySelector("[data-slot=lead]")?.hasAttribute("hidden")).toBe(false);
  expect([left("lead"), left("playhead")]).toEqual([first, second]);
  // Over the barline to the first note of the next bar.
  rerender(score(2));
  const third = left("playhead");
  rerender(score(1.5));
  expect(left("playhead")).toBeCloseTo((second + third) / 2);
  // A repeat back to the first note: the playhead goes on only to the end of the bar, before the next note.
  rerender(score(1.5, null, () => 0));
  expect(left("playhead")).toBeGreaterThan(second);
  expect(left("playhead")).toBeLessThan((second + third) / 2);
  // So does a section that ends at the bar: its loop goes back.
  rerender(score(1.5, null, undefined, { from: 0, to: 0 }));
  expect(left("playhead")).toBeLessThan((second + third) / 2);
});

test("while the song plays, the page glides from the row before the playhead's row to that row", async () => {
  // Four rows of one bar each, 300px apart, in a view 800px high that the page scrolls.
  const four = loadSong({
    slug: "g",
    title: "G",
    artist: "T",
    bpm: 100,
    key: "C",
    parts: [{ name: "G", bars: ["e0:16", "e1:16", "e2:16", "e3:16"] }],
  });
  const fourBars = four.parts[0].bars;
  const events = timeline(fourBars);
  let scrolled = 0;
  const page = document.documentElement;
  const keys = ["scrollTop", "clientHeight"];
  const originals = keys.map((key) => Object.getOwnPropertyDescriptor(page, key));
  Object.defineProperty(page, "scrollTop", {
    configurable: true,
    get: () => scrolled,
    set: (v: number) => {
      scrolled = Math.max(0, v);
    },
  });
  Object.defineProperty(page, "clientHeight", { configurable: true, value: 800 });
  const rect = spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const row = this.hasAttribute("data-row");
    const top = row && this.parentElement ? [...this.parentElement.children].indexOf(this) * 300 - scrolled : 0;
    return { top, bottom: row ? top + 290 : 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: top } as DOMRect;
  });
  let pos = 0;
  const listeners = new Set<() => void>();
  const playhead = {
    getPos: () => pos,
    getLead: () => null,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
  /** The playhead goes to `p`, for as many frames as the page takes to get where it goes. */
  const play = (p: number) =>
    act(() => {
      pos = p;
      for (let i = 0; i < 60; i++) for (const l of listeners) l();
    });
  const score = (section: Section | null, follow = true) => (
    <Score
      song={four}
      bars={fourBars}
      notation
      playhead={playhead}
      noteAt={(p) => eventAt(events, p)}
      follow={follow}
      onSeek={() => {}}
      {...noSection}
      section={section}
      barMin={2000}
    />
  );
  try {
    const { container, rerender } = render(score(null));
    await waitFor(() => expect(container.querySelectorAll("[data-row] svg")).toHaveLength(4), { timeout: 10_000 });
    // Half way through the second bar: half way from the first row to the second, less the room over a row.
    play(24);
    expect(scrolled).toBeCloseTo(150 - 12);
    // The reader scrolls: the page stays there while the playhead is in the same row, and goes on at the next one.
    scrolled = 700;
    play(28);
    expect(scrolled).toBe(700);
    play(36);
    expect(scrolled).toBeCloseTo(300 + 75 - 12);
    // A scroll during a pause holds nothing: Play takes the page back to the playhead.
    rerender(score(null, false));
    scrolled = 0;
    rerender(score(null));
    play(36);
    expect(scrolled).toBeCloseTo(300 + 75 - 12);
    // A section of one bar plays again and again: the page stays still, with the row before it in view, where its
    // count-in plays.
    rerender(score({ from: 2, to: 2 }));
    play(40);
    expect(scrolled).toBeCloseTo(300 - 12);
    play(46);
    expect(scrolled).toBeCloseTo(300 - 12);
  } finally {
    rect.mockRestore();
    keys.forEach((key, i) => {
      const original = originals[i];
      if (original) Object.defineProperty(page, key, original);
      else Reflect.deleteProperty(page, key);
    });
  }
});
