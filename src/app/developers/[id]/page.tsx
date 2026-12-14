import { DeveloperProfileView } from "@/components/developer-profile-view";

export default async function DeveloperDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <DeveloperProfileView developerId={id} />;
}
