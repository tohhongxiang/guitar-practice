import { Courier_Prime } from "next/font/google";
import localFont from "next/font/local";

const hand = localFont({
  src: "./excalifont-latin.woff2",
  weight: "300 700",
  style: "normal",
  variable: "--font-paper-hand",
  display: "swap",
});

const handExt = localFont({
  src: "./excalifont-latin-ext.woff2",
  weight: "300 700",
  style: "normal",
  variable: "--font-paper-hand-ext",
  display: "swap",
  preload: false,
});

const accidentals = localFont({
  src: "./accidentals.woff2",
  weight: "300 700",
  style: "normal",
  variable: "--font-paper-accidentals",
  display: "swap",
});

const typed = Courier_Prime({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-paper-typed",
  display: "swap",
});

export const fonts = `${hand.variable} ${handExt.variable} ${accidentals.variable} ${typed.variable}`;
