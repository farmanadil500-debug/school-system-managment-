import React, { useLayoutEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  CalendarCheck,
  Wallet,
  ClipboardList,
  Clock,
  Bell,
  Settings as SettingsIcon,
  ChevronLeft,
  School,
  UserCog,
  BarChart3,
} from "lucide-react";
import { useAuth } from "../lib/auth-context";
import { ROLES, hasRouteRole } from "../lib/permissions";
import schoolLogo from "../assets/school-logo.png";

const ALL_NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, roles: Object.values(ROLES) },
  { id: "portal", label: "Family Portal", icon: School, roles: [ROLES.PARENT, ROLES.STUDENT, ROLES.SUPER_ADMIN, ROLES.ADMIN] },
  { id: "students", label: "Students", icon: Users, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.TEACHER] },
  { id: "teachers", label: "Teachers", icon: GraduationCap, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN] },
  { id: "attendance", label: "Attendance", icon: CalendarCheck, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT, ROLES.PARENT] },
  { id: "fees", label: "Fees", icon: Wallet, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.STUDENT, ROLES.PARENT] },
  { id: "exams", label: "Exams & Results", icon: ClipboardList, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT, ROLES.PARENT] },
  { id: "timetable", label: "Timetable", icon: Clock, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT, ROLES.PARENT] },
  { id: "reports", label: "Reports & Analytics", icon: BarChart3, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.TEACHER, ROLES.ACCOUNTANT] },
  { id: "notices", label: "Notice Board", icon: Bell, roles: Object.values(ROLES) },
  { id: "users", label: "Users & Roles", icon: UserCog, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN] },
  { id: "settings", label: "Settings", icon: SettingsIcon, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.TEACHER, ROLES.ACCOUNTANT] },
];

export default function Sidebar({ active, onNavigate, collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const { user } = useAuth();
  const navRef = useRef(null);
  const itemRefs = useRef({});
  const [indicator, setIndicator] = useState({ top: 0, height: 0, ready: false });

  const userRole = user?.role || ROLES.SUPER_ADMIN;
  const filteredNav = ALL_NAV_ITEMS.filter((item) => hasRouteRole(user, item.roles)).map((item) => {
    if (item.id === "portal") {
      return {
        ...item,
        label:
          userRole === ROLES.PARENT
            ? "Parent Portal"
            : userRole === ROLES.STUDENT
              ? "Student Portal"
              : "Family Portal",
      };
    }
    return item;
  });

  useLayoutEffect(() => {
    const updateIndicator = () => {
      const el = itemRefs.current[active];
      if (!el) {
        setIndicator((prev) => ({ ...prev, ready: false }));
        return;
      }
      setIndicator({
        top: el.offsetTop,
        height: el.offsetHeight,
        ready: true,
      });
    };

    updateIndicator();

    const navEl = navRef.current;
    if (!navEl || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateIndicator);
    ro.observe(navEl);
    return () => ro.disconnect();
  }, [active, collapsed, filteredNav.length, mobileOpen]);

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-sm lg:hidden animate-fade-in"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-full flex-col shrink-0 border-r border-slate-200 bg-[#ffffff] text-slate-800 shadow-[1px_0_8px_rgba(15,23,42,0.04)] transition-[width,transform,background-color,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:border-slate-800 dark:bg-[#0b1930] dark:text-white dark:shadow-none lg:static lg:h-screen lg:translate-x-0
          ${collapsed ? "lg:w-[80px]" : "lg:w-[260px]"}
          ${mobileOpen ? "w-[280px] translate-x-0" : "-translate-x-full w-[280px] lg:translate-x-0"}
        `}
      >
        <div
          className={`flex h-16 shrink-0 items-center border-b border-slate-200 transition-[padding,border-color] duration-300 dark:border-slate-800 ${collapsed ? "px-4 lg:px-2.5 lg:justify-between" : "px-4"
            }`}
        >
          <div
            className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#ffffff] p-0.5 ring-1 ring-slate-200 shadow-sm transition-all duration-300 hover:scale-105 dark:ring-white/30 ${collapsed ? "h-10 w-10 lg:h-9 lg:w-9" : "h-10 w-10"
              }`}
          >
            <img
              src={schoolLogo}
              alt="Swat Ideal Academy"
              className="h-full w-full object-contain"
            />
          </div>
          <div
            className={`min-w-0 overflow-hidden whitespace-nowrap transition-[max-width,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${collapsed ? "ml-3 lg:ml-0 lg:max-w-0 lg:opacity-0" : "ml-3 max-w-[160px] opacity-100"
              }`}
          >
            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">Swat Ideal Academy</p>
            <p className="truncate text-xs text-slate-500 dark:text-blue-200/75">School Management</p>
          </div>
          <button
            onClick={onToggleCollapse}
            className={`hidden shrink-0 rounded-lg p-1.5 text-slate-500 transition-colors duration-200 hover:bg-slate-100 hover:text-slate-900 dark:text-blue-200/80 dark:hover:bg-white/10 dark:hover:text-white lg:block ${collapsed ? "" : "ml-auto"
              }`}
            aria-label="Toggle sidebar"
          >
            <ChevronLeft
              className={`h-4 w-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${collapsed ? "rotate-180" : ""
                }`}
            />
          </button>
        </div>

        <nav ref={navRef} className="relative flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {/* Smooth sliding active highlight pill */}
          <div
            aria-hidden="true"
            style={{
              transform: `translate3d(0, ${indicator.top}px, 0)`,
              height: `${indicator.height}px`,
              opacity: indicator.ready ? 1 : 0,
            }}
            className="pointer-events-none absolute left-3 right-3 top-0 z-0 rounded-xl border border-indigo-200/80 bg-[#eef2ff] shadow-none transition-[transform,height,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform dark:border-indigo-400/25 dark:bg-indigo-500/25"
          >
            <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-brand-600 dark:bg-sky-300" />
          </div>

          {filteredNav.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.id;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  itemRefs.current[item.id] = el;
                }}
                onClick={() => onNavigate(item.id)}
                title={collapsed ? item.label : undefined}
                className={`group nav-link w-full ${isActive ? "nav-link-active" : "nav-link-inactive"
                  } ${collapsed ? "lg:justify-center lg:px-0" : ""}`}
              >
                <Icon
                  className={`h-5 w-5 shrink-0 transition-all duration-200 ease-out ${isActive
                    ? "scale-105 text-brand-600 dark:text-white"
                    : "text-slate-400 group-hover:scale-105 group-hover:text-slate-700 dark:text-blue-200/75 dark:group-hover:text-white"
                    }`}
                />
                <span
                  className={`truncate whitespace-nowrap transition-[max-width,opacity,margin,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${collapsed
                    ? "ml-3 lg:ml-0 lg:max-w-0 lg:opacity-0"
                    : "ml-3 max-w-[180px] opacity-100 group-hover:translate-x-0.5"
                    }`}
                >
                  {item.label}
                </span>
                <span
                  className={`ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600 transition-all duration-300 ease-out dark:bg-sky-300 ${collapsed ? "hidden" : isActive ? "scale-100 opacity-100" : "scale-0 opacity-0"
                    }`}
                />
              </button>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
