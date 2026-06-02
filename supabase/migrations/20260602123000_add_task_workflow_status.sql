alter table public.meeting_action_items
add column if not exists status text not null default 'open',
add column if not exists updated_at timestamptz not null default now(),
add column if not exists completed_at timestamptz null,
add column if not exists dismissed_at timestamptz null;

alter table public.meeting_action_items
drop constraint if exists meeting_action_items_status_check;

alter table public.meeting_action_items
add constraint meeting_action_items_status_check
check (status in ('open', 'in_progress', 'done', 'dismissed'));

drop trigger if exists trg_meeting_action_items_updated_at on public.meeting_action_items;

create trigger trg_meeting_action_items_updated_at
before update on public.meeting_action_items
for each row
execute function public.set_updated_at();

create index if not exists meeting_action_items_status_idx
on public.meeting_action_items using btree (status);
