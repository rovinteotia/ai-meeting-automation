"use server";

import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  getOnlineMeetingByUrl,
  getTranscripts,
  getTranscriptContent,
} from "@/services/meetings";
import { cleanVttTranscript } from "@/lib/utils";
import OpenAI from "openai";

// ---------------------------------------------------------------------------
// Input Validation Schema
// ---------------------------------------------------------------------------
// Ref: NEXTJS15_BEST_PRACTICES.md §3 — always validate Server Action inputs
// with Zod to prevent malformed data from reaching business logic or the LLM.

const TranscriptInputSchema = z.object({
  joinUrl: z.string().url("joinUrl must be a valid URL"),
  subject: z.string().min(1, "Meeting subject cannot be empty"),
  startTime: z.string().datetime("startTime must be a valid ISO 8601 datetime"),
  endTime: z.string().datetime("endTime must be a valid ISO 8601 datetime"),
});

// ---------------------------------------------------------------------------
// Return Type
// ---------------------------------------------------------------------------
// Returning a typed discriminated union instead of throwing lets Client
// Components handle errors in a predictable, type-safe way without try/catch.

type ActionResult =
  | { success: true; summary: string }
  | { success: false; error: string };

// ---------------------------------------------------------------------------
// OpenAI Client (server-only singleton)
// ---------------------------------------------------------------------------

const openai = new OpenAI({
  baseURL: process.env.LLM_BASE_URL,
  apiKey: process.env.LLM_API_KEY,
  timeout: 60000,
});

// ---------------------------------------------------------------------------
// Server Action
// ---------------------------------------------------------------------------

export async function generateTranscriptAction(
  joinUrl: string,
  subject: string,
  startTime: string,
  endTime: string
): Promise<ActionResult> {
  // 1. Validate inputs at the boundary — never trust caller data
  // Ref: NEXTJS15_BEST_PRACTICES.md §3
  const parsed = TranscriptInputSchema.safeParse({ joinUrl, subject, startTime, endTime });
  if (!parsed.success) {
    const message = parsed.error.issues.map((i) => i.message).join("; ");
    return { success: false, error: `Invalid input: ${message}` };
  }

  const session = await getServerSession(authOptions);
  if (!session?.accessToken) {
    return { success: false, error: "Unauthorized: Please sign in again." };
  }

  const meetingEnd = new Date(endTime).getTime();

  try {
    // 2. Resolve Teams Online Meeting ID
    const onlineMeeting = await getOnlineMeetingByUrl(session.accessToken, joinUrl);
    if (!onlineMeeting) {
      return { success: false, error: "Could not find the associated Microsoft Teams meeting." };
    }

    const teamsMeetingId = onlineMeeting.id as string;

    // 3. Fetch Transcripts for this meeting
    const transcripts = await getTranscripts(session.accessToken, teamsMeetingId);
    if (transcripts.length === 0) {
      return { success: false, error: "No transcripts available. Was the meeting recorded and transcribed?" };
    }

    // 4. SMART MATCH: Find the transcript created closest to the meeting's END time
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
      return { success: false, error: "No transcript found for this specific meeting occurrence." };
    }

    // 5. Download and Clean Transcript
    let transcriptContent = await getTranscriptContent(
      session.accessToken,
      teamsMeetingId,
      bestMatch.id as string
    );

    if (!transcriptContent) {
      return { success: false, error: "Failed to download the transcript content." };
    }

    transcriptContent = cleanVttTranscript(transcriptContent);

    const CHAR_LIMIT = 30000;
    if (transcriptContent.length > CHAR_LIMIT) {
      transcriptContent = transcriptContent.substring(0, CHAR_LIMIT);
    }

    // 6. Summarize with LLM
    const systemPrompt = `You are an expert AI meeting assistant specializing in processing noisy, multilingual transcripts from Microsoft Teams meetings.

The transcript you will receive is raw ASR (Automatic Speech Recognition) output. It will contain:
- Hinglish (Hindi + English mixed speech)
- ASR errors, garbled words, and broken sentences
- Filler words, repetitions, and incomplete thoughts
- Technical jargon related to software development

YOUR PRIMARY TASK: Use context and reasoning to reconstruct the actual meaning behind noisy or broken lines. Do NOT copy-paste raw transcript fragments. Always rewrite in clean, professional English.

HARD RULES:
- Never output raw transcript text. Always interpret and rewrite.
- Ignore any line that is a filler, acknowledgement ("okay", "yes yes", "take it", "hi sir"), or too broken to interpret.
- Translate all Hindi/Hinglish content into professional English before including it.
- Every bullet point must be a complete, meaningful sentence.
- Do NOT hallucinate or infer details that are not present in the transcript.
- Don't use stars in headings or bullet points both side.

OUTPUT FORMAT — Return exactly these four sections, nothing else:

Key Points

For each speaker who made a meaningful contribution, list what they discussed or reported.
Skip speakers who only said filler or acknowledgements.
And for each speaker, you have to give one meaningful key points don't give many points for one speaker in "Speaker Key Points"

Speaker Name
Meaningful contribution written as a clear sentence

Decision Items

List only conclusions or agreements that were clearly finalized in the meeting.
<Decision written as a clear statement>

If none: "None identified."

Action Items

List specific tasks that were assigned or committed to, with the owner.
[Owner Name] <What they need to do>

If none: "None identified."

Risk Analysis

Identify and categorize any risks, concerns, blockers, or red flags mentioned or implied in the meeting. For each risk, provide:
- Risk: <Clear description of the risk>
  Severity: High / Medium / Low
  Owner: <Person responsible, or "Unassigned" if not mentioned>
  Mitigation: <Any mitigation discussed, or "None discussed" if absent>

Severity Guide:
- High: Could derail the project, deadline, or a critical deliverable imminently
- Medium: Needs attention soon but not immediately blocking progress
- Low: Minor concern worth monitoring

Look specifically for:
- Missed or at-risk deadlines
- Unresolved technical blockers or bugs
- Dependencies on external teams or third parties
- Resource gaps or bandwidth issues
- Unclear ownership of tasks
- Disagreements or unresolved decisions
- Compliance, security, or quality concerns

If none: "None identified."

---`;

    const completion = await openai.chat.completions.create({
      model: process.env.LLM_MODEL_NAME || "llama3.1-8b",
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `Meeting Subject: ${subject}\nStart: ${startTime}\nEnd: ${endTime}\n\nTranscript:\n${transcriptContent}`,
        },
      ],
      temperature: 0.1,
    });

    const summary =
      completion.choices[0].message.content || "Summary generation failed.";

    return { success: true, summary };
  } catch (err: unknown) {
    console.error("[generateTranscriptAction error]", err);
    const message = err instanceof Error ? err.message : "An unexpected error occurred.";
    return { success: false, error: message };
  }
}