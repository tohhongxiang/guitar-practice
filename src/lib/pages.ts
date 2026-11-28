import { ChartNoAxesColumnIncreasingIcon, Grid3x3Icon, ListMusicIcon, SearchIcon } from "lucide-react";

/** The pages of the app. The nav bar and the home page show them with the same icons. */
export const PAGES = [
  { href: "/chords", label: "Chords", icon: Grid3x3Icon },
  { href: "/scales", label: "Scales", icon: ChartNoAxesColumnIncreasingIcon },
  { href: "/finder", label: "Chord finder", icon: SearchIcon },
  { href: "/songs", label: "Songs", icon: ListMusicIcon },
];
