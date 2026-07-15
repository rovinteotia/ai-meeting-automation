export interface BlogFeed {
  _id: string;
  id?: string;
  url: string;
  title: string;
  company: string;
  image_url: string | null;
  skills: string[];
  reviewer: string | null;
  summary: string | null;
  ai_score: number;
  is_trending?: boolean;
  source_type?: "blog" | "youtube" | "twitter";
  published_at: string | null;
  created_at: string;
  isTrending?: boolean;
  isSkillMatch?: boolean;
}
