import { z } from "zod";
import { createClient } from "../../lib/supabase.js";
const loginSchema = z.object({
    email: z.string().trim().email("Enter a valid email address."),
    password: z.string().min(6, "Password must be at least 6 characters."),
});
export async function POST(request) {
    const supabase = await createClient(request);
    if (!supabase) {
        return Response.json({ error: "Supabase configuration is missing." }, { status: 503 });
    }
    let body;
    try {
        body = await request.json();
    }
    catch {
        return Response.json({ error: "Invalid request body." }, { status: 400 });
    }
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
        return Response.json({ error: parsed.error.issues[0]?.message ?? "Check your login details." }, { status: 400 });
    }
    const { error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
    });
    if (error) {
        return Response.json({ error: error.message }, { status: 401 });
    }
    return Response.json({ ok: true });
}
