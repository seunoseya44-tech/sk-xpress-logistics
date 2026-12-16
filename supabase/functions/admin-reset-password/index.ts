// Admin-only: sets a new password for any user (forgot-password support).
// Phone logins use alias emails, so email-based recovery cannot work.
// Body: { user_id: string, password: string }
import { adminClient, corsHeaders, getCaller, json } from "../_shared/util.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const caller = await getCaller(req);
    if (!caller) return json({ error: "Not signed in" }, 401);

    const db = adminClient();
    const { data: me } = await db.from("profiles").select("role, is_active").eq("id", caller.id).single();
    if (me?.role !== "admin" || !me.is_active) return json({ error: "Admins only" }, 403);

    const { user_id, password } = await req.json();
    if (!user_id || !password) return json({ error: "User and new password are required" }, 400);
    if (String(password).length < 6) return json({ error: "Password must be at least 6 characters" }, 400);

    const { error } = await db.auth.admin.updateUserById(String(user_id), { password: String(password) });
    if (error) return json({ error: error.message }, 400);

    return json({ ok: true });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
