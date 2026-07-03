GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role, postgres, anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role, postgres, anon, authenticated;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO service_role, postgres, anon, authenticated;

GRANT ALL ON SCHEMA next_auth TO service_role, postgres, anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA next_auth TO service_role, postgres, anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA next_auth TO service_role, postgres, anon, authenticated;
GRANT ALL ON ALL ROUTINES IN SCHEMA next_auth TO service_role, postgres, anon, authenticated;
