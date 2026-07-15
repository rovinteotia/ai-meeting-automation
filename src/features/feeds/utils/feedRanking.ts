import type { BlogFeed } from "../types";

const MAX_TRENDING_BADGES = 4;
const SKILL_STOP_WORDS = new Set([
  "and", "the", "for", "with", "data", "store", "technical", "through",
]);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function getSkillSearchTerms(skill: string): string[] {
  const terms = new Set<string>();
  const cleaned = skill.toLowerCase().trim();
  if (!cleaned) return [];

  terms.add(cleaned);

  cleaned.split(/[\s\-/,]+/).forEach((word) => {
    if (word.length >= 3 && !SKILL_STOP_WORDS.has(word)) {
      terms.add(word);
    }
  });

  if (/proof|concept|poc/.test(cleaned)) {
    terms.add("poc");
    terms.add("proof");
    terms.add("concept");
  }
  if (cleaned.includes("redis")) terms.add("redis");
  if (cleaned.includes("blog")) terms.add("blog");

  return [...terms];
}

export function feedMatchesSkills(feed: BlogFeed, userSkills: string[]): boolean {
  if (userSkills.length === 0) return false;

  const haystack = [
    feed.title,
    feed.summary ?? "",
    feed.company,
    ...(feed.skills ?? []),
  ]
    .join(" ")
    .toLowerCase();

  return userSkills.some((skill) =>
    getSkillSearchTerms(skill).some((term) => haystack.includes(term))
  );
}

export function buildSkillMatchQuery(userSkills: string[]) {
  const conditions: Record<string, unknown>[] = [];

  for (const skill of userSkills) {
    const escapedSkill = escapeRegex(skill);
    conditions.push(
      { title: { $regex: escapedSkill, $options: "i" } },
      { summary: { $regex: escapedSkill, $options: "i" } },
      { company: { $regex: escapedSkill, $options: "i" } }
    );

    for (const term of getSkillSearchTerms(skill)) {
      const escapedTerm = escapeRegex(term);
      conditions.push(
        { title: { $regex: escapedTerm, $options: "i" } },
        { summary: { $regex: escapedTerm, $options: "i" } },
        { company: { $regex: escapedTerm, $options: "i" } },
        { skills: { $regex: escapedTerm, $options: "i" } }
      );
    }
  }

  return conditions.length > 0 ? { $or: conditions } : null;
}

function getPublishedTime(feed: BlogFeed): number {
  if (!feed.published_at) return 0;
  const time = new Date(feed.published_at).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function getDaysSincePublished(feed: BlogFeed): number {
  const published = getPublishedTime(feed);
  if (!published) return Number.POSITIVE_INFINITY;
  return (Date.now() - published) / (1000 * 60 * 60 * 24);
}

export function getAiScore(feed: BlogFeed): number {
  return typeof feed.ai_score === "number" ? feed.ai_score : 0;
}

function getTrendingScore(feed: BlogFeed): number {
  const aiScore = getAiScore(feed);
  const days = getDaysSincePublished(feed);

  let score = aiScore;
  if (feed.is_trending === true) score += 15;
  if (days <= 7) score += 12;
  else if (days <= 14) score += 8;
  else if (days <= 30) score += 4;
  else score -= 10;

  return score;
}

export function markTrendingFeeds<T extends BlogFeed>(
  feeds: T[],
  maxTrending = MAX_TRENDING_BADGES
): (T & { isTrending: boolean })[] {
  if (feeds.length === 0) return [];

  const trendingLimit = Math.min(maxTrending, Math.max(2, feeds.length));
  const trendingIds = new Set(
    [...feeds]
      .sort((a, b) => getTrendingScore(b) - getTrendingScore(a))
      .slice(0, trendingLimit)
      .map((feed) => String(feed._id))
  );

  return feeds.map((feed) => ({
    ...feed,
    isTrending: trendingIds.has(String(feed._id)),
  }));
}

export function rankFeeds<T extends BlogFeed>(
  feeds: T[],
  userSkills: string[] = []
): (T & { isTrending: boolean; isSkillMatch: boolean })[] {
  const personalized = userSkills.length > 0;

  const ranked = feeds.map((feed) => ({
    ...feed,
    isSkillMatch: personalized && feedMatchesSkills(feed, userSkills),
  }));

  ranked.sort((a, b) => {
    if (personalized && a.isSkillMatch !== b.isSkillMatch) {
      return a.isSkillMatch ? -1 : 1;
    }
    return getPublishedTime(b) - getPublishedTime(a);
  });

  return markTrendingFeeds(ranked);
}
