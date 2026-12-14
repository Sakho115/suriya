"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  CheckCircle2,
  Flag,
  MessageSquare,
  ShieldAlert,
  Star,
  Upload,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";
import { DEMO_PROJECTS } from "@/lib/demo-data";
import {
  formatBudgetRange,
  formatCurrencyINR,
  formatStatusLabel,
  sanitizeStorageFileName,
} from "@/lib/format";

type Project = {
  id: string;
  client_id: string;
  title: string;
  description: string;
  category: string;
  skills: string[];
  budget_min: number | null;
  budget_max: number | null;
  deadline: string | null;
  deliverables: string | null;
  status: string;
  accepted_bid_id: string | null;
  created_at: string;
};

type PublicProfile = {
  id: string;
  full_name: string | null;
  college_name: string | null;
  course: string | null;
  verification_status: string | null;
};

type Bid = {
  id: string;
  project_id: string;
  developer_id: string;
  proposed_amount: number;
  delivery_days: number;
  proposal: string;
  status: string;
  created_at: string;
  developer?: PublicProfile | null;
};

type Milestone = {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  amount: number;
  due_date: string | null;
  status: string;
  submitted_at: string | null;
  approved_at: string | null;
};

type Delivery = {
  id: string;
  project_id: string;
  submitted_by: string;
  storage_path: string;
  note: string | null;
  version: number;
  status: string;
  created_at: string;
};

type Review = {
  id: string;
  project_id: string;
  reviewer_id?: string;
  reviewee_id: string;
  rating: number;
  communication: number | null;
  quality: number | null;
  timeliness: number | null;
  comment: string | null;
  created_at: string;
  reviewer_first_name?: string;
};

const ALLOWED_PROJECT_FILE_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "text/plain",
  "application/zip",
  "application/x-zip-compressed",
];
const MAX_PROJECT_FILE_BYTES = 50 * 1024 * 1024;

