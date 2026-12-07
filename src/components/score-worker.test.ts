import { expect, test } from "bun:test";
import { facesOf } from "./score-worker";

test("the fonts of a style sheet are read from its text, each file with its whole address", () => {
  const css = `
    /* a comment: with a colon; and a brace } */
    @font-face{font-family:"Courier Prime";font-style:normal;font-weight:700;font-display:swap;src:url(../media/a-s.p.1.woff2)format("woff2");unicode-range:U+0000-00FF,U+0131}
    .x{color:red}
    @font-face {
      font-family: Bravura;
      src: url("./bravura.woff2?v=1;2") format("woff2");
      font-display: block;
    }
    @font-face{font-family:"hand Fallback";src:local("Arial");ascent-override:88%;size-adjust:97.5%}`;
  expect(facesOf(css, "http://localhost/_next/static/chunks/x.css")).toEqual([
    {
      family: "Courier Prime",
      src: 'url("http://localhost/_next/static/media/a-s.p.1.woff2")format("woff2")',
      descriptors: { style: "normal", weight: "700", unicodeRange: "U+0000-00FF,U+0131" },
    },
    {
      family: "Bravura",
      src: 'url("http://localhost/_next/static/chunks/bravura.woff2?v=1;2") format("woff2")',
      descriptors: {},
    },
    { family: "hand Fallback", src: 'local("Arial")', descriptors: { ascentOverride: "88%", sizeAdjust: "97.5%" } },
  ]);
});
