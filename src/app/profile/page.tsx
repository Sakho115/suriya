"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { isCampusEmail } from "@/lib/env";
import { formatStatusLabel, getInitials, sanitizeStorageFileName } from "@/lib/format";

const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export default function ProfilePage() {
  const [busy, setBusy] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [msg, setMsg] = useState("");
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [verificationStatus, setVerificationStatus] = useState("not_submitted");
  const [v, setV] = useState({
    full_name: "",
    phone: "",
    college_name: "",
    course: "",
    department: "",
    study_year: "",
    bio: "",
    skills: "",
    portfolio_url: "",
    role: "both",
    avatar_url: "",
  });

  useEffect(() => {
    (async () => {
      try {
        const db = createClient();
        const {
          data: { user },
        } = await db.auth.getUser();
        if (!user) {
          window.location.href = "/login?next=/profile";
          return;
        }
        setUserId(user.id);
        setEmail(user.email || "");
        const { data } = await db
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();
        if (data) {
          setVerificationStatus(data.verification_status || "not_submitted");
          setV((old) => ({
            ...old,
            full_name: data.full_name || "",
            phone: data.phone || "",
            college_name: data.college_name || "",
            course: data.course || "",
            department: data.department || "",
            study_year: data.study_year || "",
            bio: data.bio || "",
            skills: (data.skills || []).join(", "),
            portfolio_url: data.portfolio_url || "",
            role: data.role === "admin" ? "both" : data.role || "both",
            avatar_url: data.avatar_url || "",
          }));
        } else {
          setV((old) => ({
            ...old,
            full_name: user.user_metadata?.full_name || "",
            phone: user.user_metadata?.phone || "",
          }));
        }
      } catch (e) {
        setMsg(e instanceof Error ? e.message : "Unable to load profile.");
      }
    })();
  }, []);

  function change(
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) {
    setV({ ...v, [e.target.name]: e.target.value });
  }

  async function uploadAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !userId) return;
    setMsg("");
    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setMsg("Profile photo must be JPG, PNG, or WebP.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setMsg("Profile photo must be 5 MB or smaller.");
      return;
    }

    setUploadingPhoto(true);
    try {
      const db = createClient();
      const safeName = sanitizeStorageFileName(file.name);
      const objectPath = `${userId}/${Date.now()}-${safeName}`;
      const { error } = await db.storage
        .from("profile-photos")
        .upload(objectPath, file, { upsert: true, contentType: file.type });
      if (error) throw error;
      const { data } = db.storage.from("profile-photos").getPublicUrl(objectPath);
      setV((prev) => ({ ...prev, avatar_url: data.publicUrl }));
      setMsg("Photo uploaded. Click Save profile to persist changes.");
    } catch (err) {
      setMsg(
        err instanceof Error
          ? err.message
          : "Unable to upload photo. Ensure migration 0002 is applied."
      );
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const db = createClient();
      const { error } = await db.from("profiles").upsert(
        {
          id: userId,
          email,
          full_name: v.full_name,
          phone: v.phone,
          college_name: v.college_name,
          course: v.course,
          department: v.department,
          study_year: v.study_year,
          bio: v.bio,
          skills: v.skills
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
          portfolio_url: v.portfolio_url,
          role: v.role,
          avatar_url: v.avatar_url,
        },
        { onConflict: "id" }
      );
      if (error) throw error;
      setMsg("Profile saved.");
    } catch (e) {
      setMsg(
        e instanceof Error
          ? e.message
          : "Profile could not be saved. Check database migration and required fields."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell page">
      <div className="eyebrow">Account / Student profile</div>
      <h1 className="page-title">Your profile, your proof.</h1>
      <p className="page-lead">
        Make your skills and college background clear. Only share details
        you&apos;re comfortable showing to other students.
      </p>

      <div className="form-card" style={{ marginBottom: 16 }}>
        <div className="profile-head">
          <div className="avatar">
            {v.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={v.avatar_url} alt={v.full_name || "Profile photo"} />
            ) : (
              getInitials(v.full_name, email ? email[0].toUpperCase() : "V")
            )}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <span
                className={`pill ${
                  verificationStatus === "verified"
                    ? "pill-green"
                    : verificationStatus === "pending"
                    ? "pill-amber"
                    : ""
                }`}
              >
                {verificationStatus === "verified"
                  ? "✓ Student verified"
                  : `Verification: ${formatStatusLabel(verificationStatus)}`}
              </span>
              {email && isCampusEmail(email) && (
                <span className="pill pill-green">Campus email domain</span>
              )}
            </div>
            <div style={{ marginTop: 10, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <label className="btn btn-small" style={{ cursor: "pointer" }}>
                {uploadingPhoto ? "Uploading…" : "Upload profile photo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={uploadAvatar}
                  disabled={uploadingPhoto || !userId}
                  style={{ display: "none" }}
                />
              </label>
              {userId && (
                <Link href={`/developers/${userId}`} className="btn btn-small">
                  View public portfolio ↗
                </Link>
              )}
              <Link href="/verification" className="btn btn-small">
                Student verification
              </Link>
            </div>
          </div>
        </div>
      </div>

      <form className="form-card" style={{ marginTop: 0 }} onSubmit={save}>
        <div className="form-grid">
          {(
            [
              ["full_name", "Full name"],
              ["phone", "Phone number"],
              ["college_name", "College / University"],
              ["course", "Course (e.g. B.Tech)"],
              ["department", "Department"],
              ["study_year", "Year of study"],
              ["avatar_url", "Profile photo URL"],
              ["portfolio_url", "Portfolio URL"],
            ] as const
          ).map(([n, l]) => (
            <div className="field" key={n}>
              <label>{l}</label>
              <input
                name={n}
                value={v[n]}
                onChange={change}
                placeholder={l}
              />
            </div>
          ))}
          <div className="field">
            <label>Account role</label>
            <select name="role" value={v.role} onChange={change}>
              <option value="both">Client + Developer</option>
              <option value="client">Client</option>
              <option value="developer">Developer</option>
            </select>
          </div>
          <div className="field">
            <label>Skills (comma separated)</label>
            <input
              name="skills"
              value={v.skills}
              onChange={change}
              placeholder="Python, Flutter, UI/UX"
            />
          </div>
          <div className="field full">
            <label>About you</label>
            <textarea
              name="bio"
              value={v.bio}
              onChange={change}
              maxLength={1500}
              placeholder="Your interests, experience and what you want to build…"
            />
          </div>
          <div className="field full">
            <button
              className="btn btn-primary"
              disabled={busy || !userId}
              type="submit"
            >
              {busy ? "Saving…" : "Save profile"}
            </button>
          </div>
        </div>
        {msg && (
          <div className="note" role="status" style={{ marginTop: 14 }}>
            {msg}
          </div>
        )}
      </form>
    </main>
  );
}
