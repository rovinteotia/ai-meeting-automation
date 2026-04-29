"use client";

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { OutlookEvent, LocalMeetingInfo } from "@/types/meeting";

interface MeetingCardClientProps {
  meeting: OutlookEvent;
  localData?: LocalMeetingInfo;
}

export function MeetingCardClient({ meeting, localData }: MeetingCardClientProps) {
  const startDate = new Date(meeting.start.dateTime);
  const endDate = new Date(meeting.end.dateTime);
  const isToday = startDate.toDateString() === new Date().toDateString();

  const handleTranscriptClick = () => {
    if (!localData) {
      toast("Transcript feature is not enabled", {
        description:
          "This meeting has no processed transcript or has not been processed yet.",
        action: {
          label: "Dismiss",
          onClick: () => {},
        },
      });
    }
  };

  return (
    <Card className="flex flex-col hover:shadow-lg transition-all duration-300 border-muted bg-card text-card-foreground">
      <CardHeader className="pb-4 border-b bg-muted/20">
        <div className="flex justify-between items-start gap-4">
          <CardTitle className="text-lg font-semibold leading-tight line-clamp-2">
            {meeting.subject || "Untitled Meeting"}
          </CardTitle>
          {isToday && (
            <Badge variant="default" className="bg-green-600 text-white shrink-0">
              Today
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="pt-4 space-y-4 flex-1 flex flex-col justify-between">
        <div className="space-y-4">
          <div className="space-y-1">
            <div className="text-sm font-medium text-foreground">
              {startDate.toLocaleDateString(undefined, {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}
            </div>
            <div className="text-sm text-muted-foreground">
              {startDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} -{" "}
              {endDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </div>
          </div>

          <div className="pt-2 flex flex-wrap gap-2">
            {meeting.isOnlineMeeting ? (
              <Badge
                variant="secondary"
                className="bg-blue-100 text-blue-800 hover:bg-blue-200 dark:bg-blue-900/30 dark:text-blue-300"
              >
                {meeting.onlineMeetingProvider === "teamsForBusiness"
                  ? "Microsoft Teams"
                  : meeting.onlineMeetingProvider || "Online Meeting"}
              </Badge>
            ) : (
              <Badge variant="outline" className="text-muted-foreground">
                In-Person
              </Badge>
            )}

            {localData && (
              <Badge variant="default" className="bg-purple-600 hover:bg-purple-700 text-white">
                Transcript Ready
              </Badge>
            )}
          </div>
        </div>

        <div className="pt-4 mt-auto flex items-center justify-between border-t border-muted border-dashed">
          {meeting.onlineMeeting?.joinUrl && (
            <a
              href={meeting.onlineMeeting.joinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-blue-600 hover:underline font-medium dark:text-blue-400"
            >
              Join Meeting
            </a>
          )}

          {!localData ? (
            <Button
              variant="outline"
              size="sm"
              onClick={handleTranscriptClick}
              className="ml-auto"
            >
              View Transcript
            </Button>
          ) : (
            <Dialog>
              <DialogTrigger asChild>
                <Button
                  variant="default"
                  size="sm"
                  className="ml-auto bg-purple-600 hover:bg-purple-700 text-white"
                >
                  View Summary
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{meeting.subject}</DialogTitle>
                  <DialogDescription>AI Generated Transcript Summary</DialogDescription>
                </DialogHeader>

                <div className="space-y-6 pt-4">
                  <div>
                    <h4 className="text-sm font-semibold mb-2 uppercase tracking-wider text-muted-foreground">
                      Summary
                    </h4>
                    <p className="text-sm leading-relaxed">{localData.summary}</p>
                  </div>

                  {localData.action_items && localData.action_items.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold mb-2 uppercase tracking-wider text-muted-foreground">
                        Action Items
                      </h4>
                      <ul className="space-y-2">
                        {localData.action_items.map((item) => (
                          <li
                            key={item.id}
                            className="text-sm flex justify-between bg-muted/50 p-3 rounded-md"
                          >
                            <span>{item.task}</span>
                            <Badge variant="outline">{item.assignee}</Badge>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {localData.decisions && localData.decisions.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold mb-2 uppercase tracking-wider text-muted-foreground">
                        Decisions
                      </h4>
                      <ul className="list-disc pl-5 space-y-1">
                        {localData.decisions.map((decision) => (
                          <li key={decision.id} className="text-sm">
                            {decision.decision_text}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
