"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import React from "react";

interface TranscriptDialogProps {
  subject: string;
  isLoading: boolean;
  error: string | null;
  summary: string | null;
  onOpen: () => void;
  trigger?: React.ReactNode;
}

export function TranscriptDialog({
  subject,
  isLoading,
  error,
  summary,
  onOpen,
  trigger,
}: TranscriptDialogProps) {
  return (
    <Dialog onOpenChange={(open) => open && onOpen()}>
      <DialogTrigger asChild>
        {trigger || (
          <Button
            variant="outline"
            size="sm"
            className="font-semibold border-slate-200 hover:bg-slate-50"
          >
            Show transcript
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-hidden flex flex-col bg-white">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-slate-900">{subject}</DialogTitle>
          <DialogDescription className="text-slate-500">AI-Generated Meeting Summary &amp; Transcript Analysis</DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto mt-4 pr-2">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
              <p className="text-sm text-slate-600 font-medium">
                Analyzing transcript with AI...
              </p>
            </div>
          ) : error ? (
            <div className="p-6 bg-red-50 border border-red-100 rounded-xl text-sm text-red-700">
              <p className="font-bold mb-1">Could not process transcript</p>
              <p>{error}</p>
              <p className="mt-4 text-xs text-red-500 italic">
                Note: Transcripts are only available for meetings that were recorded and transcribed in Microsoft Teams.
              </p>
            </div>
          ) : summary ? (
            <div className="prose prose-slate max-w-none">
              <div className="p-8 bg-slate-50 rounded-2xl border border-slate-100 shadow-sm whitespace-pre-wrap leading-relaxed text-slate-800 font-medium">
                {summary}
              </div>
            </div>
          ) : (
            <div className="p-12 text-center bg-slate-50/50 rounded-2xl border-2 border-dashed border-slate-200 text-slate-400">
              <p className="font-medium">No processed transcript data available for this meeting.</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
