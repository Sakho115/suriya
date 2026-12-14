import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";

/**
 * Signed payment webhook handler.
 * Verifies HMAC-SHA256 signature using PAYMENT_WEBHOOK_SECRET and updates
 * payment_records server-side only after validating event, order ID, and amount.
 */
export async function POST(request: Request) {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      { error: "Payment webhook is not configured." },
      { status: 503 }
    );
  }

  const signature = request.headers.get("x-razorpay-signature")?.trim();
  if (!signature) {
    return NextResponse.json(
      { error: "Missing webhook signature header." },
      { status: 400 }
    );
  }

  const rawBody = await request.text();
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 401 }
    );
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!serviceRoleKey || !publicEnv.supabaseUrl) {
    return NextResponse.json(
      { error: "Server Supabase service-role key is required for webhook processing." },
      { status: 503 }
    );
  }

  let payload: {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          amount?: number;
          currency?: string;
        };
      };
    };
  };

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid webhook JSON." }, { status: 400 });
  }

  const entity = payload.payload?.payment?.entity;
  if (!entity?.order_id || !entity.id) {
    return NextResponse.json({ received: true, ignored: true });
  }

  const supabaseAdmin = createServiceClient(
    publicEnv.supabaseUrl,
    serviceRoleKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const { data: existing } = await supabaseAdmin
    .from("payment_records")
    .select("id,amount,currency,status,milestone_id")
    .eq("provider_order_id", entity.order_id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Order record not found." }, { status: 404 });
  }

  if (payload.event === "payment.captured" || payload.event === "order.paid") {
    const expectedPaise = Math.round(Number(existing.amount) * 100);
    if (
      entity.amount !== expectedPaise ||
      (entity.currency || "").toUpperCase() !== existing.currency
    ) {
      return NextResponse.json(
        { error: "Payment amount or currency mismatch." },
        { status: 400 }
      );
    }

    if (existing.status !== "paid") {
      await supabaseAdmin
        .from("payment_records")
        .update({
          status: "paid",
          provider_payment_id: entity.id,
        })
        .eq("id", existing.id);

      if (existing.milestone_id) {
        await supabaseAdmin
          .from("milestones")
          .update({ status: "paid" })
          .eq("id", existing.milestone_id);
      }
    }
  } else if (payload.event === "payment.failed" && existing.status === "pending") {
    await supabaseAdmin
      .from("payment_records")
      .update({
        status: "failed",
        provider_payment_id: entity.id,
      })
      .eq("id", existing.id);
  }

  return NextResponse.json({ received: true });
}
