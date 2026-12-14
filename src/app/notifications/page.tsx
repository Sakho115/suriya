"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type NotificationRow = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
};

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [userId, setUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const db = createClient();
        const {
          data: { user },
        } = await db.auth.getUser();
        if (!user) {
          window.location.href = "/login?next=/notifications";
          return;
        }
        setUserId(user.id);
        const { data, error } = await db
          .from("notifications")
          .select("id,type,title,body,link,read_at,created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(50);
        if (error) throw error;
        setItems((data || []) as NotificationRow[]);
      } catch (e) {
        setMsg(
          e instanceof Error
            ? e.message
            : "Could not load notifications. Apply migration 0003."
        );
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function markRead(id: string) {
    const db = createClient();
    const now = new Date().toISOString();
    const { error } = await db
      .from("notifications")
      .update({ read_at: now })
      .eq("id", id);
    if (!error) {
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read_at: now } : n))
      );
    }
  }

  async function markAllRead() {
    if (!userId) return;
    const db = createClient();
    const now = new Date().toISOString();
    const { error } = await db
      .from("notifications")
      .update({ read_at: now })
      .eq("user_id", userId)
      .is("read_at", null);
    if (!error) {
      setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at || now })));
    }
  }

  const unreadCount = items.filter((n) => !n.read_at).length;

  return (
    <main className="shell page">
      <div className="eyebrow">Workspace / Activity</div>
      <div className="section-head" style={{ marginBottom: 18 }}>
        <div>
          <h1 className="page-title" style={{ marginBottom: 6 }}>
            Notifications
          </h1>
          <p className="page-lead" style={{ margin: 0 }}>
            Real-time project updates for bids, deliveries, messages, and
            student verification reviews.
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            className="btn btn-small"
            onClick={markAllRead}
          >
            Mark all read ({unreadCount})
          </button>
        )}
      </div>

      {msg && (
        <div className="notice" style={{ marginBottom: 16 }}>
          {msg}
        </div>
      )}

      {loading ? (
        <div className="empty">Loading notifications…</div>
      ) : items.length ? (
        <div className="stack">
          {items.map((n) => (
            <article
              key={n.id}
              className="panel"
              style={{
                padding: 16,
                borderColor: n.read_at ? "var(--line)" : "var(--cyan)",
              }}
            >
              <div className="panel-top" style={{ marginBottom: 6 }}>
                <strong>{n.title}</strong>
                <span className="tiny muted">
                  {new Date(n.created_at).toLocaleString()}
                </span>
              </div>
              {n.body && (
                <p className="tiny muted" style={{ margin: "0 0 10px" }}>
                  {n.body}
                </p>
              )}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {n.link && (
                  <Link href={n.link} className="btn btn-small btn-primary">
                    Open ↗
                  </Link>
                )}
                {!n.read_at && (
                  <button
                    type="button"
                    className="btn btn-small"
                    onClick={() => markRead(n.id)}
                  >
                    Mark read
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty">You&apos;re all caught up.</div>
      )}
    </main>
  );
}
