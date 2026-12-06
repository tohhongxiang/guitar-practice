// The songs of the app: every song folder in src/songs, loaded and checked when this module loads. The pages read it
// on the server: a song page sends only the files of its song to the browser, and the lists only cards.
import asuNoYozora from "@/songs/asu-no-yozora-shoukaihan/studio.json";
import asuNoYozoraInfo from "@/songs/asu-no-yozora-shoukaihan/metadata.json";
import bornToBeWild from "@/songs/born-to-be-wild/studio.json";
import bornToBeWildInfo from "@/songs/born-to-be-wild/metadata.json";
import camdenSquare from "@/songs/camden-square/studio.json";
import camdenSquareInfo from "@/songs/camden-square/metadata.json";
import gettingStarted from "@/songs/getting-started/studio.json";
import gettingStartedInfo from "@/songs/getting-started/metadata.json";
import good4U from "@/songs/good-4-u/studio.json";
import good4UInfo from "@/songs/good-4-u/metadata.json";
import loneliness from "@/songs/guitar-loneliness-blue-planet/studio.json";
import lonelinessInfo from "@/songs/guitar-loneliness-blue-planet/metadata.json";
import constellation from "@/songs/if-i-could-be-a-constellation/studio.json";
import constellationInfo from "@/songs/if-i-could-be-a-constellation/metadata.json";
import isThisLove from "@/songs/is-this-love/studio.json";
import isThisLoveInfo from "@/songs/is-this-love/metadata.json";
import knockOnWood from "@/songs/knock-on-wood/studio.json";
import knockOnWoodInfo from "@/songs/knock-on-wood/metadata.json";
import longBeach from "@/songs/long-beach-skyline/studio.json";
import longBeachInfo from "@/songs/long-beach-skyline/metadata.json";
import matasaburo from "@/songs/matasaburo/studio.json";
import matasaburoInfo from "@/songs/matasaburo/metadata.json";
import missingYou from "@/songs/officially-missing-you/studio.json";
import missingYouInfo from "@/songs/officially-missing-you/metadata.json";
import onBroadway from "@/songs/on-broadway/studio.json";
import onBroadwayInfo from "@/songs/on-broadway/metadata.json";
import payphone from "@/songs/payphone/studio.json";
import payphoneInfo from "@/songs/payphone/metadata.json";
import restless from "@/songs/restless/studio.json";
import restlessInfo from "@/songs/restless/metadata.json";
import senbonzakura from "@/songs/senbonzakura/studio.json";
import senbonzakuraInfo from "@/songs/senbonzakura/metadata.json";
import starryNightEasy from "@/songs/starry-night/easy.json";
import starryNight from "@/songs/starry-night/studio.json";
import starryNightInfo from "@/songs/starry-night/metadata.json";
import stillIntoYou from "@/songs/still-into-you/studio.json";
import stillIntoYouInfo from "@/songs/still-into-you/metadata.json";
import kids from "@/songs/the-kids-arent-alright/studio.json";
import kidsInfo from "@/songs/the-kids-arent-alright/metadata.json";
import blackParade from "@/songs/welcome-to-the-black-parade/studio.json";
import blackParadeInfo from "@/songs/welcome-to-the-black-parade/metadata.json";
import whatYouKnow from "@/songs/what-you-know/studio.json";
import whatYouKnowInfo from "@/songs/what-you-know/metadata.json";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cardOf } from "./song-cards";
import { loadVersions, type Song, type SongFiles } from "./songs";

/** The files of each song folder, as they are: a song page parses only its own. */
export const FILES: SongFiles[] = [
  { slug: "asu-no-yozora-shoukaihan", metadata: asuNoYozoraInfo, versions: { studio: asuNoYozora } },
  { slug: "born-to-be-wild", metadata: bornToBeWildInfo, versions: { studio: bornToBeWild } },
  { slug: "camden-square", metadata: camdenSquareInfo, versions: { studio: camdenSquare } },
  { slug: "getting-started", metadata: gettingStartedInfo, versions: { studio: gettingStarted } },
  { slug: "good-4-u", metadata: good4UInfo, versions: { studio: good4U } },
  { slug: "guitar-loneliness-blue-planet", metadata: lonelinessInfo, versions: { studio: loneliness } },
  { slug: "if-i-could-be-a-constellation", metadata: constellationInfo, versions: { studio: constellation } },
  { slug: "is-this-love", metadata: isThisLoveInfo, versions: { studio: isThisLove } },
  { slug: "knock-on-wood", metadata: knockOnWoodInfo, versions: { studio: knockOnWood } },
  { slug: "long-beach-skyline", metadata: longBeachInfo, versions: { studio: longBeach } },
  { slug: "matasaburo", metadata: matasaburoInfo, versions: { studio: matasaburo } },
  { slug: "officially-missing-you", metadata: missingYouInfo, versions: { studio: missingYou } },
  { slug: "on-broadway", metadata: onBroadwayInfo, versions: { studio: onBroadway } },
  { slug: "payphone", metadata: payphoneInfo, versions: { studio: payphone } },
  { slug: "restless", metadata: restlessInfo, versions: { studio: restless } },
  { slug: "senbonzakura", metadata: senbonzakuraInfo, versions: { studio: senbonzakura } },
  { slug: "starry-night", metadata: starryNightInfo, versions: { studio: starryNight, easy: starryNightEasy } },
  { slug: "still-into-you", metadata: stillIntoYouInfo, versions: { studio: stillIntoYou } },
  { slug: "the-kids-arent-alright", metadata: kidsInfo, versions: { studio: kids } },
  { slug: "welcome-to-the-black-parade", metadata: blackParadeInfo, versions: { studio: blackParade } },
  { slug: "what-you-know", metadata: whatYouKnowInfo, versions: { studio: whatYouKnow } },
];

// The words of a song are in lyrics.txt in its folder, as they are written: the version files say where they are sung.
for (const files of FILES) {
  const path = join(process.cwd(), "src/songs", files.slug, "lyrics.txt");
  if (existsSync(path)) files.words = readFileSync(path, "utf8");
}

const LIBRARY = FILES.map(({ slug, metadata, versions, words }) => loadVersions(slug, metadata, versions, words));

/** One entry per song: its default version. */
export const SONGS: Song[] = LIBRARY.map(([song]) => song);

export const versionsOf = (slug: string): Song[] => LIBRARY.find(([song]) => song.slug === slug) ?? [];

/** A version of a song by name; with no name, its default version. */
export const songVersion = (slug: string, version?: string) =>
  version ? versionsOf(slug).find((s) => s.version === version) : versionsOf(slug)[0];

/** What the lists of songs show of each song. */
export const CARDS = SONGS.map(cardOf);

/** The files of a song folder. */
export const filesOf = (slug: string) => FILES.find((f) => f.slug === slug);
