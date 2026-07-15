import youtubeChannels from "../config/youtube-channels.json";

export interface YoutubeChannelConfig {
  company: string;
  channel_id: string;
}

export function getYoutubeChannels(): YoutubeChannelConfig[] {
  return youtubeChannels as YoutubeChannelConfig[];
}

export function getUniqueYoutubeChannels(): YoutubeChannelConfig[] {
  const seen = new Set<string>();
  return getYoutubeChannels().filter((channel) => {
    const key = channel.channel_id.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
