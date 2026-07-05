import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function AdaptiveFeedCardSkeleton() {
  return (
    <Card className="rounded-md border-border shadow-md overflow-hidden bg-card text-card-foreground flex flex-col h-full">
      {/* Hero Image Skeleton */}
      <div className="h-48 w-full relative bg-muted">
        <Skeleton className="h-full w-full rounded-none bg-slate-200" />
      </div>
      
      <CardContent className="p-5 space-y-4 flex-1 flex flex-col">

        
        {/* Title Skeleton */}
        <div className="space-y-2">
          <Skeleton className="h-6 w-full bg-slate-200" />
          <Skeleton className="h-6 w-3/4 bg-slate-200" />
        </div>
        
        {/* Company & Skills Skeleton */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Skeleton className="h-4 w-20 bg-slate-200" />
          <Skeleton className="h-5 w-16 rounded-full bg-slate-200" />
          <Skeleton className="h-5 w-24 rounded-full bg-slate-200" />
        </div>
        
        {/* Reviewer / Target Audience Skeleton */}
        <Skeleton className="h-4 w-48 bg-slate-200" />
        
        {/* Summary Skeleton */}
        <div className="space-y-2 mt-auto pt-4">
          <Skeleton className="h-3 w-20 bg-slate-200" />
          <Skeleton className="h-3 w-full bg-slate-200" />
          <Skeleton className="h-3 w-full bg-slate-200" />
          <Skeleton className="h-3 w-2/3 bg-slate-200" />
        </div>
      </CardContent>
      
      <CardFooter className="p-5">
        <Skeleton className="h-10 w-full rounded-md bg-slate-200" />
      </CardFooter>
    </Card>
  );
}
