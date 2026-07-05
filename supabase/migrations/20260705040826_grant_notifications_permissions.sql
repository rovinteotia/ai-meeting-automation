GRANT ALL ON public.notifications TO service_role;
GRANT ALL ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO anon;

NOTIFY pgrst, 'reload schema';
