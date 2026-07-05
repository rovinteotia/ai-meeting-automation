import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";

async function main() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  // Get first user account
  const { data: accounts, error: err1 } = await supabase.schema("next_auth").from("accounts").select("id, refresh_token, users!inner(email)").eq("provider", "azure-ad").limit(1);
  
  if (err1 || !accounts || accounts.length === 0) {
    console.error("No users found");
    return;
  }
  
  const usersData = accounts[0].users as unknown;
  const userEmail = Array.isArray(usersData) ? (usersData[0] as { email: string })?.email : (usersData as { email: string })?.email;
  console.log("Found user:", userEmail);

  // Insert dummy transcript insight for this user so cron has something to process
  const dummyInsight = {
    user_email: userEmail,
    meeting_id: randomUUID(),
    transcript_id: randomUUID(),
    join_url: `https://teams.microsoft.com/l/meetup-join/dummy-${Date.now()}`,
    subject: "Dummy Project Sync for Cron Test",
    start_time: new Date().toISOString(),
    end_time: new Date(Date.now() + 3600000).toISOString(),
    raw_summary: "This is a dummy meeting created to test the cron job aggregation logic.",
    summary_version: 1
  };

  const { error: err2 } = await supabase.from("meeting_transcript_insights").insert([dummyInsight]);
  if (err2) {
    console.error("Failed to insert dummy insight", err2);
    return;
  }

  console.log("Inserted dummy transcript insight.");

  // Call the local cron endpoint
  console.log("Triggering Cron Job...");
  const res = await fetch("http://localhost:3000/api/cron?period=Weekly", {
    headers: {
      "Authorization": `Bearer ${process.env.CRON_SECRET || ""}`
    }
  });

  const data = await res.json();
  console.log("Cron response:", data);
}

main().catch(console.error);
