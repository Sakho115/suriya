"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { isPaymentsConfigured } from "@/lib/env";
import { formatCurrencyINR, formatStatusLabel } from "@/lib/format";

type Profile = {
  full_name: string | null;
  college_name: string | null;
  course: string | null;
  verification_status: string | null;
  role: string | null;
};

type Project = {
  id: string;
  title: string;
  status: string;
  created_at: string;
  budget_min: number | null;
  budget_max: number | null;
};

type BidRow = {
  id: string;
  project_id: string;
  proposed_amount: number;
  delivery_days: number;
  status: string;
  created_at: string;
  projects?: { title: string; status: string } | null;
};

type SavedRow = {
  id: string;
  project_id: string;
  projects?: { title: string; category: string; status: string } | null;
};

type PaymentRow = {
  id: string;
  project_id: string;
  amount: number;
  currency: string;
  status: string;
  provider: string | null;
  created_at: string;
};

export default function DashboardPage() {
  const [tab, setTab] = useState<
    "overview" | "bids" | "collaborations" | "saved" | "payments"
  >("overview");
  const [email, setEmail] = useState("");
  const [userId, setUserId] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [bids, setBids] = useState<BidRow[]>([]);
  const [saved, setSaved] = useState<SavedRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const db = createClient();
        const {
          data: { user },
          error,
        } = await db.auth.getUser();
        if (error || !user) {
          if (live) window.location.href = "/login?next=/dashboard";
          return;
        }
        if (!live) return;
        setEmail(user.email || "");
        setUserId(user.id);

        const [p, pr, bRes, sRes, payRes] = await Promise.all([
          db
            .from("profiles")
            .select("full_name,college_name,course,verification_status,role")
            .eq("id", user.id)
            .maybeSingle(),
          db
            .from("projects")
            .select("id,title,status,created_at,budget_min,budget_max")
            .eq("client_id", user.id)
            .order("created_at", { ascending: false })
            .limit(20),
          db
            .from("bids")
            .select(
              "id,project_id,proposed_amount,delivery_days,status,created_at"
            )
            .eq("developer_id", user.id)
            .order("created_at", { ascending: false })
            .limit(30),
          db
            .from("saved_projects")
            .select("id,project_id")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(30),
          db
            .from("payment_records")
            .select("id,project_id,amount,currency,status,provider,created_at")
            .or(`payer_id.eq.${user.id},payee_id.eq.${user.id}`)
            .order("created_at", { ascending: false })
            .limit(30),
        ]);

        if (!live) return;
        if (p.data) setProfile(p.data as Profile);
        if (pr.data) setProjects(pr.data as Project[]);

        const bidRows = (bRes.data || []) as BidRow[];
        const savedRows = (sRes.data || []) as SavedRow[];
        const extraProjectIds = Array.from(
          new Set([
            ...bidRows.map((b) => b.project_id),
            ...savedRows.map((s) => s.project_id),
          ])
        );
        const extraProjMap = new Map<
          string,
          { title: string; category: string; status: string }
        >();
        if (extraProjectIds.length > 0) {
          const { data: extraProjs } = await db
            .from("projects")
            .select("id,title,category,status")
            .in("id", extraProjectIds);
          (extraProjs || []).forEach((ep) => {
            extraProjMap.set(ep.id as string, {
              title: ep.title as string,
              category: ep.category as string,
              status: ep.status as string,
            });
          });
        }

        if (!live) return;
        setBids(
          bidRows.map((b) => ({
            ...b,
            projects: extraProjMap.get(b.project_id) || null,
          }))
        );
        setSaved(
          savedRows.map((s) => ({
            ...s,
            projects: extraProjMap.get(s.project_id) || null,
          }))
        );
        if (payRes.data) setPayments(payRes.data as PaymentRow[]);
        if (pr.error) {
          setMessage(
            "Project data is not available yet. Apply the database migrations in supabase/migrations."
          );
        }
      } catch (e) {
        setMessage(
          e instanceof Error ? e.message : "Unable to load dashboard."
        );
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  async function signOut() {
    const db = createClient();
    await db.auth.signOut();
    window.location.href = "/";
  }

  async function cancelOpenProject(projectId: string) {
    try {
      const db = createClient();
      const { error } = await db
        .from("projects")
        .update({ status: "cancelled" })
        .eq("id", projectId);
      if (error) throw error;
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId ? { ...p, status: "cancelled" } : p
        )
      );
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Could not cancel project."
      );
    }
  }

  const activeCollaborations = bids.filter((b) => b.status === "accepted");

  return (
    <main className="shell page">
      <div className="eyebrow">Your workspace / Dashboard</div>
      <h1 className="page-title">
        Welcome back
        {profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}.
      </h1>
      <p className="page-lead">
        Your projects, proposals, verification, and collaboration activity in
        one place.
      </p>

      {loading ? (
        <div className="empty" style={{ marginTop: 25 }}>
          Loading your workspace…
        </div>
      ) : (
        <div className="dashboard-grid" style={{ marginTop: 26 }}>
          <aside className="side-nav">
            <Link className="active" href="/dashboard">
              ◈ Overview
            </Link>
            <Link href="/profile">◎ My profile</Link>
            <Link href="/verification">✓ Student verification</Link>
            <Link href="/projects">⌕ Discover projects</Link>
            <Link href="/developers">✦ Student builders</Link>
            <Link href="/post-project">＋ Post a project</Link>
            <Link href="/messages">▤ Messages</Link>
            <Link href="/notifications">◔ Notifications</Link>
            <Link href="/trust">⚑ Trust &amp; safety</Link>
            {profile?.role === "admin" && (
              <Link href="/admin">⛨ Admin control room</Link>
            )}
            <button
              className="btn btn-small"
              onClick={signOut}
              style={{ width: "100%", marginTop: 12 }}
            >
              Sign out
            </button>
          </aside>

          <section>
            <div className="panel">
              <div className="profile-head">
                <div className="avatar">
                  {(profile?.full_name || email || "V")
                    .slice(0, 1)
                    .toUpperCase()}
                </div>
                <div style={{ flex: 1 }}>
                  <h2 style={{ margin: "0 0 6px", fontSize: 23 }}>
                    {profile?.full_name || "Complete your profile"}
                  </h2>
                  <div className="tiny muted">{email}</div>
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      flexWrap: "wrap",
                      marginTop: 10,
                    }}
                  >
                    <span
                      className={`pill ${
                        profile?.verification_status === "verified"
                          ? "pill-green"
                          : "pill-amber"
                      }`}
                    >
                      {profile?.verification_status === "verified"
                        ? "✓ Student verified"
                        : `Verification: ${formatStatusLabel(
                            profile?.verification_status || "not_submitted"
                          )}`}
                    </span>
                    <span className="tag">{profile?.role || "both roles"}</span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {userId && (
                    <Link
                      href={`/developers/${userId}`}
                      className="btn btn-small"
                    >
                      Public portfolio ↗
                    </Link>
                  )}
                  <Link href="/profile" className="btn btn-small">
                    Edit profile
                  </Link>
                </div>
              </div>
              {(profile?.college_name || profile?.course) && (
                <p
                  className="tiny muted"
                  style={{ marginBottom: 0, marginTop: 12 }}
                >
                  {[profile.college_name, profile.course]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </div>

            <div className="kpi-grid" style={{ marginTop: 14 }}>
              <div className="kpi">
                <span>Posted briefs</span>
                <strong>{projects.length}</strong>
              </div>
              <div className="kpi">
                <span>Active bids / builds</span>
                <strong>
                  {bids.length} / {activeCollaborations.length}
                </strong>
              </div>
              <div className="kpi">
                <span>Payments</span>
                <strong style={{ fontSize: 17 }}>
                  {isPaymentsConfigured() ? "Gateway ready" : "Not connected"}
                </strong>
              </div>
            </div>

            <div className="tabs">
              <button
                type="button"
                className={`tab${tab === "overview" ? " active" : ""}`}
                onClick={() => setTab("overview")}
              >
                My briefs ({projects.length})
              </button>
              <button
                type="button"
                className={`tab${tab === "bids" ? " active" : ""}`}
                onClick={() => setTab("bids")}
              >
                My bids ({bids.length})
              </button>
              <button
                type="button"
                className={`tab${tab === "collaborations" ? " active" : ""}`}
                onClick={() => setTab("collaborations")}
              >
                Active builds ({activeCollaborations.length})
              </button>
              <button
                type="button"
                className={`tab${tab === "saved" ? " active" : ""}`}
                onClick={() => setTab("saved")}
              >
                Saved ({saved.length})
              </button>
              <button
                type="button"
                className={`tab${tab === "payments" ? " active" : ""}`}
                onClick={() => setTab("payments")}
              >
                Payments ({payments.length})
              </button>
            </div>

            {message && (
              <div className="notice" style={{ marginBottom: 14 }}>
                {message}
              </div>
            )}

            {tab === "overview" && (
              <>
                <div
                  className="section-head"
                  style={{ marginTop: 10, marginBottom: 12 }}
                >
                  <div>
                    <div className="eyebrow">Recent activity</div>
                    <h2 style={{ fontSize: 22 }}>Your project briefs</h2>
                  </div>
                  <Link
                    className="btn btn-small btn-primary"
                    href="/post-project"
                  >
                    + New project
                  </Link>
                </div>
                {projects.length ? (
                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Project</th>
                          <th>Status</th>
                          <th>Created</th>
                          <th>Workspace</th>
                        </tr>
                      </thead>
                      <tbody>
                        {projects.map((p) => (
                          <tr key={p.id}>
                            <td>
                              <Link
                                href={`/projects/${p.id}`}
                                className="muted-link"
                              >
                                {p.title}
                              </Link>
                            </td>
                            <td>{formatStatusLabel(p.status)}</td>
                            <td>
                              {new Date(p.created_at).toLocaleDateString()}
                            </td>
                            <td>
                              <div style={{ display: "flex", gap: 6 }}>
                                <Link
                                  href={`/projects/${p.id}`}
                                  className="btn btn-small"
                                >
                                  Open ↗
                                </Link>
                                {p.status === "open" && (
                                  <button
                                    type="button"
                                    className="btn btn-small btn-danger"
                                    onClick={() => cancelOpenProject(p.id)}
                                  >
                                    Cancel
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="empty">
                    No project briefs yet.{" "}
                    <Link href="/post-project" style={{ color: "var(--cyan)" }}>
                      Publish your first project →
                    </Link>
                  </div>
                )}
              </>
            )}

            {tab === "bids" &&
              (bids.length ? (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Project</th>
                        <th>Amount</th>
                        <th>Timeline</th>
                        <th>Bid status</th>
                        <th>Open</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bids.map((b) => (
                        <tr key={b.id}>
                          <td>{b.projects?.title || b.project_id}</td>
                          <td>{formatCurrencyINR(b.proposed_amount)}</td>
                          <td>{b.delivery_days} days</td>
                          <td>{formatStatusLabel(b.status)}</td>
                          <td>
                            <Link
                              href={`/projects/${b.project_id}`}
                              className="btn btn-small"
                            >
                              Workspace ↗
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty">
                  You haven&apos;t submitted any proposals yet.{" "}
                  <Link href="/projects" style={{ color: "var(--cyan)" }}>
                    Browse open projects →
                  </Link>
                </div>
              ))}

            {tab === "collaborations" &&
              (activeCollaborations.length ? (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Project</th>
                        <th>Project status</th>
                        <th>Agreed amount</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeCollaborations.map((c) => (
                        <tr key={c.id}>
                          <td>{c.projects?.title || c.project_id}</td>
                          <td>
                            {formatStatusLabel(
                              c.projects?.status || "in_progress"
                            )}
                          </td>
                          <td>{formatCurrencyINR(c.proposed_amount)}</td>
                          <td>
                            <div style={{ display: "flex", gap: 6 }}>
                              <Link
                                href={`/projects/${c.project_id}`}
                                className="btn btn-small"
                              >
                                Milestones &amp; deliveries ↗
                              </Link>
                              <Link
                                href={`/messages?project=${c.project_id}`}
                                className="btn btn-small"
                              >
                                Chat
                              </Link>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty">
                  No accepted builds yet. Submit proposals on open projects to
                  collaborate.
                </div>
              ))}

            {tab === "saved" &&
              (saved.length ? (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Project</th>
                        <th>Category</th>
                        <th>Status</th>
                        <th>View</th>
                      </tr>
                    </thead>
                    <tbody>
                      {saved.map((s) => (
                        <tr key={s.id}>
                          <td>{s.projects?.title || s.project_id}</td>
                          <td>{s.projects?.category || "—"}</td>
                          <td>{formatStatusLabel(s.projects?.status)}</td>
                          <td>
                            <Link
                              href={`/projects/${s.project_id}`}
                              className="btn btn-small"
                            >
                              View ↗
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty">No saved projects yet.</div>
              ))}

            {tab === "payments" &&
              (payments.length ? (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Amount</th>
                        <th>Provider</th>
                        <th>Status</th>
                        <th>Project</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payments.map((pay) => (
                        <tr key={pay.id}>
                          <td>
                            {new Date(pay.created_at).toLocaleDateString()}
                          </td>
                          <td>
                            {pay.currency} {pay.amount}
                          </td>
                          <td>{pay.provider || "—"}</td>
                          <td>{formatStatusLabel(pay.status)}</td>
                          <td>
                            <Link
                              href={`/projects/${pay.project_id}`}
                              className="btn btn-small"
                            >
                              Open ↗
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty">No payment records yet.</div>
              ))}
          </section>
        </div>
      )}
    </main>
  );
}
