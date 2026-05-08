import { CenteredLoadingState } from "@/components/feedback/CenteredLoadingState";

export default function Loading() {
  return <CenteredLoadingState message="Loading dashboard..." minHeightClassName="min-h-[32rem]" />;
}
