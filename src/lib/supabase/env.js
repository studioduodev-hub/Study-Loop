export function getSupabaseEnv() {
  const url = (
    import.meta.env.NEXT_PUBLIC_SUPABASE_URL ||
    import.meta.env.VITE_SUPABASE_URL ||
    ""
  ).trim();
  const publishableKey = (
    import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    import.meta.env.VITE_SUPABASE_ANON_KEY ||
    ""
  ).trim();

  if (!url || !publishableKey) {
    return null;
  }

  return { url, publishableKey };
}
