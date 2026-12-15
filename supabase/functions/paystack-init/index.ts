// Starts a Paystack checkout. The amount is always computed here from the
// database, never taken from the app.
// Body: { purpose: "delivery" | "bike_order" | "due", id: string, callback_url?: string }
import { adminClient, corsHeaders, getCaller, json, paystack } from "../_shared/util.ts";

type Purpose = "delivery" | "bike_order" | "due";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const user = await getCaller(req);
    if (!user) return json({ error: "Not signed in" }, 401);

    const { purpose, id, callback_url } = (await req.json()) as {
      purpose: Purpose;
      id: string;
      callback_url?: string;
    };
    const db = adminClient();

    let amount = 0;
    const link: Record<string, string> = {};

    if (purpose === "delivery") {
      const { data: d } = await db.from("deliveries").select("*").eq("id", id).single();
      if (!d || d.customer_id !== user.id) return json({ error: "Delivery not found" }, 404);
      if (d.payment_status === "paid") return json({ error: "Already paid" }, 400);
      if (d.status === "cancelled") return json({ error: "Delivery was cancelled" }, 400);
      amount = Number(d.price);
      link.delivery_id = id;
    } else if (purpose === "bike_order") {
      const { data: o } = await db.from("bike_orders").select("*").eq("id", id).single();
      if (!o || o.customer_id !== user.id) return json({ error: "Order not found" }, 404);
      if (o.status !== "pending_payment") return json({ error: "Order is not awaiting payment" }, 400);
      amount = Number(o.amount);
      link.bike_order_id = id;
    } else if (purpose === "due") {
      const { data: due } = await db.from("dues").select("*").eq("id", id).single();
      if (!due || due.holder_id !== user.id) return json({ error: "Due not found" }, 404);
      if (due.status === "paid" || due.status === "waived") return json({ error: "Nothing to pay" }, 400);
      amount = Number(due.amount) - Number(due.amount_paid);
      link.due_id = id;
    } else {
      return json({ error: "Unknown purpose" }, 400);
    }

    if (amount <= 0) return json({ error: "Nothing to pay" }, 400);

    const reference = `SKX-${purpose.toUpperCase()}-${crypto.randomUUID().slice(0, 13)}`;

    const { error: insertError } = await db.from("payments").insert({
      reference,
      payer_id: user.id,
      purpose,
      amount,
      ...link,
    });
    if (insertError) throw insertError;

    // Paystack requires an email. Phone-login users have an internal alias
    // (never mailed), so Paystack receipts for them are not delivered.
    const email = user.email ?? `${user.id}@phone.skxpress.com.ng`;

    const init = await paystack("/transaction/initialize", {
      method: "POST",
      body: JSON.stringify({
        email,
        amount: Math.round(amount * 100), // kobo
        currency: "NGN",
        reference,
        callback_url: callback_url ?? Deno.env.get("PAYSTACK_CALLBACK_URL"),
        metadata: { purpose, ...link, user_id: user.id },
      }),
    });

    return json({ authorization_url: init.data.authorization_url, reference, amount });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
