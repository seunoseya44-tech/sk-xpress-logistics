// Paystack -> Supabase webhook. Deploy with --no-verify-jwt.
// Set this URL in Paystack Dashboard > Settings > API Keys & Webhooks:
//   https://<project-ref>.supabase.co/functions/v1/paystack-webhook
import { adminClient, json, PAYSTACK_SECRET } from "../_shared/util.ts";

async function hmacSha512Hex(key: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(key),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(message));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const raw = await req.text();
  const signature = req.headers.get("x-paystack-signature") ?? "";
  const expected = await hmacSha512Hex(PAYSTACK_SECRET(), raw);
  if (!timingSafeEqual(signature, expected)) {
    return json({ error: "Invalid signature" }, 401);
  }

  const event = JSON.parse(raw);
  if (event.event === "charge.success") {
    const { error } = await adminClient().rpc("confirm_payment", {
      p_reference: event.data.reference,
      p_amount_kobo: event.data.amount,
      p_channel: event.data.channel,
      p_raw: event.data,
    });
    if (error) {
      console.error("confirm_payment failed", error);
      return json({ error: "Could not apply payment" }, 500); // Paystack will retry
    }
  }

  return json({ received: true });
});
