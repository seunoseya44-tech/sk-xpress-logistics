// Admin-only: creates a login for a rider or an existing bike holder.
// Body: { full_name: string, phone: string, password: string, role: "customer" | "rider" | "admin" }
import { adminClient, corsHeaders, getCaller, json } from "../_shared/util.ts";

/** Must match phoneToEmail() in the app (src/lib/phone.ts). */
function normalizePhone(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.startsWith("234")) return digits;
  if (digits.startsWith("0")) return "234" + digits.slice(1);
  return "234" + digits;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const caller = await getCaller(req);
    if (!caller) return json({ error: "Not signed in" }, 401);

    const db = adminClient();
    const { data: me } = await db.from("profiles").select("role, is_active").eq("id", caller.id).single();
    if (me?.role !== "admin" || !me.is_active) return json({ error: "Admins only" }, 403);

    const { full_name, phone, password, role } = await req.json();
    if (!full_name || !phone || !password) return json({ error: "Name, phone and password are required" }, 400);
    if (String(password).length < 6) return json({ error: "Password must be at least 6 characters" }, 400);
    if (!["customer", "rider", "admin"].includes(role)) return json({ error: "Invalid role" }, 400);

    const normalized = normalizePhone(phone);
    const { data: created, error } = await db.auth.admin.createUser({
      email: `${normalized}@phone.skxpress.com.ng`,
      password,
      email_confirm: true,
      user_metadata: { full_name, phone: normalized },
    });
    if (error) return json({ error: error.message }, 400);

    await db.from("profiles").update({ role }).eq("id", created.user.id);

    return json({ id: created.user.id, phone: normalized, role });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
