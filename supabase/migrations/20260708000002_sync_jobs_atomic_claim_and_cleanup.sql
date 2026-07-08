-- =============================================================================
-- Fix 2: Atomic job claim with FOR UPDATE SKIP LOCKED
-- =============================================================================
-- This RPC atomically claims up to batch_size pending jobs, skipping any that
-- are already locked by another transaction. This prevents two concurrent
-- /api/sync/process invocations from claiming the same job.
CREATE OR REPLACE FUNCTION public.claim_pending_sync_jobs(batch_size int DEFAULT 2)
RETURNS jsonb
LANGUAGE plpgsql
AS $$
DECLARE
  result jsonb;
BEGIN
  WITH selected AS (
    SELECT sj.id
    FROM public.sync_jobs sj
    WHERE sj.status = 'pending'
    ORDER BY sj.id
    LIMIT batch_size
    FOR UPDATE OF sj SKIP LOCKED
  ),
  updated AS (
    UPDATE public.sync_jobs sj
    SET
      status = 'processing',
      started_at = timezone('utc'::text, now()),
      updated_at = timezone('utc'::text, now())
    FROM selected
    WHERE sj.id = selected.id
    RETURNING sj.*
  )
  SELECT COALESCE(jsonb_agg(row_to_json(updated.*)::jsonb), '[]'::jsonb)
  INTO result
  FROM updated;

  RETURN result;
END;
$$;

-- =============================================================================
-- Fix 3: Duplicate job prevention — partial unique index
-- =============================================================================
-- Prevents enqueueing a job for the same (user, series, week) that is still
-- pending or processing. Once a job completes or fails, a new one can be
-- enqueued (e.g. after a user triggers a re-sync).
DROP INDEX IF EXISTS public.idx_sync_jobs_unique_active;
CREATE UNIQUE INDEX IF NOT EXISTS idx_sync_jobs_unique_active
  ON public.sync_jobs (user_email, series_key, page_title)
  WHERE status IN ('pending', 'processing');

-- =============================================================================
-- Fix 4: Stale-job watchdog function
-- =============================================================================
-- Returns the count of jobs stuck in 'processing' for longer than the given
-- threshold. The calling code can reset these back to 'pending' and re-kick
-- the processing chain.
CREATE OR REPLACE FUNCTION public.count_stale_sync_jobs(stale_threshold_minutes int DEFAULT 30)
RETURNS bigint
LANGUAGE plpgsql
AS $$
DECLARE
  stale_count bigint;
BEGIN
  SELECT COUNT(*)
  INTO stale_count
  FROM public.sync_jobs
  WHERE status = 'processing'
    AND started_at < timezone('utc'::text, now()) - (stale_threshold_minutes || ' minutes')::interval;

  RETURN stale_count;
END;
$$;

-- Resets 'processing' jobs that have been stuck longer than the threshold back
-- to 'pending' so they can be re-claimed.
CREATE OR REPLACE FUNCTION public.reset_stale_sync_jobs(stale_threshold_minutes int DEFAULT 30)
RETURNS bigint
LANGUAGE plpgsql
AS $$
DECLARE
  reset_count bigint;
BEGIN
  WITH stale AS (
    SELECT id
    FROM public.sync_jobs
    WHERE status = 'processing'
      AND started_at < timezone('utc'::text, now()) - (stale_threshold_minutes || ' minutes')::interval
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.sync_jobs sj
  SET
    status = 'pending',
    started_at = NULL,
    error_message = 'Reset from stale processing — chain may have broken',
    updated_at = timezone('utc'::text, now())
  FROM stale
  WHERE sj.id = stale.id;

  GET DIAGNOSTICS reset_count = ROW_COUNT;
  RETURN reset_count;
END;
$$;
