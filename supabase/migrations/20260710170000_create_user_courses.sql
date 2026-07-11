CREATE TABLE IF NOT EXISTS user_courses (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email    TEXT NOT NULL,
  title         TEXT NOT NULL,
  platform      TEXT NOT NULL,
  description   TEXT,
  link          TEXT,
  status        TEXT DEFAULT 'in_progress',
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_courses_user_email ON user_courses(user_email);

GRANT ALL ON public.user_courses TO service_role;
GRANT ALL ON public.user_courses TO authenticated;
GRANT ALL ON public.user_courses TO anon;
