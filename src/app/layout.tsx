import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Nav } from "@/components/nav";
import { fonts as paperFonts } from "@/designs/paper/fonts";
import "./globals.css";
// The design. Its rules are scoped to html[data-design="paper"] and are not in a layer, so they win over the utility
// classes.
import "@/designs/paper/theme.css";

const inter = Inter({ variable: "--font-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { template: "THX Guitar Practice - %s", default: "THX Guitar Practice" },
  description: "Chords, scales, a chord finder and songs to play along with",
};

// Sets dark mode before the first paint. ?mode=dark|light overrides the saved choice, for screenshots.
const themeScript = `try{var t=new URLSearchParams(location.search).get("mode")||localStorage.theme;if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-design="paper"
      className={`${inter.variable} ${paperFonts} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex h-dvh flex-col">
        <Nav />
        {children}
      </body>
    </html>
  );
}
