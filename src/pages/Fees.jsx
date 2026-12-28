import React, { useMemo, useState, useEffect, useRef, useLayoutEffect } from "react";
import {
  Search,
  Printer,
  CreditCard,
  Receipt,
  CheckCircle2,
  Calendar,
  AlertTriangle,
  AlertCircle,
  Plus,
  RefreshCw,
  Loader2,
  Phone,
  RotateCcw,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Download,
  MoreHorizontal,
  ArrowLeftRight,
  Eye,
  Ticket,
  Layers,
} from "lucide-react";
import Modal from "../components/Modal";
import CustomSelect from "../components/CustomSelect";
import Pagination, { usePagination } from "../components/Pagination";
import { useToast } from "../components/Toast";
import { apiFetch } from "../lib/api-client";
import {
  fetchVouchersAPI,
  generateVouchersAPI,
  getVoucherByIdAPI,
  recordPaymentAPI,
  reversePaymentAPI,
  fetchDefaultersAPI,
  fetchFeeStructuresAPI,
} from "../lib/fees-api";
import { useAuth } from "../lib/auth-context";
import { ROLES } from "../lib/permissions";
import FeeChallanModal from "../components/FeeChallanModal";
import { getCachedData, setCachedData, invalidateCachePrefix } from "../lib/data-cache";

const MONTH_NAMES_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const MONTH_NAMES_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function getKarachiDateParts() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    period: `${map.year}-${map.month}`,
    today: `${map.year}-${map.month}-${map.day}`,
  };
}

function formatPeriodFull(period) {
  if (!period || period === "All") return "All Months";
  const [y, m] = period.split("-");
  const idx = Number(m) - 1;
  if (!y || isNaN(idx) || idx < 0 || idx > 11) return period;
  return `${MONTH_NAMES_FULL[idx]} ${y}`;
}

function formatPeriodShort(period) {
  if (!period || period === "All") return "All Periods";
  const [y, m] = period.split("-");
  const idx = Number(m) - 1;
  if (!y || isNaN(idx) || idx < 0 || idx > 11) return period;
  return `${MONTH_NAMES_SHORT[idx]} ${y}`;
}

function formatDisplayDate(dateStr) {
  if (!dateStr) return "—";
  const clean = String(dateStr).slice(0, 10);
  const [y, m, d] = clean.split("-");
  const idx = Number(m) - 1;
  if (!y || isNaN(idx) || idx < 0 || idx > 11 || !d) return dateStr;
  return `${MONTH_NAMES_SHORT[idx]} ${Number(d)}, ${y}`;
}

function buildPeriodOptions(currentYear, currentMonth, selectedPeriod) {
  const opts = [{ value: "All", label: "All Months" }];
  const seen = new Set(["All"]);

  // Current month first, followed by prior 14 months and next 3 months
  const offsets = [];
  for (let i = 0; i <= 14; i++) offsets.push(-i);
  for (let i = 1; i <= 3; i++) offsets.push(i);

  const items = offsets.map((offset) => {
    const d = new Date(currentYear, currentMonth - 1 + offset, 1);
    const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return val;
  });

  if (selectedPeriod && !seen.has(selectedPeriod) && !items.includes(selectedPeriod)) {
    items.unshift(selectedPeriod);
  }

  // Sort newest first after currentPeriod so chronological browsing feels intuitive
  const uniqueSorted = [...new Set(items)].sort((a, b) => b.localeCompare(a));
  for (const val of uniqueSorted) {
    if (!seen.has(val)) {
      seen.add(val);
      opts.push({ value: val, label: formatPeriodFull(val) });
    }
  }
  return opts;
}

function getEffectiveVoucherStatus(vch, todayStr) {
  if (!vch) return "unpaid";
  if (vch.status === "cancelled") return "cancelled";
  if (vch.status === "paid" || (Number(vch.balance) <= 0 && Number(vch.total) > 0)) {
    return "paid";
  }
  if (vch.status === "partial") return "partial";
  if (Number(vch.balance) > 0 && vch.dueDate && String(vch.dueDate).slice(0, 10) < todayStr) {
    return "overdue";
  }
  return "unpaid";
}

const STATUS_PILL_STYLES = {
  paid: {
    label: "Paid",
    badge: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800",
    dot: "bg-emerald-500",
  },
  overdue: {
    label: "Overdue",
    badge: "bg-rose-50 text-rose-700 ring-1 ring-rose-200/80 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800",
    dot: "bg-rose-500",
  },
  partial: {
    label: "Partial",
    badge: "bg-amber-50 text-amber-700 ring-1 ring-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800",
    dot: "bg-amber-500",
  },
  unpaid: {
    label: "Unpaid",
    badge: "bg-orange-50 text-orange-700 ring-1 ring-orange-200/80 dark:bg-orange-950/60 dark:text-orange-300 dark:ring-orange-800",
    dot: "bg-orange-500",
  },
  cancelled: {
    label: "Cancelled",
    badge: "bg-slate-100 text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
    dot: "bg-slate-400",
  },
};

