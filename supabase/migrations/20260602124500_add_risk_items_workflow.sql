alter table public.meeting_risk_analysis
add column if not exists status text not null default 'open',
add column if not exists updated_at timestamptz not null default now(),
add column if not exists completed_at timestamptz null,
add column if not exists dismissed_at timestamptz null,
add column if not exists deadline_text text null,
add column if not exists deadline_iso text null,
add column if not exists notes text null;

alter table public.meeting_risk_analysis
drop constraint if exists meeting_risk_analysis_status_check;

alter table public.meeting_risk_analysis
add constraint meeting_risk_analysis_status_check
check (status in ('open', 'in_progress', 'done', 'dismissed'));

drop trigger if exists trg_meeting_risk_analysis_updated_at on public.meeting_risk_analysis;

create trigger trg_meeting_risk_analysis_updated_at
before update on public.meeting_risk_analysis
for each row
execute function public.set_updated_at();

create index if not exists meeting_risk_analysis_status_idx
on public.meeting_risk_analysis using btree (status);
