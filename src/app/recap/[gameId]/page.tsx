import { RecapClient } from "@/components/RecapClient";

export default async function RecapPage({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = await params;
  return <RecapClient gameId={gameId} />;
}
