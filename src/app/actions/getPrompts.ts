"use server";

import {
  EVALUATION_SYSTEM_PROMPT,
  EVALUATION_INITIAL_MESSAGE,
} from "@/lib/prompts/evaluationPrompt";
import { ANALYSIS_SYSTEM_PROMPT } from "@/lib/prompts/analysisPrompt";

export async function getEvaluationPrompts() {
  return {
    system_prompt: EVALUATION_SYSTEM_PROMPT,
    initial_message: EVALUATION_INITIAL_MESSAGE,
  };
}

export async function getAnalysisPrompts() {
  return {
    system_prompt: ANALYSIS_SYSTEM_PROMPT,
  };
}
