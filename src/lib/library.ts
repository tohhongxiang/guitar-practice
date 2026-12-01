// The songs of the app: every song folder in src/songs, loaded and checked when this module loads.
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
import { loadVersions, type Song } from "./songs";
import { queryWords } from "./utils";

const LIBRARY = [
  loadVersions("asu-no-yozora-shoukaihan", asuNoYozoraInfo, { studio: asuNoYozora }),
  loadVersions("born-to-be-wild", bornToBeWildInfo, { studio: bornToBeWild }),
  loadVersions("camden-square", camdenSquareInfo, { studio: camdenSquare }),
  loadVersions("getting-started", gettingStartedInfo, { studio: gettingStarted }),
  loadVersions("good-4-u", good4UInfo, { studio: good4U }),
  loadVersions("guitar-loneliness-blue-planet", lonelinessInfo, { studio: loneliness }),
  loadVersions("if-i-could-be-a-constellation", constellationInfo, { studio: constellation }),
  loadVersions("is-this-love", isThisLoveInfo, { studio: isThisLove }),
  loadVersions("knock-on-wood", knockOnWoodInfo, { studio: knockOnWood }),
  loadVersions("long-beach-skyline", longBeachInfo, { studio: longBeach }),
  loadVersions("matasaburo", matasaburoInfo, { studio: matasaburo }),
  loadVersions("officially-missing-you", missingYouInfo, { studio: missingYou }),
  loadVersions("on-broadway", onBroadwayInfo, { studio: onBroadway }),
  loadVersions("payphone", payphoneInfo, { studio: payphone }),
  loadVersions("restless", restlessInfo, { studio: restless }),
  loadVersions("senbonzakura", senbonzakuraInfo, { studio: senbonzakura }),
  loadVersions("starry-night", starryNightInfo, { studio: starryNight, easy: starryNightEasy }),
  loadVersions("still-into-you", stillIntoYouInfo, { studio: stillIntoYou }),
  loadVersions("the-kids-arent-alright", kidsInfo, { studio: kids }),
  loadVersions("welcome-to-the-black-parade", blackParadeInfo, { studio: blackParade }),
  loadVersions("what-you-know", whatYouKnowInfo, { studio: whatYouKnow }),
];

/** One entry per song: its default version. */
export const SONGS: Song[] = LIBRARY.map(([song]) => song);

export const versionsOf = (slug: string): Song[] => LIBRARY.find(([song]) => song.slug === slug) ?? [];

/** A version of a song by name; with no name, its default version. */
export const songVersion = (slug: string, version?: string) =>
  version ? versionsOf(slug).find((s) => s.version === version) : versionsOf(slug)[0];

/** The order of the songs index. */
export const byTitle = (a: Song, b: Song) => a.title.localeCompare(b.title);

/** Whether a word of the query is in the song's source. A narrow list shows the source only then. */
export const sourceMatches = (song: Song, query: string) =>
  queryWords(query).some((w) => song.source?.toLowerCase().includes(w));

export function findSongs(query: string) {
  const words = queryWords(query);
  return SONGS.filter((s) => words.every((w) => `${s.title} ${s.artist} ${s.source ?? ""}`.toLowerCase().includes(w)));
}
