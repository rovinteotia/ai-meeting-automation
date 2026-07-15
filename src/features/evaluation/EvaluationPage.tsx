"use client";

import { useState } from "react";
import { ClipboardCheck, TrendingUp, AlertTriangle, Award } from "lucide-react";
import { SelfEvaluationChat } from "@/features/evaluation/components/SelfEvaluationChat";
import type { AnalysisResult } from "@/types/chat";

interface EvaluationPageProps {
  userEmail: string;
}

export function EvaluationPage({ userEmail }: EvaluationPageProps) {
  const [strengths, setStrengths] = useState<string[] | null>(null);
  const [weaknesses, setWeaknesses] = useState<string[] | null>(null);
  const [skills, setSkills] = useState<string[] | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const handleAnalysisComplete = (data: AnalysisResult) => {
    setStrengths(data.strengths);
    setWeaknesses(data.weaknesses);
    setSkills(data.skills);
    // Notify other components that new skills are available
    window.dispatchEvent(new CustomEvent('evaluationComplete'));
  };

  return (
    <div className="p-6 max-w-[1400px] mx-auto w-full">
      <div className="flex flex-col gap-6 w-full">
        {/* Page Header */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <ClipboardCheck className="w-5 h-5 text-primary" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">
              Self Evaluation
            </h1>
          </div>
          <p className="text-sm text-muted-foreground ml-10">
            Deep-dive into your performance KPIs and manager feedback.
          </p>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Chat Column */}
          <div className="col-span-1 lg:col-span-8">
            <SelfEvaluationChat
              userEmail={userEmail}
              onAnalysisComplete={handleAnalysisComplete}
              onAnalysisStart={() => setIsAnalyzing(true)}
              onAnalysisEnd={() => setIsAnalyzing(false)}
            />
          </div>

          {/* Strengths & Weaknesses Column */}
          <div className="col-span-1 lg:col-span-4 rounded-xl border bg-card shadow-sm p-5 flex flex-col gap-4 min-h-[400px]">
            <div>
              <h4 className="font-semibold text-base">Strengths &amp; Weaknesses</h4>
              <p className="text-sm text-muted-foreground mt-0.5">
                Your current evaluation summary
              </p>
            </div>

            <div className="flex-1 flex flex-col gap-4">
              {isAnalyzing ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-4 animate-pulse">
                  <div className="w-12 h-12 rounded-full bg-primary/20" />
                  <div className="space-y-2 text-center w-full px-4">
                    <div className="h-3 bg-muted rounded w-3/4 mx-auto" />
                    <div className="h-3 bg-muted rounded w-1/2 mx-auto" />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Analyzing your responses...
                  </p>
                </div>
              ) : strengths && strengths.length > 0 && weaknesses && weaknesses.length > 0 ? (
                <>
                  {/* Strengths */}
                  <div>
                    <h5 className="text-sm font-semibold flex items-center gap-2 mb-2">
                      <TrendingUp className="w-4 h-4 text-primary" />
                      Strengths
                    </h5>
                    <ul className="text-sm text-muted-foreground list-disc pl-5 space-y-1">
                      {strengths.map((str, i) => (
                        <li key={i}>{str}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Weaknesses */}
                  <div>
                    <h5 className="text-sm font-semibold flex items-center gap-2 mb-2">
                      <AlertTriangle className="w-4 h-4 text-destructive" />
                      Weaknesses
                    </h5>
                    <ul className="text-sm text-muted-foreground list-disc pl-5 space-y-1">
                      {weaknesses.map((wk, i) => (
                        <li key={i}>{wk}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Skills */}
                  {skills && skills.length > 0 && (
                    <div>
                      <h5 className="text-sm font-semibold flex items-center gap-2 mb-2">
                        <Award className="w-4 h-4 text-blue-500" />
                        Top Skills
                      </h5>
                      <ul className="text-sm text-muted-foreground list-disc pl-5 space-y-1">
                        {skills.map((skill, i) => (
                          <li key={i}>{skill}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center px-4 py-8 rounded-xl border border-dashed border-muted-foreground/20 bg-muted/20">
                  <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                    <ClipboardCheck className="w-6 h-6 text-muted-foreground/50" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold">No Analysis Yet</p>
                    <p className="text-xs text-muted-foreground">
                      Complete the self-evaluation chat to generate your strengths and weaknesses.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
