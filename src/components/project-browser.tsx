"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, Search, SlidersHorizontal } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";
import { DEMO_PROJECTS, type DemoProject } from "@/lib/demo-data";
import { formatBudgetRange } from "@/lib/format";

type Project = DemoProject;

const CATEGORIES = [
  "All categories",
  "Web Development",
  "Mobile Apps",
  "AI & Data",
  "IoT & Hardware",
  "Design",
  "Other",
];

export function ProjectBrowser() {
  const [projects, setProjects] = useState<Project[]>(DEMO_PROJECTS);
  const [isLive, setIsLive] = useState(false);
  const [userId, setUserId] = useState("");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");
  const [skillFilter, setSkillFilter] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [savedOnly, setSavedOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const localSaved = localStorage.getItem("vetxuilt_saved_projects");
      if (localSaved) setSavedIds(JSON.parse(localSaved) as string[]);
    } catch {
      // Ignore storage errors
    }

    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    let alive = true;
    (async () => {
      try {
        const db = createClient();
        const [{ data: projData, error }, { data: authData }] = await Promise.all([
          db
            .from("projects")
            .select(
              "id,title,description,category,skills,budget_min,budget_max,deadline,deliverables,status,created_at"
            )
            .eq("status", "open")
            .order("created_at", { ascending: false })
            .limit(60),
          db.auth.getUser(),
        ]);

        if (!alive) return;
        if (!error && projData && projData.length) {
          setProjects(projData as Project[]);
          setIsLive(true);
        }
        if (authData.user) {
          setUserId(authData.user.id);
          const { data: saved } = await db
            .from("saved_projects")
            .select("project_id")
            .eq("user_id", authData.user.id);
          if (alive && saved) {
            setSavedIds(saved.map((row) => row.project_id as string));
          }
        }
      } catch {
        // Fallback to illustrative sample projects
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, []);

  async function toggleSave(projectId: string) {
    const exists = savedIds.includes(projectId);
    const updated = exists
      ? savedIds.filter((id) => id !== projectId)
      : [...savedIds, projectId];
    setSavedIds(updated);

    if (projectId.startsWith("demo-") || !userId || !isSupabaseConfigured()) {
      try {
        localStorage.setItem("vetxuilt_saved_projects", JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      return;
    }

    try {
      const db = createClient();
      if (exists) {
        await db
          .from("saved_projects")
          .delete()
          .eq("user_id", userId)
          .eq("project_id", projectId);
      } else {
        await db
          .from("saved_projects")
          .insert({ user_id: userId, project_id: projectId });
      }
    } catch {
      // Revert on DB error
      setSavedIds(savedIds);
    }
  }

  const popularSkills = useMemo(() => {
    const counts = new Map<string, number>();
    projects.forEach((p) => {
      (p.skills || []).forEach((s) => counts.set(s, (counts.get(s) || 0) + 1));
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([skill]) => skill);
  }, [projects]);

  const filtered = useMemo(() => {
    const list = projects.filter((p) => {
      if (category !== "All categories" && p.category !== category) return false;
      if (
        skillFilter &&
        !(p.skills || []).some(
          (s) => s.toLowerCase() === skillFilter.toLowerCase()
        )
      ) {
        return false;
      }
      if (savedOnly && !savedIds.includes(p.id)) return false;
      if (!query.trim()) return true;
      return `${p.title} ${p.description} ${(p.skills || []).join(" ")}`
        .toLowerCase()
        .includes(query.toLowerCase());
    });

    return [...list].sort((a, b) => {
      if (sortBy === "budget_high") {
        return (b.budget_max ?? b.budget_min ?? 0) - (a.budget_max ?? a.budget_min ?? 0);
      }
      if (sortBy === "budget_low") {
        return (
          (a.budget_min ?? a.budget_max ?? Number.MAX_SAFE_INTEGER) -
          (b.budget_min ?? b.budget_max ?? Number.MAX_SAFE_INTEGER)
        );
      }
      if (sortBy === "deadline") {
        return (a.deadline || "9999-12-31").localeCompare(
          b.deadline || "9999-12-31"
        );
      }
      return (b.created_at || "").localeCompare(a.created_at || "");
    });
  }, [projects, query, category, skillFilter, sortBy, savedOnly, savedIds]);

  return (
    <>
      <div
        className="panel"
        style={{
          display: "grid",
          gridTemplateColumns: "1.3fr .8fr .7fr",
          gap: 12,
          margin: "24px 0 14px",
        }}
      >
        <div className="field">
          <label>
            <Search size={13} style={{ display: "inline", marginRight: 5 }} />
            Search projects or skills
          </label>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Try Flutter, Python, UI design…"
          />
        </div>
        <div className="field">
          <label>
            <SlidersHorizontal
              size={13}
              style={{ display: "inline", marginRight: 5 }}
            />
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Sort by</label>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="newest">Newest first</option>
            <option value="budget_high">Highest budget</option>
            <option value="budget_low">Lowest budget</option>
            <option value="deadline">Earliest deadline</option>
          </select>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          gap: 8,
          flexWrap: "wrap",
          alignItems: "center",
          marginBottom: 14,
        }}
      >
        <button
          type="button"
          className={`tag tag-btn${skillFilter === "" ? " active" : ""}`}
          onClick={() => setSkillFilter("")}
        >
          All skills
        </button>
        {popularSkills.map((skill) => (
          <button
            key={skill}
            type="button"
            className={`tag tag-btn${skillFilter === skill ? " active" : ""}`}
            onClick={() =>
              setSkillFilter((prev) => (prev === skill ? "" : skill))
            }
          >
            {skill}
          </button>
        ))}
        <button
          type="button"
          className={`tag tag-btn${savedOnly ? " active" : ""}`}
          onClick={() => setSavedOnly((prev) => !prev)}
        >
          Saved ({savedIds.length})
        </button>
      </div>

      <div className="tiny muted" style={{ marginBottom: 13 }}>
        {loading
          ? "Loading marketplace…"
          : `${filtered.length} project${
              filtered.length === 1 ? "" : "s"
            } found`}
        {!isLive &&
          " · Sample listings shown until live projects are available"}
      </div>

      <div className="listing-grid">
        {filtered.map((p) => {
          const isSaved = savedIds.includes(p.id);
          return (
            <article className="listing-card" key={p.id}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                  alignItems: "center",
                }}
              >
                <span className="pill">{p.category}</span>
                <button
                  type="button"
                  onClick={() => toggleSave(p.id)}
                  aria-label={isSaved ? "Remove bookmark" : "Save project"}
                  className="btn btn-small"
                  style={{
                    padding: "5px 8px",
                    borderColor: isSaved ? "var(--cyan)" : undefined,
                    color: isSaved ? "var(--cyan)" : undefined,
                  }}
                >
                  <Bookmark size={12} />
                </button>
              </div>
              <h3>{p.title}</h3>
              <p>{p.description}</p>
              <div className="tags">
                {(p.skills || []).slice(0, 4).map((s) => (
                  <span className="tag" key={s}>
                    {s}
                  </span>
                ))}
              </div>
              <div className="listing-meta">
                <strong>{formatBudgetRange(p.budget_min, p.budget_max)}</strong>
                <Link className="btn btn-small" href={`/projects/${p.id}`}>
                  View project ↗
                </Link>
              </div>
            </article>
          );
        })}
      </div>
      {filtered.length === 0 && (
        <div className="empty">
          No projects match that filter. Try clearing your search or skill tag.
        </div>
      )}
    </>
  );
}
