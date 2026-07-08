CREATE TABLE IF NOT EXISTS public.weekly_transcript_summaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email text NOT NULL,
  series_key text NOT NULL,
  section_name text NOT NULL,
  month_label text NOT NULL,
  week_number integer NOT NULL,
  page_title text NOT NULL,
  segment_start_date date NOT NULL,
  segment_end_date date NOT NULL,
  summary text,
  action_items jsonb,
  risk_items jsonb,
  decision_items jsonb,
  follow_up_activities jsonb,
  meeting_count integer,
  onenote_page_id text,
  onenote_section_id text,
  status text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enforce uniqueness per user, series, and page (week)
CREATE UNIQUE INDEX IF NOT EXISTS weekly_transcript_summaries_unique_idx
ON public.weekly_transcript_summaries (user_email, series_key, page_title);

ALTER TABLE public.weekly_transcript_summaries ADD CONSTRAINT weekly_transcript_summaries_user_series_page_key UNIQUE USING INDEX weekly_transcript_summaries_unique_idx;

-- Add updated_at trigger
CREATE OR REPLACE FUNCTION update_weekly_transcript_summaries_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_weekly_transcript_summaries_updated_at ON public.weekly_transcript_summaries;
CREATE TRIGGER update_weekly_transcript_summaries_updated_at
BEFORE UPDATE ON public.weekly_transcript_summaries
FOR EACH ROW
EXECUTE FUNCTION update_weekly_transcript_summaries_updated_at();

GRANT ALL ON public.weekly_transcript_summaries TO service_role;
GRANT ALL ON public.weekly_transcript_summaries TO authenticated;
GRANT ALL ON public.weekly_transcript_summaries TO anon;

SELECT pg_notify('pgrst', 'reload schema');

