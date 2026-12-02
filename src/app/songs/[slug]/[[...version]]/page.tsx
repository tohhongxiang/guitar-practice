import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CARDS, filesOf, SONGS, songVersion, versionsOf } from "@/lib/library";
import { Player } from "../player";

// /songs/<slug> is the default version, /songs/<slug>/<version> any other.
export const generateStaticParams = () =>
  SONGS.flatMap(({ slug }) => versionsOf(slug).map((s, i) => ({ slug, version: i ? [s.version] : [] })));

type Params = Pick<PageProps<"/songs/[slug]/[[...version]]">, "params">;

/** The song of an address. Nothing for an unknown song or version, and for an address with more parts than a version. */
async function songOf({ params }: Params) {
  const { slug, version: [version, ...rest] = [] } = await params;
  return rest.length ? undefined : songVersion(slug, version);
}

export async function generateMetadata(props: Params): Promise<Metadata> {
  const song = await songOf(props);
  if (!song) return { title: "Page not found" };
  // Only a song with several versions names the version.
  return { title: versionsOf(song.slug).length > 1 ? `${song.title} [${song.version}]` : song.title };
}

export default function SongPage({ params }: PageProps<"/songs/[slug]/[[...version]]">) {
  return (
    <Suspense fallback={<div className="flex-1" />}>
      <Song params={params} />
    </Suspense>
  );
}

async function Song(props: Params) {
  const song = await songOf(props);
  if (!song) notFound();
  const files = filesOf(song.slug);
  if (!files) notFound();
  return <Player key={`${song.slug}/${song.version}`} files={files} version={song.version} songs={CARDS} />;
}
