-- Migration 0006: Grant authenticated INSERT/UPDATE on new workspace v2 columns

GRANT INSERT (description, subject) ON public.courses TO authenticated;
GRANT UPDATE (description, subject) ON public.courses TO authenticated;

GRANT INSERT (folder_id, file_type, editable, rich_content) ON public.materials TO authenticated;
GRANT UPDATE (folder_id, rich_content, updated_at) ON public.materials TO authenticated;

GRANT UPDATE (plan_tier) ON public.profiles TO authenticated;
