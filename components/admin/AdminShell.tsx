"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { signOut } from "@/lib/actions/auth";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: "dashboard", exact: true },
  { href: "/admin/projects", label: "Proyek", icon: "projects" },
  { href: "/admin/featured", label: "Featured", icon: "featured" },
  { href: "/admin/categories", label: "Kategori", icon: "categories" },
  { href: "/admin/content", label: "Konten", icon: "content" },
  { href: "/admin/backup", label: "Backup", icon: "backup" },
] as const;

function Icon({ name }: { name: (typeof NAV)[number]["icon"] }) {
  const paths: Record<(typeof NAV)[number]["icon"], string> = {
    dashboard: "M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z",
    projects: "M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM8 15l2.5-3 2 2.5 1.5-2L17 15",
    featured: "M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 17l-5.3 2.6 1-5.8-4.2-4.1 5.9-.9z",
    categories: "M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v5H4zM13 14h7v5h-7z",
    content: "M6 3h9l3 3v15H6zM9 10h6M9 14h6M9 18h4",
    backup: "M12 4v11m0 0l-4-4m4 4l4-4M5 16v3h14v-3",
  };
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={paths[name]} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function titleFor(pathname: string): string {
  const match = NAV.find((n) => ("exact" in n && n.exact ? pathname === n.href : pathname.startsWith(n.href)));
  if (pathname.startsWith("/admin/projects/new")) return "Proyek baru";
  if (pathname.startsWith("/admin/projects/")) return "Editor proyek";
  if (pathname.startsWith("/admin/content/")) return "Konten";
  return match?.label ?? "Admin";
}

export function AdminShell({ email, children }: { email: string; children: ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Tutup drawer dan menu setiap kali berpindah halaman.
  useEffect(() => {
    setDrawerOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  // Escape menutup drawer dan menu profil; klik di luar menu juga menutupnya.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setDrawerOpen(false);
        setMenuOpen(false);
      }
    }
    function onClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  // Kunci scroll halaman saat drawer mobile terbuka.
  useEffect(() => {
    document.body.style.overflow = drawerOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  const initial = email.charAt(0).toUpperCase() || "A";

  return (
    <div className="admin-shell" data-collapsed={collapsed ? "true" : "false"}>
      <aside
        id="admin-sidebar"
        className={`admin-sidebar${drawerOpen ? " is-open" : ""}`}
        aria-label="Navigasi admin"
      >
        <div className="sidebar-head">
          <Link href="/admin" className="brand-mark" aria-label="GHONI LABIB Admin">
            <span className="brand-badge">GL</span>
            <span className="brand-text">GHONI LABIB</span>
          </Link>
          <button
            type="button"
            className="sidebar-close"
            onClick={() => setDrawerOpen(false)}
            aria-label="Tutup menu"
          >
            ×
          </button>
        </div>

        <nav className="admin-nav" aria-label="Menu utama">
          {NAV.map((item) => {
            const active = "exact" in item && item.exact ? pathname === item.href : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`admin-nav-link${active ? " is-active" : ""}`}
                aria-current={active ? "page" : undefined}
                title={item.label}
              >
                <Icon name={item.icon} />
                <span className="nav-label">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-foot">
          <button
            type="button"
            className="collapse-btn"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((c) => !c)}
          >
            <span aria-hidden="true">{collapsed ? "»" : "«"}</span>
            <span className="nav-label">{collapsed ? "Perluas" : "Ciutkan"}</span>
          </button>
          <Link href="/" target="_blank" rel="noopener noreferrer" className="admin-nav-link site-link" title="Lihat situs">
            <span className="nav-label">Lihat situs ↗</span>
          </Link>
        </div>
      </aside>

      {drawerOpen && <button type="button" className="drawer-backdrop" aria-label="Tutup menu" onClick={() => setDrawerOpen(false)} />}

      <div className="admin-body">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-btn"
              aria-expanded={drawerOpen}
              aria-controls="admin-sidebar"
              onClick={() => setDrawerOpen(true)}
            >
              <span aria-hidden="true">☰</span>
              <span className="sr-only">Buka menu</span>
            </button>
            <p className="topbar-title">{titleFor(pathname)}</p>
          </div>

          <form className="topbar-search" role="search" action="/admin/projects" method="get">
            <label htmlFor="topbar-q" className="sr-only">Cari proyek</label>
            <input id="topbar-q" name="q" type="search" placeholder="Cari judul proyek…" maxLength={80} autoComplete="off" />
            <button type="submit" className="btn btn-ghost topbar-search-btn">Cari</button>
          </form>

          <div className="topbar-right" ref={menuRef}>
            <Link href="/" target="_blank" rel="noopener noreferrer" className="topbar-site">
              Lihat situs ↗
            </Link>
            <button
              type="button"
              className="profile-btn"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
            >
              <span className="avatar" aria-hidden="true">{initial}</span>
              <span className="profile-text">
                <span className="profile-role">Administrator</span>
                <span className="profile-email">{email}</span>
              </span>
            </button>
            {menuOpen && (
              <div className="profile-menu" role="menu">
                <p className="profile-menu-email">{email}</p>
                <form action={signOut}>
                  <button type="submit" role="menuitem" className="profile-menu-item">
                    Keluar
                  </button>
                </form>
              </div>
            )}
          </div>
        </header>

        <main className="admin-main" id="admin-main">
          {children}
        </main>
      </div>
    </div>
  );
}
