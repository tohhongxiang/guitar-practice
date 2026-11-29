import { ChartNoAxesColumnIncreasingIcon, Grid3x3Icon, ListMusicIcon, SearchIcon } from "lucide-react";

/** The pages of the app. The nav bar and the home page show them with the same icons. */
export const PAGES = [
  {
    href: "/chords",
    label: "Chords",
    icon: Grid3x3Icon,
    blurb: "Shapes and fingerings, by root, quality and extension.",
  },
  {
    href: "/scales",
    label: "Scales",
    icon: ChartNoAxesColumnIncreasingIcon,
    blurb: "Major, minor, pentatonic, blues and the modes, in all 12 keys.",
  },
  { href: "/finder", label: "Chord finder", icon: SearchIcon, blurb: "Fret some notes. It names the chord they make." },
  {
    href: "/songs",
    label: "Songs",
    icon: ListMusicIcon,
    blurb: "Tab and notation that play back, slowed down or looped.",
  },
];
