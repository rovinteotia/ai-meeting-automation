import YoutubeChannelCache from "@/server/models/YoutubeChannelCache";
import { getISTDate } from "@/lib/timezone";

const CHANNEL_ID_PATTERNS = [
  /"channelId":"(UC[\w-]{20,})"/,
  /"externalId":"(UC[\w-]{20,})"/,
  /channel_id=(UC[\w-]{20,})/,
  /"browseId":"(UC[\w-]{20,})"/,
  /\/channel\/(UC[\w-]{20,})/,
  /"externalChannelId":"(UC[\w-]{20,})"/,
];

async function fetchWithRetry(
  url: string,
  retries = 2,
  timeoutMs = 15000
): Promise<string | null> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!response.ok) {
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
          continue;
        }
        return null;
      }

      return await response.text();
    } catch (error) {
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
        continue;
      }
      console.error(`Failed to fetch ${url} after ${retries + 1} attempts:`, error);
      return null;
    }
  }
  return null;
}

export async function resolveYoutubeChannelId(
  company: string,
  channelUrl: string
): Promise<string | null> {
  const cached = await YoutubeChannelCache.findOne({ company }).lean();
  if (cached?.channel_id) {
    return cached.channel_id;
  }

  const directMatch = channelUrl.match(/youtube\.com\/channel\/(UC[\w-]+)/i);
  if (directMatch?.[1]) {
    await saveChannelCache(company, channelUrl, directMatch[1]);
    return directMatch[1];
  }

  const html = await fetchWithRetry(channelUrl);
  if (!html) {
    return null;
  }

  for (const pattern of CHANNEL_ID_PATTERNS) {
    const match = html.match(pattern);
    if (match?.[1]) {
      await saveChannelCache(company, channelUrl, match[1]);
      return match[1];
    }
  }

  console.warn(`Could not extract channel ID for ${company} from ${channelUrl}`);
  return null;
}

async function saveChannelCache(
  company: string,
  channelUrl: string,
  channelId: string
) {
  await YoutubeChannelCache.findOneAndUpdate(
    { company },
    {
      $set: {
        channel_url: channelUrl,
        channel_id: channelId,
        updated_at: getISTDate(),
      },
    },
    { upsert: true }
  );
}
