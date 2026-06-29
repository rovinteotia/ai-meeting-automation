-- Add user_email to meeting_transcript_insights
ALTER TABLE public.meeting_transcript_insights
ADD COLUMN user_email text null;

-- Drop old unique constraint
DROP INDEX IF EXISTS public.meeting_transcript_insights_unique_idx;

-- Create new unique constraint including user_email
CREATE UNIQUE INDEX meeting_transcript_insights_unique_idx 
ON public.meeting_transcript_insights (user_email, join_url, start_time, end_time);
