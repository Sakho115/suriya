"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BadgeCheck, Star } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";
import { DEMO_DEVELOPERS } from "@/lib/demo-data";
import { formatStatusLabel, getInitials } from "@/lib/format";

type ProfileData = {
  id: string;
  full_name: string | null;
  college_name: string | null;
  course: string | null;
  department: string | null;
  study_year: string | null;
  bio: string | null;
  skills: string[];
  portfolio_url: string | null;
  avatar_url: string | null;
  role: string;
  verification_status: string;
};

type ReviewRow = {
  id: string;
  rating: number;
  communication: number | null;
  quality: number | null;
  timeliness: number | null;
  comment: string | null;
  reviewer_first_name: string | null;
  created_at: string;
};

export function DeveloperProfileView({ developerId }: { developerId: string }) {
  const demoDev = DEMO_DEVELOPERS.find((d) => d.id === developerId) || null;

  const [profile, setProfile] = useState<ProfileData | null>(demoDev);
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [loading, setLoading] = useState(!demoDev);

  useEffect(() => {
    if (demoDev || !isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    let alive = true;
    (async () => {
      try {
        const db = createClient();
        const [{ data: profData }, { data: revData }] = await Promise.all([
          db
            .from("public_developer_profiles")
            .select("*")
            .eq("id", developerId)
            .maybeSingle(),
          db
            .from("public_profile_reviews")
            .select("*")
            .eq("reviewee_id", developerId)
            .order("created_at", { ascending: false })
            .limit(30),
        ]);

        if (!alive) return;
        setProfile((profData as ProfileData) || null);
        setReviews((revData || []) as ReviewRow[]);
      } catch {
        if (alive) setProfile(null);
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [demoDev, developerId]);

  if (loading) {
    return (
      <main className="shell page">
        <div className="empty">Loading developer portfolio…</div>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="shell page">
        <div className="eyebrow">Student portfolio</div>
        <h1 className="page-title">Builder profile not found.</h1>
        <p className="page-lead">
          This student profile is unavailable or has not been created yet.
        </p>
        <div style={{ marginTop: 20 }}>
          <Link href="/developers" className="btn btn-primary">
            Back to developer directory
          </Link>
        </div>
      </main>
    );
  }

  const avgRating = demoDev
    ? demoDev.rating_avg
    : reviews.length
    ? reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length
    : 0;

  return (
    <main className="shell page">
      <div className="eyebrow">Student portfolio</div>

      {demoDev && (
        <div className="notice" style={{ marginTop: 14 }}>
          Sample builder profile shown for preview until live student profiles
          are registered in Supabase.
        </div>
      )}

      <div className="panel" style={{ marginTop: 20 }}>
        <div className="profile-head">
          <div className="avatar">
            {profile.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatar_url}
                alt={profile.full_name || "Builder"}
              />
            ) : (
              getInitials(profile.full_name)
            )}
          </div>
          <div style={{ flex: 1 }}>
            <h1 style={{ fontSize: 30, margin: "0 0 6px" }}>
              {profile.full_name || "Student Builder"}
            </h1>
            <div className="muted" style={{ fontSize: 13 }}>
              {[
                profile.college_name,
                profile.course,
                profile.department,
                profile.study_year,
              ]
                .filter(Boolean)
                .join(" · ") || "Campus builder"}
            </div>
            <div
              style={{
                display: "flex",
                gap: 8,
                flexWrap: "wrap",
                marginTop: 12,
              }}
            >
              <span
                className={`pill ${
                  profile.verification_status === "verified"
                    ? "pill-green"
                    : "pill-amber"
                }`}
              >
                <BadgeCheck size={12} />{" "}
                {profile.verification_status === "verified"
                  ? "Verified student"
                  : formatStatusLabel(profile.verification_status)}
              </span>
              <span className="tag">{formatStatusLabel(profile.role)}</span>
              {avgRating > 0 && (
                <span className="pill pill-amber">
                  <Star size={12} /> {avgRating.toFixed(1)} (
                  {demoDev ? demoDev.review_count : reviews.length} reviews)
                </span>
              )}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {profile.portfolio_url && (
              <a
                href={profile.portfolio_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-small"
              >
                External portfolio <ArrowUpRight size={14} />
              </a>
            )}
            <Link href="/post-project" className="btn btn-small btn-primary">
              Post a project
            </Link>
          </div>
        </div>

        {profile.bio && (
          <p
            style={{
              marginTop: 20,
              fontSize: 14,
              lineHeight: 1.8,
              color: "#d4deec",
            }}
          >
            {profile.bio}
          </p>
        )}

        <div className="tags" style={{ marginTop: 16 }}>
          {(profile.skills || []).map((s) => (
            <span className="tag" key={s}>
              {s}
            </span>
          ))}
        </div>
      </div>

      <section className="panel" style={{ marginTop: 18 }}>
        <h2 style={{ fontSize: 20, marginTop: 0 }}>Completed-work reviews</h2>
        {reviews.length > 0 ? (
          <div className="stack">
            {reviews.map((r) => (
              <div className="milestone-card" key={r.id}>
                <div className="panel-top" style={{ marginBottom: 6 }}>
                  <strong>{r.reviewer_first_name || "Project participant"}</strong>
                  <span className="star-row">
                    <Star size={13} fill="currentColor" /> {r.rating}/5
                  </span>
                </div>
                {r.comment && (
                  <p className="tiny muted" style={{ margin: 0 }}>
                    {r.comment}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="empty">
            {demoDev
              ? `${demoDev.completed_count} completed sample builds · Average rating ${demoDev.rating_avg.toFixed(
                  1
                )}/5.`
              : "No completed-project reviews yet."}
          </div>
        )}
      </section>
    </main>
  );
}
