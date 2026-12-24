-- Migration 0008: Persistent User Chat History (Neno Chat & Left Side Neno) + Folder-scoped Video Lectures

ALTER TABLE public.chat_sessions
  ADD COLUMN IF NOT EXISTS title text NOT NULL DEFAULT 'New Chat',
  ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'chat',
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS chat_sessions_user_updated_idx
  ON public.chat_sessions (user_id, updated_at DESC);

DROP POLICY IF EXISTS cs_all ON public.chat_sessions;
CREATE POLICY cs_all ON public.chat_sessions
  FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (course_id IS NULL OR private.can_access_course(course_id))
  );

GRANT SELECT, DELETE ON public.chat_sessions TO authenticated;
GRANT INSERT (course_id, title, mode) ON public.chat_sessions TO authenticated;
GRANT UPDATE (course_id, title, updated_at) ON public.chat_sessions TO authenticated;

DROP POLICY IF EXISTS cm_read ON public.chat_messages;
DROP POLICY IF EXISTS cm_owner_all ON public.chat_messages;
CREATE POLICY cm_owner_all ON public.chat_messages
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.chat_sessions s
      WHERE s.id = chat_messages.session_id
        AND s.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.chat_sessions s
      WHERE s.id = chat_messages.session_id
        AND s.user_id = (SELECT auth.uid())
    )
  );

GRANT SELECT, DELETE ON public.chat_messages TO authenticated;
GRANT INSERT (session_id, sender, content, sources) ON public.chat_messages TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.chat_messages_id_seq TO authenticated;

ALTER TABLE public.video_lectures
  ADD COLUMN IF NOT EXISTS folder_id uuid REFERENCES public.study_folders(id) ON DELETE SET NULL;

GRANT INSERT (folder_id) ON public.video_lectures TO authenticated;
GRANT UPDATE (folder_id, course_id) ON public.video_lectures TO authenticated;
