import "server-only";

import OpenAI from "openai";
import { llmEnv } from "@/shared/config/env";

export const openai = new OpenAI({
  baseURL: llmEnv.LLM_BASE_URL,
  apiKey: llmEnv.LLM_API_KEY,
  timeout: 60000,
  maxRetries: 3,
});
