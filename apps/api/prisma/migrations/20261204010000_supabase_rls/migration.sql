-- Supabase puede exponer el esquema "public" mediante su Data API. HabitOS solo accede a través de su
-- propia API, así que se activa RLS sin políticas (nadie salvo el propietario) y se retiran permisos.
DO $$
DECLARE t text; r text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename IN
    ('User','PersonalProfile','Diagnosis','Goal','Habit','HabitSchedule','GoalHabit','HabitLog','FocusSession','DailyReview','_prisma_migrations')
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
        EXECUTE format('REVOKE ALL ON public.%I FROM %I', t, r);
      END IF;
    END LOOP;
  END LOOP;
END $$;
