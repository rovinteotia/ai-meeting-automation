create extension if not exists pgcrypto;

create table public.project_insights (
  chat_id text primary key,
  chat_last_updated_at timestamptz null,
  analysis_version integer not null default 1,
  project_json jsonb not null,
  analyzed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.meeting_transcript_insights (
  id uuid primary key default gen_random_uuid(),
  meeting_id text null,
  transcript_id text null,
  join_url text not null,
  subject text not null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  transcript_created_at timestamptz null,
  action_items jsonb not null default '[]'::jsonb,
  key_decisions jsonb not null default '[]'::jsonb,
  follow_up_activities jsonb not null default '[]'::jsonb,
  raw_summary text null,
  summary_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index meeting_transcript_insights_unique_idx
on public.meeting_transcript_insights (join_url, start_time, end_time);

create index meeting_transcript_insights_meeting_id_idx
on public.meeting_transcript_insights (meeting_id);

create index meeting_transcript_insights_transcript_id_idx
on public.meeting_transcript_insights (transcript_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_project_insights_updated_at
before update on public.project_insights
for each row
execute function public.set_updated_at();

create trigger trg_meeting_transcript_insights_updated_at
before update on public.meeting_transcript_insights
for each row
execute function public.set_updated_at();
