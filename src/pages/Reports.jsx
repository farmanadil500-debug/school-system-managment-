import React, { useState, useEffect, useMemo, useRef, useLayoutEffect } from "react";
import {
  BarChart3,
  CalendarCheck,
  Wallet,
  GraduationCap,
  Download,
  Filter,
  Search,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  RefreshCw,
  Loader2,
  Award,
} from "lucide-react";
import { SectionHeader, EmptyState } from "../components/ui";
import CustomSelect from "../components/CustomSelect";
import Pagination, { usePagination } from "../components/Pagination";
import { useToast } from "../components/Toast";
import { useAuth } from "../lib/auth-context";
import { ROLES } from "../lib/permissions";
import { apiFetch } from "../lib/api-client";
import { formatPKR } from "../data/mock";
import {
  fetchAttendanceReportAPI,
  downloadAttendanceReportCSV,
  fetchFeeReportAPI,
  downloadFeeReportCSV,
  fetchExamReportAPI,
  downloadExamReportCSV,
} from "../lib/reports-api";
import { getCachedData, setCachedData } from "../lib/data-cache";

export default function Reports() {
  const { push } = useToast();
  const { user } = useAuth();

  const isAdmin = user?.role === ROLES.SUPER_ADMIN || user?.role === ROLES.ADMIN;
  const isTeacher = user?.role === ROLES.TEACHER;
  const isAccountant = user?.role === ROLES.ACCOUNTANT;

  // Active Tab: "attendance" | "fees" | "exams"
  const defaultTab = isAccountant ? "fees" : "attendance";
  const [activeTab, setActiveTab] = useState(defaultTab);
  const tabsContainerRef = useRef(null);
  const tabRefs = useRef({});
  const [pillStyle, setPillStyle] = useState({ left: 0, width: 0, ready: false });

  const reportTabs = useMemo(() => {
    const items = [];
    if (!isAccountant) {
      items.push({ id: "attendance", label: "Attendance", icon: CalendarCheck });
    }
    if (!isTeacher) {
      items.push({ id: "fees", label: "Revenue & Fees", icon: Wallet });
    }
    if (!isAccountant) {
      items.push({ id: "exams", label: "Exams & Results", icon: GraduationCap });
    }
    return items;
  }, [isAccountant, isTeacher]);

  useLayoutEffect(() => {
    const updatePill = () => {
      const container = tabsContainerRef.current;
      const el = tabRefs.current[activeTab];
      if (!container || !el) {
        setPillStyle((prev) => ({ ...prev, ready: false }));
        return;
      }
      setPillStyle({
        left: el.offsetLeft,
        width: el.offsetWidth,
        ready: true,
      });
    };

    updatePill();

    const activeEl = tabRefs.current[activeTab];
    if (activeEl && typeof activeEl.scrollIntoView === "function") {
      activeEl.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }

    const container = tabsContainerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updatePill);
    ro.observe(container);
    return () => ro.disconnect();
  }, [activeTab, reportTabs.length]);

  // Metadata (SWR)
  const cachedRptMeta = getCachedData("reports:meta");
  const [classesList, setClassesList] = useState(() => cachedRptMeta?.classes || []);
  const [sectionsList, setSectionsList] = useState(() => cachedRptMeta?.sections || []);
  const [examsList, setExamsList] = useState(() => cachedRptMeta?.exams || []);

  // Attendance Report State
  const [attClassId, setAttClassId] = useState("All");
  const [attSectionId, setAttSectionId] = useState("All");
  const [attStartDate, setAttStartDate] = useState("");
  const [attEndDate, setAttEndDate] = useState("");
  const attReportKey = `reports:att:${attClassId}:${attSectionId}:${attStartDate}:${attEndDate}`;
  const [attendanceReport, setAttendanceReport] = useState(() => getCachedData(attReportKey) || null);
  const [isLoadingAttendance, setIsLoadingAttendance] = useState(false);

  // Fee Report State
  const [feeClassId, setFeeClassId] = useState("All");
  const [feePeriod, setFeePeriod] = useState(
    new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit" }).format(new Date())
  );
  const [feeStatus, setFeeStatus] = useState("All");
  const feeReportKey = `reports:fee:${feeClassId}:${feePeriod}:${feeStatus}`;
  const [feeReport, setFeeReport] = useState(() => getCachedData(feeReportKey) || null);
  const [isLoadingFee, setIsLoadingFee] = useState(false);

  // Exam Report State
  const [examId, setExamId] = useState(() => cachedRptMeta?.exams?.[0]?._id || "");
  const [examSectionId, setExamSectionId] = useState("All");
  const examReportKey = `reports:exam:${examId}:${examSectionId}`;
  const [examReport, setExamReport] = useState(
    () => (examId ? getCachedData(examReportKey) : null) || null
  );
  const [isLoadingExam, setIsLoadingExam] = useState(false);

  // Pagination for all 3 report tables
  const attPagination = usePagination(attendanceReport?.records || [], 10);
  const feePagination = usePagination(feeReport?.records || [], 10);
  const examPagination = usePagination(examReport?.records || [], 10);

  // 1. Load Reference Metadata
  useEffect(() => {
    async function loadMetadata() {
      try {
        const [classesRes, sectionsRes, examsRes] = await Promise.allSettled([
          apiFetch("/api/v1/academic/classes"),
          apiFetch("/api/v1/academic/sections"),
          apiFetch("/api/v1/exams"),
        ]);

        const nextClasses = classesRes.status === "fulfilled" ? classesRes.value?.data || [] : [];
        const nextSections = sectionsRes.status === "fulfilled" ? sectionsRes.value?.data || [] : [];
        const nextExams = examsRes.status === "fulfilled" ? examsRes.value?.data || [] : [];
        setCachedData("reports:meta", {
          classes: nextClasses,
          sections: nextSections,
          exams: nextExams,
        });

        if (classesRes.status === "fulfilled" && classesRes.value?.data) {
          setClassesList(classesRes.value.data);
        }
        if (sectionsRes.status === "fulfilled" && sectionsRes.value?.data) {
          setSectionsList(sectionsRes.value.data);
        }
        if (examsRes.status === "fulfilled" && examsRes.value?.data) {
          setExamsList(examsRes.value.data);
          if (examsRes.value.data.length > 0) {
            setExamId((prev) => prev || examsRes.value.data[0]._id);
          }
        }
      } catch (_err) {
        // Fallback or silent
      }
    }
    loadMetadata();
  }, []);

  // Filter sections by selected class for attendance
  const filteredAttSections = useMemo(() => {
    if (attClassId === "All") return sectionsList;
    return sectionsList.filter(
      (s) => (s.classId?._id || s.classId || "").toString() === attClassId.toString()
    );
  }, [sectionsList, attClassId]);

  // 2. Fetch Attendance Report (SWR cached)
  const loadAttendanceReport = async () => {
    const cached = getCachedData(attReportKey);
    if (cached !== undefined) {
      setAttendanceReport(cached);
      setIsLoadingAttendance(false);
    } else {
      setIsLoadingAttendance(true);
    }
    try {
      const res = await fetchAttendanceReportAPI({
        classId: attClassId,
        sectionId: attSectionId,
        startDate: attStartDate,
        endDate: attEndDate,
      });
      const next = res.data || null;
      setCachedData(attReportKey, next);
      setAttendanceReport(next);
    } catch (err) {
      if (cached === undefined) {
        push({ type: "error", message: err.message || "Failed to load attendance report" });
      }
    } finally {
      setIsLoadingAttendance(false);
    }
  };

  // 3. Fetch Fee Report (SWR cached)
  const loadFeeReport = async () => {
    const cached = getCachedData(feeReportKey);
    if (cached !== undefined) {
      setFeeReport(cached);
      setIsLoadingFee(false);
    } else {
      setIsLoadingFee(true);
    }
    try {
      const res = await fetchFeeReportAPI({
        classId: feeClassId,
        period: feePeriod,
        status: feeStatus,
      });
      const next = res.data || null;
      setCachedData(feeReportKey, next);
      setFeeReport(next);
    } catch (err) {
      if (cached === undefined) {
        push({ type: "error", message: err.message || "Failed to load fee report" });
      }
    } finally {
      setIsLoadingFee(false);
    }
  };

  // 4. Fetch Exam Report (SWR cached)
  const loadExamReport = async () => {
    if (!examId) return;
    const cached = getCachedData(examReportKey);
    if (cached !== undefined) {
      setExamReport(cached);
      setIsLoadingExam(false);
    } else {
      setIsLoadingExam(true);
    }
    try {
      const res = await fetchExamReportAPI({
        examId,
        sectionId: examSectionId,
      });
      const next = res.data || null;
      setCachedData(examReportKey, next);
      setExamReport(next);
    } catch (err) {
      if (cached === undefined) {
        push({ type: "error", message: err.message || "Failed to load exam report" });
      }
    } finally {
      setIsLoadingExam(false);
    }
  };

  // Auto-fetch active tab reports
  useEffect(() => {
    if (activeTab === "attendance" && !isAccountant) {
      loadAttendanceReport();
    } else if (activeTab === "fees" && !isTeacher) {
      loadFeeReport();
    } else if (activeTab === "exams" && !isAccountant) {
      loadExamReport();
    }
  }, [
    activeTab,
    attClassId,
    attSectionId,
    attStartDate,
    attEndDate,
    feeClassId,
    feePeriod,
    feeStatus,
    examId,
    examSectionId,
  ]);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <SectionHeader
        title="Reports & Analytics Center"
        subtitle="Performance analytics, fee revenue audits, and official CSV data exports."
      />

      {/* Tabs with smooth horizontal sliding indicator & scroll */}
      <div
        ref={tabsContainerRef}
        className="relative flex w-full max-w-xl items-center gap-1.5 overflow-x-auto scroll-smooth rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Sliding active pill */}
        <div
          aria-hidden="true"
          style={{
            transform: `translate3d(${pillStyle.left}px, 0, 0)`,
            width: `${pillStyle.width}px`,
            opacity: pillStyle.ready ? 1 : 0,
          }}
          className="pointer-events-none absolute bottom-1.5 left-0 top-1.5 z-0 rounded-xl bg-brand-600 shadow-sm transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
        />

        {reportTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              onClick={() => setActiveTab(tab.id)}
              className={`relative z-10 flex min-w-max flex-1 shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors duration-200 ${
                isActive
                  ? "text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              <Icon
                className={`h-4 w-4 transition-transform duration-200 ${
                  isActive ? "scale-105" : ""
                }`}
              />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ATTENDANCE REPORTS */}
      {activeTab === "attendance" && (
        <div key="tab-attendance" className="space-y-5 animate-fade-in">
          {/* Filter Bar */}
          <div className="card p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-5 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Grade / Class</label>
                <CustomSelect
                  value={attClassId}
                  onChange={setAttClassId}
                  options={[
                    { value: "All", label: "All Grades" },
                    ...classesList.map((c) => ({ value: c._id, label: c.name })),
                  ]}
                  size="sm"
                  ariaLabel="Select grade"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Section</label>
                <CustomSelect
                  value={attSectionId}
                  onChange={setAttSectionId}
                  options={[
                    { value: "All", label: "All Sections" },
                    ...filteredAttSections.map((s) => ({
                      value: s._id,
                      label: `Section ${s.name}`,
                    })),
                  ]}
                  size="sm"
                  ariaLabel="Select section"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">From Date</label>
                <input
                  type="date"
                  value={attStartDate}
                  onChange={(e) => setAttStartDate(e.target.value)}
                  className="input text-xs py-1.5"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">To Date</label>
                <input
                  type="date"
                  value={attEndDate}
                  onChange={(e) => setAttEndDate(e.target.value)}
                  className="input text-xs py-1.5"
                />
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() =>
                    downloadAttendanceReportCSV({
                      classId: attClassId,
                      sectionId: attSectionId,
                      startDate: attStartDate,
                      endDate: attEndDate,
                    })
                  }
                  className="btn-secondary w-full text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>
          </div>

          {/* Overview Cards */}
          {attendanceReport?.summary && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-medium text-slate-500">Total Enrolled Students</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">
                  {attendanceReport.summary.totalStudents}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-medium text-slate-500">Average Attendance Rate</p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">
                  {attendanceReport.summary.averageAttendanceRate}%
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-medium text-slate-500">At-Risk Students (&lt;75%)</p>
                <p className="text-2xl font-bold text-rose-600 mt-1">
                  {attendanceReport.summary.atRiskCount}
                </p>
              </div>
            </div>
          )}

          {/* Table */}
          {isLoadingAttendance ? (
            <div className="flex min-h-[250px] items-center justify-center rounded-2xl border border-slate-200 bg-white">
              <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Adm No</th>
                      <th className="px-4 py-3">Student Name</th>
                      <th className="px-4 py-3">Class</th>
                      <th className="px-4 py-3">Roll</th>
                      <th className="px-4 py-3">Sessions</th>
                      <th className="px-4 py-3">Present</th>
                      <th className="px-4 py-3">Absent</th>
                      <th className="px-4 py-3">Late</th>
                      <th className="px-4 py-3">Leave</th>
                      <th className="px-4 py-3">Attendance %</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attPagination.paginatedItems.map((r) => (
                      <tr key={r.studentId} className="hover:bg-slate-50/60 transition">
                        <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600">{r.admissionNo}</td>
                        <td className="px-4 py-2.5 font-bold text-slate-900">{r.name}</td>
                        <td className="px-4 py-2.5 text-slate-600">{r.className} — {r.sectionName}</td>
                        <td className="px-4 py-2.5 text-slate-600">{r.rollNo}</td>
                        <td className="px-4 py-2.5 font-semibold text-slate-800">{r.totalSessions}</td>
                        <td className="px-4 py-2.5 text-emerald-600 font-semibold">{r.present}</td>
                        <td className="px-4 py-2.5 text-rose-600 font-semibold">{r.absent}</td>
                        <td className="px-4 py-2.5 text-amber-600">{r.late}</td>
                        <td className="px-4 py-2.5 text-blue-600">{r.leave}</td>
                        <td className="px-4 py-2.5 font-bold text-slate-900">{r.percentage}%</td>
                        <td className="px-4 py-2.5">
                          {r.isAtRisk ? (
                            <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 ring-1 ring-rose-200">
                              At Risk
                            </span>
                          ) : (
                            <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                              Good
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                currentPage={attPagination.currentPage}
                totalPages={attPagination.totalPages}
                totalItems={attPagination.totalItems}
                pageSize={attPagination.pageSize}
                onPageChange={attPagination.setCurrentPage}
                onPageSizeChange={attPagination.setPageSize}
                itemLabel="students"
              />
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FEE REVENUE & COLLECTIONS */}
      {activeTab === "fees" && (
        <div key="tab-fees" className="space-y-5 animate-fade-in">
          {/* Filter Bar */}
          <div className="card p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Billing Month</label>
                <input
                  type="text"
                  placeholder="YYYY-MM"
                  value={feePeriod}
                  onChange={(e) => setFeePeriod(e.target.value)}
                  className="input text-xs py-2"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Class / Grade</label>
                <CustomSelect
                  value={feeClassId}
                  onChange={setFeeClassId}
                  options={[
                    { value: "All", label: "All Grades" },
                    ...classesList.map((c) => ({ value: c._id, label: c.name })),
                  ]}
                  size="sm"
                  ariaLabel="Filter fee report by class"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Voucher Status</label>
                <CustomSelect
                  value={feeStatus}
                  onChange={setFeeStatus}
                  options={[
                    { value: "All", label: "All Statuses" },
                    { value: "paid", label: "Paid", dotClass: "bg-emerald-500" },
                    { value: "partial", label: "Partial", dotClass: "bg-amber-500" },
                    { value: "unpaid", label: "Unpaid", dotClass: "bg-rose-500" },
                  ]}
                  size="sm"
                  ariaLabel="Filter fee report by status"
                  className="w-full"
                />
              </div>

              <div>
                <button
                  onClick={() =>
                    downloadFeeReportCSV({
                      classId: feeClassId,
                      period: feePeriod,
                      status: feeStatus,
                    })
                  }
                  className="btn-secondary w-full text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export Revenue CSV</span>
                </button>
              </div>
            </div>
          </div>

          {/* Overview Cards */}
          {feeReport?.summary && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-medium text-slate-500">Total Billed</p>
                <p className="text-xl font-bold text-slate-900 mt-1">
                  {formatPKR(feeReport.summary.totalBilled)}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-medium text-slate-500">Total Collected</p>
                <p className="text-xl font-bold text-emerald-600 mt-1">
                  {formatPKR(feeReport.summary.totalCollected)}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-medium text-slate-500">Outstanding Balance</p>
                <p className="text-xl font-bold text-rose-600 mt-1">
                  {formatPKR(feeReport.summary.totalPending)}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-medium text-slate-500">Collection Recovery</p>
                <p className="text-xl font-bold text-brand-600 mt-1">
                  {feeReport.summary.collectionRate}%
                </p>
              </div>
            </div>
          )}

          {/* Vouchers Table */}
          {isLoadingFee ? (
            <div className="flex min-h-[250px] items-center justify-center rounded-2xl border border-slate-200 bg-white">
              <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Voucher #</th>
                      <th className="px-4 py-3">Period</th>
                      <th className="px-4 py-3">Adm No</th>
                      <th className="px-4 py-3">Student Name</th>
                      <th className="px-4 py-3">Class</th>
                      <th className="px-4 py-3">Billed</th>
                      <th className="px-4 py-3">Paid</th>
                      <th className="px-4 py-3">Remaining</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {feePagination.paginatedItems.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50/60 transition">
                        <td className="px-4 py-2.5 font-mono text-[11px] text-slate-700">{v.voucherNo}</td>
                        <td className="px-4 py-2.5 text-slate-600">{v.period}</td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600">{v.admissionNo}</td>
                        <td className="px-4 py-2.5 font-bold text-slate-900">{v.studentName}</td>
                        <td className="px-4 py-2.5 text-slate-600">{v.className} ({v.sectionName})</td>
                        <td className="px-4 py-2.5 font-semibold text-slate-800">{formatPKR(v.total)}</td>
                        <td className="px-4 py-2.5 text-emerald-600 font-semibold">{formatPKR(v.paidAmount)}</td>
                        <td className="px-4 py-2.5 text-rose-600 font-semibold">{formatPKR(v.balance)}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold capitalize ${
                              v.status === "paid"
                                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                                : v.status === "partial"
                                ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                                : "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                            }`}
                          >
                            {v.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                currentPage={feePagination.currentPage}
                totalPages={feePagination.totalPages}
                totalItems={feePagination.totalItems}
                pageSize={feePagination.pageSize}
                onPageChange={feePagination.setCurrentPage}
                onPageSizeChange={feePagination.setPageSize}
                itemLabel="vouchers"
              />
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ACADEMIC EXAMS & PERFORMANCE */}
      {activeTab === "exams" && (
        <div key="tab-exams" className="space-y-5 animate-fade-in">
          {/* Filter Bar */}
          <div className="card p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Exam Session</label>
                <CustomSelect
                  value={examId}
                  onChange={setExamId}
                  disabled={examsList.length === 0}
                  options={
                    examsList.length === 0
                      ? [{ value: "", label: "No Exam Sessions Found", disabled: true }]
                      : examsList.map((ex) => ({
                          value: ex._id,
                          label: `${ex.name} (${ex.termName})`,
                        }))
                  }
                  size="sm"
                  ariaLabel="Select exam session"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Section</label>
                <CustomSelect
                  value={examSectionId}
                  onChange={setExamSectionId}
                  disabled={examsList.length === 0}
                  options={[
                    { value: "All", label: "All Sections" },
                    ...sectionsList.map((s) => ({
                      value: s._id,
                      label: `Section ${s.name}`,
                    })),
                  ]}
                  size="sm"
                  ariaLabel="Select section"
                  className="w-full"
                />
              </div>

              <div>
                <button
                  onClick={() =>
                    downloadExamReportCSV({
                      examId,
                      sectionId: examSectionId,
                    })
                  }
                  disabled={examsList.length === 0 || !examReport?.records?.length}
                  className="btn-secondary w-full text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export Results CSV</span>
                </button>
              </div>
            </div>
          </div>

          {/* Exam Summary & Grade Distribution */}
          {examReport?.summary && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Summary Stats */}
              <div className="card p-5 space-y-3">
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">Exam Performance Metrics</h4>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Students Evaluated:</span>
                    <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{examReport.summary.totalStudents}</p>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Class Average:</span>
                    <p className="text-lg font-bold text-brand-600 dark:text-brand-400">{examReport.summary.classAverage}%</p>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Highest Score:</span>
                    <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{examReport.summary.highestScore}%</p>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Overall Pass Rate:</span>
                    <p className="text-lg font-bold text-indigo-600 dark:text-indigo-400">{examReport.summary.passRate}%</p>
                  </div>
                </div>
              </div>

              {/* Grade Distribution Breakdown */}
              <div className="card p-5 lg:col-span-2">
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-3">Letter Grade Distribution</h4>
                <div className="grid grid-cols-6 gap-2 text-center text-xs">
                  {Object.entries(examReport.summary.gradeDistribution || {}).map(([grade, count]) => (
                    <div key={grade} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/60">
                      <span className="font-bold text-brand-600 dark:text-brand-400 text-base">{grade}</span>
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1">{count} students</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Student Rankings Table / Empty State */}
          {isLoadingExam ? (
            <div className="card flex min-h-[250px] items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
            </div>
          ) : examsList.length === 0 ? (
            <div className="card p-8">
              <EmptyState
                icon={GraduationCap}
                title="No Exam Sessions Found"
                subtitle="Currently there are no examination sessions created in the database. Go to 'Exams & Report Cards' page to create an exam session (e.g. Mid-Term, Final Term) and record student marks."
              />
            </div>
          ) : !examReport?.records || examReport.records.length === 0 ? (
            <div className="card p-8">
              <EmptyState
                icon={GraduationCap}
                title="No Exam Results Available Yet"
                subtitle="This exam session has been created, but marks have not been entered or computed yet. Go to 'Exams & Report Cards' to enter student marks."
              />
            </div>
          ) : (
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Rank</th>
                      <th className="px-4 py-3">Adm No</th>
                      <th className="px-4 py-3">Student Name</th>
                      <th className="px-4 py-3">Section</th>
                      <th className="px-4 py-3">Marks Obtained</th>
                      <th className="px-4 py-3">Max Marks</th>
                      <th className="px-4 py-3">Percentage</th>
                      <th className="px-4 py-3">Grade</th>
                      <th className="px-4 py-3">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {examPagination.paginatedItems.map((s) => (
                      <tr key={s.studentId} className="hover:bg-slate-50/60 transition dark:hover:bg-slate-800/50">
                        <td className="px-4 py-2.5 font-bold text-slate-800 dark:text-slate-200">
                          {s.position === 1 ? (
                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-bold">
                              <Award className="h-4 w-4" /> 1st
                            </span>
                          ) : s.position === 2 ? (
                            <span className="text-slate-600 dark:text-slate-300 font-bold">2nd</span>
                          ) : s.position === 3 ? (
                            <span className="text-amber-800 dark:text-amber-300 font-bold">3rd</span>
                          ) : (
                            <span>#{s.position}</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">{s.admissionNo}</td>
                        <td className="px-4 py-2.5 font-bold text-slate-900 dark:text-slate-100">{s.name}</td>
                        <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">Sec {s.sectionName}</td>
                        <td className="px-4 py-2.5 font-semibold text-slate-800 dark:text-slate-200">{s.totalObtained}</td>
                        <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400">{s.totalPossible}</td>
                        <td className="px-4 py-2.5 font-bold text-slate-900 dark:text-slate-100">{s.percentage}%</td>
                        <td className="px-4 py-2.5">
                          <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                            {s.grade}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          {s.isOverallPass ? (
                            <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800">
                              Passed
                            </span>
                          ) : (
                            <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800">
                              Needs Improvement
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                currentPage={examPagination.currentPage}
                totalPages={examPagination.totalPages}
                totalItems={examPagination.totalItems}
                pageSize={examPagination.pageSize}
                onPageChange={examPagination.setCurrentPage}
                onPageSizeChange={examPagination.setPageSize}
                itemLabel="students"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