function buildPageNumbers(currentPage, totalPages) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  if (currentPage > 3) pages.push("...");
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  for (let p = start; p <= end; p++) pages.push(p);
  if (currentPage < totalPages - 2) pages.push("...");
  pages.push(totalPages);
  return pages;
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function Fees({ students = [], openCollect, onCloseCollect }) {
  const { push } = useToast();
  const { user } = useAuth();
  const canManage =
    user?.role === ROLES.SUPER_ADMIN ||
    user?.role === ROLES.ADMIN ||
    user?.role === ROLES.ACCOUNTANT;

  const { year: karachiYear, month: karachiMonth, period: currentPeriod, today: todayStr } =
    useMemo(() => getKarachiDateParts(), []);

  // View Mode: "vouchers" | "defaulters" | "structures"
  const [activeTab, setActiveTab] = useState("vouchers");

  // Filters & Pagination
  const [search, setSearch] = useState("");
  const [periodFilter, setPeriodFilter] = useState(currentPeriod);
  const [statusFilter, setStatusFilter] = useState("All");
  const [subTab, setSubTab] = useState("all"); // "all" | "paid" | "unpaid" | "overdue"
  const [classFilter, setClassFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Vouchers List State (SWR initialized by period so filter/tab switching is instant & race-free)
  const vouchersCacheKey = `fees:vouchers:base:${periodFilter}`;
  const cachedVouchers = getCachedData(vouchersCacheKey);
  const [vouchers, setVouchers] = useState(() => cachedVouchers || []);
  const [isLoading, setIsLoading] = useState(() => cachedVouchers === undefined);
  const latestRequestRef = useRef(0);

  // Classes from Academic API
  const [classesList, setClassesList] = useState(() => getCachedData("fees:classes") || []);

  // Selection, Bulk Actions & Row Menu State
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkMenuOpen, setBulkMenuOpen] = useState(false);
  const [openRowMenuId, setOpenRowMenuId] = useState(null);
  const bulkMenuRef = useRef(null);
  const subTabsContainerRef = useRef(null);
  const subTabRefs = useRef({});
  const [subTabLine, setSubTabLine] = useState({ left: 0, width: 0, ready: false });

  // Modals
  const [collectModalOpen, setCollectModalOpen] = useState(false);
  const [generateModalOpen, setGenerateModalOpen] = useState(false);
  const [receiptTarget, setReceiptTarget] = useState(null);
  const [voucherDetailsTarget, setVoucherDetailsTarget] = useState(null);
  const [challanTarget, setChallanTarget] = useState(null);
  const [reversalTarget, setReversalTarget] = useState(null);
  const [reversalReason, setReversalReason] = useState("");

  // Collect Payment Form State
  const [selectedVoucherForPayment, setSelectedVoucherForPayment] = useState(null);
  const [paymentForm, setPaymentForm] = useState({
    amount: "",
    method: "cash",
    reference: "",
    notes: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Generate Vouchers Form State
  const [generateForm, setGenerateForm] = useState({
    period: currentPeriod,
    classId: "All",
    dueDate: "",
  });

  // Defaulters & Structures State (SWR)
  const [defaulters, setDefaulters] = useState(() => getCachedData("fees:defaulters") || []);
  const [defaultersLoading, setDefaultersLoading] = useState(
    () => getCachedData("fees:defaulters") === undefined
  );
  const defaultersPagination = usePagination(defaulters, 10);
  const [structures, setStructures] = useState(() => getCachedData("fees:structures") || []);
  const [structuresLoading, setStructuresLoading] = useState(
    () => getCachedData("fees:structures") === undefined
  );

  // Close open popovers on outside click / Escape
  useEffect(() => {
    const handleOutside = (e) => {
      if (bulkMenuRef.current && !bulkMenuRef.current.contains(e.target)) {
        setBulkMenuOpen(false);
      }
      if (!e.target.closest("[data-row-menu]")) {
        setOpenRowMenuId(null);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") {
        setBulkMenuOpen(false);
        setOpenRowMenuId(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, []);

  // Load Academic Classes
  useEffect(() => {
    async function loadMeta() {
      try {
        const res = await apiFetch("/api/v1/academic/classes");
        if (res?.data) {
          setCachedData("fees:classes", res.data);
          setClassesList(res.data);
        }
      } catch (_e) {
        // Silent cache fallback
      }
    }
    loadMeta();
  }, []);

  // Sync external collect fee trigger
  useEffect(() => {
    if (openCollect) {
      handleOpenCollect(null);
    }
  }, [openCollect]);

  // Build fallback list only if period has 0 live vouchers and students exist
  const buildFallbackVouchers = (periodVal) => {
    const targetPeriod = periodVal === "All" ? currentPeriod : periodVal;
    return (students || []).map((s, idx) => {
      const total = s.feeAmount || 4500;
      const isPaid = s.feeStatus === "Paid";
      const isPartial = !isPaid && idx % 6 === 3;
      const paidAmount = isPaid ? total : isPartial ? Math.round(total * 0.45) : 0;
      const balance = Math.max(0, total - paidAmount);
      const status = isPaid ? "paid" : isPartial ? "partial" : "unpaid";

      return {
        _id: `vch_fallback_${s._id || s.id || idx}`,
        isFallback: true,
        voucherNo: `VCH-${targetPeriod}-${String(s.rollNo || idx + 101).padStart(4, "0")}`,
        studentId: {
          _id: `stu_${s._id || s.id || idx}`,
          name: s.name,
          admissionNo: s.admissionNo || `ADM-2026-${String(s.rollNo || idx + 101)}`,
          rollNo: s.rollNo,
          guardianIds: [{ name: s.parentName || "Guardian" }],
        },
        enrollmentId: {
          classId: { _id: s.classId || s.class, name: s.class || "Grade 10" },
          sectionId: { name: s.section || "A" },
        },
        period: targetPeriod,
        dueDate: `${targetPeriod}-15`,
        total,
        paidAmount,
        balance,
        status,
        items: [
          { name: "Monthly Tuition Fee", amount: Math.max(0, total - 500) },
          { name: "Science & Computer Lab", amount: 300 },
          { name: "Exam & Utility Charges", amount: 200 },
        ],
        fine: s.feeStatus === "Overdue" ? 500 : 0,
        discount: 0,
      };
    });
  };

  // Load Vouchers from API for the active period (paginated seamlessly)
  const loadVouchers = async ({ showSpinner = false } = {}) => {
    const reqId = ++latestRequestRef.current;
    const cached = getCachedData(vouchersCacheKey);
    if (cached !== undefined && !showSpinner) {
      setVouchers(cached);
      setIsLoading(false);
    } else if (cached === undefined || showSpinner) {
      setIsLoading(true);
    }

    try {
      const firstPage = await fetchVouchersAPI({
        period: periodFilter !== "All" ? periodFilter : undefined,
        page: 1,
        limit: 100,
      });
      if (reqId !== latestRequestRef.current) return;

      let allRows = Array.isArray(firstPage?.data) ? [...firstPage.data] : [];
      const total = firstPage?.meta?.total || allRows.length;
      const totalPages = Math.ceil(total / 100);

      if (totalPages > 1) {
        const rest = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, i) =>
            fetchVouchersAPI({
              period: periodFilter !== "All" ? periodFilter : undefined,
              page: i + 2,
              limit: 100,
            })
          )
        );
        if (reqId !== latestRequestRef.current) return;
        for (const pageRes of rest) {
          if (Array.isArray(pageRes?.data)) {
            allRows = allRows.concat(pageRes.data);
          }
        }
      }

      if (allRows.length > 0) {
        setCachedData(vouchersCacheKey, allRows);
        setVouchers(allRows);
      } else if (students && students.length > 0 && periodFilter === currentPeriod) {
        const fallback = buildFallbackVouchers(periodFilter);
        setCachedData(vouchersCacheKey, fallback);
        setVouchers(fallback);
      } else {
        setCachedData(vouchersCacheKey, []);
        setVouchers([]);
      }
    } catch (_err) {
      if (reqId !== latestRequestRef.current) return;
      if (cached === undefined) {
        if (students && students.length > 0) {
          setVouchers(buildFallbackVouchers(periodFilter));
        } else {
          setVouchers([]);
        }
      } else {
        push("Showing cached fee vouchers — could not refresh right now.", "warning");
      }
    } finally {
      if (reqId === latestRequestRef.current) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    if (activeTab === "vouchers") {
      loadVouchers();
    }
  }, [periodFilter, activeTab]);

  // Reset pagination & selections on filter changes
  useEffect(() => {
    setCurrentPage(1);
    setSelectedIds([]);
  }, [periodFilter, statusFilter, subTab, classFilter, search, pageSize]);

  // Load Defaulters
  const loadDefaulters = async () => {
    const cached = getCachedData("fees:defaulters");
    if (cached !== undefined) {
      setDefaulters(cached);
      setDefaultersLoading(false);
    } else {
      setDefaultersLoading(true);
    }
    try {
      const res = await fetchDefaultersAPI();
      const next = res?.data || [];
      setCachedData("fees:defaulters", next);
      setDefaulters(next);
    } catch (_e) {
      if (cached === undefined) setDefaulters([]);
    } finally {
      setDefaultersLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "defaulters") {
      loadDefaulters();
    }
  }, [activeTab]);

  // Load Fee Structures
  const loadStructures = async () => {
    const cached = getCachedData("fees:structures");
    if (cached !== undefined) {
      setStructures(cached);
      setStructuresLoading(false);
    } else {
      setStructuresLoading(true);
    }
    try {
      const res = await fetchFeeStructuresAPI();
      const next = res?.data || [];
      setCachedData("fees:structures", next);
      setStructures(next);
    } catch (_e) {
      if (cached === undefined) setStructures([]);
    } finally {
      setStructuresLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "structures") {
      loadStructures();
    }
  }, [activeTab]);

  // Vouchers scoped by class & search (used for accurate KPI summary & sub-tab counts)
  const scopedVouchers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vouchers.filter((vch) => {
      const vClassId = vch.enrollmentId?.classId?._id || "";
      const vClassName = vch.enrollmentId?.classId?.name || "";
      const selectedClassObj = classesList.find((c) => c._id === classFilter);

      const matchClass =
        classFilter === "All" ||
        vClassId === classFilter ||
        (selectedClassObj && vClassName === selectedClassObj.name);

      if (!matchClass) return false;
      if (!q) return true;

      const sName = (vch.studentId?.name || "").toLowerCase();
      const sAdm = (vch.studentId?.admissionNo || "").toLowerCase();
      const sVoucher = (vch.voucherNo || "").toLowerCase();
      const sClass = `${vClassName} ${vch.enrollmentId?.sectionId?.name || ""}`.toLowerCase();
      return (
        sName.includes(q) ||
        sAdm.includes(q) ||
        sVoucher.includes(q) ||
        sClass.includes(q)
      );
    });
  }, [vouchers, classFilter, classesList, search]);

  // Compute sub-tab counts & KPI metrics from scoped vouchers
  const metrics = useMemo(() => {
    let totalInvoiced = 0;
    let totalCollected = 0;
    let totalPending = 0;
    let overdueBalance = 0;
    let pendingCount = 0;
    let paidCount = 0;
    let unpaidCount = 0;
    let overdueCount = 0;
    let partialCount = 0;
    let cancelledCount = 0;
    let earliestDueDate = "";

    for (const vch of scopedVouchers) {
      const total = Number(vch.total || 0);
      const paid = Number(vch.paidAmount || 0);
      const balance = Number(vch.balance ?? Math.max(0, total - paid));
      const effStatus = getEffectiveVoucherStatus(vch, todayStr);

      if (effStatus !== "cancelled") {
        totalInvoiced += total;
        totalCollected += paid;
        totalPending += balance;
      }

      if (balance > 0 && effStatus !== "cancelled") {
        pendingCount += 1;
        if (vch.dueDate && (!earliestDueDate || vch.dueDate < earliestDueDate)) {
          earliestDueDate = vch.dueDate;
        }
      }

      if (effStatus === "paid") paidCount += 1;
      else if (effStatus === "overdue") {
        overdueCount += 1;
        overdueBalance += balance;
      } else if (effStatus === "partial") {
        partialCount += 1;
        unpaidCount += 1;
      } else if (effStatus === "unpaid") {
        unpaidCount += 1;
      } else if (effStatus === "cancelled") {
        cancelledCount += 1;
      }
    }

    const rate = totalInvoiced > 0 ? (totalCollected / totalInvoiced) * 100 : 0;

    return {
      totalInvoiced,
      totalCollected,
      totalPending,
      overdueBalance,
      pendingCount,
      paidCount,
      unpaidCount,
      overdueCount,
      partialCount,
      cancelledCount,
      allCount: scopedVouchers.length,
      collectionRateExact: rate.toFixed(1),
      collectionRateRounded: Math.min(100, Math.round(rate)),
      earliestDueDate: earliestDueDate || (periodFilter !== "All" ? `${periodFilter}-15` : ""),
    };
  }, [scopedVouchers, todayStr, periodFilter]);

  // Apply Status dropdown + Sub-Tab filters to scoped vouchers
  const filteredVouchers = useMemo(() => {
    return scopedVouchers.filter((vch) => {
      const effStatus = getEffectiveVoucherStatus(vch, todayStr);

      if (subTab === "paid" && effStatus !== "paid") return false;
      if (subTab === "unpaid" && effStatus !== "unpaid" && effStatus !== "partial") return false;
      if (subTab === "overdue" && effStatus !== "overdue") return false;

      if (statusFilter !== "All") {
        if (statusFilter === "overdue") return effStatus === "overdue";
        if (statusFilter === "unpaid") return vch.status === "unpaid";
        return effStatus === statusFilter || vch.status === statusFilter;
      }
      return true;
    });
  }, [scopedVouchers, subTab, statusFilter, todayStr]);

  // Paginate filtered vouchers cleanly
  const totalPages = Math.max(1, Math.ceil(filteredVouchers.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedVouchers = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredVouchers.slice(start, start + pageSize);
  }, [filteredVouchers, safePage, pageSize]);

  const startIdx = filteredVouchers.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(filteredVouchers.length, safePage * pageSize);

  // Smooth sliding underline for status sub-tabs
  useLayoutEffect(() => {
    if (activeTab !== "vouchers") return;
    const updateLine = () => {
      const el = subTabRefs.current[subTab];
      if (!el) return;
      setSubTabLine({ left: el.offsetLeft, width: el.offsetWidth, ready: true });
    };
    updateLine();
    const container = subTabsContainerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateLine);
    ro.observe(container);
    return () => ro.disconnect();
  }, [subTab, activeTab, metrics.allCount, metrics.paidCount, metrics.unpaidCount, metrics.overdueCount]);

  // Dropdown Options
  const periodOptions = useMemo(
    () => buildPeriodOptions(karachiYear, karachiMonth, periodFilter),
    [karachiYear, karachiMonth, periodFilter]
  );

  const statusOptions = useMemo(
    () => [
      { value: "All", label: "All Statuses", count: metrics.allCount },
      { value: "paid", label: "Paid", dotClass: "bg-emerald-500", count: metrics.paidCount },
      { value: "partial", label: "Partial", dotClass: "bg-amber-500", count: metrics.partialCount },
      { value: "unpaid", label: "Unpaid", dotClass: "bg-orange-500", count: metrics.unpaidCount },
      { value: "overdue", label: "Overdue", dotClass: "bg-rose-500", count: metrics.overdueCount },
      { value: "cancelled", label: "Cancelled", dotClass: "bg-slate-400", count: metrics.cancelledCount },
    ],
    [metrics]
  );

  const classOptions = useMemo(
    () => [
      { value: "All", label: "All Classes" },
      ...classesList.map((c) => ({ value: c._id, label: c.name })),
    ],
    [classesList]
  );

  const viewModeOptions = useMemo(
    () => [
      { value: "vouchers", label: "Fee Vouchers", icon: Ticket },
      { value: "defaulters", label: "Overdue Defaulters", icon: AlertTriangle },
      { value: "structures", label: "Fee Structures", icon: Layers },
    ],
    []
  );

  const pageSizeOptions = useMemo(
    () => [
      { value: 10, label: "10 per page" },
      { value: 25, label: "25 per page" },
      { value: 50, label: "50 per page" },
      { value: 100, label: "100 per page" },
    ],
    []
  );

  // Sync Status dropdown & sub-tabs intuitively
  const handleStatusDropdownChange = (val) => {
    setStatusFilter(val);
    if (val === "All" || val === "paid" || val === "overdue") {
      setSubTab(val === "All" ? "all" : val);
    } else if (val === "unpaid" || val === "partial") {
      setSubTab("unpaid");
    } else {
      setSubTab("all");
    }
  };

  const handleSubTabClick = (key) => {
    setSubTab(key);
    setStatusFilter("All");
  };

  // Checkboxes selection helpers
  const allOnPageSelected =
    paginatedVouchers.length > 0 &&
    paginatedVouchers.every((v) => selectedIds.includes(v._id));

  const toggleSelectAllPage = () => {
    if (allOnPageSelected) {
      const pageSet = new Set(paginatedVouchers.map((v) => v._id));
      setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
    } else {
      const next = new Set(selectedIds);
      paginatedVouchers.forEach((v) => next.add(v._id));
      setSelectedIds([...next]);
    }
  };

  const toggleSelectRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Export CSV
  const handleExportCSV = (rows = filteredVouchers, filenamePrefix = "fee-vouchers") => {
    if (!rows || rows.length === 0) {
      push("No fee vouchers available to export.", "warning");
      return;
    }
    const headers = [
      "Voucher #",
      "Student Name",
      "Admission #",
      "Class",
      "Section",
      "Billing Period",
      "Total (PKR)",
      "Paid (PKR)",
      "Balance (PKR)",
      "Due Date",
      "Status",
    ];
    const lines = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((v) =>
        [
          v.voucherNo,
          v.studentId?.name || "Student",
          v.studentId?.admissionNo || "",
          v.enrollmentId?.classId?.name || "",
          v.enrollmentId?.sectionId?.name || "",
          v.period || periodFilter,
          v.total ?? 0,
          v.paidAmount ?? 0,
          v.balance ?? 0,
          v.dueDate || "",
          getEffectiveVoucherStatus(v, todayStr),
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filenamePrefix}-${periodFilter}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    push(`Exported ${rows.length} voucher ${rows.length === 1 ? "record" : "records"} to CSV.`, "success");
  };

  // Print 3-Copy Fee Challan Handler
  const handlePrintChallan = (vch) => {
    if (!vch) return;
    const studentName = vch.studentId?.name || vch.studentName || "Student";
    const admissionNo = vch.studentId?.admissionNo || vch.admissionNo || "ADM-2026-001";
    const rollNo = vch.studentId?.rollNo || vch.rollNo || "";
    const className = vch.enrollmentId?.classId?.name || vch.className || "Class";
    const sectionName = vch.enrollmentId?.sectionId?.name || vch.sectionName || "A";
    const guardianName =
      vch.studentId?.guardianIds?.[0]?.name ||
      vch.guardianName ||
      vch.parentName ||
      "Parent / Guardian";

    setChallanTarget({
      voucherNo:
        vch.voucherNo ||
        `VCH-${vch.period || currentPeriod}-${String(vch._id || "").slice(-4) || "001"}`,
      period: vch.period || currentPeriod,
      dueDate: vch.dueDate || `${vch.period || currentPeriod}-15`,
      issueDate: vch.createdAt
        ? new Date(vch.createdAt).toISOString().split("T")[0]
        : `${vch.period || currentPeriod}-01`,
      status: vch.status || (vch.balance === 0 ? "paid" : "unpaid"),
      total: vch.total ?? 4500,
      paidAmount: vch.paidAmount ?? 0,
      balance: vch.balance ?? (vch.total || 4500),
      items:
        vch.items && vch.items.length > 0
          ? vch.items
          : [
              { name: "Monthly Tuition Fee", amount: (vch.total || 4500) - 500 },
              { name: "Exam & Utility Charges", amount: 300 },
              { name: "Computer & Lab Fund", amount: 200 },
            ],
      studentName,
      guardianName,
      admissionNo,
      rollNo,
      className,
      sectionName,
      fine: vch.fine || 0,
      discount: vch.discount || 0,
      lateFee: 500,
      paidAt: vch.payments?.[0]?.paidAt
        ? new Date(vch.payments[0].paidAt).toLocaleDateString()
        : undefined,
      paymentMethod: vch.payments?.[0]?.method,
    });
  };

  // Handle Open Collect Modal
  const handleOpenCollect = (voucher = null) => {
    if (voucher) {
      setSelectedVoucherForPayment(voucher);
      setPaymentForm({
        amount: voucher.balance,
        method: "cash",
        reference: "",
        notes: "",
      });
    } else {
      setSelectedVoucherForPayment(null);
      setPaymentForm({
        amount: "",
        method: "cash",
        reference: "",
        notes: "",
      });
    }
    setCollectModalOpen(true);
  };

  // Submit Collect Payment
  const handleSubmitPayment = async (e) => {
    e.preventDefault();
    if (!selectedVoucherForPayment) {
      push("Select a student voucher to collect payment.", "warning");
      return;
    }

    if (selectedVoucherForPayment.isFallback || String(selectedVoucherForPayment._id).startsWith("vch_fallback_")) {
      push("Generate monthly fee vouchers first to record live payments on the ledger.", "warning");
      return;
    }

    const amt = Number(paymentForm.amount);
    if (!amt || amt <= 0) {
      push("Enter a valid payment amount.", "warning");
      return;
    }
    if (amt > selectedVoucherForPayment.balance) {
      push(`Amount exceeds balance of PKR ${selectedVoucherForPayment.balance}`, "warning");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await recordPaymentAPI(selectedVoucherForPayment._id, {
        amount: amt,
        method: paymentForm.method,
        reference: paymentForm.reference,
        notes: paymentForm.notes,
      });

      push(`Payment of PKR ${amt.toLocaleString()} recorded!`, "success");
      setCollectModalOpen(false);

      const paymentData = res?.data?.payment;
      setReceiptTarget({
        receiptNo: paymentData?.receiptNo || "REC-" + Date.now().toString().slice(-4),
        date: new Date().toLocaleDateString("en-PK", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        studentName: selectedVoucherForPayment.studentId?.name,
        admissionNo: selectedVoucherForPayment.studentId?.admissionNo,
        rollNo: selectedVoucherForPayment.studentId?.rollNo,
        className: selectedVoucherForPayment.enrollmentId?.classId?.name || "Class",
        sectionName: selectedVoucherForPayment.enrollmentId?.sectionId?.name || "A",
        amount: amt,
        method: paymentForm.method,
        remainingBalance: Math.max(0, selectedVoucherForPayment.balance - amt),
        period: selectedVoucherForPayment.period,
      });

      invalidateCachePrefix("fees:");
      await loadVouchers({ showSpinner: false });
    } catch (err) {
      push(err.message || "Failed to record payment.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Generate Monthly Vouchers
  const handleGenerateVouchers = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await generateVouchersAPI({
        period: generateForm.period,
        classId: generateForm.classId !== "All" ? generateForm.classId : undefined,
        dueDate: generateForm.dueDate || undefined,
      });

      const data = res?.data;
      push(
        `Generated ${data?.generatedCount || 0} vouchers (Skipped ${data?.skippedCount || 0} existing).`,
        "success"
      );
      setGenerateModalOpen(false);
      invalidateCachePrefix("fees:");
      if (periodFilter !== generateForm.period) {
        setPeriodFilter(generateForm.period);
      } else {
        await loadVouchers({ showSpinner: false });
      }
    } catch (err) {
      push(err.message || "Failed to generate vouchers.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // View Voucher Details
  const handleViewVoucher = async (vch) => {
    if (vch.isFallback || String(vch._id).startsWith("vch_fallback_")) {
      setVoucherDetailsTarget(vch);
      return;
    }
    try {
      const res = await getVoucherByIdAPI(vch._id);
      if (res?.data) {
        setVoucherDetailsTarget(res.data);
      } else {
        setVoucherDetailsTarget(vch);
      }
    } catch (_e) {
      setVoucherDetailsTarget(vch);
    }
  };

  // Submit Reversal
  const handleConfirmReversal = async () => {
    if (!reversalTarget || !reversalReason.trim()) {
      push("Please provide a reason for the reversal.", "warning");
      return;
    }

    setIsSubmitting(true);
    try {
      await reversePaymentAPI(reversalTarget._id, { reason: reversalReason });
      push(`Payment receipt ${reversalTarget.receiptNo} reversed.`, "success");
      setReversalTarget(null);
      setReversalReason("");
      setVoucherDetailsTarget(null);
      invalidateCachePrefix("fees:");
      await loadVouchers({ showSpinner: false });
    } catch (err) {
      push(err.message || "Failed to reverse payment.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab("vouchers")}
          className="font-medium text-slate-400 transition hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
        >
          Fees
        </button>
        <span className="text-slate-300 dark:text-slate-600">/</span>
        <span className="font-semibold text-slate-600 dark:text-slate-300">
          {activeTab === "defaulters"
            ? "Overdue Defaulters"
            : activeTab === "structures"
            ? "Fee Structures"
            : "Fee Management & Billing"}
        </span>
      </nav>

      {/* Top Header Row */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Fee Management & Billing
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Student fee vouchers, payment collection, receipts, and revenue tracking
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 xl:flex-nowrap">
          <button
            type="button"
            onClick={() =>
              setActiveTab((prev) => (prev === "defaulters" ? "vouchers" : "defaulters"))
            }
            className={`btn-secondary py-2 px-3 text-xs whitespace-nowrap ${
              activeTab === "defaulters"
                ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                : ""
            }`}
          >
            <AlertTriangle
              className={`h-3.5 w-3.5 ${
                activeTab === "defaulters" ? "text-rose-600" : "text-slate-500 dark:text-slate-400"
              }`}
            />
            <span>Overdue Defaulters</span>
          </button>

          <CustomSelect
            value={activeTab}
            onChange={setActiveTab}
            options={viewModeOptions}
            icon={Ticket}
            size="sm"
            align="right"
            ariaLabel="Switch fee view"
            className="w-auto min-w-[148px] shrink-0"
            buttonClassName="py-2 px-3 text-xs whitespace-nowrap"
          />

          {canManage && (
            <>
              <button
                type="button"
                onClick={() => setGenerateModalOpen(true)}
                className="btn-secondary py-2 px-3 text-xs whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Generate Vouchers</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenCollect(null)}
                className="btn-primary py-2 px-3.5 text-xs whitespace-nowrap"
              >
                <CreditCard className="h-3.5 w-3.5" />
                <span>Collect Payment</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Three Clean White Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Card 1: TOTAL INVOICED */}
        <div className="card flex flex-col justify-between p-5">
          <div>
            <div className="flex items-start justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400">
                Total Invoiced
              </p>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100 dark:bg-brand-950/60 dark:text-brand-400 dark:ring-brand-800/60">
                <Receipt className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-1.5 text-2xl sm:text-[26px] font-black tracking-tight text-slate-900 dark:text-white tabular-nums">
              PKR {metrics.totalInvoiced.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Billing period: {formatPeriodShort(periodFilter)} · {metrics.allCount}{" "}
              {metrics.allCount === 1 ? "voucher" : "vouchers"}
            </p>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <svg
              viewBox="0 0 64 20"
              className="h-5 w-16 text-brand-500 dark:text-brand-400"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M2 16 L16 11 L26 13 L42 6 L52 8 L62 3"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800">
              {metrics.paidCount} paid · {metrics.pendingCount} open
            </span>
          </div>
        </div>

        {/* Card 2: TOTAL COLLECTED */}
        <div className="card flex flex-col justify-between p-5">
          <div>
            <div className="flex items-start justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400">
                Total Collected
              </p>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70 dark:bg-emerald-950/60 dark:text-emerald-400 dark:ring-emerald-800/60">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-1.5 text-2xl sm:text-[26px] font-black tracking-tight text-emerald-600 dark:text-emerald-400 tabular-nums">
              PKR {metrics.totalCollected.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {metrics.collectionRateExact}% collection rate
            </p>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500 ease-out"
                style={{ width: `${metrics.collectionRateRounded}%` }}
              />
            </div>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {metrics.collectionRateRounded}%
            </span>
          </div>
        </div>

        {/* Card 3: OUTSTANDING DUES */}
        <div className="card flex flex-col justify-between p-5">
          <div>
            <div className="flex items-start justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400">
                Outstanding Dues
              </p>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-rose-200/70 dark:bg-rose-950/60 dark:text-rose-400 dark:ring-rose-800/60">
                <AlertCircle className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-1.5 text-2xl sm:text-[26px] font-black tracking-tight text-rose-600 dark:text-rose-400 tabular-nums">
              PKR {metrics.totalPending.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {metrics.pendingCount} {metrics.pendingCount === 1 ? "student" : "students"} pending
              payment
            </p>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
              PKR {metrics.overdueBalance.toLocaleString()} overdue
            </span>
            <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600 ring-1 ring-rose-200/70 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800">
              {metrics.earliestDueDate
                ? `Due ${formatDisplayDate(metrics.earliestDueDate)}`
                : "Current Cycle"}
            </span>
          </div>
        </div>
      </div>

      {/* ================= TAB 1: VOUCHERS LIST ================= */}
      {activeTab === "vouchers" && (
        <div className="space-y-4">
          {/* Combined Search, Filters & Underline Sub-Tab Card */}
          <div className="card overflow-visible">
            {/* Row 1: Search + Filters + CSV / Reload */}
            <div className="flex flex-col gap-2.5 p-3.5 sm:px-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search student, voucher #, admission #…"
                    className="input py-2 pl-9 text-xs"
                  />
                </div>

                <CustomSelect
                  value={periodFilter}
                  onChange={setPeriodFilter}
                  options={periodOptions}
                  icon={Calendar}
                  size="sm"
                  ariaLabel="Billing period"
                  className="w-auto min-w-[164px]"
                  buttonClassName="py-2 px-3 text-xs whitespace-nowrap"
                />

                <CustomSelect
                  value={statusFilter}
                  onChange={handleStatusDropdownChange}
                  options={statusOptions}
                  size="sm"
                  ariaLabel="Filter by status"
                  className="w-36"
                  buttonClassName="py-2 px-3 text-xs"
                />

                <CustomSelect
                  value={classFilter}
                  onChange={setClassFilter}
                  options={classOptions}
                  size="sm"
                  ariaLabel="Filter by class"
                  className="w-36"
                  buttonClassName="py-2 px-3 text-xs"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleExportCSV(filteredVouchers, "fee-vouchers")}
                  className="btn-secondary py-2 px-3 text-xs whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                  <span>Export CSV</span>
                </button>

                <button
                  type="button"
                  onClick={() => loadVouchers({ showSpinner: true })}
                  className="btn-secondary p-2"
                  title="Refresh Vouchers"
                  aria-label="Refresh vouchers"
                >
                  <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>

            {/* Row 2: Underline Status Tabs */}
            <div
              ref={subTabsContainerRef}
              className="relative flex items-center gap-6 overflow-x-auto border-t border-slate-100 px-4 dark:border-slate-800"
            >
              {[
                { key: "all", label: `All Vouchers (${metrics.allCount})` },
                { key: "paid", label: `Paid (${metrics.paidCount})` },
                { key: "unpaid", label: `Unpaid (${metrics.unpaidCount})` },
                { key: "overdue", label: `Overdue (${metrics.overdueCount})` },
              ].map((tab) => {
                const isActive = subTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    ref={(el) => {
                      subTabRefs.current[tab.key] = el;
                    }}
                    onClick={() => handleSubTabClick(tab.key)}
                    className={`relative whitespace-nowrap py-3 text-xs sm:text-sm font-medium transition-colors ${
                      isActive
                        ? "font-semibold text-slate-900 dark:text-white"
                        : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}

              {/* Smooth Horizontal Sliding Underline */}
              <div
                aria-hidden="true"
                style={{
                  transform: `translate3d(${subTabLine.left}px, 0, 0)`,
                  width: `${subTabLine.width}px`,
                  opacity: subTabLine.ready ? 1 : 0,
                }}
                className="pointer-events-none absolute bottom-0 left-0 h-0.5 rounded-full bg-brand-600 transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-brand-400"
              />
            </div>
          </div>

          {/* Student Fee Vouchers Table Card */}
          <div className="card overflow-visible">
            {/* Table Card Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                Student Fee Vouchers
              </h2>

              <div className="flex items-center gap-3">
                {/* Bulk Actions Popover */}
                <div className="relative" ref={bulkMenuRef}>
                  <button
                    type="button"
                    onClick={() => setBulkMenuOpen((prev) => !prev)}
                    className="btn-secondary py-1.5 px-3 text-xs"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                    <span>
                      Bulk Actions{selectedIds.length > 0 ? ` (${selectedIds.length})` : ""}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                        bulkMenuOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {bulkMenuOpen && (
                    <div className="absolute right-0 top-full z-40 mt-2 w-52 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl animate-modal-in dark:border-slate-700 dark:bg-slate-900">
                      <button
                        type="button"
                        onClick={() => {
                          setBulkMenuOpen(false);
                          if (selectedIds.length === 0) {
                            push("Select at least one voucher row first.", "warning");
                            return;
                          }
                          const firstSelected = filteredVouchers.find((v) =>
                            selectedIds.includes(v._id)
                          );
                          if (firstSelected) handlePrintChallan(firstSelected);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Printer className="h-3.5 w-3.5 text-slate-500" />
                        <span>Print Selected Challan</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setBulkMenuOpen(false);
                          const selectedRows =
                            selectedIds.length > 0
                              ? filteredVouchers.filter((v) => selectedIds.includes(v._id))
                              : filteredVouchers;
                          handleExportCSV(selectedRows, "selected-fee-vouchers");
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Download className="h-3.5 w-3.5 text-slate-500" />
                        <span>
                          {selectedIds.length > 0
                            ? `Export Selected (${selectedIds.length})`
                            : "Export Filtered CSV"}
                        </span>
                      </button>

                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                      <button
                        type="button"
                        onClick={() => {
                          toggleSelectAllPage();
                          setBulkMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <span>
                          {allOnPageSelected ? "Deselect Current Page" : "Select Current Page"}
                        </span>
                      </button>

                      {selectedIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedIds([]);
                            setBulkMenuOpen(false);
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                        >
                          <span>Clear Selection</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                  Showing {startIdx}–{endIdx} of {filteredVouchers.length}
                </span>
              </div>
            </div>

            {/* Table Body / Empty / Loading */}
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-20">
                <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
                <p className="mt-3 text-sm text-slate-500">Loading fee vouchers…</p>
              </div>
            ) : filteredVouchers.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
                  <Receipt className="h-7 w-7" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-slate-800 dark:text-slate-200">
                  No fee vouchers found
                </h3>
                <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                  Try clearing filters, switching billing month, or generating new monthly vouchers.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  {(statusFilter !== "All" || subTab !== "all" || classFilter !== "All" || search) && (
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter("All");
                        setSubTab("all");
                        setClassFilter("All");
                        setSearch("");
                      }}
                      className="btn-secondary text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset Filters
                    </button>
                  )}
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => setGenerateModalOpen(true)}
                      className="btn-primary text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Generate Vouchers
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="w-full min-w-full text-left text-xs">
                  <thead className="bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:bg-slate-900/60 dark:text-slate-400">
                    <tr>
                      <th className="w-9 px-3 py-3">
                        <input
                          type="checkbox"
                          checked={allOnPageSelected}
                          onChange={toggleSelectAllPage}
                          aria-label="Select all vouchers on page"
                          className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 dark:border-slate-600"
                        />
                      </th>
                      <th className="whitespace-nowrap px-2.5 py-3">Voucher #</th>
                      <th className="whitespace-nowrap px-2.5 py-3">Student</th>
                      <th className="whitespace-nowrap px-2.5 py-3">Class / Sec</th>
                      <th className="whitespace-nowrap px-2.5 py-3 text-right">Total</th>
                      <th className="whitespace-nowrap px-2.5 py-3 text-right">Paid</th>
                      <th className="whitespace-nowrap px-2.5 py-3 text-right">Balance</th>
                      <th className="whitespace-nowrap px-2.5 py-3">Due Date</th>
                      <th className="whitespace-nowrap px-2.5 py-3">Status</th>
                      <th className="whitespace-nowrap px-3 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {paginatedVouchers.map((vch, rowIdx) => {
                      const studentName = vch.studentId?.name || "Student";
                      const initials = studentName
                        .split(" ")
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase();
                      const className = vch.enrollmentId?.classId?.name || "Class";
                      const sectionName = vch.enrollmentId?.sectionId?.name || "A";
                      const effStatus = getEffectiveVoucherStatus(vch, todayStr);
                      const pillCfg = STATUS_PILL_STYLES[effStatus] || STATUS_PILL_STYLES.unpaid;
                      const isChecked = selectedIds.includes(vch._id);
                      const openMenuUp = rowIdx >= paginatedVouchers.length - 2 && rowIdx > 0;

                      return (
                        <tr
                          key={vch._id}
                          onClick={() => handleViewVoucher(vch)}
                          className={`cursor-pointer transition-colors ${
                            isChecked
                              ? "bg-brand-50/40 dark:bg-brand-950/20"
                              : "hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                          }`}
                        >
                          <td
                            className="px-3 py-3"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleSelectRow(vch._id)}
                              aria-label={`Select voucher ${vch.voucherNo}`}
                              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 dark:border-slate-600"
                            />
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {vch.voucherNo}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200/80 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                {initials}
                              </div>
                              <div>
                                <p className="text-[13px] font-semibold leading-tight text-slate-900 dark:text-white">
                                  {studentName}
                                </p>
                                <p className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                                  {vch.studentId?.admissionNo ||
                                    `Roll ${vch.studentId?.rollNo || "—"}`}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                            {className} · {sectionName}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3 text-right font-mono text-xs font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                            PKR {Number(vch.total || 0).toLocaleString()}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3 text-right font-mono text-xs font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                            PKR {Number(vch.paidAmount || 0).toLocaleString()}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3 text-right font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                            PKR {Number(vch.balance || 0).toLocaleString()}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3 text-xs text-slate-600 dark:text-slate-300">
                            {formatDisplayDate(vch.dueDate)}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-3">
                            <span className={`badge ${pillCfg.badge}`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${pillCfg.dot}`} />
                              {pillCfg.label}
                            </span>
                          </td>
                          <td
                            className="whitespace-nowrap px-3 py-3 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {canManage && Number(vch.balance) > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenCollect(vch)}
                                  className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-700 active:scale-95"
                                >
                                  Collect
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleViewVoucher(vch)}
                                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                                >
                                  View Receipt
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handlePrintChallan(vch)}
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                                title="Print 3-Copy Bank Challan"
                                aria-label="Print challan"
                              >
                                <Printer className="h-3.5 w-3.5" />
                              </button>

                              <div className="relative" data-row-menu>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenRowMenuId((prev) =>
                                      prev === vch._id ? null : vch._id
                                    )
                                  }
                                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                                  aria-label="More voucher actions"
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </button>

                                {openRowMenuId === vch._id && (
                                  <div
                                    className={`absolute right-0 z-40 w-48 rounded-xl border border-slate-200/90 bg-white p-1.5 text-left shadow-xl animate-modal-in dark:border-slate-700 dark:bg-slate-900 ${
                                      openMenuUp ? "bottom-full mb-1 origin-bottom-right" : "top-full mt-1 origin-top-right"
                                    }`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenRowMenuId(null);
                                        handleViewVoucher(vch);
                                      }}
                                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                                    >
                                      <Eye className="h-3.5 w-3.5 text-slate-400" />
                                      <span>View Details &amp; Receipts</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenRowMenuId(null);
                                        handlePrintChallan(vch);
                                      }}
                                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                                    >
                                      <Printer className="h-3.5 w-3.5 text-slate-400" />
                                      <span>Print 3-Copy Challan</span>
                                    </button>
                                    {canManage && Number(vch.balance) > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenRowMenuId(null);
                                          handleOpenCollect(vch);
                                        }}
                                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-950/40"
                                      >
                                        <CreditCard className="h-3.5 w-3.5" />
                                        <span>Collect Payment</span>
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Footer */}
            {filteredVouchers.length > 0 && (
              <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    Page <strong className="text-slate-700 dark:text-slate-200">{safePage}</strong> of{" "}
                    <strong className="text-slate-700 dark:text-slate-200">{totalPages}</strong>
                  </span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>Previous</span>
                    </button>

                    {buildPageNumbers(safePage, totalPages).map((item, idx) =>
                      item === "..." ? (
                        <span key={`dots-${idx}`} className="px-1.5 text-slate-400">
                          …
                        </span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setCurrentPage(item)}
                          className={`min-w-[28px] rounded-lg px-2 py-1 text-xs font-semibold transition ${
                            item === safePage
                              ? "border border-slate-200 bg-white text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                              : "text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                          }`}
                        >
                          {item}
                        </button>
                      )
                    )}

                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <span>Next</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <CustomSelect
                  value={pageSize}
                  onChange={setPageSize}
                  options={pageSizeOptions}
                  size="xs"
                  align="right"
                  ariaLabel="Rows per page"
                  className="w-32"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 2: DEFAULTERS LIST ================= */}
      {activeTab === "defaulters" && (
        <div className="space-y-4">
          <div className="card p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100">
                  Overdue Defaulters Report
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Students with unpaid balances past the monthly due date
                </p>
              </div>
              <button
                type="button"
                onClick={loadDefaulters}
                className="btn-secondary text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${defaultersLoading ? "animate-spin" : ""}`} />
                Refresh Report
              </button>
            </div>
          </div>

          {defaultersLoading ? (
            <div className="flex flex-col items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
              <p className="mt-3 text-sm text-slate-500">Scanning overdue dues…</p>
            </div>
          ) : defaulters.length === 0 ? (
            <div className="card flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-800 dark:text-slate-200">
                No overdue fee defaulters
              </h3>
              <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                All students are up to date with their tuition payments.
              </p>
            </div>
          ) : (
            <div className="card overflow-hidden">
              <div className="table-wrap">
                <table className="table">
                  <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Student</th>
                      <th className="px-5 py-3.5">Class</th>
                      <th className="px-5 py-3.5">Guardian Contact</th>
                      <th className="px-5 py-3.5 text-center">Due Date</th>
                      <th className="px-5 py-3.5 text-center">Days Overdue</th>
                      <th className="px-5 py-3.5 text-right">Overdue Balance</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {defaultersPagination.paginatedItems.map((d, i) => (
                      <tr key={i} className="hover:bg-slate-50/60">
                        <td className="px-5 py-4">
                          <p className="font-bold text-slate-900">{d.studentName}</p>
                          <p className="text-xs font-mono text-slate-400">
                            {d.admissionNo} · {d.voucherNo}
                          </p>
                        </td>
                        <td className="px-5 py-4 text-xs font-semibold text-slate-700">
                          {d.className} - {d.sectionName}
                        </td>
                        <td className="px-5 py-4">
                          <p className="text-xs font-semibold text-slate-800">
                            {d.guardianName || "Parent"}
                          </p>
                          <p className="flex items-center gap-1 text-xs text-slate-500">
                            <Phone className="h-3 w-3 text-slate-400" />
                            <span>{d.guardianPhone || "—"}</span>
                          </p>
                        </td>
                        <td className="px-5 py-4 text-center text-xs text-slate-500">
                          {formatDisplayDate(d.dueDate)}
                        </td>
                        <td className="px-5 py-4 text-center">
                          <span className="badge bg-rose-50 text-rose-700 ring-1 ring-rose-200 font-bold">
                            {d.daysOverdue} days late
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right font-mono text-sm font-bold text-rose-700">
                          PKR {d.balance.toLocaleString()}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handlePrintChallan({
                                  voucherNo: d.voucherNo,
                                  total: d.total,
                                  paidAmount: d.paidAmount,
                                  balance: d.balance,
                                  studentName: d.studentName,
                                  admissionNo: d.admissionNo,
                                  className: d.className,
                                  sectionName: d.sectionName,
                                  guardianName: d.guardianName,
                                  period: d.period,
                                  dueDate: d.dueDate,
                                  status: "unpaid",
                                })
                              }
                              className="btn-ghost p-1.5 text-brand-600 hover:bg-brand-50 hover:text-brand-700"
                              title="Print Overdue Fee Challan"
                            >
                              <Printer className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleOpenCollect({
                                  _id: d.voucherId,
                                  voucherNo: d.voucherNo,
                                  total: d.total,
                                  paidAmount: d.paidAmount,
                                  balance: d.balance,
                                  studentId: { name: d.studentName, admissionNo: d.admissionNo },
                                  enrollmentId: {
                                    classId: { name: d.className },
                                    sectionId: { name: d.sectionName },
                                  },
                                  period: d.period,
                                })
                              }
                              className="btn-primary py-1 px-3 text-xs"
                            >
                              Collect Dues
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                currentPage={defaultersPagination.currentPage}
                totalPages={defaultersPagination.totalPages}
                totalItems={defaultersPagination.totalItems}
                pageSize={defaultersPagination.pageSize}
                onPageChange={defaultersPagination.setCurrentPage}
                onPageSizeChange={defaultersPagination.setPageSize}
                itemLabel="defaulters"
              />
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: FEE STRUCTURES ================= */}
      {activeTab === "structures" && (
        <div className="space-y-4">
          <div className="card p-4 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100">
                Class Fee Structures
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configured monthly tuition and academic charge templates per grade
              </p>
            </div>
            <button type="button" onClick={loadStructures} className="btn-secondary text-xs">
              <RefreshCw className={`h-3.5 w-3.5 ${structuresLoading ? "animate-spin" : ""}`} />
              Refresh Structures
            </button>
          </div>

          {structuresLoading ? (
            <div className="flex flex-col items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
              <p className="mt-3 text-sm text-slate-500">Loading fee structures…</p>
            </div>
          ) : structures.length === 0 ? (
            <div className="card flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
                <Layers className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-800 dark:text-slate-200">
                Default class structures active
              </h3>
              <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                Classes without a custom fee template automatically use each student&apos;s monthly tuition rate when generating vouchers.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {structures.map((st) => {
                const totalFee = (st.items || []).reduce((acc, i) => acc + Number(i.amount || 0), 0);
                return (
                  <div key={st._id} className="card p-5">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                      <h4 className="font-bold text-slate-900 dark:text-white">
                        {st.classId?.name || "Class"}
                      </h4>
                      <span className="font-mono text-sm font-bold text-brand-600 dark:text-brand-400">
                        PKR {totalFee.toLocaleString()} / mo
                      </span>
                    </div>
                    <div className="mt-3 space-y-2 text-xs">
                      {(st.items || []).map((item, idx) => (
                        <div key={idx} className="flex justify-between text-slate-600 dark:text-slate-300">
                          <span>{item.name}</span>
                          <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                            PKR {Number(item.amount || 0).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= MODAL: COLLECT FEE PAYMENT ================= */}
      <Modal
        open={collectModalOpen}
        onClose={() => {
          setCollectModalOpen(false);
          onCloseCollect?.();
        }}
        title="Collect Fee Payment"
        subtitle={
          selectedVoucherForPayment
            ? `Voucher ${selectedVoucherForPayment.voucherNo} for ${selectedVoucherForPayment.studentId?.name}`
            : "Record cash, bank transfer, or online payment"
        }
        size="md"
      >
        <form onSubmit={handleSubmitPayment} className="space-y-4">
          {!selectedVoucherForPayment ? (
            <div>
              <label className="label">Select Student Voucher *</label>
              <CustomSelect
                value={selectedVoucherForPayment?._id || ""}
                onChange={(val) => {
                  const v = vouchers.find((vch) => vch._id === val);
                  setSelectedVoucherForPayment(v || null);
                  if (v) {
                    setPaymentForm((prev) => ({ ...prev, amount: v.balance }));
                  }
                }}
                options={[
                  { value: "", label: "-- Choose Voucher --", disabled: true },
                  ...vouchers
                    .filter((v) => Number(v.balance) > 0)
                    .map((v) => ({
                      value: v._id,
                      label: `${v.studentId?.name || "Student"} (${v.voucherNo}) · PKR ${Number(
                        v.balance
                      ).toLocaleString()}`,
                    })),
                ]}
                placeholder="-- Choose Voucher --"
                ariaLabel="Select student voucher"
                className="w-full"
              />
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 dark:text-white">
                    {selectedVoucherForPayment.studentId?.name}
                  </h4>
                  <p className="text-xs text-slate-500 font-mono">
                    {selectedVoucherForPayment.voucherNo} · Period{" "}
                    {selectedVoucherForPayment.period}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-400 font-semibold uppercase">
                    Outstanding
                  </p>
                  <p className="text-lg font-black text-rose-700 dark:text-rose-400">
                    PKR {Number(selectedVoucherForPayment.balance).toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Amount to Collect (PKR) *</label>
              <input
                required
                type="number"
                min="1"
                max={selectedVoucherForPayment?.balance || 999999}
                value={paymentForm.amount}
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, amount: e.target.value })
                }
                placeholder="e.g. 5000"
                className="input font-mono font-bold"
              />
              {selectedVoucherForPayment && (
                <span className="text-[11px] text-slate-500">
                  Max: PKR {Number(selectedVoucherForPayment.balance).toLocaleString()}
                </span>
              )}
            </div>

            <div>
              <label className="label">Payment Method *</label>
              <CustomSelect
                value={paymentForm.method}
                onChange={(val) =>
                  setPaymentForm({ ...paymentForm, method: val })
                }
                options={[
                  { value: "cash", label: "Cash" },
                  { value: "bank_transfer", label: "Bank Transfer" },
                  { value: "cheque", label: "Cheque" },
                  { value: "online", label: "Online Payment" },
                ]}
                ariaLabel="Select payment method"
                className="w-full"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="label">Bank Reference / Slip ID</label>
              <input
                value={paymentForm.reference}
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, reference: e.target.value })
                }
                placeholder="e.g. HBL-1294829 or Cash Slip #22"
                className="input"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="label">Cashier Notes</label>
              <input
                value={paymentForm.notes}
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, notes: e.target.value })
                }
                placeholder="Optional notes or remarks…"
                className="input"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setCollectModalOpen(false);
                onCloseCollect?.();
              }}
              className="btn-secondary"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={isSubmitting || !selectedVoucherForPayment}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Recording…</span>
                </>
              ) : (
                <span>Confirm &amp; Print Receipt</span>
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* ================= MODAL: PRINTABLE RECEIPT ================= */}
      <Modal
        open={!!receiptTarget}
        onClose={() => setReceiptTarget(null)}
        title="Official Fee Payment Receipt"
        subtitle={`Receipt ${receiptTarget?.receiptNo}`}
        size="md"
      >
        {receiptTarget && (
          <div className="space-y-5">
            <div
              className="print-area pure-white-paper rounded-2xl border border-slate-200 bg-white p-6 shadow-sm font-sans"
              id="printable-receipt"
            >
              <div className="border-b border-slate-200 pb-4 text-center">
                <h2 className="text-xl font-black text-slate-900 tracking-tight">
                  SWAT IDEAL ACADEMY
                </h2>
                <p className="text-xs text-slate-500 uppercase tracking-widest mt-0.5">
                  Official Fee Collection Receipt
                </p>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-600 font-mono">
                  <span>
                    Receipt #: <strong>{receiptTarget.receiptNo}</strong>
                  </span>
                  <span>
                    Date: <strong>{receiptTarget.date}</strong>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 py-4 text-xs border-b border-slate-100">
                <div>
                  <span className="text-slate-400">Student Name:</span>
                  <p className="font-bold text-slate-900 text-sm">
                    {receiptTarget.studentName}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Admission / Roll #:</span>
                  <p className="font-bold text-slate-900">
                    {receiptTarget.admissionNo} (Roll: {receiptTarget.rollNo || "—"})
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Class &amp; Section:</span>
                  <p className="font-semibold text-slate-800">
                    {receiptTarget.className} - {receiptTarget.sectionName}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Billing Period:</span>
                  <p className="font-semibold text-slate-800">
                    {receiptTarget.period}
                  </p>
                </div>
              </div>

              <div className="py-4 space-y-2 border-b border-slate-100 text-xs">
                <div className="flex justify-between font-semibold text-slate-700">
                  <span>Payment Method:</span>
                  <span className="capitalize">
                    {receiptTarget.method?.replace("_", " ")}
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm font-black text-emerald-700 pt-1">
                  <span>Amount Paid:</span>
                  <span className="font-mono text-base">
                    PKR {receiptTarget.amount.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-slate-500 font-semibold pt-1">
                  <span>Remaining Outstanding Balance:</span>
                  <span className="font-mono text-rose-600 font-bold">
                    PKR {receiptTarget.remainingBalance.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="mt-8 flex items-end justify-between text-[11px] text-slate-400 pt-4">
                <div className="text-center">
                  <div className="w-24 border-b border-slate-300 mb-1" />
                  <span>Student / Guardian</span>
                </div>
                <div className="text-center">
                  <div className="w-24 border-b border-slate-300 mb-1" />
                  <span>Accounts Officer Stamp</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setReceiptTarget(null)}
                className="btn-secondary"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  handlePrintChallan({
                    voucherNo:
                      receiptTarget.voucherNo ||
                      `VCH-${receiptTarget.period || currentPeriod}`,
                    period: receiptTarget.period,
                    status: receiptTarget.remainingBalance === 0 ? "paid" : "partial",
                    total: receiptTarget.amount + receiptTarget.remainingBalance,
                    paidAmount: receiptTarget.amount,
                    balance: receiptTarget.remainingBalance,
                    studentName: receiptTarget.studentName,
                    admissionNo: receiptTarget.admissionNo,
                    rollNo: receiptTarget.rollNo,
                    className: receiptTarget.className,
                    sectionName: receiptTarget.sectionName,
                    payments: [
                      {
                        receiptNo: receiptTarget.receiptNo,
                        amount: receiptTarget.amount,
                        method: receiptTarget.method,
                        paidAt: receiptTarget.date,
                      },
                    ],
                  });
                  setReceiptTarget(null);
                }}
                className="btn-secondary text-brand-600 border-brand-200 hover:bg-brand-50 flex items-center gap-1.5"
              >
                <Printer className="h-4 w-4" />
                <span>Print 3-Copy Challan</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-primary"
              >
                <Printer className="h-4 w-4" />
                <span>Print Receipt</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* ================= MODAL: GENERATE VOUCHERS ================= */}
      <Modal
        open={generateModalOpen}
        onClose={() => setGenerateModalOpen(false)}
        title="Generate Monthly Fee Vouchers"
        subtitle="Idempotent batch voucher creation for active students"
        size="md"
      >
        <form onSubmit={handleGenerateVouchers} className="space-y-4">
          <div>
            <label className="label">Billing Month (Period) *</label>
            <input
              required
              type="month"
              value={generateForm.period}
              onChange={(e) =>
                setGenerateForm({ ...generateForm, period: e.target.value })
              }
              className="input font-semibold"
            />
          </div>

          <div>
            <label className="label">Target Class</label>
            <CustomSelect
              value={generateForm.classId}
              onChange={(val) =>
                setGenerateForm({ ...generateForm, classId: val })
              }
              options={[
                { value: "All", label: "All Classes & Grades" },
                ...classesList.map((c) => ({ value: c._id, label: c.name })),
              ]}
              ariaLabel="Select target class"
              className="w-full"
            />
          </div>

          <div>
            <label className="label">Due Date (Optional)</label>
            <input
              type="date"
              value={generateForm.dueDate}
              onChange={(e) =>
                setGenerateForm({ ...generateForm, dueDate: e.target.value })
              }
              className="input"
            />
            <span className="text-[11px] text-slate-400">
              Leave blank to automatically use the 10th of the month.
            </span>
          </div>

          <div className="rounded-xl bg-blue-50 p-3 text-xs text-blue-700 ring-1 ring-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:ring-blue-800">
            <strong>Idempotent Safe:</strong> If a voucher already exists for any
            student for this month, it will not be duplicated.
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setGenerateModalOpen(false)}
              className="btn-secondary"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Generating…</span>
                </>
              ) : (
                <span>Generate Vouchers</span>
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* ================= MODAL: VOUCHER DETAILS & PAYMENT HISTORY ================= */}
      <Modal
        open={!!voucherDetailsTarget}
        onClose={() => setVoucherDetailsTarget(null)}
        title="Voucher Details & Receipts"
        subtitle={`Voucher ${voucherDetailsTarget?.voucherNo}`}
        size="lg"
      >
        {voucherDetailsTarget && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-slate-50 p-4 border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 dark:bg-slate-800 dark:border-slate-700">
              <div>
                <h4 className="font-bold text-slate-900 text-base dark:text-white">
                  {voucherDetailsTarget.studentId?.name}
                </h4>
                <p className="text-xs text-slate-500 font-mono">
                  {voucherDetailsTarget.studentId?.admissionNo} ·{" "}
                  {voucherDetailsTarget.enrollmentId?.classId?.name} -{" "}
                  {voucherDetailsTarget.enrollmentId?.sectionId?.name}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-[10px] text-slate-400 uppercase font-bold">
                    Total: PKR {voucherDetailsTarget.total?.toLocaleString()}
                  </p>
                  <p className="text-xs font-semibold text-emerald-600">
                    Paid: PKR {voucherDetailsTarget.paidAmount?.toLocaleString()}
                  </p>
                  <p className="text-sm font-black text-rose-600">
                    Balance: PKR {voucherDetailsTarget.balance?.toLocaleString()}
                  </p>
                </div>
                {(() => {
                  const eff = getEffectiveVoucherStatus(voucherDetailsTarget, todayStr);
                  const cfg = STATUS_PILL_STYLES[eff] || STATUS_PILL_STYLES.unpaid;
                  return (
                    <span className={`badge ${cfg.badge}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
                      {cfg.label}
                    </span>
                  );
                })()}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Fee Items Breakdown
              </p>
              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs dark:border-slate-700 dark:divide-slate-800">
                {(voucherDetailsTarget.items || []).map((item, i) => (
                  <div key={i} className="flex justify-between p-3">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {item.name}
                    </span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      PKR {item.amount.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Payment History (Receipts)
              </p>
              {!voucherDetailsTarget.payments ||
              voucherDetailsTarget.payments.length === 0 ? (
                <div className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-400 dark:bg-slate-800">
                  No payments recorded yet for this voucher.
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 overflow-hidden text-xs dark:border-slate-700">
                  <table className="table">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-3 py-2">Receipt #</th>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Method</th>
                        <th className="px-3 py-2 text-right">Amount</th>
                        <th className="px-3 py-2 text-center">Status</th>
                        {canManage && <th className="px-3 py-2 text-right">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {voucherDetailsTarget.payments.map((p) => (
                        <tr key={p._id}>
                          <td className="px-3 py-2.5 font-mono font-bold text-slate-700">
                            {p.receiptNo}
                          </td>
                          <td className="px-3 py-2.5 text-slate-500">
                            {new Date(p.receivedAt).toLocaleDateString()}
                          </td>
                          <td className="px-3 py-2.5 capitalize">
                            {p.method?.replace("_", " ")}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-600">
                            PKR {p.amount.toLocaleString()}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <span
                              className={`badge ${
                                p.status === "posted"
                                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                                  : "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                          {canManage && (
                            <td className="px-3 py-2.5 text-right">
                              {p.status === "posted" && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReversalTarget(p);
                                    setReversalReason("");
                                  }}
                                  className="btn-ghost p-1 text-rose-500 hover:text-rose-700"
                                  title="Reverse payment"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setVoucherDetailsTarget(null)}
                className="btn-secondary"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handlePrintChallan(voucherDetailsTarget)}
                className="btn-secondary text-brand-600 border-brand-200 hover:bg-brand-50 flex items-center gap-1.5"
              >
                <Printer className="h-4 w-4" />
                <span>Print 3-Copy Challan</span>
              </button>
              {canManage && Number(voucherDetailsTarget.balance) > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    handleOpenCollect(voucherDetailsTarget);
                    setVoucherDetailsTarget(null);
                  }}
                  className="btn-primary"
                >
                  Collect Payment
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* ================= MODAL: CONFIRM REVERSAL ================= */}
      <Modal
        open={!!reversalTarget}
        onClose={() => setReversalTarget(null)}
        title="Reverse Payment Receipt"
        subtitle={`Receipt ${reversalTarget?.receiptNo}`}
        size="sm"
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 ring-1 ring-rose-200 flex items-start gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            <span>
              This will reverse{" "}
              <strong>PKR {reversalTarget?.amount?.toLocaleString()}</strong> and
              restore the outstanding balance on the fee voucher. An audit log
              entry will be created.
            </span>
          </div>

          <div>
            <label className="label">Reason for Reversal *</label>
            <input
              required
              value={reversalReason}
              onChange={(e) => setReversalReason(e.target.value)}
              placeholder="e.g. Cheque bounced, wrong amount entered"
              className="input text-xs"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setReversalTarget(null)}
              className="btn-secondary text-xs"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmReversal}
              className="btn bg-rose-600 text-white hover:bg-rose-700 text-xs"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Reversing…" : "Confirm Reversal"}
            </button>
          </div>
        </div>
      </Modal>

      {/* ================= MODAL: 3-COPY FEE CHALLAN ================= */}
      <FeeChallanModal
        open={!!challanTarget}
        onClose={() => setChallanTarget(null)}
        challan={challanTarget}
      />
    </div>
  );
}
