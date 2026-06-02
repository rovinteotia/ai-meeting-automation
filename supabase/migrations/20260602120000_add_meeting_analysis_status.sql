alter table public.meeting_transcript_insights
add column if not exists analysis_status text not null default 'completed',
add column if not exists analysis_error text null,
add column if not exists model_name text null,
add column if not exists prompt_version integer null,
add column if not exists processing_started_at timestamptz null,
add column if not exists processed_at timestamptz null;

update public.meeting_transcript_insights
set
  analysis_status = coalesce(nullif(analysis_status, ''), 'completed'),
  processed_at = coalesce(processed_at, updated_at, created_at)
where processed_at is null;

alter table public.meeting_transcript_insights
drop constraint if exists meeting_transcript_insights_analysis_status_check;

alter table public.meeting_transcript_insights
add constraint meeting_transcript_insights_analysis_status_check
check (analysis_status in ('processing', 'completed', 'failed'));

create index if not exists meeting_transcript_insights_analysis_status_idx
on public.meeting_transcript_insights using btree (analysis_status);
