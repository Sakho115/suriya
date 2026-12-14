"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Bell, Menu, X } from "lucide-react";
import { isSupabaseConfigured, publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let alive = true;
    (async () => {
      try {
        const db = createClient();
        const {
          data: { user },
        } = await db.auth.getUser();
        if (!alive || !user) return;
        setSignedIn(true);
        const { count } = await db
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .is("read_at", null);
        if (alive && typeof count === "number") setUnreadCount(count);
      } catch {
        // Unauthenticated or Supabase unavailable
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  async function signOut() {
    try {
      const db = createClient();
      await db.auth.signOut();
    } finally {
      window.location.href = "/";
    }
  }

  return (
    <header className="shell nav">
      <Link href="/" className="brand">
        {publicEnv.appName === "VETXUILT" ? (
          <>
            VET<span>X</span>UILT
          </>
        ) : (
          publicEnv.appName
        )}
      </Link>
      <nav className="navlinks" aria-label="Primary navigation">
        <Link href="/projects">Explore projects</Link>
        <Link href="/developers">Developers</Link>
        <Link href="/how-it-works">How it works</Link>
        <Link href="/dashboard">Dashboard</Link>
      </nav>
      <div className="nav-actions">
        {signedIn ? (
          <>
            <Link
              href="/notifications"
              className="btn btn-small"
              aria-label="Notifications"
            >
              <Bell size={14} />
              {unreadCount > 0 && (
                <span className="badge-dot">{unreadCount}</span>
              )}
            </Link>
            <Link href="/messages" className="btn btn-small">
              Messages
            </Link>
            <button onClick={signOut} className="btn btn-small" type="button">
              Sign out
            </button>
          </>
        ) : (
          <>
            <Link href="/login" className="btn btn-small">
              Log in
            </Link>
            <Link href="/signup" className="btn btn-primary btn-small">
              Join VETXUILT <ArrowUpRight size={14} />
            </Link>
          </>
        )}
        <button
          type="button"
          className="mobile-toggle"
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>
      <nav
        className={`mobile-drawer${menuOpen ? " open" : ""}`}
        aria-label="Mobile navigation"
      >
        <Link href="/projects" onClick={() => setMenuOpen(false)}>
          Explore projects
        </Link>
        <Link href="/developers" onClick={() => setMenuOpen(false)}>
          Developers
        </Link>
        <Link href="/post-project" onClick={() => setMenuOpen(false)}>
          Post a project
        </Link>
        <Link href="/how-it-works" onClick={() => setMenuOpen(false)}>
          How it works
        </Link>
        <Link href="/trust" onClick={() => setMenuOpen(false)}>
          Trust & safety
        </Link>
        <Link href="/dashboard" onClick={() => setMenuOpen(false)}>
          Dashboard
        </Link>
        {signedIn && (
          <Link href="/notifications" onClick={() => setMenuOpen(false)}>
            Notifications {unreadCount > 0 ? `(${unreadCount})` : ""}
          </Link>
        )}
      </nav>
    </header>
  );
}
