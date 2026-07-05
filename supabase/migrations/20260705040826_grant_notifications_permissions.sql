GRANT ALL ON public.notifications TO service_role;
GRANT ALL ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO anon;

-- Reload PostgREST schema cache so it picks up the new table immediately
SELECT pg_notify('pgrst', 'reload schema');
