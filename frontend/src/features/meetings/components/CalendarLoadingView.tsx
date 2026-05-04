import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function CalendarLoadingView() {
  return (
    <div className="space-y-8">
      <header className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
        <div className="space-y-3">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="max-w-full h-6 w-96" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-10 w-[180px]" />
      </header>

      <section className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Card key={index} className="bg-white">
            <CardHeader className="border-b bg-slate-50/50 pb-4">
              <Skeleton className="h-6 w-4/5" />
            </CardHeader>
            <CardContent className="space-y-6 pt-4">
              <div className="space-y-2">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-5 w-32" />
              </div>
              <Skeleton className="h-10 w-full" />
            </CardContent>
          </Card>
        ))}
      </section>
    </div>
  );
}
