import { NextResponse } from "next/server";

export async function POST(req: Request) {
  // Webhook handler for Microsoft Graph subscriptions
  // When a meeting ends or transcript is generated, Graph will POST here
  
  const searchParams = new URL(req.url).searchParams;
  const validationToken = searchParams.get("validationToken");
  
  // Respond to validation request
  if (validationToken) {
    return new Response(validationToken, { status: 200, headers: { "Content-Type": "text/plain" } });
  }

  // Handle actual notification
  const body = await req.json();
  
  // TODO: Verify client state, parse notification, fetch transcript, summarize, and push to OneNote "Daily" section
  
  return NextResponse.json({ success: true });
}
