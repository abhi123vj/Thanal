import { EpisodeScreen } from "@/features/episodes/components/episode-screen";

export default async function EpisodePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EpisodeScreen key={id} id={id} />;
}
