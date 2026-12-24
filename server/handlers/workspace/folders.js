import { z } from "zod";
import { createClient } from "../../lib/supabase.js";
const createFolderSchema = z.object({
    courseId: z.string().uuid().optional().nullable(),
    parentId: z.string().uuid().optional().nullable(),
    name: z.string().trim().min(1, "Enter a folder name.").max(100),
});
const renameFolderSchema = z.object({
    id: z.string().uuid("Invalid folder ID."),
    name: z.string().trim().min(1, "Enter a folder name.").max(100),
});
export async function POST(request) {
    const supabase = await createClient(request);
    if (!supabase)
        return Response.json({ error: "Supabase unavailable." }, { status: 503 });
    const { data: { user }, error: authError, } = await supabase.auth.getUser();
    if (authError || !user)
        return Response.json({ error: "Unauthorized" }, { status: 401 });
    let body;
    try {
        body = await request.json();
    }
    catch {
        return Response.json({ error: "Invalid request body." }, { status: 400 });
    }
    const parsed = createFolderSchema.safeParse(body);
    if (!parsed.success) {
        return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid folder." }, { status: 400 });
    }
    const { data: created, error } = await supabase
        .from("study_folders")
        .insert({
        course_id: parsed.data.courseId || null,
        parent_id: parsed.data.parentId || null,
        name: parsed.data.name,
        color: "teal",
    })
        .select("id, name")
        .single();
    if (error || !created) {
        return Response.json({ error: error?.message || "Could not create folder." }, { status: 400 });
    }
    await supabase.from("activity_logs").insert({
        action_type: "folder_create",
        title: `Created Folder "${created.name}"`,
    });
    return Response.json({ folder: created });
}
export async function PATCH(request) {
    const supabase = await createClient(request);
    if (!supabase)
        return Response.json({ error: "Supabase unavailable." }, { status: 503 });
    const { data: { user }, error: authError, } = await supabase.auth.getUser();
    if (authError || !user)
        return Response.json({ error: "Unauthorized" }, { status: 401 });
    let body;
    try {
        body = await request.json();
    }
    catch {
        return Response.json({ error: "Invalid request body." }, { status: 400 });
    }
    const parsed = renameFolderSchema.safeParse(body);
    if (!parsed.success) {
        return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid folder." }, { status: 400 });
    }
    const { error } = await supabase
        .from("study_folders")
        .update({ name: parsed.data.name })
        .eq("id", parsed.data.id);
    if (error) {
        return Response.json({ error: error.message }, { status: 400 });
    }
    return Response.json({ ok: true });
}
export async function DELETE(request) {
    const supabase = await createClient(request);
    if (!supabase)
        return Response.json({ error: "Supabase unavailable." }, { status: 503 });
    const { data: { user }, error: authError, } = await supabase.auth.getUser();
    if (authError || !user)
        return Response.json({ error: "Unauthorized" }, { status: 401 });
    const id = request.nextUrl.searchParams.get("id")?.trim();
    if (!id || !z.string().uuid().safeParse(id).success) {
        return Response.json({ error: "Valid folder ID required." }, { status: 400 });
    }
    // Collect target folder + ALL descendant subfolders recursively (BFS)
    const { data: allFolders } = await supabase
        .from("study_folders")
        .select("id, parent_id");
    const folderRows = allFolders ?? [];
    const targetIds = [id];
    const seen = new Set([id]);
    for (let i = 0; i < targetIds.length; i += 1) {
        const cur = targetIds[i];
        for (const f of folderRows) {
            if (f.parent_id === cur && !seen.has(f.id)) {
                seen.add(f.id);
                targetIds.push(f.id);
            }
        }
    }
    // Clean up all files & storage objects inside the entire deleted folder tree
    const { data: nestedMaterials } = await supabase
        .from("materials")
        .select("id, storage_path")
        .in("folder_id", targetIds);
    const storagePaths = (nestedMaterials ?? [])
        .map((m) => m.storage_path)
        .filter((p) => typeof p === "string" && p.length > 0 && p.startsWith(`${user.id}/`));
    if (storagePaths.length > 0) {
        await supabase.storage.from("materials").remove(storagePaths);
    }
    await supabase.from("materials").delete().in("folder_id", targetIds);
    await supabase.from("video_lectures").delete().in("folder_id", targetIds);
    // Delete deepest child subfolders first so self-referential parent FK never blocks
    for (const delId of [...targetIds].reverse()) {
        const { error: delErr } = await supabase.from("study_folders").delete().eq("id", delId);
        if (delErr) {
            return Response.json({ error: delErr.message }, { status: 400 });
        }
    }
    return Response.json({ ok: true, deletedFolders: targetIds.length });
}
