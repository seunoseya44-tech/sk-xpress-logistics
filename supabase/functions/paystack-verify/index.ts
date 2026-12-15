// Called by the app after the checkout closes, as a fallback in case the
// webhook is slow. Safe to call repeatedly.
// Body: { reference: string }
import { adminClient, corsHeaders, getCaller, json, paystack } from "../_shared/util.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const user = await getCaller(req);
    if (!user) return json({ error: "Not signed in" }, 401);

    const { reference } = (await req.json()) as { reference: string };
    const db = adminClient();

    const { data: pay } = await db.from("payments").select("*").eq("reference", reference).single();
    if (!pay || pay.payer_id !== user.id) return json({ error: "Payment not found" }, 404);
    if (pay.status === "success") return json({ status: "success" });

    const v = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`);
    if (v.data.status !== "success") {
      return json({ status: v.data.status }); // abandoned, failed, ongoing...
    }

    const { data: result, error } = await db.rpc("confirm_payment", {
      p_reference: reference,
      p_amount_kobo: v.data.amount,
      p_channel: v.data.channel,
      p_raw: v.data,
    });
    if (error) throw error;

    return json({ status: result === "amount_mismatch" ? "failed" : "success", result });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
