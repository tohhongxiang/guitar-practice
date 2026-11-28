import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SONGS, versionsOf } from "@/lib/songs";
import { Player } from "../player";

// /songs/<slug> is the default version, /songs/<slug>/<version> any other.
export const generateStaticParams = () =>
  SONGS.flatMap(({ slug }) => versionsOf(slug).map((s, i) => ({ slug, version: i ? [s.version] : [] })));

type Params = Pick<PageProps<"/songs/[slug]/[[...version]]">, "params">;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug, version: [version] = [] } = await params;
  const versions = versionsOf(slug);
  const song = version ? versions.find((s) => s.version === version) : versions[0];
  // Only a song with several versions names the version.
  return song ? { title: versions.length > 1 ? `${song.title} [${song.version}]` : song.title } : {};
}

export default function SongPage({ params }: PageProps<"/songs/[slug]/[[...version]]">) {
  return (
    <Suspense fallback={<div className="flex-1" />}>
      <Song params={params} />
    </Suspense>
  );
}

async function Song({ params }: Params) {
  const { slug, version: [version, ...rest] = [] } = await params;
  const found = versionsOf(slug).some((s) => !version || s.version === version);
  if (!found || rest.length) notFound();
  return <Player key={`${slug}/${version ?? ""}`} slug={slug} version={version} />;
}
