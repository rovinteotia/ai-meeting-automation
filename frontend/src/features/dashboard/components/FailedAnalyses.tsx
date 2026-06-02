"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AlertCircle, Calendar, CheckCircle2, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui";
import { generateTranscriptAction } from "@/features/meetings/actions/transcript.action";
import type { FailedAnalysis } from "@/features/dashboard/types";

interface FailedAnalysesProps {
  failures: FailedAnalysis[];
}

export function FailedAnalyses({ failures }: FailedAnalysesProps) {
  const router = useRouter();
  const [items, setItems] = useState(failures);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function retryAnalysis(item: FailedAnalysis) {
    setRetryingId(item.id);
    startTransition(async () => {
      const result = await generateTranscriptAction(
        item.joinUrl,
        item.subject,
        item.meetingStartTime,
        item.meetingEndTime
      );

      if (result.success) {
        setItems((current) => current.filter((candidate) => candidate.id !== item.id));
        toast.success("Analysis completed", {
          icon: <CheckCircle2 className="h-4 w-4" />,
        });
        router.refresh();
      } else {
        toast.error(result.error);
      }

      setRetryingId(null);
    });
  }

  return (
    <div className="rounded-2xl border bg-card/40 p-6 shadow-sm">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Failed Analyses</h2>
          <p className="text-sm font-medium text-muted-foreground">
            Meetings whose transcript analysis needs another attempt
          </p>
        </div>
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600 shadow-sm">
          <AlertCircle className="h-6 w-6" />
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex min-h-64 flex-col items-center justify-center gap-4 rounded-2xl border border-dashed bg-muted/20 text-center text-muted-foreground">
          <ShieldCheck className="h-10 w-10 opacity-20" />
          <p className="max-w-xs text-sm font-semibold">No failed meeting analyses need attention.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {items.map((item) => {
            const isRetrying = retryingId === item.id && isPending;

            return (
              <article
                key={item.id}
                className="grid gap-4 rounded-xl border bg-background p-5 transition-all hover:shadow-md md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
              >
                <div className="min-w-0 space-y-3">
                  <div>
                    <h3 className="line-clamp-2 text-base font-bold leading-tight text-foreground">
                      {item.subject}
                    </h3>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-semibold text-muted-foreground/70">
                      <span className="flex items-center gap-1 rounded-lg bg-muted px-2 py-1">
                        <Calendar className="h-3 w-3" />
                        {formatDateTime(item.meetingStartTime)}
                      </span>
                      <span>Failed {formatDateTime(item.failedAt)}</span>
                    </div>
                  </div>
                  <p className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm leading-6 text-red-700">
                    {item.error}
                  </p>
                </div>

                <Button
                  className="gap-2 md:self-start"
                  onClick={() => retryAnalysis(item)}
                  disabled={isRetrying || Boolean(retryingId)}
                >
                  <RefreshCw className={`h-4 w-4 ${isRetrying ? "animate-spin" : ""}`} />
                  {isRetrying ? "Retrying..." : "Retry"}
                </Button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Unknown date";
  }

  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
