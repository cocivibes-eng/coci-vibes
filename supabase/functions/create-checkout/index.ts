// Supabase Edge Function: create-checkout
// Deploy with: supabase functions deploy create-checkout
// Configure secrets: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, FLW_SECRET_KEY, SITE_URL
// Browser clients must call this function with their Supabase access token.
// IMPORTANT: keep all secrets in Supabase Function Secrets, never in GitHub/browser code.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const plans = {
  starter: { amount: 3, currency: "USD", name: "COCI VIBES Starter" },
  pro: { amount: 7, currency: "USD", name: "COCI VIBES Pro" },
  label: { amount: 15, currency: "USD", name: "COCI VIBES Label (monthly)" },
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const cors = {
    "Access-Control-Allow-Origin": Deno.env.get("SITE_URL") ?? "https://cocivibes-eng.github.io",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return Response.json({ error: "Sign in is required." }, { status: 401, headers: cors });

    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const flwSecret = Deno.env.get("FLW_SECRET_KEY");
    if (!flwSecret) return Response.json({ error: "Payment provider is not configured." }, { status: 503, headers: cors });

    const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return Response.json({ error: "Invalid session." }, { status: 401, headers: cors });

    const body = await req.json();
    const planCode = String(body.plan ?? "").toLowerCase();
    const plan = plans[planCode as keyof typeof plans];
    if (!plan) return Response.json({ error: "Unknown plan." }, { status: 400, headers: cors });

    const reference = "COCI-" + crypto.randomUUID();
    const adminClient = createClient(url, serviceKey);
    const { error: insertError } = await adminClient.from("payment_orders").insert({
      user_id: user.id,
      plan_code: planCode,
      amount_minor: Math.round(plan.amount * 100),
      currency: plan.currency,
      provider: "flutterwave",
      provider_reference: reference,
      status: "pending",
    });
    if (insertError) throw insertError;

    const response = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: { Authorization: "Bearer " + flwSecret, "Content-Type": "application/json" },
      body: JSON.stringify({
        tx_ref: reference,
        amount: plan.amount,
        currency: plan.currency,
        redirect_url: (Deno.env.get("SITE_URL") ?? "") + "/payment-return.html",
        customer: { email: user.email },
        customizations: { title: "COCI VIBES", description: plan.name },
        meta: { user_id: user.id, plan_code: planCode },
      }),
    });
    const payload = await response.json();
    if (!response.ok || payload.status !== "success" || !payload.data?.link) {
      await adminClient.from("payment_orders").update({ status: "failed" }).eq("provider_reference", reference);
      return Response.json({ error: "Could not start checkout. Please try again later." }, { status: 502, headers: cors });
    }
    return Response.json({ checkout_url: payload.data.link, reference }, { headers: cors });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unexpected checkout error." }, { status: 500, headers: cors });
  }
});
