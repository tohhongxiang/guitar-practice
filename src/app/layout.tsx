import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { DesignSwitch } from "@/components/design-switch";
import { Nav } from "@/components/nav";
import { fonts as bookFonts } from "@/designs/book/fonts";
import { fonts as paperFonts } from "@/designs/paper/fonts";
import { fonts as wildFonts } from "@/designs/wild/fonts";
import "./globals.css";
// TEMPORARY: the candidate designs. Each file is scoped to html[data-design="<name>"] and is not in a layer,
// so its rules win over the utility classes. Keep one, then move its tokens into globals.css.
import "@/designs/book/theme.css";
import "@/designs/paper/theme.css";
import "@/designs/wild/theme.css";

const inter = Inter({ variable: "--font-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { template: "THX Guitar Practice - %s", default: "THX Guitar Practice" },
  description: "Chords, scales, a chord finder and songs to play along with",
};

// Sets dark mode and the design before the first paint.
// TEMPORARY: ?design=<name>, ?mode=dark|light and ?shot (hides the design switch) are for screenshots.
const themeScript = `var d=document.documentElement;d.dataset.design="paper";try{var p=new URLSearchParams(location.search),t=p.get("mode")||localStorage.theme,g=p.get("design")||localStorage.design;if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))d.classList.add("dark");if(g==="wild"||g==="book")d.dataset.design=g;if(p.has("shot"))d.dataset.shot=""}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${paperFonts} ${wildFonts} ${bookFonts} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex h-dvh flex-col">
        <Nav />
        {children}
        <DesignSwitch />
      </body>
    </html>
  );
}
