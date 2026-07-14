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
  published_at: string | null;
  created_at: string;
}
