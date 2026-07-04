/**
 * Local cron scheduler for RSS Feeds.
 *
 * Fires every 4 hours and hits /api/cron/feeds
 * which fetches RSS feeds and processes them with AI.
 */

import cron from "node-cron";
import http from "http";

const APP_URL = process.env.NEXTAUTH_URL || "http://localhost:3000";
const CRON_SCHEDULE = "0 */4 * * *"; // Every 4 hours

function triggerFeedsSync() {
  console.log(`[cron] Triggering feeds sync at ${new Date().toISOString()}`);

  const url = new URL("/api/cron/feeds", APP_URL);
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
        console.log(`[cron] Feeds sync result:`, parsed);
      } catch {
        console.log(`[cron] Feeds sync response:`, data);
      }
    });
  });

  req.on("error", (err) => {
    console.error(`[cron] Feeds sync request failed:`, err.message);
  });

  req.end();
}

console.log(`[cron] Feeds sync scheduler started. Will run every 4 hours.`);
console.log(`[cron] Target: ${APP_URL}/api/cron/feeds`);

// Run immediately once on startup for local dev testing
triggerFeedsSync();

// Schedule
cron.schedule(CRON_SCHEDULE, triggerFeedsSync, {
  timezone: "Asia/Kolkata",
});
