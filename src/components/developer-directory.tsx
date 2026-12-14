"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Search, Star } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";
import { DEMO_DEVELOPERS, type DemoDeveloper } from "@/lib/demo-data";
import { getInitials } from "@/lib/format";

type DeveloperItem = DemoDeveloper;

export function DeveloperDirectory() {
  const [developers, setDevelopers] =
    useState<DeveloperItem[]>(DEMO_DEVELOPERS);
  const [isLive, setIsLive] = useState(false);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    let alive = true;
    (async () => {
      try {
        const db = createClient();
        const { data, error } = await db
          .from("public_developer_profiles")
          .select(
            "id,full_name,college_name,course,department,study_year,bio,skills,portfolio_url,avatar_url,role,verification_status"
          )
          .in("role", ["developer", "both"])
          .order("created_at", { ascending: false })
          .limit(60);

        if (!alive) return;
        if (!error && data && data.length) {
          const mapped: DeveloperItem[] = data.map((row) => ({
            id: row.id as string,
            full_name: (row.full_name as string) || "Student Builder",
            college_name: (row.college_name as string) || "",
            course: (row.course as string) || "",
            department: (row.department as string) || "",
            study_year: (row.study_year as string) || "",
            bio: (row.bio as string) || "",
            skills: (row.skills as string[]) || [],
            portfolio_url: (row.portfolio_url as string) || "",
            avatar_url: (row.avatar_url as string) || "",
            role: (row.role as "both" | "client" | "developer") || "developer",
            verification_status:
              (row.verification_status as
                | "verified"
                | "pending"
                | "not_submitted") || "not_submitted",
            completed_count: 0,
            rating_avg: 0,
            review_count: 0,
          }));
          setDevelopers(mapped);
          setIsLive(true);
        }
      } catch {
        // Fallback to illustrative sample profiles
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const filtered = useMemo(() => {
    return developers.filter((dev) => {
      if (verifiedOnly && dev.verification_status !== "verified") return false;
      if (roleFilter !== "all" && dev.role !== roleFilter) return false;
      if (!query.trim()) return true;
      const haystack = `${dev.full_name} ${dev.college_name} ${dev.course} ${
        dev.department
      } ${dev.bio} ${(dev.skills || []).join(" ")}`.toLowerCase();
      return haystack.includes(query.toLowerCase());
    });
  }, [developers, query, roleFilter, verifiedOnly]);

  return (
    <>
      <div
        className="panel"
        style={{
          display: "grid",
          gridTemplateColumns: "1.4fr .8fr auto",
          gap: 12,
          margin: "24px 0 14px",
          alignItems: "end",
        }}
      >
        <div className="field">
          <label>
            <Search size={13} style={{ display: "inline", marginRight: 5 }} />
            Search builders, colleges, or skills
          </label>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Try Next.js, Flutter, NIT, AI…"
          />
        </div>
        <div className="field">
          <label>Role</label>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="all">All builders</option>
            <option value="developer">Developers only</option>
            <option value="both">Client + Developer</option>
          </select>
        </div>
        <button
          type="button"
          className={`btn btn-small${verifiedOnly ? " btn-primary" : ""}`}
          onClick={() => setVerifiedOnly((prev) => !prev)}
          style={{ height: 42 }}
        >
          <BadgeCheck size={14} /> Verified only
        </button>
      </div>

      <div className="tiny muted" style={{ marginBottom: 13 }}>
        {loading
          ? "Loading student directory…"
          : `${filtered.length} student builder${
              filtered.length === 1 ? "" : "s"
            }`}
        {!isLive &&
          " · Sample student profiles shown until live builders register"}
      </div>

      <div className="listing-grid">
        {filtered.map((dev) => (
          <article className="listing-card" key={dev.id}>
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <div
                className="avatar"
                style={{ width: 52, height: 52, borderRadius: 15, fontSize: 17 }}
              >
                {dev.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={dev.avatar_url} alt={dev.full_name} />
                ) : (
                  getInitials(dev.full_name)
                )}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 15 }}>
                  {dev.full_name}
                </div>
                <div className="tiny muted">
                  {[dev.college_name, dev.course].filter(Boolean).join(" · ") ||
                    "Student builder"}
                </div>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                gap: 6,
                flexWrap: "wrap",
                marginTop: 12,
              }}
            >
              {dev.verification_status === "verified" && (
                <span className="pill pill-green">
                  <BadgeCheck size={11} /> Verified
                </span>
              )}
              {dev.review_count > 0 && (
                <span className="pill pill-amber">
                  <Star size={11} /> {dev.rating_avg.toFixed(1)} (
                  {dev.review_count})
                </span>
              )}
            </div>

            <p style={{ marginTop: 10 }}>
              {dev.bio || "Available for campus engineering and product builds."}
            </p>

            <div className="tags">
              {(dev.skills || []).slice(0, 4).map((s) => (
                <span className="tag" key={s}>
                  {s}
                </span>
              ))}
            </div>

            <div className="listing-meta">
              <span className="tiny muted">
                {dev.study_year || "Active student"}
              </span>
              <Link className="btn btn-small" href={`/developers/${dev.id}`}>
                View portfolio ↗
              </Link>
            </div>
          </article>
        ))}
      </div>
      {filtered.length === 0 && (
        <div className="empty">
          No student builders match those filters.
        </div>
      )}
    </>
  );
}
