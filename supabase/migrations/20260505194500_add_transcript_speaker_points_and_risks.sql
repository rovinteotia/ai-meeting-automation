alter table public.meeting_transcript_insights
add column if not exists speaker_key_points jsonb not null default '[]'::jsonb;

alter table public.meeting_transcript_insights
add column if not exists risk_analysis jsonb not null default '[]'::jsonb;
