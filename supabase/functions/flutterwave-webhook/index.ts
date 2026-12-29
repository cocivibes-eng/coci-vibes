// Supabase Edge Function: flutterwave-webhook
// Deploy: supabase functions deploy flutterwave-webhook --no-verify-jwt
// Secret: FLW_SECRET_KEY. Configure the function URL in Flutterwave webhooks.
// Verifies Flutterwave signature AND independently verifies transaction status/amount/reference.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const safeEqual = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const raw = await req.text();
  const signature = req.headers.get("verif-hash") ?? "";
  const secret = Deno.env.get("FLW_SECRET_KEY") ?? "";
  if (!secret || !signature || !safeEqual(signature, secret)) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    const event = JSON.parse(raw);
    const txId = Number(event?.data?.id);
    const txRef = String(event?.data?.tx_ref ?? "");
    if (!Number.isFinite(txId) || !txRef) return new Response("Ignored", { status: 200 });

    const verifyResponse = await fetch("https://api.flutterwave.com/v3/transactions/" + txId + "/verify", {
      headers: { Authorization: "Bearer " + secret },
    });
    const verified = await verifyResponse.json();
    const tx = verified?.data;
    if (!verifyResponse.ok || verified?.status !== "success" || tx?.status !== "successful" || tx?.tx_ref !== txRef) {
      return new Response("Payment not verified", { status: 400 });
    }

    const url = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(url, serviceKey);
    const { data: order, error } = await admin.from("payment_orders")
      .select("id,amount_minor,currency,status")
      .eq("provider_reference", txRef).maybeSingle();
    if (error || !order) return new Response("Order not found", { status: 404 });

    const actualMinor = Math.round(Number(tx.amount) * 100);
    if (actualMinor !== order.amount_minor || String(tx.currency).toUpperCase() !== order.currency.toUpperCase()) {
      return new Response("Payment amount mismatch", { status: 400 });
    }
    if (order.status !== "successful") {
      const { error: updateError } = await admin.from("payment_orders")
        .update({ status: "successful", updated_at: new Date().toISOString() })
        .eq("id", order.id);
      if (updateError) return new Response("Could not update order", { status: 500 });
    }
    return new Response("OK", { status: 200 });
  } catch (_error) {
    return new Response("Invalid webhook payload", { status: 400 });
  }
});
