/**
 * Local weekly cron scheduler (localhost only).
 *
 * Fires every Sunday at 23:00 IST (17:30 UTC) and hits /api/cron/weekly
 * which processes the just-completed Mon–Fri work week.
 *
 * Usage: run `node scripts/weekly-cron.mjs` in a separate terminal,
 * or keep `npm run dev` running — Next.js doesn't execute this automatically.
 * For always-on scheduling, keep this process alive (e.g. via pm2).
 */

import cron from "node-cron";
import http from "http";

const APP_URL = process.env.NEXTAUTH_URL || "http://localhost:3000";
const CRON_SCHEDULE = "0 23 * * 0"; // Every Sunday at 23:00 server local time

function triggerWeeklySync() {
  console.log(`[cron] Triggering weekly sync at ${new Date().toISOString()}`);

  const url = new URL("/api/cron/weekly", APP_URL);
  const options = {
    hostname: url.hostname,
    port: url.port || 80,
    path: url.pathname,
    method: "GET",
  };

  const req = http.request(options, (res) => {
    let data = "";
    res.on("data", (chunk) => { data += chunk; });
    res.on("end", () => {
      try {
        const parsed = JSON.parse(data);
        console.log(`[cron] Weekly sync result:`, parsed);
      } catch {
        console.log(`[cron] Weekly sync response:`, data);
      }
    });
  });

  req.on("error", (err) => {
    console.error(`[cron] Weekly sync request failed:`, err.message);
  });

  req.end();
}

console.log(`[cron] Weekly sync scheduler started. Will run every Sunday at 23:00.`);
console.log(`[cron] Target: ${APP_URL}/api/cron/weekly`);

// Schedule: every Sunday at 23:00
cron.schedule(CRON_SCHEDULE, triggerWeeklySync, {
  timezone: "Asia/Kolkata",
});
