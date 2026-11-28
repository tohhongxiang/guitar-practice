import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SONGS } from "@/lib/songs";
import { Player } from "./player";

export const generateStaticParams = () => SONGS.map((s) => ({ slug: s.slug }));

type Params = Pick<PageProps<"/songs/[slug]">, "params">;

export default function SongPage({ params }: PageProps<"/songs/[slug]">) {
  return (
    <Suspense fallback={<div className="flex-1" />}>
      <Song params={params} />
    </Suspense>
  );
}

async function Song({ params }: Params) {
  const { slug } = await params;
  if (!SONGS.some((s) => s.slug === slug)) notFound();
  return <Player key={slug} slug={slug} />;
}
