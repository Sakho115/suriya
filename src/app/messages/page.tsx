"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { formatStatusLabel } from "@/lib/format";

type Msg = {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
  project_id: string;
};

type ThreadProject = {
  id: string;
  title: string;
  status: string;
};

export default function MessagesPage() {
  const [threads, setThreads] = useState<ThreadProject[]>([]);
  const [items, setItems] = useState<Msg[]>([]);
  const [userId, setUserId] = useState("");
  const [body, setBody] = useState("");
  const [projectId, setProjectId] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const loadMessages = useCallback(async (selectedProjectId: string) => {
    if (!selectedProjectId) {
      setItems([]);
      return;
    }
    const db = createClient();
    const { data, error } = await db
      .from("messages")
      .select("id,sender_id,body,created_at,project_id")
      .eq("project_id", selectedProjectId)
      .order("created_at", { ascending: true })
      .limit(100);
    if (error) {
      setMsg(error.message);
    } else {
      setItems((data || []) as Msg[]);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const db = createClient();
        const {
          data: { user },
        } = await db.auth.getUser();
        if (!user) {
          window.location.href = "/login?next=/messages";
          return;
        }
        setUserId(user.id);

        const [{ data: ownedProjects }, { data: acceptedBids }] =
          await Promise.all([
            db
              .from("projects")
              .select("id,title,status")
              .eq("client_id", user.id)
              .order("updated_at", { ascending: false }),
            db
              .from("bids")
              .select("project_id")
              .eq("developer_id", user.id)
              .eq("status", "accepted"),
          ]);

        const mergedMap = new Map<string, ThreadProject>();
        ((ownedProjects || []) as ThreadProject[]).forEach((p) =>
          mergedMap.set(p.id, p)
        );
        const bidProjIds = (acceptedBids || [])
          .map((row) => row.project_id as string)
          .filter((id) => Boolean(id) && !mergedMap.has(id));
        if (bidProjIds.length > 0) {
          const { data: devProjects } = await db
            .from("projects")
            .select("id,title,status")
            .in("id", bidProjIds);
          ((devProjects || []) as ThreadProject[]).forEach((p) =>
            mergedMap.set(p.id, p)
          );
        }

        const threadList = Array.from(mergedMap.values());
        setThreads(threadList);

        const paramProj = new URLSearchParams(window.location.search).get(
          "project"
        );
        const initialId =
          (paramProj && mergedMap.has(paramProj) && paramProj) ||
          paramProj ||
          threadList[0]?.id ||
          "";

        if (initialId) {
          setProjectId(initialId);
          await loadMessages(initialId);
        }
      } catch (e) {
        setMsg(
          e instanceof Error ? e.message : "Could not load messages."
        );
      }
    })();
  }, [loadMessages]);

  useEffect(() => {
    if (!projectId) return;
    const db = createClient();
    const channel = db
      .channel(`messages:${projectId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `project_id=eq.${projectId}`,
        },
        (payload) => {
          const incoming = payload.new as Msg;
          setItems((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
          );
        }
      )
      .subscribe();

    return () => {
      db.removeChannel(channel);
    };
  }, [projectId]);

  async function selectThread(id: string) {
    setProjectId(id);
    setMsg("");
    await loadMessages(id);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!projectId.trim()) {
      setMsg("Select a project conversation first.");
      return;
    }
    setBusy(true);
    setMsg("");
    try {
      const db = createClient();
      const { error } = await db.from("messages").insert({
        sender_id: userId,
        body: body.trim(),
        project_id: projectId.trim(),
      });
      if (error) throw error;
      setBody("");
      await loadMessages(projectId.trim());
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Message failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="shell page">
      <div className="eyebrow">Workspace / Messages</div>
      <h1 className="page-title">Keep the work in context.</h1>
      <p className="page-lead">
        Real-time project messaging scoped by Row-Level Security to each
        project&apos;s client and accepted developer.
      </p>

      <div className="chat-layout">
        <aside className="chat-sidebar">
          <div className="eyebrow" style={{ padding: "4px 6px" }}>
            Your project threads ({threads.length})
          </div>
          {threads.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`chat-thread-btn${
                projectId === t.id ? " active" : ""
              }`}
              onClick={() => selectThread(t.id)}
            >
              <strong style={{ fontSize: 13 }}>{t.title}</strong>
              <span className="tiny muted">{formatStatusLabel(t.status)}</span>
            </button>
          ))}
          {threads.length === 0 && (
            <div className="tiny muted" style={{ padding: 8 }}>
              No active project collaborations yet. Once you post a project or
              have a bid accepted, conversations appear here.
            </div>
          )}
          <div className="field" style={{ marginTop: 8 }}>
            <label>Or jump by Project ID</label>
            <input
              value={projectId}
              onChange={(e) => selectThread(e.target.value)}
              placeholder="Paste project UUID"
            />
          </div>
        </aside>

        <section className="panel">
          {projectId && (
            <div className="panel-top">
              <div>
                <div className="eyebrow">Active thread</div>
                <strong style={{ fontSize: 15 }}>
                  {threads.find((t) => t.id === projectId)?.title || projectId}
                </strong>
              </div>
              <Link
                href={`/projects/${projectId}`}
                className="btn btn-small"
              >
                Open workspace ↗
              </Link>
            </div>
          )}

          <div
            style={{
              display: "grid",
              gap: 10,
              maxHeight: 400,
              minHeight: 200,
              overflow: "auto",
            }}
          >
            {items.map((m) => (
              <div
                key={m.id}
                style={{
                  padding: 12,
                  border: "1px solid var(--line)",
                  borderRadius: 10,
                  background:
                    m.sender_id === userId ? "#68e4e10c" : "#ffffff04",
                  marginLeft: m.sender_id === userId ? "12%" : 0,
                  marginRight: m.sender_id === userId ? 0 : "12%",
                }}
              >
                <div className="tiny muted">
                  {m.sender_id === userId ? "You" : "Project participant"} ·{" "}
                  {new Date(m.created_at).toLocaleString()}
                </div>
                <p
                  style={{
                    fontSize: 13,
                    lineHeight: 1.7,
                    marginBottom: 0,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {m.body}
                </p>
              </div>
            ))}
            {!items.length && (
              <div className="empty">
                {projectId
                  ? "No messages in this project yet. Start the conversation below."
                  : "Select a project thread from the left to view messages."}
              </div>
            )}
          </div>

          <form
            onSubmit={send}
            style={{ display: "flex", gap: 10, marginTop: 18 }}
          >
            <input
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
              maxLength={4000}
              placeholder="Write a project-related message…"
              style={{
                flex: 1,
                minWidth: 0,
                border: "1px solid var(--line)",
                background: "#080f1b",
                color: "var(--text)",
                borderRadius: 10,
                padding: 12,
              }}
            />
            <button
              className="btn btn-primary"
              disabled={busy || !userId || !projectId}
            >
              {busy ? "Sending…" : "Send"}
            </button>
          </form>
          {msg && (
            <p className="tiny muted" style={{ marginTop: 10 }}>
              {msg}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
