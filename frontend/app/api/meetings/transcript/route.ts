import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { 
  getOnlineMeetingByUrl, 
  getTranscripts, 
  getTranscriptContent 
} from "@/services/meetings";
import OpenAI from "openai";

const openai = new OpenAI({
  baseURL: process.env.LLM_BASE_URL,
  apiKey: process.env.LLM_API_KEY,
  timeout: 60000, // 60 seconds
});

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.accessToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { joinUrl, subject, startTime, endTime } = await req.json();

    if (!joinUrl || !startTime || !endTime) {
      return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
    }

    const meetingStart = new Date(startTime).getTime();
    const meetingEnd = new Date(endTime).getTime();

    console.log(`[Transcript API] Request for: "${subject}" | Range: ${startTime} to ${endTime}`);

    // 1. Get Online Meeting ID
    const onlineMeeting = await getOnlineMeetingByUrl(session.accessToken, joinUrl);
    
    if (!onlineMeeting) {
      return NextResponse.json({ error: "Online meeting not found" }, { status: 404 });
    }

    const meetingId = onlineMeeting.id as string;

    // 2. List Transcripts
    const transcripts = await getTranscripts(session.accessToken, meetingId);

    if (transcripts.length === 0) {
      return NextResponse.json({ error: "No transcripts available for this series" }, { status: 404 });
    }

    // 3. SMART MATCH: Find the transcript created closest to the meeting's END time
    let bestMatch = null;
    let smallestDiff = Infinity;

    console.log(`[Transcript API] Matching transcripts for meeting ending at: ${new Date(meetingEnd).toISOString()}`);
    console.log(`[Transcript API] Total transcripts found: ${transcripts.length}`);

    for (const t of transcripts) {
      if (!t.createdDateTime) continue;

      const createdTime = new Date(t.createdDateTime as string).getTime();
      
      // Calculate absolute difference between transcript creation time and meeting end time
      const diff = Math.abs(createdTime - meetingEnd);
      
      console.log(`  -> Evaluated Transcript ID: ${t.id} | Created: ${t.createdDateTime} | Diff: ${Math.round(diff/60000)} mins`);

      if (diff < smallestDiff) {
        smallestDiff = diff;
        bestMatch = t;
      }
    }

    // We expand the window to 12 hours to handle timezone parsing anomalies and delayed transcriptions.
    const MAX_WINDOW = 12 * 60 * 60 * 1000; 

    if (!bestMatch || smallestDiff > MAX_WINDOW) {
      console.log(`[Transcript API] No suitable match found. Smallest diff was ${Math.round(smallestDiff/60000)} mins.`);
      return NextResponse.json({ 
        error: "No transcript found for this specific occurrence. Ensure it was recorded." 
      }, { status: 404 });
    }

    console.log(`[Transcript API] ✅ Best match picked! Created at: ${bestMatch.createdDateTime} (Diff: ${Math.round(smallestDiff/60000)} mins)`);

    const transcriptId = bestMatch.id as string;

    // 4. Download Transcript Content
    let transcriptContent = await getTranscriptContent(session.accessToken, meetingId, transcriptId);

    if (!transcriptContent) {
      return NextResponse.json({ error: "Failed to download transcript content" }, { status: 500 });
    }

    // Truncate if too long to prevent LLM context limit errors (8k token limit)
    // 15000 chars is roughly 3500-4000 tokens, leaving plenty of room for the generated summary.
    const CHAR_LIMIT = 15000;
    if (transcriptContent.length > CHAR_LIMIT) {
      console.warn(`[Transcript API] Transcript too long (${transcriptContent.length} chars). Truncating to ${CHAR_LIMIT}.`);
      transcriptContent = transcriptContent.substring(0, CHAR_LIMIT);
    }

    // 4. Summarize with LLM
    const systemPrompt = `You are an expert AI meeting assistant. Your task is to analyze the provided WEBVTT transcript and generate a comprehensive meeting summary. Follow these rules strictly:

      1. LANGUAGE & TRANSLATION: The transcript may contain a mix of English and Hindi (Hinglish). You MUST translate the context and generate the final summary and action items entirely in professional English.
      2. NOISE REDUCTION: The transcript contains many fragmented sentences, filler words, and short acknowledgments (e.g., "Yeah", "Okay", "Hmm", "Ha ha ha"). Ignore these non-substantive lines entirely and focus only on extracting meaningful discussion points.
      3. PARTICIPANTS: Identify speakers ONLY by looking at the speaker tags (e.g., <v Speaker Name>). If a name is mentioned in the dialogue but lacks a speaker tag, EXCLUDE them from the Participants list. Deduplicate the list so each person appears only once.
      4. SPEAKER KEY POINTS: For every actual speaker identified, synthesize their fragmented dialogue into a concise, professional bulleted list (each bullet point on a new line) of their main contributions.`;

    const completion = await openai.chat.completions.create({
      model: process.env.LLM_MODEL_NAME || "llama3.1-8b",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Subject: ${subject}\nTranscript:\n${transcriptContent}` }
      ],
      temperature: 0.2,
    });

    const summary = completion.choices[0].message.content;

    return NextResponse.json(
      { summary },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );

  } catch (error: unknown) {
    console.error("[Transcript API Error]", error);
    const errorMessage = error instanceof Error ? error.message : "An unexpected error occurred";
    return NextResponse.json({ 
      error: errorMessage 
    }, { status: 500 });
  }
}