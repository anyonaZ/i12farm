import { redirect } from 'next/navigation';

// "Sponsor your farm" became Advertise (Dec 2026); old links land there.
export default async function FeaturePage({ params }: { params: Promise<{ farmId: string }> }) {
  const { farmId } = await params;
  redirect(`/my-farm/promote/${encodeURIComponent(farmId)}`);
}
