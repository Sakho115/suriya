"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isCampusEmail } from "@/lib/env";
import { sanitizeStorageFileName } from "@/lib/format";

const ALLOWED_DOC_TYPES = ["image/jpeg", "image/png", "application/pdf"];
const MAX_DOC_BYTES = 10 * 1024 * 1024;

type VerificationRow = {
  institution_name: string;
  course: string;
  student_id_last4: string | null;
  document_path: string;
  status: string;
  admin_notes: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
};

export default function VerificationPage() {
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("not_submitted");
  const [institution, setInstitution] = useState("");
  const [course, setCourse] = useState("");
  const [last4, setLast4] = useState("");
  const [documentPath, setDocumentPath] = useState("");
  const [adminNotes, setAdminNotes] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const db = createClient();
        const {
          data: { user },
        } = await db.auth.getUser();
        if (!user) {
          window.location.href = "/login?next=/verification";
          return;
        }
        setUserId(user.id);
        setEmail(user.email || "");

        const { data } = await db
          .from("student_verifications")
          .select(
            "institution_name,course,student_id_last4,document_path,status,admin_notes,submitted_at,reviewed_at"
          )
          .eq("user_id", user.id)
          .maybeSingle();

        if (data) {
          const row = data as VerificationRow;
          setStatus(row.status);
          setInstitution(row.institution_name || "");
          setCourse(row.course || "");
          setLast4(row.student_id_last4 || "");
          setDocumentPath(row.document_path || "");
          setAdminNotes(row.admin_notes);
        }
      } catch (e) {
        setMsg(
          e instanceof Error
            ? e.message
            : "Could not load verification status."
        );
      }
    })();
  }, []);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !userId) return;
    setMsg("");
    if (!ALLOWED_DOC_TYPES.includes(file.type)) {
      setMsg("Document must be JPG, PNG, or PDF.");
      return;
    }
    if (file.size > MAX_DOC_BYTES) {
      setMsg("Document must be 10 MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const db = createClient();
      const safeName = sanitizeStorageFileName(file.name);
      const path = `${userId}/${Date.now()}-${safeName}`;
      const { error } = await db.storage
        .from("student-documents")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (error) throw error;
      setDocumentPath(path);
      setMsg(
        "Document uploaded securely to private storage. Submit the form below for admin review."
      );
    } catch (err) {
      setMsg(
        err instanceof Error
          ? err.message
          : "Upload failed. Check that storage bucket migration 0002 is applied."
      );
    } finally {
      setUploading(false);
    }
  }

  async function openOwnDocumentPreview() {
    if (!documentPath) return;
    setMsg("");
    try {
      const db = createClient();
      const { data, error } = await db.storage
        .from("student-documents")
        .createSignedUrl(documentPath, 60);
      if (error) throw error;
      setPreviewUrl(data.signedUrl);
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setMsg(
        err instanceof Error
          ? err.message
          : "Could not generate a signed preview link."
      );
    }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      if (!documentPath.trim()) {
        throw new Error(
          "Please upload a student ID document before submitting."
        );
      }
      const db = createClient();
      const { error } = await db.from("student_verifications").upsert(
        {
          user_id: userId,
          institution_name: institution.trim(),
          course: course.trim(),
          student_id_last4: last4.trim().slice(-4),
          document_path: documentPath.trim(),
          status: "pending",
          submitted_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );
      if (error) throw error;
      setStatus("pending");
      setAdminNotes(null);
      setMsg(
        "Verification request submitted. An admin will review your private ID document."
      );
    } catch (e) {
      setMsg(
        e instanceof Error
          ? e.message
          : "Could not submit verification. Check the database migration."
      );
    } finally {
      setBusy(false);
    }
  }

  const campusDomainDetected = isCampusEmail(email);

  return (
    <main className="shell page">
      <div className="eyebrow">Trust center / Verification</div>
      <h1 className="page-title">Prove you&apos;re part of campus.</h1>
      <p className="page-lead">
        Student verification helps build trust. Documents and student
        identifiers stay in private storage and are never public profile fields.
      </p>

      <div className="form-card">
        <div className="panel-top">
          <div>
            <div className="eyebrow">Current status</div>
            <h2 style={{ fontSize: 24, marginBottom: 0 }}>
              {status === "verified"
                ? "Student verified"
                : status === "pending"
                ? "Under review"
                : status === "rejected"
                ? "Needs resubmission"
                : "Not submitted"}
            </h2>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {campusDomainDetected && (
              <span className="pill pill-green">Campus email matched</span>
            )}
            <span
              className={`pill ${
                status === "verified"
                  ? "pill-green"
                  : status === "rejected"
                  ? "pill-red"
                  : status === "pending"
                  ? "pill-amber"
                  : ""
              }`}
            >
              {status.replace("_", " ").toUpperCase()}
            </span>
          </div>
        </div>

        {adminNotes && status === "rejected" && (
          <div className="notice" style={{ marginBottom: 14 }}>
            <strong>Reviewer feedback:</strong> {adminNotes}
          </div>
        )}

        <div className="note">
          Privacy guarantee: uploaded ID files go directly into the private{" "}
          <code>student-documents</code> bucket scoped to your account folder.
          Only you and reviewing admins can generate time-limited signed preview
          links.
        </div>

        <form onSubmit={submit} style={{ marginTop: 20 }}>
          <div className="form-grid">
            <div className="field full">
              <label>College / Institution</label>
              <input
                name="institution"
                required
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="Official institution name"
              />
            </div>
            <div className="field">
              <label>Course</label>
              <input
                name="course"
                required
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                placeholder="B.Tech CSE"
              />
            </div>
            <div className="field">
              <label>Last 4 characters of student ID (optional)</label>
              <input
                name="last4"
                maxLength={4}
                value={last4}
                onChange={(e) => setLast4(e.target.value)}
                placeholder="••••"
              />
            </div>
            <div className="field full">
              <label>Upload student ID card / enrollment proof (JPG, PNG, PDF · max 10 MB)</label>
              <div className="upload-box">
                <input
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  onChange={handleFileUpload}
                  disabled={uploading || !userId}
                />
                <span className="tiny muted">
                  {uploading
                    ? "Uploading securely…"
                    : documentPath
                    ? `Uploaded path: ${documentPath}`
                    : "No document uploaded yet."}
                </span>
                {documentPath && (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="btn btn-small"
                      onClick={openOwnDocumentPreview}
                    >
                      Preview private document ↗
                    </button>
                    {previewUrl && (
                      <span className="tiny muted">Signed link valid for 60s</span>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="field full">
              <label>Private storage path</label>
              <input
                name="documentPath"
                required
                value={documentPath}
                onChange={(e) => setDocumentPath(e.target.value)}
                placeholder="your-user-id/id-card.pdf"
              />
            </div>
            <div className="field full">
              <button
                className="btn btn-primary"
                disabled={busy || uploading || !userId || status === "verified"}
              >
                {busy
                  ? "Submitting…"
                  : status === "verified"
                  ? "Already verified"
                  : "Submit for review"}
              </button>
            </div>
          </div>
        </form>
        {msg && (
          <div className="note" role="status" style={{ marginTop: 14 }}>
            {msg}
          </div>
        )}
      </div>
    </main>
  );
}
