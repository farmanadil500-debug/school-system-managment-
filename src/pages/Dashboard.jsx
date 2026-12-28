import React, { useState, useEffect, useMemo, useId, useRef } from "react";
import {
  Users,
  GraduationCap,
  CalendarCheck,
  Wallet,
  UserPlus,
  CheckSquare,
  DollarSign,
  TrendingUp,
  Activity,
  ArrowUpRight,
  Clock,
  BookOpen,
  AlertTriangle,
  RefreshCw,
  FileText,
  CreditCard,
  BarChart3,
  Receipt,
  Printer,
  Plus,
  Search,
} from "lucide-react";
import StatCard from "../components/StatCard";
import FeeChallanModal from "../components/FeeChallanModal";
import Pagination, { usePagination } from "../components/Pagination";
import { formatPKR } from "../data/mock";
import { useAuth } from "../lib/auth-context";
import { ROLES } from "../lib/permissions";
import { fetchDashboardStatsAPI } from "../lib/reports-api";
import { fetchVouchersAPI } from "../lib/fees-api";
import Portal from "./Portal";

const ACTIVITY_ICON = {
  fee: { icon: Wallet, color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400" },
  admission: { icon: UserPlus, color: "text-brand-600 bg-brand-50 dark:bg-indigo-950/60 dark:text-brand-400" },
  feepayment: { icon: Wallet, color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400" },
  feevoucher: { icon: FileText, color: "text-sky-600 bg-sky-50 dark:bg-sky-950/60 dark:text-sky-400" },
  student: { icon: UserPlus, color: "text-brand-600 bg-brand-50 dark:bg-indigo-950/60 dark:text-brand-400" },
  attendance: { icon: CalendarCheck, color: "text-sky-600 bg-sky-50 dark:bg-sky-950/60 dark:text-sky-400" },
  exam: { icon: GraduationCap, color: "text-amber-600 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-400" },
  notice: { icon: BookOpen, color: "text-purple-600 bg-purple-50 dark:bg-purple-950/60 dark:text-purple-400" },
  timetableslot: { icon: Clock, color: "text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400" },
  activity: { icon: Activity, color: "text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300" },
};

const VOUCHER_STATUS_BADGE = {
  paid: "bg-emerald-500 text-white shadow-xs dark:bg-emerald-600",
  partial: "bg-amber-500 text-white shadow-xs dark:bg-amber-600",
  unpaid: "bg-rose-500 text-white shadow-xs dark:bg-rose-600",
  cancelled: "bg-slate-400 text-white dark:bg-slate-700",
};

function formatCompactTick(num) {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1).replace(/\.0$/, "")}M`;
  if (num >= 1000) return `${Math.round(num / 1000)}K`;
  return String(Math.round(num));
}

/**
 * Interactive SVG Area & Line Chart that animates smoothly from 0 upward on load/refresh
 */
function RevenueAreaChart({ data, progress = 1 }) {
  const gradientId = useId();
  const [hoverIdx, setHoverIdx] = useState(null);

  const width = 520;
  const height = 185;
  const padLeft = 40;
  const padRight = 16;
  const padTop = 14;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(...data.map((d) => d.amount || 0), 1000);
  const niceMax = Math.ceil(maxVal / 1000) * 1000;
  const yTicks = [0, 0.33, 0.66, 1].map((t) => Math.round(niceMax * t));

  const points = data.map((d, i) => {
    const x = data.length === 1 ? padLeft + plotW / 2 : padLeft + (i / (data.length - 1)) * plotW;
    const animatedVal = (d.amount || 0) * progress;
    const y = padTop + plotH - (animatedVal / niceMax) * plotH;
    return { x, y, ...d };
  });

  // Smooth cubic bezier curve that never overshoots below 0
  const linePath = useMemo(() => {
    if (points.length === 0) return "";
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
    return points.reduce((acc, pt, i, arr) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`;
      const prev = arr[i - 1];
      const cpX = (prev.x + pt.x) / 2;
      return `${acc} C ${cpX} ${prev.y}, ${cpX} ${pt.y}, ${pt.x} ${pt.y}`;
    }, "");
  }, [points]);

  const areaPath = useMemo(() => {
    if (points.length === 0) return "";
    const bottomY = padTop + plotH;
    return `${linePath} L ${points[points.length - 1].x} ${bottomY} L ${points[0].x} ${bottomY} Z`;
  }, [linePath, points, plotH]);

  const hovered = hoverIdx !== null ? points[hoverIdx] : null;

  return (
    <div className="relative mt-2 select-none">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full overflow-visible">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal Gridlines & Y-Axis Ticks */}
        {yTicks.map((tick, idx) => {
          const y = padTop + plotH - (tick / niceMax) * plotH;
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="currentColor"
                strokeDasharray={idx === 0 ? undefined : "3 3"}
                className="text-slate-200 dark:text-slate-800"
              />
              <text
                x={padLeft - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-slate-400 dark:fill-slate-500 text-[10px] font-medium"
              >
                {formatCompactTick(tick)}
              </text>
            </g>
          );
        })}

        {/* Area Fill & Smooth Line */}
        {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="#16a34a"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Vertical Hover Guide */}
        {hovered && (
          <line
            x1={hovered.x}
            y1={padTop}
            x2={hovered.x}
            y2={padTop + plotH}
            stroke="#16a34a"
            strokeWidth="1"
            strokeDasharray="3 3"
            opacity="0.6"
          />
        )}

        {/* Data Nodes & X-Axis Labels */}
        {points.map((pt, i) => {
          const isHovered = hoverIdx === i;
          return (
            <g
              key={pt.period || pt.month}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
            >
              <rect
                x={pt.x - plotW / Math.max(points.length * 2, 2)}
                y={padTop}
                width={plotW / Math.max(points.length, 1)}
                height={plotH + padBottom}
                fill="transparent"
              />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 5.5 : 3.75}
                className="fill-emerald-600 stroke-white transition-all duration-150 dark:stroke-slate-900"
                strokeWidth={2}
              />
              <text
                x={pt.x}
                y={height - 5}
                textAnchor="middle"
                className={`text-[11px] font-semibold transition-colors ${isHovered
                  ? "fill-emerald-600 dark:fill-emerald-400"
                  : "fill-slate-500 dark:fill-slate-400"
                  }`}
              >
                {pt.month}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Interactive Tooltip */}
      {hovered && (
        <div
          style={{
            left: `${Math.min(Math.max((hovered.x / width) * 100, 14), 86)}%`,
            top: `${Math.max((hovered.y / height) * 100 - 16, 2)}%`,
          }}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white shadow-lg ring-1 ring-white/10 dark:bg-slate-800"
        >
          <p className="text-[10px] text-slate-300">{hovered.month} Collection</p>
          <p className="font-mono text-emerald-400">{formatPKR(hovered.amount)}</p>
        </div>
      )}
    </div>
  );
}

/**
 * Interactive Grouped Bar Chart (Blue Collected vs Coral Pending Dues) animating upward from 0
 */
function DuesComparisonChart({ data, progress = 1 }) {
  const [hoverIdx, setHoverIdx] = useState(null);

  const maxVal = Math.max(
    ...data.map((d) => Math.max(d.amount || 0, d.pending || 0)),
    1000
  );
  const niceMax = Math.ceil(maxVal / 1000) * 1000;
  const yTicks = [niceMax, Math.round(niceMax * 0.66), Math.round(niceMax * 0.33), 0];

  return (
    <div className="mt-2">
      <div className="relative flex h-44 items-end gap-2 pl-9 pt-3 pb-6">
        {/* Horizontal Dashed Grid + Y Labels */}
        <div className="pointer-events-none absolute inset-x-0 top-3 bottom-6 flex flex-col justify-between pl-9">
          {yTicks.map((tick, idx) => (
            <div key={idx} className="relative flex items-center">
              <span className="absolute -left-9 w-8 text-right text-[10px] font-medium text-slate-400 dark:text-slate-500">
                {formatCompactTick(tick)}
              </span>
              <div
                className={`w-full border-t ${idx === yTicks.length - 1
                  ? "border-slate-200 dark:border-slate-800"
                  : "border-dashed border-slate-200 dark:border-slate-800"
                  }`}
              />
            </div>
          ))}
        </div>

        {/* Grouped Bars */}
        {data.map((d, i) => {
          const collectedPct =
            d.amount > 0 ? Math.max(((d.amount * progress) / niceMax) * 100, progress > 0.05 ? 3 : 0) : 0;
          const pendingPct =
            d.pending > 0 ? Math.max(((d.pending * progress) / niceMax) * 100, progress > 0.05 ? 3 : 0) : 0;
          const isHovered = hoverIdx === i;

          return (
            <div
              key={d.period || d.month}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="group relative z-10 flex h-full flex-1 flex-col items-center justify-end"
            >
              <div className="flex h-full w-full items-end justify-center gap-1 px-0.5">
                <div
                  style={{ height: `${collectedPct}%` }}
                  className="w-3 sm:w-4 rounded-t-[3px] bg-blue-600 transition-colors group-hover:bg-blue-500 dark:bg-blue-500 dark:group-hover:bg-blue-400"
                />
                <div
                  style={{ height: `${pendingPct}%` }}
                  className="w-3 sm:w-4 rounded-t-[3px] bg-rose-500 transition-colors group-hover:bg-rose-400 dark:bg-rose-500 dark:group-hover:bg-rose-400"
                />
              </div>

              <span
                className={`absolute -bottom-6 text-[11px] font-semibold transition-colors ${isHovered
                  ? "text-slate-900 dark:text-white"
                  : "text-slate-500 dark:text-slate-400"
                  }`}
              >
                {d.month}
              </span>

              {isHovered && (
                <div className="pointer-events-none absolute -top-2 left-1/2 z-20 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-xl bg-slate-900 px-3 py-2 text-[11px] text-white shadow-lg ring-1 ring-white/10 dark:bg-slate-800">
                  <p className="mb-0.5 font-bold text-slate-200">{d.month}</p>
                  <p className="flex items-center gap-1.5 font-mono text-sky-300">
                    <span className="h-2 w-2 rounded-full bg-blue-500" />
                    Collected: {formatPKR(d.amount || 0)}
                  </p>
                  <p className="flex items-center gap-1.5 font-mono text-rose-300">
                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                    Pending: {formatPKR(d.pending || 0)}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Persists across sidebar tab switches in the same SPA session; resets on browser reload or user change
const dashboardSessionCache = {
  userId: null,
  hasAnimated: false,
  stats: null,
  vouchers: [],
  summary: null,
};

export default function Dashboard({
  students = [],
  onNavigate,
  onNewAdmission,
  onMarkAttendance,
  onCollectFee,
}) {
  const { user } = useAuth();
  const isPortalRole = user?.role === ROLES.PARENT || user?.role === ROLES.STUDENT;
  const userCacheKey = user?._id || user?.id || user?.email || "default";
  const hasCachedSession =
    dashboardSessionCache.userId === userCacheKey && dashboardSessionCache.hasAnimated;

  const [stats, setStats] = useState(() => (hasCachedSession ? dashboardSessionCache.stats : null));
  const [recentVouchers, setRecentVouchers] = useState(() =>
    hasCachedSession ? dashboardSessionCache.vouchers : []
  );
  const [voucherSummary, setVoucherSummary] = useState(() =>
    hasCachedSession ? dashboardSessionCache.summary : null
  );
  const [isLoading, setIsLoading] = useState(!hasCachedSession);
  const [animProgress, setAnimProgress] = useState(() => (hasCachedSession ? 1 : 0));
  const [voucherFilter, setVoucherFilter] = useState("all");
  const [voucherSearch, setVoucherSearch] = useState("");
  const [challanTarget, setChallanTarget] = useState(null);

  const rafRef = useRef(null);
  const requestIdRef = useRef(0);

  const isAdmin = user?.role === ROLES.SUPER_ADMIN || user?.role === ROLES.ADMIN;
  const isTeacher = user?.role === ROLES.TEACHER;
  const isAccountant = user?.role === ROLES.ACCOUNTANT;
  const canViewFinance = isAdmin || isAccountant;

  // Single-run smooth 0 -> 1 animation using requestAnimationFrame
  const runRiseAnimation = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setAnimProgress(0);
    const duration = 750;
    let startTime = null;

    const step = (now) => {
      if (startTime === null) startTime = now;
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setAnimProgress(eased);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(step);
  };

  // Load Real Dashboard Aggregates & Recent Vouchers (SWR: show cached data immediately, revalidate quietly in background)
  const loadStats = async ({ animate = true, showSpinner = false, isCancelled } = {}) => {
    const reqId = ++requestIdRef.current;
    const hasExisting =
      dashboardSessionCache.userId === userCacheKey && dashboardSessionCache.hasAnimated;
    if (!hasExisting || showSpinner) {
      setIsLoading(true);
    }
    if (animate) {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setAnimProgress(0);
    }

    try {
      const promises = [fetchDashboardStatsAPI()];
      if (canViewFinance) {
        promises.push(fetchVouchersAPI({ limit: 50 }));
      }
      const [statsRes, vouchersRes] = await Promise.allSettled(promises);

      if (isCancelled?.() || reqId !== requestIdRef.current) return;

      const nextStats = statsRes.status === "fulfilled" && statsRes.value?.data ? statsRes.value.data : null;
      const nextVouchers =
        vouchersRes?.status === "fulfilled" && Array.isArray(vouchersRes.value?.data)
          ? vouchersRes.value.data
          : null;
      const nextSummary =
        vouchersRes?.status === "fulfilled" && vouchersRes.value?.summary ? vouchersRes.value.summary : null;

      if (nextStats) setStats(nextStats);
      if (nextVouchers) setRecentVouchers(nextVouchers);
      if (nextSummary) setVoucherSummary(nextSummary);

      dashboardSessionCache.userId = userCacheKey;
      dashboardSessionCache.hasAnimated = true;
      if (nextStats) dashboardSessionCache.stats = nextStats;
      if (nextVouchers) dashboardSessionCache.vouchers = nextVouchers;
      if (nextSummary) dashboardSessionCache.summary = nextSummary;
    } catch (_err) {
      // Graceful fallback
    } finally {
      if (isCancelled?.() || reqId !== requestIdRef.current) return;
      setIsLoading(false);
      if (animate) {
        runRiseAnimation();
      }
    }
  };

  useEffect(() => {
    if (isPortalRole) return;
    let cancelled = false;
    const shouldAnimateInitial =
      !(dashboardSessionCache.userId === userCacheKey && dashboardSessionCache.hasAnimated);

    loadStats({
      animate: shouldAnimateInitial,
      isCancelled: () => cancelled,
    });

    return () => {
      cancelled = true;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [userCacheKey, isPortalRole]);

  if (isPortalRole) {
    return <Portal />;
  }

  const overview = stats?.overview || {};
  const totalStudents = overview.totalStudents !== undefined ? overview.totalStudents : students.length;
  const totalStaff = overview.totalStaff !== undefined ? overview.totalStaff : 18;
  const todayRate = overview.todayAttendanceRate || "0%";

  const rawMonthlyCollected = isAccountant
    ? overview.totalCollected || 0
    : overview.monthlyFeeCollected || 0;
  const rawMonthlyPending = isAccountant
    ? overview.totalPending || 0
    : overview.monthlyFeePending || 0;
  const rawMonthlyBilled = isAccountant
    ? overview.totalBilled || rawMonthlyCollected + rawMonthlyPending
    : overview.monthlyFeeBilled || rawMonthlyCollected + rawMonthlyPending;

  const usingSummaryFallback = rawMonthlyBilled === 0 && recentVouchers.length > 0;
  const fallbackTotals = useMemo(() => {
    if (voucherSummary && (voucherSummary.totalExpected || 0) > 0) {
      return voucherSummary;
    }
    return recentVouchers.reduce(
      (acc, v) => ({
        totalExpected: acc.totalExpected + (v.total || 0),
        totalCollected: acc.totalCollected + (v.paidAmount || 0),
        totalPending: acc.totalPending + (v.balance || 0),
      }),
      { totalExpected: 0, totalCollected: 0, totalPending: 0 }
    );
  }, [voucherSummary, recentVouchers]);

  const monthlyCollected = usingSummaryFallback ? fallbackTotals.totalCollected : rawMonthlyCollected;
  const monthlyPending = usingSummaryFallback ? fallbackTotals.totalPending : rawMonthlyPending;
  const monthlyBilled = usingSummaryFallback ? fallbackTotals.totalExpected : rawMonthlyBilled;
  const collectionPctNum =
    monthlyBilled > 0 ? Math.round((monthlyCollected / monthlyBilled) * 100) : 0;

  // Animated values (rise smoothly from 0 on load / refresh)
  const animCollected = Math.round(monthlyCollected * animProgress);
  const animPending = Math.round(monthlyPending * animProgress);
  const animBilled = Math.round(monthlyBilled * animProgress);
  const animStudents = Math.round(totalStudents * animProgress);
  const animRate = `${Math.round(collectionPctNum * animProgress)}%`;

  // 6-Month Fee Collections & Pending Dues Chart Data
  const monthlyCollections = useMemo(() => {
    if (stats?.monthlyCollections && stats.monthlyCollections.length > 0) {
      return stats.monthlyCollections.map((m) => ({
        ...m,
        amount: m.amount || 0,
        billed: m.billed ?? m.amount ?? 0,
        pending: m.pending ?? 0,
      }));
    }
    return [
      { month: "Jul", amount: 0, pending: 0 },
      { month: "Aug", amount: 0, pending: 0 },
      { month: "Sep", amount: 0, pending: 0 },
      { month: "Oct", amount: 0, pending: 0 },
      { month: "Nov", amount: 0, pending: 0 },
      { month: "Dec", amount: 0, pending: 0 },
    ];
  }, [stats]);

  // Recent Activity Feed
  const recentActivities = useMemo(() => {
    if (stats?.recentActivity && stats.recentActivity.length > 0) {
      return stats.recentActivity;
    }
    if (stats?.recentPayments && stats.recentPayments.length > 0) {
      return stats.recentPayments.map((p) => ({
        id: p._id,
        title: `Payment Received · ${formatPKR(p.amount)}`,
        detail: `${p.studentId?.name || "Student"} (${p.method || "Cash"})`,
        time: p.receivedAt ? new Date(p.receivedAt).toLocaleDateString("en-GB") : "Recently",
        type: "feepayment",
      }));
    }
    return [
      {
        id: "1",
        title: "Fee Payment Collected",
        detail: "Voucher cleared in main register",
        time: "Today",
        type: "feepayment",
      },
      {
        id: "2",
        title: "Section Attendance Recorded",
        detail: "Daily roll-call synced",
        time: "Today",
        type: "attendance",
      },
      {
        id: "3",
        title: "New Admission Registered",
        detail: "Student profile active",
        time: "Recently",
        type: "student",
      },
    ];
  }, [stats]);

  // Filtered vouchers for Payment Statuses table
  const filteredVouchers = useMemo(() => {
    return recentVouchers.filter((v) => {
      if (voucherFilter !== "all" && v.status !== voucherFilter) return false;
      if (voucherSearch.trim()) {
        const q = voucherSearch.trim().toLowerCase();
        const sName = (v.studentId?.name || "").toLowerCase();
        const adm = (v.studentId?.admissionNo || "").toLowerCase();
        const vNo = (v.voucherNo || "").toLowerCase();
        return sName.includes(q) || adm.includes(q) || vNo.includes(q);
      }
      return true;
    });
  }, [recentVouchers, voucherFilter, voucherSearch]);

  const vouchersPagination = usePagination(filteredVouchers, 5);

  const openVoucherChallan = (vch) => {
    if (!vch) return;
    setChallanTarget({
      voucherNo: vch.voucherNo,
      period: vch.period,
      dueDate: vch.dueDate || `${vch.period}-10`,
      issueDate: vch.createdAt ? new Date(vch.createdAt).toISOString().split("T")[0] : `${vch.period}-01`,
      status: vch.status,
      total: vch.total ?? 0,
      paidAmount: vch.paidAmount ?? 0,
      balance: vch.balance ?? 0,
      fine: vch.fine ?? 0,
      discount: vch.discount ?? 0,
      items: vch.items || [],
      studentName: vch.studentId?.name || "Student",
      guardianName: vch.studentId?.guardianIds?.[0]?.name || "Parent / Guardian",
      admissionNo: vch.studentId?.admissionNo || "—",
      rollNo: vch.studentId?.rollNo || "—",
      className: vch.enrollmentId?.classId?.name || "Class",
      sectionName: vch.enrollmentId?.sectionId?.name || "A",
    });
  };

  // Top 4 Cards matching the exact icon palette & clean layout of the reference image
  const topModuleCards = [
    {
      id: "invoices",
      title: "Fee Invoices",
      metric: formatPKR(animCollected),
      sub: `Billed: ${formatPKR(animBilled)}`,
      icon: FileText,
      iconBg: "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/80 dark:bg-emerald-500/20 dark:text-emerald-400 dark:ring-emerald-500/30",
      onClick: () => onNavigate?.("fees"),
    },
    {
      id: "statuses",
      title: "Payment Statuses",
      metric: animRate,
      sub: `Attendance: ${todayRate}`,
      icon: CreditCard,
      iconBg: "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/80 dark:bg-emerald-500/20 dark:text-emerald-400 dark:ring-emerald-500/30",
      onClick: () => onNavigate?.("fees"),
    },
    {
      id: "revenue",
      title: "Revenue & Students",
      metric: String(animStudents),
      sub: `${totalStaff} Active Staff`,
      icon: TrendingUp,
      iconBg: "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/80 dark:bg-emerald-500/20 dark:text-emerald-400 dark:ring-emerald-500/30",
      onClick: () => onNavigate?.("students"),
    },
    {
      id: "dues",
      title: "Dues List",
      metric: formatPKR(animPending),
      sub: isAccountant
        ? `${overview.defaultersCount || 0} overdue defaulters`
        : `${recentVouchers.filter((v) => v.status !== "paid").length} pending vouchers`,
      icon: Wallet,
      iconBg: "bg-rose-50 text-rose-600 ring-1 ring-rose-200/80 dark:bg-rose-500/20 dark:text-rose-400 dark:ring-rose-500/30",
      onClick: () => onNavigate?.("fees"),
    },
  ];

  const quickActions = [
    {
      id: "attendance",
      label: "Mark Attendance",
      icon: CheckSquare,
      desc: "Daily section roll-call",
      color: "from-sky-500 to-sky-600",
      onClick: onMarkAttendance,
    },
    {
      id: "fee",
      label: "Collect Fee",
      icon: DollarSign,
      desc: "Record voucher payment",
      color: "from-emerald-500 to-emerald-600",
      onClick: onCollectFee,
    },
    {
      id: "student",
      label: "Add Student",
      icon: UserPlus,
      desc: "New admission form",
      color: "from-brand-500 to-brand-600",
      onClick: onNewAdmission,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Executive Header Row (Compact & Crisp like Reference) */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Fee Invoices
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {user?.name || "Administrator"} · Live Fee Management &amp; School Overview
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => loadStats({ animate: true })}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          {canViewFinance && (
            <button
              onClick={onCollectFee}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563eb] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1d4ed8] active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Fee Invoice</span>
            </button>
          )}
        </div>
      </div>

      {/* Role-Specific Top 4 Cards Row */}
      {isTeacher ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon={Users}
            label="My Assigned Students"
            value={overview.myStudentsCount || 0}
            delta="Active"
            deltaType="up"
            accent="brand"
            footer="Enrolled in your classes"
          />
          <StatCard
            icon={GraduationCap}
            label="My Sections"
            value={overview.mySectionsCount || 0}
            delta="Assigned"
            deltaType="up"
            accent="emerald"
            footer="Class & Subject teaching"
          />
          <StatCard
            icon={Clock}
            label="Lessons Today"
            value={overview.scheduledLessonsToday || 0}
            delta={overview.todayDay || "TODAY"}
            deltaType="up"
            accent="sky"
            footer="Scheduled in timetable"
          />
          <StatCard
            icon={CalendarCheck}
            label="Attendance Ready"
            value="30 Sec"
            delta="Fast"
            deltaType="up"
            accent="amber"
            footer="One-click section roll-call"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {topModuleCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={card.onClick}
                className="card group flex flex-col justify-between p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-cardhover"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-105 ${card.iconBg}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <p className="truncate text-base font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                    {card.metric}
                  </p>
                </div>
                <div className="mt-2.5 flex items-baseline justify-between gap-2">
                  <p className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {card.title}
                  </p>
                  <p className="truncate text-[10px] text-slate-400 dark:text-slate-500">
                    {card.sub}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Teacher's Schedule Today */}
      {isTeacher && stats?.todaySchedule && (
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Today's Class Schedule</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Your scheduled periods for today</p>
            </div>
            <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              {stats.todaySchedule.length} lessons
            </span>
          </div>

          {stats.todaySchedule.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">No teaching periods scheduled today.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
              {stats.todaySchedule.map((slot) => (
                <div
                  key={slot._id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-800/60"
                >
                  <div className="flex items-center justify-between text-xs font-bold text-indigo-700 dark:text-indigo-400">
                    <span>Period {slot.period}</span>
                    <span>{slot.startTime} - {slot.endTime}</span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-100">
                    {slot.subjectId?.name || "Subject"}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {slot.classId?.name} — Section {slot.sectionId?.name}
                  </p>
                  {slot.room && <p className="mt-0.5 text-[10px] text-slate-400">{slot.room}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Dual Charts Row (Side-by-Side: Revenue Charts + Dues List) */}
      {canViewFinance && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Left Chart: Revenue Charts */}
          <div className="card p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Revenue Charts
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  6-month fee collection trend · in PKR
                </p>
              </div>
              <span className="badge bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800">
                <TrendingUp className="h-3 w-3" /> Real-time
              </span>
            </div>

            <RevenueAreaChart data={monthlyCollections} progress={animProgress} />
          </div>

          {/* Right Chart: Dues List */}
          <div className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Dues List
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Collected vs pending balance by month
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" />
                  Collected
                </span>
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
                  Pending
                </span>
              </div>
            </div>

            <DuesComparisonChart data={monthlyCollections} progress={animProgress} />
          </div>
        </div>
      )}

      {/* Full-Width Payment Statuses Table (Exact Bottom Placement like Reference) */}
      {canViewFinance && (
        <div className="card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Payment Statuses
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Latest fee invoices &amp; status actions
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={voucherSearch}
                  onChange={(e) => setVoucherSearch(e.target.value)}
                  placeholder="Search student or voucher…"
                  className="w-48 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                />
              </div>

              <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-800">
                {["all", "paid", "partial", "unpaid"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setVoucherFilter(st)}
                    className={`rounded-lg px-2.5 py-1 capitalize transition ${voucherFilter === st
                      ? "bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                      }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Student / Voucher</th>
                  <th>Period</th>
                  <th>Total Fee</th>
                  <th>Paid</th>
                  <th>Balance</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredVouchers.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-8 text-center text-xs text-slate-400">
                      {recentVouchers.length === 0
                        ? "No fee vouchers generated yet. Click Fee Invoice or visit Fees to generate."
                        : "No vouchers match this filter."}
                    </td>
                  </tr>
                ) : (
                  vouchersPagination.paginatedItems.map((v) => (
                    <tr key={v._id}>
                      <td>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {v.studentId?.name || "Student"}
                        </p>
                        <p className="font-mono text-[11px] text-slate-400">
                          {v.voucherNo} · {v.enrollmentId?.classId?.name || "Class"}
                        </p>
                      </td>
                      <td className="font-mono text-xs">{v.period}</td>
                      <td className="font-mono text-xs font-semibold">{formatPKR(v.total || 0)}</td>
                      <td className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatPKR(v.paidAmount || 0)}
                      </td>
                      <td className="font-mono text-xs font-semibold text-rose-600 dark:text-rose-400">
                        {formatPKR(v.balance || 0)}
                      </td>
                      <td className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {v.dueDate || "—"}
                      </td>
                      <td>
                        <span
                          className={`badge capitalize ${VOUCHER_STATUS_BADGE[v.status] || VOUCHER_STATUS_BADGE.unpaid
                            }`}
                        >
                          {v.status}
                        </span>
                      </td>
                      <td className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openVoucherChallan(v)}
                            title="Print 3-Copy Challan"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-transparent px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>Challan</span>
                          </button>
                          {v.status !== "paid" && (
                            <button
                              type="button"
                              onClick={onCollectFee}
                              className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-brand-700"
                            >
                              Collect
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={vouchersPagination.currentPage}
            totalPages={vouchersPagination.totalPages}
            totalItems={vouchersPagination.totalItems}
            pageSize={vouchersPagination.pageSize}
            onPageChange={vouchersPagination.setCurrentPage}
            onPageSizeChange={vouchersPagination.setPageSize}
            itemLabel="vouchers"
            pageSizeOptions={[5, 10, 25, 50]}
          />
        </div>
      )}

      {/* Bottom Row: Operational Shortcuts + Recent School Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-slate-100">
            Operational Shortcuts
          </h3>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            {quickActions.map((qa) => {
              const Icon = qa.icon;
              return (
                <button
                  key={qa.id}
                  onClick={qa.onClick}
                  className="card group flex items-center gap-3.5 p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-cardhover"
                >
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${qa.color} text-white shadow-sm`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                      {qa.label}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {qa.desc}
                    </p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-slate-500 dark:text-slate-600 dark:group-hover:text-slate-400" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Recent School Activity Feed */}
        <div className="card flex flex-col justify-between p-4">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-brand-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Recent School Activity
                </h3>
              </div>
              <BarChart3 className="h-4 w-4 text-slate-400" />
            </div>
            <div className="mt-3 space-y-1.5">
              {recentActivities.slice(0, 4).map((a) => {
                const cfg = ACTIVITY_ICON[a.type] || ACTIVITY_ICON.activity;
                const Icon = cfg.icon;
                return (
                  <div
                    key={a.id}
                    className="flex gap-2.5 rounded-xl p-1.5 transition hover:bg-slate-50/80 dark:hover:bg-slate-800/60"
                  >
                    <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${cfg.color}`}>
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1 text-xs">
                      <p className="truncate font-semibold text-slate-800 dark:text-slate-200">{a.title}</p>
                      <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">{a.detail}</p>
                    </div>
                    <span className="shrink-0 text-[10px] text-slate-400 dark:text-slate-500">{a.time}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {onNavigate && (
            <button
              onClick={() => onNavigate("reports")}
              className="mt-3 flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <span>View Detailed Reports</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Direct 3-Copy Fee Challan Print Modal */}
      <FeeChallanModal
        open={!!challanTarget}
        onClose={() => setChallanTarget(null)}
        challan={challanTarget}
      />
    </div>
  );
}
