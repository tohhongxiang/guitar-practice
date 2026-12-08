import { PageTransition } from "@/components/page-transition";

export default function SongLayout({ children }: LayoutProps<"/songs/[slug]">) {
  return <PageTransition>{children}</PageTransition>;
}
