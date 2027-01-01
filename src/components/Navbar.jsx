import React, { useEffect, useRef, useState } from "react";
import {
  Search,
  Menu,
  Plus,
  CalendarDays,
  Bell,
  LogOut,
  Sun,
  Moon,
  Settings,
} from "lucide-react";
import { ACADEMIC_SESSION } from "../data/mock";
import { useAuth } from "../lib/auth-context";
import { useTheme } from "../lib/theme-context";
import { can, getRoleLabel } from "../lib/permissions";

export default function Navbar({ onOpenMobile, onNewAdmission, query, onQueryChange, onNavigate }) {
  const { user, logout, isLoggingOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, []);

  const displayName = user?.name || user?.email?.split("@")[0] || user?.phone || "User Profile";
  const initials = (user?.name || user?.email || user?.role || "U").slice(0, 2).toUpperCase();
  const roleLabel = getRoleLabel(user);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md transition-colors lg:px-6 dark:border-slate-800 dark:bg-slate-900/90">
      <div className="flex flex-1 items-center gap-3">
        <button
          onClick={onOpenMobile}
          className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
          <input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search students, teachers, fees…"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-4 text-sm text-slate-700 placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-100 transition dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800 dark:focus:border-brand-400 dark:focus:ring-brand-900/50"
          />
        </div>
      </div>

      {/* Clean Minimal Right Controls + Profile Dropdown */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => onNavigate?.("notices")}
          title="Notices & Alerts"
          className="relative rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <Bell className="h-5 w-5" />
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" />
        </button>

        {/* Profile Avatar Trigger + Full Controls Dropdown */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            aria-label="Open profile menu"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#13386b] to-indigo-700 text-xs font-bold text-white shadow-sm ring-2 ring-slate-200/80 transition hover:scale-105 hover:ring-brand-400 active:scale-95 dark:ring-slate-700 dark:hover:ring-brand-500"
          >
            {initials}
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-72 origin-top-right animate-modal-in rounded-2xl border border-slate-200 bg-white p-2 shadow-xl ring-1 ring-slate-900/5 dark:border-slate-800 dark:bg-slate-900 dark:ring-white/10"
            >
              {/* User Info Card */}
              <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-indigo-700 text-xs font-bold text-white shadow-sm">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {displayName}
                  </p>
                  <p className="truncate text-xs font-medium text-brand-600 dark:text-brand-400">
                    {roleLabel}
                  </p>
                  {user?.email && (
                    <p className="truncate text-[11px] text-slate-400 dark:text-slate-500">
                      {user.email}
                    </p>
                  )}
                </div>
              </div>

              {/* Academic Session Badge */}
              <div className="mt-2 flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                <CalendarDays className="h-4 w-4 shrink-0 text-brand-500 dark:text-brand-400" />
                <span>{ACADEMIC_SESSION}</span>
              </div>

              <div className="my-2 border-t border-slate-100 dark:border-slate-800" />

              {/* Quick Actions inside Dropdown */}
              <div className="space-y-1">
                {(can(user, "students:write") || can(user, "students:create")) && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onNewAdmission?.();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl bg-brand-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-700"
                  >
                    <Plus className="h-4 w-4" />
                    <span>New Admission</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={toggleTheme}
                  role="switch"
                  aria-checked={theme === "dark"}
                  title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
                  aria-label="Toggle theme"
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span className="flex items-center gap-2.5">
                    {theme === "dark" ? (
                      <Sun className="h-4 w-4 text-amber-400" />
                    ) : (
                      <Moon className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                    )}
                    <span>Dark Mode</span>
                  </span>
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${
                      theme === "dark" ? "bg-brand-600" : "bg-slate-300 dark:bg-slate-700"
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                        theme === "dark" ? "translate-x-[18px]" : "translate-x-[3px]"
                      }`}
                    />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onNavigate?.("settings");
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Settings className="h-4 w-4 text-slate-400" />
                  <span>School Settings</span>
                </button>
              </div>

              <div className="my-2 border-t border-slate-100 dark:border-slate-800" />

              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => {
                  setMenuOpen(false);
                  logout();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
              >
                <LogOut className="h-4 w-4" />
                <span>{isLoggingOut ? "Signing out…" : "Sign Out"}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
