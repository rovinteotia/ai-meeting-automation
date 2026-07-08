CREATE TABLE IF NOT EXISTS public.sync_jobs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_email text NOT NULL,
  series_key text NOT NULL,
  section_name text NOT NULL,
  month_label text NOT NULL,
  week_number integer NOT NULL,
  page_title text NOT NULL,
  segment_start_date timestamptz NOT NULL,
  segment_end_date timestamptz NOT NULL,
  meeting_data jsonb NOT NULL DEFAULT '[]',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  error_message text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  started_at timestamptz,
  completed_at timestamptz,
  CONSTRAINT sync_jobs_user_email_not_empty CHECK (char_length(user_email) > 0)
);

CREATE INDEX IF NOT EXISTS idx_sync_jobs_status ON public.sync_jobs (status);
CREATE INDEX IF NOT EXISTS idx_sync_jobs_user_email ON public.sync_jobs (user_email);

GRANT ALL ON public.sync_jobs TO service_role;
GRANT ALL ON public.sync_jobs TO authenticated;
GRANT ALL ON public.sync_jobs TO anon;

SELECT pg_notify('pgrst', 'reload schema');
