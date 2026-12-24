-- Migration 0005: Workspace v2 — Sets & Folders, Rich Docs, Activity Days Tracker, Course Metadata, Online Chess Rooms

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS plan_tier text NOT NULL DEFAULT 'free';

UPDATE public.profiles p
SET created_at = u.created_at
FROM auth.users u
WHERE p.id = u.id;

ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS subject text NOT NULL DEFAULT 'General',
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS public.study_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id uuid REFERENCES public.courses(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.study_folders(id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT 'sand',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS study_folders_user_parent_idx
  ON public.study_folders (user_id, parent_id, created_at DESC);

ALTER TABLE public.study_folders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sf_owner_all ON public.study_folders;
CREATE POLICY sf_owner_all ON public.study_folders
  FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

ALTER TABLE public.materials
  ADD COLUMN IF NOT EXISTS folder_id uuid REFERENCES public.study_folders(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS file_type text NOT NULL DEFAULT 'document',
  ADD COLUMN IF NOT EXISTS editable boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS rich_content text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS materials_folder_idx
  ON public.materials (course_id, folder_id);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  action_type text NOT NULL,
  title text NOT NULL,
  detail text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS activity_logs_user_created_idx
  ON public.activity_logs (user_id, created_at DESC);

ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS al_owner_all ON public.activity_logs;
CREATE POLICY al_owner_all ON public.activity_logs
  FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE TABLE IF NOT EXISTS public.chess_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code text UNIQUE NOT NULL,
  white_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  black_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  board_json jsonb NOT NULL,
  turn text NOT NULL DEFAULT 'w',
  status text NOT NULL DEFAULT 'waiting',
  winner text,
  last_move text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS chess_rooms_code_idx
  ON public.chess_rooms (room_code);

ALTER TABLE public.chess_rooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cr_auth_select ON public.chess_rooms;
CREATE POLICY cr_auth_select ON public.chess_rooms
  FOR SELECT
  USING ((SELECT auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS cr_auth_insert ON public.chess_rooms;
CREATE POLICY cr_auth_insert ON public.chess_rooms
  FOR INSERT
  WITH CHECK ((SELECT auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS cr_auth_update ON public.chess_rooms;
CREATE POLICY cr_auth_update ON public.chess_rooms
  FOR UPDATE
  USING ((SELECT auth.uid()) IS NOT NULL)
  WITH CHECK ((SELECT auth.uid()) IS NOT NULL);
