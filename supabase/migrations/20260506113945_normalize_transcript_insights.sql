-- Create child tables
CREATE TABLE public.meeting_action_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    insight_id uuid REFERENCES public.meeting_transcript_insights(id) ON DELETE CASCADE,
    task text NOT NULL,
    owner text,
    deadline_text text,
    deadline_iso text,
    notes text,
    created_at timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE public.meeting_key_decisions (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    insight_id uuid REFERENCES public.meeting_transcript_insights(id) ON DELETE CASCADE,
    decision text NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE public.meeting_follow_up_activities (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    insight_id uuid REFERENCES public.meeting_transcript_insights(id) ON DELETE CASCADE,
    activity text NOT NULL,
    owner text,
    deadline_text text,
    deadline_iso text,
    created_at timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE public.meeting_speaker_key_points (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    insight_id uuid REFERENCES public.meeting_transcript_insights(id) ON DELETE CASCADE,
    speaker text NOT NULL,
    point text NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE public.meeting_risk_analysis (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    insight_id uuid REFERENCES public.meeting_transcript_insights(id) ON DELETE CASCADE,
    risk text NOT NULL,
    severity text NOT NULL,
    owner text,
    mitigation text NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL
);

-- Optional indexes for fast lookups by insight_id
CREATE INDEX meeting_action_items_insight_id_idx ON public.meeting_action_items USING btree (insight_id);
CREATE INDEX meeting_key_decisions_insight_id_idx ON public.meeting_key_decisions USING btree (insight_id);
CREATE INDEX meeting_follow_up_activities_insight_id_idx ON public.meeting_follow_up_activities USING btree (insight_id);
CREATE INDEX meeting_speaker_key_points_insight_id_idx ON public.meeting_speaker_key_points USING btree (insight_id);
CREATE INDEX meeting_risk_analysis_insight_id_idx ON public.meeting_risk_analysis USING btree (insight_id);

-- Migrate existing JSON data into the new tables
INSERT INTO public.meeting_action_items (insight_id, task, owner, deadline_text, deadline_iso, notes)
SELECT 
    id,
    item->>'task',
    item->>'owner',
    item->>'deadline_text',
    item->>'deadline_iso',
    item->>'notes'
FROM public.meeting_transcript_insights,
jsonb_array_elements(action_items) as item
WHERE action_items IS NOT NULL AND jsonb_typeof(action_items) = 'array';

INSERT INTO public.meeting_key_decisions (insight_id, decision)
SELECT 
    id,
    item->>'decision'
FROM public.meeting_transcript_insights,
jsonb_array_elements(key_decisions) as item
WHERE key_decisions IS NOT NULL AND jsonb_typeof(key_decisions) = 'array';

INSERT INTO public.meeting_follow_up_activities (insight_id, activity, owner, deadline_text, deadline_iso)
SELECT 
    id,
    item->>'activity',
    item->>'owner',
    item->>'deadline_text',
    item->>'deadline_iso'
FROM public.meeting_transcript_insights,
jsonb_array_elements(follow_up_activities) as item
WHERE follow_up_activities IS NOT NULL AND jsonb_typeof(follow_up_activities) = 'array';

INSERT INTO public.meeting_speaker_key_points (insight_id, speaker, point)
SELECT 
    id,
    item->>'speaker',
    item->>'point'
FROM public.meeting_transcript_insights,
jsonb_array_elements(speaker_key_points) as item
WHERE speaker_key_points IS NOT NULL AND jsonb_typeof(speaker_key_points) = 'array';

INSERT INTO public.meeting_risk_analysis (insight_id, risk, severity, owner, mitigation)
SELECT 
    id,
    item->>'risk',
    item->>'severity',
    item->>'owner',
    item->>'mitigation'
FROM public.meeting_transcript_insights,
jsonb_array_elements(risk_analysis) as item
WHERE risk_analysis IS NOT NULL AND jsonb_typeof(risk_analysis) = 'array';

-- Drop the JSON columns from the parent table
ALTER TABLE public.meeting_transcript_insights 
DROP COLUMN action_items,
DROP COLUMN key_decisions,
DROP COLUMN follow_up_activities,
DROP COLUMN speaker_key_points,
DROP COLUMN risk_analysis;
