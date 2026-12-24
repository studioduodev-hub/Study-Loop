-- Migration 0009: Student Direct Messages + Gamification (XP, Streak, Badges, Safe Leaderboard RPC)

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS xp_points integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS streak_count integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS badges text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS show_on_leaderboard boolean NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS profiles_xp_leaderboard_idx
  ON public.profiles (xp_points DESC)
  WHERE show_on_leaderboard = true;

GRANT UPDATE (xp_points, streak_count, badges, show_on_leaderboard)
  ON public.profiles TO authenticated;

CREATE TABLE IF NOT EXISTS public.direct_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  room_code text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS dm_sender_recipient_idx
  ON public.direct_messages (sender_id, recipient_id, created_at DESC);

CREATE INDEX IF NOT EXISTS dm_recipient_sender_idx
  ON public.direct_messages (recipient_id, sender_id, created_at DESC);

ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dm_select ON public.direct_messages;
CREATE POLICY dm_select ON public.direct_messages
  FOR SELECT
  USING (
    (SELECT auth.uid()) = sender_id
    OR (SELECT auth.uid()) = recipient_id
  );

DROP POLICY IF EXISTS dm_insert ON public.direct_messages;
CREATE POLICY dm_insert ON public.direct_messages
  FOR INSERT
  WITH CHECK (
    (SELECT auth.uid()) = sender_id
    AND sender_id <> recipient_id
  );

DROP POLICY IF EXISTS dm_delete ON public.direct_messages;
CREATE POLICY dm_delete ON public.direct_messages
  FOR DELETE
  USING ((SELECT auth.uid()) = sender_id);

GRANT SELECT, DELETE ON public.direct_messages TO authenticated;
GRANT INSERT (recipient_id, body, room_code) ON public.direct_messages TO authenticated;

-- Safe RPC: expose only public study rank fields (zero email/private PII leak)
CREATE OR REPLACE FUNCTION public.get_study_leaderboard(limit_n int DEFAULT 20)
RETURNS TABLE (
  id uuid,
  first_name text,
  username text,
  xp_points integer,
  streak_count integer,
  badges text[]
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.id, p.first_name, p.username, p.xp_points, p.streak_count, p.badges
  FROM public.profiles p
  WHERE p.onboarding_completed = true
    AND p.show_on_leaderboard = true
    AND p.username IS NOT NULL
  ORDER BY p.xp_points DESC, p.streak_count DESC, p.created_at ASC
  LIMIT GREATEST(1, LEAST(limit_n, 50));
$$;

REVOKE ALL ON FUNCTION public.get_study_leaderboard(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_study_leaderboard(int) TO authenticated;

-- Safe RPC: search classmates by @username or first name for direct messaging
CREATE OR REPLACE FUNCTION public.search_chat_students(query_text text DEFAULT '')
RETURNS TABLE (
  id uuid,
  first_name text,
  full_name text,
  username text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.id, p.first_name, p.full_name, p.username
  FROM public.profiles p
  WHERE p.onboarding_completed = true
    AND p.id <> (SELECT auth.uid())
    AND p.username IS NOT NULL
    AND (
      query_text = ''
      OR p.username ILIKE '%' || query_text || '%'
      OR p.full_name ILIKE '%' || query_text || '%'
    )
  ORDER BY p.created_at DESC
  LIMIT 25;
$$;

REVOKE ALL ON FUNCTION public.search_chat_students(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_chat_students(text) TO authenticated;
