export interface CourseSuggestion {
  title: string;
  platform: string;
  description: string;
  link: string;
}

export interface UserCourse extends CourseSuggestion {
  id: string;
  user_email: string;
  status: "suggested" | "in_progress" | "completed";
  created_at: string;
  updated_at: string;
}
