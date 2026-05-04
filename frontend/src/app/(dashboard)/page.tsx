import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getMeetings } from "@/services/meetings";
import { StatsCards } from "./_components/StatsCards";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  
  if (!session?.accessToken) return null;

  // Fetch some basic stats
  const now = new Date();
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const upcomingMeetings = await getMeetings(
    session.accessToken, 
    now.toISOString(), 
    nextWeek.toISOString(), 
    "start/dateTime asc"
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold tracking-tight">Dashboard Overview</h1>
        <p className="text-muted-foreground text-lg">
          Welcome back, {session.user?.name}. Here&apos;s what&apos;s happening with your meetings.
        </p>
      </div>

      <StatsCards upcomingCount={upcomingMeetings.length} />
    </div>
  );
}
