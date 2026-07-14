import { z } from "zod";

const authEnvSchema = z.object({
  AZURE_CLIENT_ID: z.string().min(1),
  AZURE_TENANT_ID: z.string().min(1),
  MICROSOFT_CLIENT_SECRET: z.string().min(1),
  NEXTAUTH_SECRET: z.string().min(1),
});

const llmEnvSchema = z.object({
  LLM_API_KEY: z.string().min(1),
  LLM_BASE_URL: z.string().url().optional(),
  LLM_MODEL_NAME: z.string().min(1).default("llama3.1-8b"),
});

const mongoEnvSchema = z.object({
  MONGODB_URI: z.string().min(1),
});

export const authEnv = authEnvSchema.parse({
  AZURE_CLIENT_ID: process.env.AZURE_CLIENT_ID,
  AZURE_TENANT_ID: process.env.AZURE_TENANT_ID,
  MICROSOFT_CLIENT_SECRET: process.env.MICROSOFT_CLIENT_SECRET,
  NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET,
});

export const llmEnv = llmEnvSchema.parse({
  LLM_API_KEY: process.env.LLM_API_KEY,
  LLM_BASE_URL: process.env.LLM_BASE_URL || undefined,
  LLM_MODEL_NAME: process.env.LLM_MODEL_NAME || undefined,
});

export const mongoEnv = mongoEnvSchema.parse({
  MONGODB_URI: process.env.MONGODB_URI,
});
