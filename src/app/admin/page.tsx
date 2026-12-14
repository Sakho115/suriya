"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { formatStatusLabel } from "@/lib/format";

type VerificationRow = {
  id: string;
  user_id: string;
  institution_name: string;
  course: string;
  student_id_last4: string | null;
  document_path: string;
  status: string;
  admin_notes: string | null;
  submitted_at: string | null;
};

type ReportRow = {
  id: string;
  reporter_id: string;
  reported_user_id: string | null;
  project_id: string | null;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
};

type OverviewCounts = {
  profiles: number;
  verifiedProfiles: number;
  openProjects: number;
  activeProjects: number;
};

export default function AdminPage() {
  const [tab, setTab] = useState<"verifications" | "reports" | "overview">(
    "verifications"
  );
  const [rows, setRows] = useState<VerificationRow[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [counts, setCounts] = useState<OverviewCounts>({
    profiles: 0,
    verifiedProfiles: 0,
    openProjects: 0,
    activeProjects: 0,
  });
  const [statusFilter, setStatusFilter] = useState("all");
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("Loading admin verification queue…");
  const [allowed, setAllowed] = useState(false);

  async function load() {
    const db = createClient();
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) {
      window.location.href = "/login?next=/admin";
      return;
    }
    const { data: profile } = await db
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    if (profile?.role !== "admin") {
      setMsg(
        "Admin access required. An administrator must grant role=admin in the database. This page does not grant itself access."
      );
      return;
    }
    setAllowed(true);

    const [verifRes, reportRes, profCount, verifProfCount, openProj, activeProj] =
      await Promise.all([
        db
          .from("student_verifications")
          .select(
            "id,user_id,institution_name,course,student_id_last4,document_path,status,admin_notes,submitted_at"
          )
          .order("submitted_at", { ascending: false })
          .limit(100),
        db
          .from("reports")
          .select(
            "id,reporter_id,reported_user_id,project_id,reason,details,status,created_at"
          )
          .order("created_at", { ascending: false })
          .limit(100),
        db.from("profiles").select("id", { count: "exact", head: true }),
        db
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("verification_status", "verified"),
        db
          .from("projects")
          .select("id", { count: "exact", head: true })
          .eq("status", "open"),
        db
          .from("projects")
          .select("id", { count: "exact", head: true })
          .in("status", ["in_progress", "in_review"]),
      ]);

    if (verifRes.error) {
      setMsg(verifRes.error.message);
      return;
    }
    const loadedRows = (verifRes.data || []) as VerificationRow[];
    setRows(loadedRows);
    setReports((reportRes.data || []) as ReportRow[]);
    setCounts({
      profiles: profCount.count || 0,
      verifiedProfiles: verifProfCount.count || 0,
      openProjects: openProj.count || 0,
      activeProjects: activeProj.count || 0,
    });
    setMsg(
      `${loadedRows.length} verification request${
        loadedRows.length === 1 ? "" : "s"
      } · ${(reportRes.data || []).length} report${
        (reportRes.data || []).length === 1 ? "" : "s"
      }`
    );
  }

  useEffect(() => {
    load().catch((e) =>
      setMsg(
        e instanceof Error ? e.message : "Could not load admin queue."
      )
    );
  }, []);

  async function review(id: string, status: "verified" | "rejected") {
    const db = createClient();
    const note = notesById[id]?.trim() || null;
    const { error } = await db
      .from("student_verifications")
      .update({
        status,
        admin_notes: note,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", id);
    if (error) {
      setMsg(error.message);
      return;
    }
    await load();
  }

  async function previewDocument(path: string) {
    try {
      const db = createClient();
      const { data, error } = await db.storage
        .from("student-documents")
        .createSignedUrl(path, 60);
      if (error) throw error;
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setMsg(
        err instanceof Error
          ? err.message
          : "Could not open signed document link."
      );
    }
  }

  async function updateReportStatus(
    id: string,
    status: "investigating" | "resolved" | "dismissed"
  ) {
    const db = createClient();
    const { error } = await db.from("reports").update({ status }).eq("id", id);
    if (error) {
      setMsg(error.message);
      return;
    }
    await load();
  }

  async function disputeProject(projectId: string) {
    const db = createClient();
    const { error } = await db
      .from("projects")
      .update({ status: "disputed" })
      .eq("id", projectId);
    if (error) {
      setMsg(error.message);
      return;
    }
    setMsg(`Project ${projectId} marked as disputed.`);
    await load();
  }

  const filteredRows = useMemo(
    () =>
      statusFilter === "all"
        ? rows
        : rows.filter((r) => r.status === statusFilter),
    [rows, statusFilter]
  );

  return (
    <main className="shell page">
      <div className="eyebrow">Operations / Admin</div>
      <h1 className="page-title">Verification control room.</h1>
      <p className="page-lead">
        Review student verification requests and triage trust &amp; safety
        reports. Access is enforced by database RLS; hidden UI controls are not
        security boundaries.
      </p>

      <div className="panel" style={{ marginTop: 22 }}>
        <div className="panel-top">
          <h2 style={{ fontSize: 21, margin: 0 }}>Moderation &amp; review</h2>
          <span className="pill">ADMIN</span>
        </div>
        <p className="tiny muted">{msg}</p>

        {allowed && (
          <>
            <div className="tabs">
              <button
                type="button"
                className={`tab${tab === "verifications" ? " active" : ""}`}
                onClick={() => setTab("verifications")}
              >
                Verification queue ({rows.length})
              </button>
              <button
                type="button"
                className={`tab${tab === "reports" ? " active" : ""}`}
                onClick={() => setTab("reports")}
              >
                Reports &amp; disputes ({reports.length})
              </button>
              <button
                type="button"
                className={`tab${tab === "overview" ? " active" : ""}`}
                onClick={() => setTab("overview")}
              >
                Platform overview
              </button>
            </div>

            {tab === "verifications" && (
              <>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                  {["all", "pending", "verified", "rejected"].map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`btn btn-small${
                        statusFilter === s ? " btn-primary" : ""
                      }`}
                      onClick={() => setStatusFilter(s)}
                    >
                      {formatStatusLabel(s)}
                    </button>
                  ))}
                </div>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Institution</th>
                        <th>Course</th>
                        <th>ID / Doc</th>
                        <th>Status</th>
                        <th>Submitted</th>
                        <th>Reviewer note</th>
                        <th>Review</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRows.map((r) => (
                        <tr key={r.id}>
                          <td>{r.institution_name}</td>
                          <td>{r.course}</td>
                          <td>
                            <div className="tiny muted">
                              {r.student_id_last4
                                ? `••••${r.student_id_last4}`
                                : "—"}
                            </div>
                            <button
                              type="button"
                              className="btn btn-small"
                              style={{ marginTop: 6 }}
                              onClick={() => previewDocument(r.document_path)}
                            >
                              Signed doc ↗
                            </button>
                          </td>
                          <td>{formatStatusLabel(r.status)}</td>
                          <td>
                            {r.submitted_at
                              ? new Date(r.submitted_at).toLocaleDateString()
                              : "—"}
                          </td>
                          <td>
                            <input
                              value={
                                notesById[r.id] ?? r.admin_notes ?? ""
                              }
                              onChange={(e) =>
                                setNotesById((prev) => ({
                                  ...prev,
                                  [r.id]: e.target.value,
                                }))
                              }
                              placeholder="Optional reason/note"
                              style={{
                                border: "1px solid #2b3a50",
                                background: "#080f1b",
                                color: "var(--text)",
                                borderRadius: 8,
                                padding: "6px 8px",
                                fontSize: 12,
                              }}
                            />
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: 7 }}>
                              <button
                                className="btn btn-small"
                                onClick={() => review(r.id, "verified")}
                              >
                                Approve
                              </button>
                              <button
                                className="btn btn-small btn-danger"
                                onClick={() => review(r.id, "rejected")}
                              >
                                Reject
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {filteredRows.length === 0 && (
                        <tr>
                          <td colSpan={7} className="muted">
                            No verification entries match this filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {tab === "reports" && (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Reason</th>
                      <th>Details</th>
                      <th>Status</th>
                      <th>Target</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reports.map((rep) => (
                      <tr key={rep.id}>
                        <td>{rep.reason}</td>
                        <td className="muted">{rep.details || "—"}</td>
                        <td>{formatStatusLabel(rep.status)}</td>
                        <td>
                          {rep.project_id ? (
                            <Link
                              href={`/projects/${rep.project_id}`}
                              className="muted-link"
                            >
                              Project ↗
                            </Link>
                          ) : (
                            "User / General"
                          )}
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button
                              type="button"
                              className="btn btn-small"
                              onClick={() =>
                                updateReportStatus(rep.id, "investigating")
                              }
                            >
                              Investigate
                            </button>
                            <button
                              type="button"
                              className="btn btn-small"
                              onClick={() =>
                                updateReportStatus(rep.id, "resolved")
                              }
                            >
                              Resolve
                            </button>
                            <button
                              type="button"
                              className="btn btn-small"
                              onClick={() =>
                                updateReportStatus(rep.id, "dismissed")
                              }
                            >
                              Dismiss
                            </button>
                            {rep.project_id && (
                              <button
                                type="button"
                                className="btn btn-small btn-danger"
                                onClick={() =>
                                  disputeProject(rep.project_id!)
                                }
                              >
                                Freeze project
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {reports.length === 0 && (
                      <tr>
                        <td colSpan={5} className="muted">
                          No reports submitted yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {tab === "overview" && (
              <div className="kpi-grid" style={{ marginTop: 14 }}>
                <div className="kpi">
                  <span>Registered profiles</span>
                  <strong>{counts.profiles}</strong>
                </div>
                <div className="kpi">
                  <span>Verified students</span>
                  <strong>{counts.verifiedProfiles}</strong>
                </div>
                <div className="kpi">
                  <span>Open / Active projects</span>
                  <strong>
                    {counts.openProjects} / {counts.activeProjects}
                  </strong>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
