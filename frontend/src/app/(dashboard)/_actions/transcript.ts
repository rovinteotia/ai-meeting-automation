"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  getMeetingById,
  getOnlineMeetingByUrl,
  getTranscripts,
  getTranscriptContent,
} from "@/services/meetings";
import { cleanVttTranscript } from "@/lib/utils";
import OpenAI from "openai";
import { revalidatePath } from "next/cache";

const openai = new OpenAI({
  baseURL: process.env.LLM_BASE_URL,
  apiKey: process.env.LLM_API_KEY,
  timeout: 60000,
});

export async function generateTranscriptAction(
  joinUrl: string,
  subject: string,
  startTime: string,
  endTime: string
) {
  const session = await getServerSession(authOptions);

  if (!session?.accessToken) {
    throw new Error("Unauthorized: Please sign in again.");
  }

  const meetingEnd = new Date(endTime).getTime();

  // 1. Resolve Teams Online Meeting ID
  const onlineMeeting = await getOnlineMeetingByUrl(session.accessToken, joinUrl);
  if (!onlineMeeting) {
    throw new Error("Could not find the associated Microsoft Teams meeting.");
  }

  const teamsMeetingId = onlineMeeting.id as string;

  // 2. Fetch Transcripts for this meeting
  const transcripts = await getTranscripts(session.accessToken, teamsMeetingId);
  if (transcripts.length === 0) {
    throw new Error("No transcripts available. Was the meeting recorded and transcribed?");
  }

  // 3. SMART MATCH: Find the transcript created closest to the meeting's END time
  let bestMatch = null;
  let smallestDiff = Infinity;

  for (const t of transcripts) {
    if (!t.createdDateTime) continue;
    const createdTime = new Date(t.createdDateTime as string).getTime();
    const diff = Math.abs(createdTime - meetingEnd);
    if (diff < smallestDiff) {
      smallestDiff = diff;
      bestMatch = t;
    }
  }

  const MAX_WINDOW = 12 * 60 * 60 * 1000;
  if (!bestMatch || smallestDiff > MAX_WINDOW) {
    throw new Error("No transcript found for this specific meeting occurrence.");
  }

  // 4. Download and Clean Transcript
  let transcriptContent = await getTranscriptContent(
    session.accessToken,
    teamsMeetingId,
    bestMatch.id as string
  );
  
  if (!transcriptContent) {
    throw new Error("Failed to download the transcript content.");
  }

  transcriptContent = cleanVttTranscript(transcriptContent);

  const CHAR_LIMIT = 30000;
  if (transcriptContent.length > CHAR_LIMIT) {
    transcriptContent = transcriptContent.substring(0, CHAR_LIMIT);
  }

  // 5. Summarize with LLM
  const systemPrompt = `You are an expert AI meeting assistant. Your task is to analyze the provided WEBWTT transcript and generate a comprehensive meeting summary. Follow these rules strictly:

    1. LANGUAGE & TRANSLATION: The transcript may contain a mix of English and Hindi (Hinglish). You MUST translate the context and generate the final summary entirely in professional English.
    2. NOISE REDUCTION: Ignore fragmented sentences, filler words, and non-substantive lines.
    3. PARTICIPANTS: Identify speakers by looking at the speaker tags.
    4. SPEAKER KEY POINTS: For every actual speaker, synthesize their dialogue into a concise bulleted list of contributions.`;

  const completion = await openai.chat.completions.create({
    model: process.env.LLM_MODEL_NAME || "llama3.1-8b",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: `Subject: ${subject}\nTranscript:\n${transcriptContent}` },
    ],
    temperature: 0.2,
  });

  const summary = completion.choices[0].message.content || "Summary generation failed.";

  // Optional: revalidate the path if you were storing this in a DB
  // revalidatePath("/");

  return { summary };
}
