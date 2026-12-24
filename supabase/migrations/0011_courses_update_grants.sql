-- 0011_courses_update_grants.sql
-- Ensure authenticated users can update their own courses (protected by RLS c_update policy: owner_id = auth.uid()).

grant select, insert, update, delete on public.courses to authenticated;
