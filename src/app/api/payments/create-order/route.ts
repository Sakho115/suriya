import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  isPaymentsConfigured,
  isSupabaseConfigured,
  publicEnv,
} from "@/lib/env";

type CreateOrderBody = {
  projectId?: string;
  milestoneId?: string;
  amount?: number;
  currency?: string;
};

/**
 * Payment provider order creation endpoint.
 * Refuses to create orders or report payment completion unless Supabase and
 * Razorpay credentials are genuinely configured server-side.
 * Never trust browser input to mark a payment as paid.
 */
export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured yet." },
      { status: 503 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401 }
    );
  }

  if (!isPaymentsConfigured()) {
    return NextResponse.json(
      {
        error:
          "Payments are not configured. Add RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and PAYMENT_WEBHOOK_SECRET in .env.local before accepting money.",
      },
      { status: 503 }
    );
  }

  let body: CreateOrderBody;
  try {
    body = (await request.json()) as CreateOrderBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const projectId = body.projectId?.trim();
  const milestoneId = body.milestoneId?.trim() || null;
  const currency = (body.currency || "INR").trim().toUpperCase();
  const amount = Number(body.amount);

  if (!projectId || !Number.isFinite(amount) || amount <= 0 || currency.length !== 3) {
    return NextResponse.json(
      { error: "Valid projectId, positive amount, and 3-letter currency are required." },
      { status: 400 }
    );
  }

  const { data: project, error: projErr } = await supabase
    .from("projects")
    .select("id,client_id,accepted_bid_id")
    .eq("id", projectId)
    .maybeSingle();

  if (projErr || !project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  if (project.client_id !== user.id) {
    return NextResponse.json(
      { error: "Only the project client can initiate payment." },
      { status: 403 }
    );
  }

  if (!project.accepted_bid_id) {
    return NextResponse.json(
      { error: "Accept a developer bid before creating a payment order." },
      { status: 400 }
    );
  }

  const { data: acceptedBid } = await supabase
    .from("bids")
    .select("developer_id")
    .eq("id", project.accepted_bid_id)
    .maybeSingle();

  if (!acceptedBid?.developer_id) {
    return NextResponse.json(
      { error: "Assigned developer could not be resolved." },
      { status: 400 }
    );
  }

  const keyId = process.env.RAZORPAY_KEY_ID!.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET!.trim();
  const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

  const orderResponse = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: Math.round(amount * 100),
      currency,
      receipt: `vetxuilt_${projectId.slice(0, 8)}_${Date.now()}`,
      notes: {
        project_id: projectId,
        milestone_id: milestoneId || "",
      },
    }),
  });

  if (!orderResponse.ok) {
    return NextResponse.json(
      { error: "Payment provider rejected order creation." },
      { status: 502 }
    );
  }

  const order = (await orderResponse.json()) as {
    id: string;
    amount: number;
    currency: string;
    status: string;
  };

  await supabase.from("payment_records").insert({
    project_id: projectId,
    milestone_id: milestoneId,
    payer_id: user.id,
    payee_id: acceptedBid.developer_id,
    amount,
    currency,
    status: "pending",
    provider: "razorpay",
    provider_order_id: order.id,
  });

  return NextResponse.json({
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: publicEnv.razorpayKeyId || keyId,
    status: "pending",
  });
}
