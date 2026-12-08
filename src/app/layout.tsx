import type { Metadata } from "next";
import { Nav } from "@/components/nav";
import { fonts as paperFonts } from "@/designs/paper/fonts";
import "./globals.css";
import "@/designs/paper/theme.css";

export const metadata: Metadata = {
  title: { template: "THX Guitar Practice - %s", default: "THX Guitar Practice" },
  description: "Chords, scales, a chord finder and songs to play along with",
};

const themeScript = `try{var t=new URLSearchParams(location.search).get("mode")||localStorage.theme;if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${paperFonts} h-full antialiased`} suppressHydrationWarning>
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