export function ProjectWorkspace({ projectId }: { projectId: string }) {
  const demoProject = DEMO_PROJECTS.find((d) => d.id === projectId) || null;

  const [project, setProject] = useState<Project | null>(null);
  const [clientProfile, setClientProfile] = useState<PublicProfile | null>(null);
  const [bids, setBids] = useState<Bid[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [userId, setUserId] = useState("");
  const [userVerified, setUserVerified] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [showReport, setShowReport] = useState(false);

  // Bid form
  const [bidAmount, setBidAmount] = useState("");
  const [bidDays, setBidDays] = useState("7");
  const [bidProposal, setBidProposal] = useState("");

  // Milestone form
  const [msTitle, setMsTitle] = useState("");
  const [msDesc, setMsDesc] = useState("");
  const [msAmount, setMsAmount] = useState("");
  const [msDue, setMsDue] = useState("");

  // Delivery form
  const [delivNote, setDelivNote] = useState("");
  const [delivFile, setDelivFile] = useState<File | null>(null);

  // Review form
  const [rating, setRating] = useState(5);
  const [commRating, setCommRating] = useState(5);
  const [qualRating, setQualRating] = useState(5);
  const [timeRating, setTimeRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");

  // Report form
  const [reportReason, setReportReason] = useState("Academic integrity concern");
  const [reportDetails, setReportDetails] = useState("");

  const loadWorkspace = useCallback(async () => {
    if (demoProject || !isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    try {
      const db = createClient();
      const {
        data: { user },
      } = await db.auth.getUser();
      const uid = user?.id || "";
      setUserId(uid);

      if (uid) {
        const { data: me } = await db
          .from("profiles")
          .select("verification_status")
          .eq("id", uid)
          .maybeSingle();
        setUserVerified(me?.verification_status === "verified");
      }

      const { data: projData, error: projErr } = await db
        .from("projects")
        .select("*")
        .eq("id", projectId)
        .maybeSingle();

      if (projErr) throw projErr;
      if (!projData) {
        setProject(null);
        setLoading(false);
        return;
      }

      const typedProj = projData as Project;
      setProject(typedProj);

      const { data: cProf } = await db
        .from("public_developer_profiles")
        .select("id,full_name,college_name,course,verification_status")
        .eq("id", typedProj.client_id)
        .maybeSingle();
      setClientProfile((cProf as PublicProfile) || null);

      const [bidsRes, msRes, delivRes, revRes] = await Promise.all([
        uid
          ? db
              .from("bids")
              .select("*")
              .eq("project_id", projectId)
              .order("created_at", { ascending: false })
          : Promise.resolve({ data: [], error: null }),
        uid
          ? db
              .from("milestones")
              .select("*")
              .eq("project_id", projectId)
              .order("created_at", { ascending: true })
          : Promise.resolve({ data: [], error: null }),
        uid
          ? db
              .from("deliveries")
              .select("*")
              .eq("project_id", projectId)
              .order("version", { ascending: false })
          : Promise.resolve({ data: [], error: null }),
        db
          .from("public_profile_reviews")
          .select("*")
          .eq("project_id", projectId)
          .order("created_at", { ascending: false }),
      ]);

      const rawBids = (bidsRes.data || []) as Bid[];
      if (rawBids.length > 0) {
        const devIds = Array.from(new Set(rawBids.map((b) => b.developer_id)));
        const { data: devProfiles } = await db
          .from("public_developer_profiles")
          .select("id,full_name,college_name,course,verification_status")
          .in("id", devIds);
        const byId = new Map(
          ((devProfiles || []) as PublicProfile[]).map((p) => [p.id, p])
        );
        setBids(
          rawBids.map((b) => ({
            ...b,
            developer: byId.get(b.developer_id) || null,
          }))
        );
      } else {
        setBids([]);
      }

      setMilestones((msRes.data || []) as Milestone[]);
      setDeliveries((delivRes.data || []) as Delivery[]);
      setReviews((revRes.data || []) as Review[]);
    } catch (err) {
      setMsg(
        err instanceof Error ? err.message : "Could not load project details."
      );
    } finally {
      setLoading(false);
    }
  }, [demoProject, projectId]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  if (demoProject) {
    return (
      <main className="shell page">
        <div className="eyebrow">Sample project brief / {demoProject.category}</div>
        <h1 className="page-title">{demoProject.title}</h1>
        <p className="page-lead">{demoProject.description}</p>
        <div className="notice" style={{ marginTop: 18 }}>
          This is an illustrative sample listing shown before connecting live
          Supabase projects. Create an account and configure Supabase to post
          real briefs, submit proposals, track milestones, and upload
          deliverables.
        </div>
        <div className="workspace-grid">
          <div className="panel stack">
            <h2 style={{ fontSize: 20, margin: 0 }}>Requirements &amp; deliverables</h2>
            <p className="muted" style={{ fontSize: 13, lineHeight: 1.8 }}>
              {demoProject.deliverables}
            </p>
            <div className="tags">
              {demoProject.skills.map((s) => (
                <span className="tag" key={s}>
                  {s}
                </span>
              ))}
            </div>
            <div className="milestone-card">
              <div className="eyebrow">Suggested milestone structure</div>
              <p className="tiny muted" style={{ marginBottom: 0, lineHeight: 1.8 }}>
                1. Architecture &amp; UI wireframe (30%) · 2. Core build &amp; tests
                (50%) · 3. Documentation &amp; handoff (20%)
              </p>
            </div>
          </div>
          <aside className="panel stack">
            <div className="eyebrow">Brief summary</div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>
              {formatBudgetRange(demoProject.budget_min, demoProject.budget_max)}
            </div>
            <span className="pill">SAMPLE LISTING</span>
            <Link href="/signup" className="btn btn-primary">
              Join VETXUILT to bid
            </Link>
            <Link href="/projects" className="btn">
              Back to marketplace
            </Link>
          </aside>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="shell page">
        <div className="empty">Loading project workspace…</div>
      </main>
    );
  }

  if (!project) {
    return (
      <main className="shell page">
        <div className="eyebrow">Project workspace</div>
        <h1 className="page-title">Project not found.</h1>
        <p className="page-lead">
          This project may be private, closed, or does not exist in the current
          Supabase database.
        </p>
        <div style={{ marginTop: 20 }}>
          <Link href="/projects" className="btn btn-primary">
            Back to marketplace
          </Link>
        </div>
      </main>
    );
  }

  const isClient = Boolean(userId && userId === project.client_id);
  const acceptedBid = bids.find((b) => b.id === project.accepted_bid_id);
  const isAcceptedDev = Boolean(
    userId && acceptedBid && acceptedBid.developer_id === userId
  );
  const isParticipant = isClient || isAcceptedDev;
  const myBid = bids.find((b) => b.developer_id === userId);

  async function submitBid(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const db = createClient();
      const { error } = await db.from("bids").insert({
        project_id: project!.id,
        developer_id: userId,
        proposed_amount: Number(bidAmount),
        delivery_days: Number(bidDays),
        proposal: bidProposal.trim(),
      });
      if (error) throw error;
      setBidAmount("");
      setBidProposal("");
      setMsg("Proposal submitted.");
      await loadWorkspace();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not submit bid.");
    } finally {
      setBusy(false);
    }
  }

  async function withdrawBid(bidId: string) {
    setBusy(true);
    setMsg("");
    try {
      const db = createClient();
      const { error } = await db
        .from("bids")
        .update({ status: "withdrawn" })
        .eq("id", bidId);
      if (error) throw error;
      setMsg("Bid withdrawn.");
      await loadWorkspace();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not withdraw bid.");
    } finally {
      setBusy(false);
    }
  }

  async function acceptBid(bidId: string) {
    setBusy(true);
    setMsg("");
    try {
      const db = createClient();
      const { error } = await db.rpc("accept_bid", {
        p_project_id: project!.id,
        p_bid_id: bidId,
      });
      if (error) throw error;
      setMsg("Bid accepted. Project is now in progress.");
      await loadWorkspace();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not accept bid.");
    } finally {
      setBusy(false);
    }
  }

  async function rejectBid(bidId: string) {
    setBusy(true);
    setMsg("");
    try {
      const db = createClient();
      const { error } = await db
        .from("bids")
        .update({ status: "rejected" })
        .eq("id", bidId);
      if (error) throw error;
      setMsg("Bid rejected.");
      await loadWorkspace();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not reject bid.");
    } finally {
      setBusy(false);
    }
  }

  async function addMilestone(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const db = createClient();
      const { error } = await db.from("milestones").insert({
        project_id: project!.id,
        title: msTitle.trim(),
        description: msDesc.trim() || null,
        amount: Number(msAmount),
        due_date: msDue || null,
      });
      if (error) throw error;
      setMsTitle("");
      setMsDesc("");
      setMsAmount("");
      setMsDue("");
      setMsg("Milestone added.");
      await loadWorkspace();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not add milestone.");
    } finally {
      setBusy(false);
    }
  }

  async function updateMilestoneStatus(
    milestoneId: string,
    status: "in_progress" | "submitted" | "approved"
  ) {
    setBusy(true);
    setMsg("");
    try {
      const db = createClient();
      const patch: Record<string, unknown> = { status };
      if (status === "submitted") patch.submitted_at = new Date().toISOString();
      if (status === "approved") patch.approved_at = new Date().toISOString();
      const { error } = await db
        .from("milestones")
        .update(patch)
        .eq("id", milestoneId);
      if (error) throw error;
      setMsg(`Milestone marked ${formatStatusLabel(status)}.`);
      await loadWorkspace();
    } catch (err) {
      setMsg(
        err instanceof Error ? err.message : "Could not update milestone."
      );
    } finally {
      setBusy(false);
    }
  }

  async function initiateMilestonePayment(milestone: Milestone) {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project!.id,
          milestoneId: milestone.id,
          amount: milestone.amount,
          currency: "INR",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Payment order could not be created.");
      }
      setMsg(
        `Payment order created (${json.orderId}). Complete checkout in your configured payment provider.`
      );
    } catch (err) {
      setMsg(
        err instanceof Error
          ? err.message
          : "Payment integration is not configured yet."
      );
    } finally {
      setBusy(false);
    }
  }

  async function submitDelivery(e: React.FormEvent) {
    e.preventDefault();
    if (!delivFile) {
      setMsg("Choose a deliverable file to upload.");
      return;
    }
    if (!ALLOWED_PROJECT_FILE_TYPES.includes(delivFile.type)) {
      setMsg("Allowed file types: PDF, JPG, PNG, TXT, or ZIP.");
      return;
    }
    if (delivFile.size > MAX_PROJECT_FILE_BYTES) {
      setMsg("Deliverable file must be 50 MB or smaller.");
      return;
    }

    setBusy(true);
    setMsg("");
    try {
      const db = createClient();
      const nextVersion =
        deliveries.length > 0
          ? Math.max(...deliveries.map((d) => d.version)) + 1
          : 1;
      const safeName = sanitizeStorageFileName(delivFile.name);
      const storagePath = `${project!.id}/v${nextVersion}-${Date.now()}-${safeName}`;
      const { error: upErr } = await db.storage
        .from("project-files")
        .upload(storagePath, delivFile, { contentType: delivFile.type });
      if (upErr) throw upErr;

      const { error: insErr } = await db.from("deliveries").insert({
        project_id: project!.id,
        submitted_by: userId,
        storage_path: storagePath,
        note: delivNote.trim() || null,
        version: nextVersion,
        status: "submitted",
      });
      if (insErr) throw insErr;

      if (project!.status === "in_progress") {
        await db
          .from("projects")
          .update({ status: "in_review" })
          .eq("id", project!.id);
      }

      setDelivFile(null);
      setDelivNote("");
      setMsg(`Delivery v${nextVersion} submitted.`);
      await loadWorkspace();
    } catch (err) {
      setMsg(
        err instanceof Error ? err.message : "Could not upload delivery."
      );
    } finally {
      setBusy(false);
    }
  }

  async function downloadDelivery(storagePath: string) {
    try {
      const db = createClient();
      const { data, error } = await db.storage
        .from("project-files")
        .createSignedUrl(storagePath, 120);
      if (error) throw error;
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setMsg(
        err instanceof Error ? err.message : "Could not download file."
      );
    }
  }

  async function reviewDelivery(
    deliveryId: string,
    status: "accepted" | "revision_requested"
  ) {
    setBusy(true);
    setMsg("");
    try {
      const db = createClient();
      const { error } = await db
        .from("deliveries")
        .update({ status })
        .eq("id", deliveryId);
      if (error) throw error;
      setMsg(`Delivery marked ${formatStatusLabel(status)}.`);
      await loadWorkspace();
    } catch (err) {
      setMsg(
        err instanceof Error ? err.message : "Could not update delivery."
      );
    } finally {
      setBusy(false);
    }
  }

  async function completeProject() {
    setBusy(true);
    setMsg("");
    try {
      const db = createClient();
      const { error } = await db.rpc("complete_project", {
        p_project_id: project!.id,
      });
      if (error) throw error;
      setMsg("Project marked completed. Participants can now leave reviews.");
      await loadWorkspace();
    } catch (err) {
      setMsg(
        err instanceof Error ? err.message : "Could not complete project."
      );
    } finally {
      setBusy(false);
    }
  }

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    const revieweeId = isClient ? acceptedBid?.developer_id : project!.client_id;
    if (!revieweeId) return;

    setBusy(true);
    setMsg("");
    try {
      const db = createClient();
      const { error } = await db.from("reviews").insert({
        project_id: project!.id,
        reviewer_id: userId,
        reviewee_id: revieweeId,
        rating,
        communication: commRating,
        quality: qualRating,
        timeliness: timeRating,
        comment: reviewComment.trim() || null,
      });
      if (error) throw error;
      setReviewComment("");
      setMsg("Review published.");
      await loadWorkspace();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not submit review.");
    } finally {
      setBusy(false);
    }
  }

  async function submitReport(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const db = createClient();
      const { error } = await db.from("reports").insert({
        reporter_id: userId,
        reported_user_id: project!.client_id,
        project_id: project!.id,
        reason: reportReason,
        details: reportDetails.trim() || null,
      });
      if (error) throw error;
      setShowReport(false);
      setReportDetails("");
      setMsg("Report submitted to the moderation queue.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not submit report.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell page">
      <div className="eyebrow">Project workspace / {project.category}</div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <h1 className="page-title" style={{ marginBottom: 4 }}>
          {project.title}
        </h1>
        <span
          className={`pill ${
            project.status === "completed"
              ? "pill-green"
              : project.status === "disputed"
              ? "pill-red"
              : "pill-amber"
          }`}
        >
          {formatStatusLabel(project.status).toUpperCase()}
        </span>
      </div>

      {msg && (
        <div className="note" role="status" style={{ marginTop: 14 }}>
          {msg}
        </div>
      )}

      <div className="workspace-grid">
        <div className="stack">
          <section className="panel">
            <h2 style={{ fontSize: 20, marginTop: 0 }}>Project brief</h2>
            <p style={{ fontSize: 14, lineHeight: 1.8, whiteSpace: "pre-wrap" }}>
              {project.description}
            </p>
            {project.deliverables && (
              <>
                <div className="eyebrow" style={{ marginTop: 16 }}>
                  Expected deliverables
                </div>
                <p className="muted" style={{ fontSize: 13, lineHeight: 1.7 }}>
                  {project.deliverables}
                </p>
              </>
            )}
            <div className="tags">
              {(project.skills || []).map((s) => (
                <span className="tag" key={s}>
                  {s}
                </span>
              ))}
            </div>
          </section>

          <section className="panel">
            <div className="panel-top">
              <h2 style={{ fontSize: 20, margin: 0 }}>
                Proposals &amp; bids ({bids.length})
              </h2>
              <span className="tiny muted">
                {project.status === "open"
                  ? "Open for verified students"
                  : "Bidding closed"}
              </span>
            </div>

            {!userId && (
              <div className="note">
                <Link href={`/login?next=/projects/${project.id}`} className="muted-link">
                  Log in
                </Link>{" "}
                with a verified student account to submit a proposal.
              </div>
            )}

            {userId && !isClient && project.status === "open" && !myBid && (
              <form onSubmit={submitBid} className="form-grid" style={{ marginTop: 12 }}>
                {!userVerified && (
                  <div className="field full">
                    <div className="notice">
                      Only verified students can submit bids.{" "}
                      <Link href="/verification" style={{ textDecoration: "underline" }}>
                        Complete verification →
                      </Link>
                    </div>
                  </div>
                )}
                <div className="field">
                  <label>Proposed amount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                    placeholder="5000"
                  />
                </div>
                <div className="field">
                  <label>Delivery timeline (days)</label>
                  <input
                    type="number"
                    min="1"
                    max="365"
                    required
                    value={bidDays}
                    onChange={(e) => setBidDays(e.target.value)}
                  />
                </div>
                <div className="field full">
                  <label>Proposal &amp; implementation approach</label>
                  <textarea
                    required
                    minLength={20}
                    maxLength={5000}
                    value={bidProposal}
                    onChange={(e) => setBidProposal(e.target.value)}
                    placeholder="Outline your plan, relevant projects, and suggested milestones…"
                  />
                </div>
                <div className="field full">
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={busy || !userVerified}
                  >
                    {busy ? "Submitting…" : "Submit proposal"}
                  </button>
                </div>
              </form>
            )}

            <div className="stack" style={{ marginTop: 14 }}>
              {bids.map((b) => (
                <div className="milestone-card" key={b.id}>
                  <div className="panel-top" style={{ marginBottom: 8 }}>
                    <div>
                      <strong>
                        {b.developer?.full_name || "Verified Student"}
                      </strong>
                      {b.developer?.college_name && (
                        <span className="tiny muted">
                          {" "}
                          · {b.developer.college_name}
                        </span>
                      )}
                    </div>
                    <span
                      className={`pill ${
                        b.status === "accepted"
                          ? "pill-green"
                          : b.status === "rejected" || b.status === "withdrawn"
                          ? "pill-red"
                          : "pill-amber"
                      }`}
                    >
                      {formatStatusLabel(b.status)}
                    </span>
                  </div>
                  <div className="tiny" style={{ marginBottom: 8 }}>
                    <strong>{formatCurrencyINR(b.proposed_amount)}</strong> ·{" "}
                    {b.delivery_days} day{b.delivery_days === 1 ? "" : "s"}
                  </div>
                  <p
                    className="muted"
                    style={{ fontSize: 13, lineHeight: 1.7, margin: "0 0 10px" }}
                  >
                    {b.proposal}
                  </p>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <Link
                      href={`/developers/${b.developer_id}`}
                      className="btn btn-small"
                    >
                      View portfolio ↗
                    </Link>
                    {isClient &&
                      project.status === "open" &&
                      b.status === "pending" && (
                        <>
                          <button
                            type="button"
                            className="btn btn-small btn-primary"
                            disabled={busy}
                            onClick={() => acceptBid(b.id)}
                          >
                            Accept bid
                          </button>
                          <button
                            type="button"
                            className="btn btn-small btn-danger"
                            disabled={busy}
                            onClick={() => rejectBid(b.id)}
                          >
                            Reject
                          </button>
                        </>
                      )}
                    {b.developer_id === userId && b.status === "pending" && (
                      <button
                        type="button"
                        className="btn btn-small btn-danger"
                        disabled={busy}
                        onClick={() => withdrawBid(b.id)}
                      >
                        Withdraw bid
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {bids.length === 0 && (
                <div className="empty">No proposals visible yet.</div>
              )}
            </div>
          </section>

          {isParticipant && (
            <section className="panel">
              <div className="panel-top">
                <h2 style={{ fontSize: 20, margin: 0 }}>
                  Milestones ({milestones.length})
                </h2>
                <span className="tiny muted">Scoped to project participants</span>
              </div>

              {isClient && (
                <form
                  onSubmit={addMilestone}
                  className="form-grid"
                  style={{ marginBottom: 16 }}
                >
                  <div className="field">
                    <label>Milestone title</label>
                    <input
                      required
                      minLength={2}
                      value={msTitle}
                      onChange={(e) => setMsTitle(e.target.value)}
                      placeholder="e.g. Working prototype"
                    />
                  </div>
                  <div className="field">
                    <label>Amount (₹)</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={msAmount}
                      onChange={(e) => setMsAmount(e.target.value)}
                      placeholder="2500"
                    />
                  </div>
                  <div className="field">
                    <label>Due date</label>
                    <input
                      type="date"
                      value={msDue}
                      onChange={(e) => setMsDue(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Scope note (optional)</label>
                    <input
                      value={msDesc}
                      onChange={(e) => setMsDesc(e.target.value)}
                      placeholder="Key acceptance criteria"
                    />
                  </div>
                  <div className="field full">
                    <button
                      type="submit"
                      className="btn btn-small btn-primary"
                      disabled={busy}
                    >
                      + Add milestone
                    </button>
                  </div>
                </form>
              )}

              <div className="stack">
                {milestones.map((m) => (
                  <div className="milestone-card" key={m.id}>
                    <div className="panel-top" style={{ marginBottom: 6 }}>
                      <strong>{m.title}</strong>
                      <span className="pill">{formatStatusLabel(m.status)}</span>
                    </div>
                    <div className="tiny muted">
                      {formatCurrencyINR(m.amount)}
                      {m.due_date
                        ? ` · Due ${new Date(m.due_date).toLocaleDateString()}`
                        : ""}
                    </div>
                    {m.description && (
                      <p className="tiny muted" style={{ marginTop: 8 }}>
                        {m.description}
                      </p>
                    )}
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        flexWrap: "wrap",
                        marginTop: 10,
                      }}
                    >
                      {isAcceptedDev && m.status === "pending" && (
                        <button
                          type="button"
                          className="btn btn-small"
                          disabled={busy}
                          onClick={() =>
                            updateMilestoneStatus(m.id, "in_progress")
                          }
                        >
                          Start milestone
                        </button>
                      )}
                      {isAcceptedDev &&
                        (m.status === "pending" ||
                          m.status === "in_progress") && (
                          <button
                            type="button"
                            className="btn btn-small btn-primary"
                            disabled={busy}
                            onClick={() =>
                              updateMilestoneStatus(m.id, "submitted")
                            }
                          >
                            Submit for approval
                          </button>
                        )}
                      {isClient && m.status === "submitted" && (
                        <button
                          type="button"
                          className="btn btn-small btn-primary"
                          disabled={busy}
                          onClick={() =>
                            updateMilestoneStatus(m.id, "approved")
                          }
                        >
                          Approve milestone
                        </button>
                      )}
                      {isClient && m.amount > 0 && m.status !== "paid" && (
                        <button
                          type="button"
                          className="btn btn-small"
                          disabled={busy}
                          onClick={() => initiateMilestonePayment(m)}
                        >
                          Fund via payment gateway
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {milestones.length === 0 && (
                  <div className="empty">No milestones added yet.</div>
                )}
              </div>
            </section>
          )}

          {isParticipant && (
            <section className="panel">
              <div className="panel-top">
                <h2 style={{ fontSize: 20, margin: 0 }}>
                  Deliveries ({deliveries.length})
                </h2>
                {isClient &&
                  (project.status === "in_progress" ||
                    project.status === "in_review") && (
                    <button
                      type="button"
                      className="btn btn-small btn-primary"
                      disabled={busy}
                      onClick={completeProject}
                    >
                      <CheckCircle2 size={14} /> Mark project completed
                    </button>
                  )}
              </div>

              {isAcceptedDev &&
                (project.status === "in_progress" ||
                  project.status === "in_review") && (
                  <form
                    onSubmit={submitDelivery}
                    className="upload-box"
                    style={{ marginBottom: 16 }}
                  >
                    <label className="tiny" style={{ fontWeight: 700 }}>
                      <Upload size={13} style={{ display: "inline", marginRight: 5 }} />
                      Upload deliverable archive/document (PDF, ZIP, PNG, JPG, TXT · max 50 MB)
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.txt,.zip"
                      onChange={(e) => setDelivFile(e.target.files?.[0] || null)}
                    />
                    <input
                      value={delivNote}
                      onChange={(e) => setDelivNote(e.target.value)}
                      placeholder="Release note / demo link / instructions"
                      style={{
                        border: "1px solid #2b3a50",
                        background: "#0f1726",
                        color: "var(--text)",
                        borderRadius: 8,
                        padding: "9px 11px",
                        fontSize: 12,
                      }}
                    />
                    <div>
                      <button
                        type="submit"
                        className="btn btn-small btn-primary"
                        disabled={busy}
                      >
                        Submit delivery
                      </button>
                    </div>
                  </form>
                )}

              <div className="stack">
                {deliveries.map((d) => (
                  <div className="milestone-card" key={d.id}>
                    <div className="panel-top" style={{ marginBottom: 6 }}>
                      <strong>Delivery v{d.version}</strong>
                      <span className="pill">{formatStatusLabel(d.status)}</span>
                    </div>
                    {d.note && (
                      <p className="tiny muted" style={{ margin: "6px 0" }}>
                        {d.note}
                      </p>
                    )}
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        flexWrap: "wrap",
                        marginTop: 8,
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn-small"
                        onClick={() => downloadDelivery(d.storage_path)}
                      >
                        Signed download ↗
                      </button>
                      {isClient && d.status === "submitted" && (
                        <>
                          <button
                            type="button"
                            className="btn btn-small btn-primary"
                            disabled={busy}
                            onClick={() => reviewDelivery(d.id, "accepted")}
                          >
                            Accept delivery
                          </button>
                          <button
                            type="button"
                            className="btn btn-small btn-amber"
                            disabled={busy}
                            onClick={() =>
                              reviewDelivery(d.id, "revision_requested")
                            }
                          >
                            Request revision
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
                {deliveries.length === 0 && (
                  <div className="empty">No deliverables uploaded yet.</div>
                )}
              </div>
            </section>
          )}

          {project.status === "completed" && (
            <section className="panel">
              <h2 style={{ fontSize: 20, marginTop: 0 }}>
                Completed work reviews ({reviews.length})
              </h2>
              {isParticipant && (
                <form
                  onSubmit={submitReview}
                  className="form-grid"
                  style={{ marginBottom: 16 }}
                >
                  <div className="field">
                    <label>Overall rating (1–5)</label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={rating}
                      onChange={(e) => setRating(Number(e.target.value))}
                    />
                  </div>
                  <div className="field">
                    <label>Communication (1–5)</label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={commRating}
                      onChange={(e) => setCommRating(Number(e.target.value))}
                    />
                  </div>
                  <div className="field">
                    <label>Quality (1–5)</label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={qualRating}
                      onChange={(e) => setQualRating(Number(e.target.value))}
                    />
                  </div>
                  <div className="field">
                    <label>Timeliness (1–5)</label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={timeRating}
                      onChange={(e) => setTimeRating(Number(e.target.value))}
                    />
                  </div>
                  <div className="field full">
                    <label>Written review</label>
                    <textarea
                      maxLength={2000}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Share clear, constructive feedback about working together…"
                    />
                  </div>
                  <div className="field full">
                    <button
                      type="submit"
                      className="btn btn-small btn-primary"
                      disabled={busy}
                    >
                      Publish review
                    </button>
                  </div>
                </form>
              )}

              <div className="stack">
                {reviews.map((rev) => (
                  <div className="milestone-card" key={rev.id}>
                    <div className="panel-top" style={{ marginBottom: 6 }}>
                      <strong>{rev.reviewer_first_name || "Participant"}</strong>
                      <span className="star-row">
                        <Star size={14} fill="currentColor" /> {rev.rating}/5
                      </span>
                    </div>
                    {rev.comment && (
                      <p className="tiny muted" style={{ marginBottom: 0 }}>
                        {rev.comment}
                      </p>
                    )}
                  </div>
                ))}
                {reviews.length === 0 && (
                  <div className="empty">No reviews submitted yet.</div>
                )}
              </div>
            </section>
          )}
        </div>

        <aside className="stack">
          <div className="panel stack">
            <div className="eyebrow">Budget &amp; timeline</div>
            <div style={{ fontSize: 23, fontWeight: 800 }}>
              {formatBudgetRange(project.budget_min, project.budget_max)}
            </div>
            <div className="tiny muted">
              Deadline:{" "}
              {project.deadline
                ? new Date(project.deadline).toLocaleDateString()
                : "Flexible"}
            </div>
            <div className="tiny muted">
              Posted {new Date(project.created_at).toLocaleDateString()}
            </div>

            {isParticipant && (
              <Link
                href={`/messages?project=${project.id}`}
                className="btn btn-primary"
              >
                <MessageSquare size={15} /> Open project messages
              </Link>
            )}
          </div>

          <div className="panel stack">
            <div className="eyebrow">Client</div>
            <div style={{ fontWeight: 700 }}>
              {clientProfile?.full_name || "Student client"}
            </div>
            {clientProfile?.college_name && (
              <div className="tiny muted">
                {clientProfile.college_name}
                {clientProfile.course ? ` · ${clientProfile.course}` : ""}
              </div>
            )}
            {clientProfile?.verification_status === "verified" && (
              <span className="pill pill-green" style={{ width: "max-content" }}>
                <BadgeCheck size={12} /> Verified student
              </span>
            )}
            <Link href={`/developers/${project.client_id}`} className="btn btn-small">
              View profile ↗
            </Link>
          </div>

          {userId && (
            <div className="panel stack">
              <button
                type="button"
                className="btn btn-small"
                onClick={() => setShowReport((p) => !p)}
              >
                <Flag size={13} /> Report project / concern
              </button>
              {showReport && (
                <form onSubmit={submitReport} className="stack">
                  <div className="field">
                    <label>Reason</label>
                    <select
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                    >
                      <option>Academic integrity concern</option>
                      <option>Spam or misleading brief</option>
                      <option>Payment or milestone dispute</option>
                      <option>Abusive behavior</option>
                      <option>Other</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Details</label>
                    <textarea
                      required
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder="Describe what happened…"
                    />
                  </div>
                  <button
                    type="submit"
                    className="btn btn-small btn-danger"
                    disabled={busy}
                  >
                    <ShieldAlert size={13} /> Submit report
                  </button>
                </form>
              )}
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
