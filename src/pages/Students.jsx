import React, { useState, useEffect, useMemo } from "react";
import {
  Plus,
  Search,
  Eye,
  Pencil,
  Users,
  Filter,
  Phone,
  Download,
  Printer,
  Loader2,
  AlertCircle,
  GraduationCap,
  ArrowUpRight,
  RefreshCw,
} from "lucide-react";
import Modal from "../components/Modal";
import CustomSelect from "../components/CustomSelect";
import Pagination, { usePagination } from "../components/Pagination";
import { useToast } from "../components/Toast";
import { Avatar, EmptyState, SectionHeader, StatusBadge } from "../components/ui";
import { apiFetch } from "../lib/api-client";
import {
  fetchStudentsAPI,
  updateStudentAPI,
  getStudentByIdAPI,
  promoteStudentsAPI,
  downloadStudentsCSVAPI,
} from "../lib/students-api";
import { useAuth } from "../lib/auth-context";
import { can, ROLES } from "../lib/permissions";
import { getCachedData, setCachedData, invalidateCachePrefix } from "../lib/data-cache";

export default function Students({ globalQuery, onOpenAdd, onView }) {
  const { push } = useToast();
  const { user } = useAuth();
  const canManage = can(user, "students:write");

  const [selectedClassId, setSelectedClassId] = useState("All");
  const [selectedSectionId, setSelectedSectionId] = useState("All");
  const [search, setSearch] = useState("");
  const studentsCacheKey = `students:list:${selectedClassId}:${selectedSectionId}:${globalQuery || search}`;

  const [students, setStudents] = useState(() => getCachedData(studentsCacheKey) || []);
  const [classes, setClasses] = useState(() => getCachedData("students:classes") || []);
  const [academicYears, setAcademicYears] = useState(() => getCachedData("students:years") || []);
  const [currentYear, setCurrentYear] = useState(() => {
    const yrs = getCachedData("students:years") || [];
    return yrs.find((y) => y.isCurrent) || null;
  });

  const [isLoading, setIsLoading] = useState(() => getCachedData(studentsCacheKey) === undefined);

  // Selected students for bulk promotion
  const [selectedIds, setSelectedIds] = useState([]);
  const [promoteModalOpen, setPromoteModalOpen] = useState(false);

  // Edit modal
  const [editTarget, setEditTarget] = useState(null);
  const studentsPagination = usePagination(students, 10);

  // Load Classes & Academic Years (SWR cached)
  useEffect(() => {
    async function loadMeta() {
      try {
        const [clsRes, yearsRes] = await Promise.allSettled([
          apiFetch("/api/v1/academic/classes"),
          apiFetch("/api/v1/academic/years"),
        ]);

        if (clsRes.status === "fulfilled" && clsRes.value?.data) {
          setCachedData("students:classes", clsRes.value.data);
          setClasses(clsRes.value.data);
        }
        if (yearsRes.status === "fulfilled" && yearsRes.value?.data) {
          setCachedData("students:years", yearsRes.value.data);
          setAcademicYears(yearsRes.value.data);
          const activeY = yearsRes.value.data.find((y) => y.isCurrent);
          if (activeY) setCurrentYear(activeY);
        }
      } catch (_e) {
        // Fallback silently using cache
      }
    }
    loadMeta();
  }, []);

  // Load Students (SWR: immediate render from cache + silent background revalidation)
  const loadStudents = async ({ showSpinner = false } = {}) => {
    const cached = getCachedData(studentsCacheKey);
    if (cached !== undefined && !showSpinner) {
      setStudents(cached);
      setIsLoading(false);
    } else if (cached === undefined || showSpinner) {
      setIsLoading(true);
    }

    try {
      const res = await fetchStudentsAPI({
        classId: selectedClassId,
        sectionId: selectedSectionId,
        q: globalQuery || search,
      });

      if (res?.data) {
        setCachedData(studentsCacheKey, res.data);
        setStudents(res.data);
      }
    } catch (err) {
      if (cached === undefined) {
        push(err.message || "Failed to load students", "error");
      } else {
        push("Showing cached student list — couldn't refresh right now.", "warning");
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, [selectedClassId, selectedSectionId, globalQuery]);

  // Derived sections based on selected class filter
  const availableSections = useMemo(() => {
    if (selectedClassId === "All") return [];
    const cls = classes.find((c) => c._id === selectedClassId);
    return cls?.sections || [];
  }, [selectedClassId, classes]);

  // Handle Export CSV
  const handleExportCSV = async () => {
    try {
      await downloadStudentsCSVAPI({
        classId: selectedClassId,
        sectionId: selectedSectionId,
      });
      push("Students roster downloaded successfully!", "success");
    } catch (err) {
      push(err.message || "Failed to download CSV", "error");
    }
  };

  // Toggle selection
  const toggleSelectStudent = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === students.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(students.map((s) => s._id));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <SectionHeader
        title="Students Directory"
        subtitle={`${students.length} students enrolled · Manage admissions & records`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {canManage && selectedIds.length > 0 && (
              <button
                onClick={() => setPromoteModalOpen(true)}
                className="btn bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm animate-fade-in"
              >
                <ArrowUpRight className="h-4 w-4" />
                Promote Selected ({selectedIds.length})
              </button>
            )}

            <button
              className="btn-secondary"
              onClick={handleExportCSV}
              title="Download students roster as CSV file"
            >
              <Download className="h-4 w-4" /> Export CSV
            </button>

            {canManage && (
              <button
                type="button"
                onClick={() => onOpenAdd?.()}
                className="btn-primary"
              >
                <Plus className="h-4 w-4" /> New Admission
              </button>
            )}
          </div>
        }
      />

      {/* Filter and Search Bar */}
      <div className="card p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadStudents()}
              placeholder="Search by student name or admission number…"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-4 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Class Filter */}
            <CustomSelect
              value={selectedClassId}
              onChange={(val) => {
                setSelectedClassId(val);
                setSelectedSectionId("All");
              }}
              options={[
                { value: "All", label: "All Classes" },
                ...classes.map((c) => ({ value: c._id, label: c.name })),
              ]}
              size="sm"
              ariaLabel="Filter by class"
              className="w-40"
            />

            {/* Section Filter */}
            {availableSections.length > 0 && (
              <CustomSelect
                value={selectedSectionId}
                onChange={setSelectedSectionId}
                options={[
                  { value: "All", label: "All Sections" },
                  ...availableSections.map((s) => ({
                    value: s._id,
                    label: `Sec ${s.name}`,
                  })),
                ]}
                size="sm"
                ariaLabel="Filter by section"
                className="w-36"
              />
            )}

            <button
              type="button"
              onClick={() => loadStudents({ showSpinner: true })}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-700"
              title="Refresh roster"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Students Table */}
      <div className="card overflow-hidden">
        <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
          <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
            <tr>
              {canManage && (
                <th className="w-10 px-4 py-3.5 text-center">
                  <input
                    type="checkbox"
                    checked={students.length > 0 && selectedIds.length === students.length}
                    onChange={toggleSelectAll}
                    className="rounded text-brand-600"
                  />
                </th>
              )}
              <th className="px-4 py-3.5">Student / Admission No</th>
              <th className="px-4 py-3.5">Class & Section</th>
              <th className="px-4 py-3.5">Roll No</th>
              <th className="px-4 py-3.5">Parent / Contact</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading ? (
              <tr>
                <td colSpan={canManage ? 7 : 6} className="py-12 text-center text-slate-400">
                  <Loader2 className="mx-auto h-6 w-6 animate-spin text-brand-600" />
                  <p className="mt-2 text-xs">Loading student records…</p>
                </td>
              </tr>
            ) : students.length === 0 ? (
              <tr>
                <td colSpan={canManage ? 7 : 6} className="py-12 text-center text-slate-400">
                  <Users className="mx-auto h-8 w-8 text-slate-300" />
                  <p className="mt-2 text-sm font-semibold text-slate-600">No students found</p>
                  <p className="text-xs text-slate-400">Try adjusting your filters or admit a new student</p>
                </td>
              </tr>
            ) : (
              studentsPagination.paginatedItems.map((s) => (
                <tr key={s._id} className="hover:bg-slate-50/50 transition">
                  {canManage && (
                    <td className="px-4 py-3.5 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(s._id)}
                        onChange={() => toggleSelectStudent(s._id)}
                        className="rounded text-brand-600"
                      />
                    </td>
                  )}
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <Avatar name={s.name} size="sm" />
                      <div>
                        <p className="font-semibold text-slate-900">{s.name}</p>
                        <span className="font-mono text-xs text-brand-700 bg-brand-50 px-1.5 py-0.5 rounded dark:bg-brand-950/60 dark:text-brand-300">
                          {s.admissionNo}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-medium text-slate-800">
                    {s.className} · {s.sectionName}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                    #{s.rollNo}
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-slate-800">{s.parentName}</p>
                    <p className="text-xs text-slate-400">{s.parentPhone}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={s.status} />
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => onView(s)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
                        title="View Full Profile"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      {canManage && (
                        <button
                          onClick={() => setEditTarget(s)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
                          title="Edit Student"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <Pagination
          currentPage={studentsPagination.currentPage}
          totalPages={studentsPagination.totalPages}
          totalItems={studentsPagination.totalItems}
          pageSize={studentsPagination.pageSize}
          onPageChange={studentsPagination.setCurrentPage}
          onPageSizeChange={studentsPagination.setPageSize}
          itemLabel="students"
        />
      </div>

      {/* Edit Student Modal */}
      {editTarget && (
        <EditStudentModal
          student={editTarget}
          onClose={() => setEditTarget(null)}
          onSuccess={() => {
            setEditTarget(null);
            invalidateCachePrefix("students:");
            loadStudents();
            push("Student updated successfully!", "success");
          }}
        />
      )}

      {/* Promote Students Modal */}
      {promoteModalOpen && (
        <PromoteModal
          studentIds={selectedIds}
          classes={classes}
          academicYears={academicYears}
          onClose={() => setPromoteModalOpen(false)}
          onSuccess={(msg) => {
            setPromoteModalOpen(false);
            setSelectedIds([]);
            invalidateCachePrefix("students:");
            loadStudents();
            push(msg, "success");
          }}
        />
      )}
    </div>
  );
}

// ─── Edit Student Modal ───────────────────────────────────────────────────────

function EditStudentModal({ student, onClose, onSuccess }) {
  const [name, setName] = useState(student.name);
  const [gender, setGender] = useState(student.gender || "male");
  const [address, setAddress] = useState(student.address || "");
  const [bloodGroup, setBloodGroup] = useState(student.bloodGroup || "");
  const [emergencyPhone, setEmergencyPhone] = useState(student.emergencyPhone || "");
  const [status, setStatus] = useState(student.status || "active");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError("");

    try {
      await updateStudentAPI(student._id, {
        name,
        gender,
        address,
        bloodGroup,
        emergencyPhone,
        status,
      });
      onSuccess();
    } catch (err) {
      setError(err.message || "Failed to update student");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h3 className="text-base font-bold text-slate-900">Edit Student Record</h3>
        <p className="text-xs text-slate-500">{student.admissionNo}</p>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="label">Full Name</label>
            <input required className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Gender</label>
              <CustomSelect
                value={gender}
                onChange={setGender}
                options={[
                  { value: "male", label: "Male" },
                  { value: "female", label: "Female" },
                  { value: "other", label: "Other" },
                ]}
                ariaLabel="Student gender"
                className="w-full"
              />
            </div>

            <div>
              <label className="label">Status</label>
              <CustomSelect
                value={status}
                onChange={setStatus}
                options={[
                  { value: "active", label: "Active", dotClass: "bg-emerald-500" },
                  { value: "inactive", label: "Inactive", dotClass: "bg-slate-400" },
                  { value: "graduated", label: "Graduated", dotClass: "bg-brand-500" },
                  { value: "withdrawn", label: "Withdrawn", dotClass: "bg-rose-500" },
                ]}
                ariaLabel="Student status"
                className="w-full"
              />
            </div>
          </div>

          <div>
            <label className="label">Emergency Phone</label>
            <input className="input" value={emergencyPhone} onChange={(e) => setEmergencyPhone(e.target.value)} />
          </div>

          <div>
            <label className="label">Residential Address</label>
            <textarea rows={2} className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">{isSubmitting ? "Saving…" : "Save Changes"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Promote Modal ────────────────────────────────────────────────────────────

function PromoteModal({ studentIds, classes, academicYears, onClose, onSuccess }) {
  const [targetAcademicYearId, setTargetAcademicYearId] = useState(academicYears[0]?._id || "");
  const [targetClassId, setTargetClassId] = useState(classes[0]?._id || "");
  const [targetSectionId, setTargetSectionId] = useState(classes[0]?.sections?.[0]?._id || "");
  const [outcome, setOutcome] = useState("promoted");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const activeClass = classes.find((c) => c._id === targetClassId);
  const sections = activeClass?.sections || [];

  const handleClassChange = (newCId) => {
    setTargetClassId(newCId);
    const cls = classes.find((c) => c._id === newCId);
    if (cls?.sections?.length) {
      setTargetSectionId(cls.sections[0]._id);
    } else {
      setTargetSectionId("");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError("");

    try {
      const res = await promoteStudentsAPI({
        studentIds,
        targetAcademicYearId,
        targetClassId,
        targetSectionId,
        outcome,
      });
      onSuccess(res?.data?.message || `Promoted ${studentIds.length} students`);
    } catch (err) {
      setError(err.message || "Failed to process promotion");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h3 className="text-base font-bold text-slate-900">Promote / Repeat Students</h3>
        <p className="text-xs text-slate-500">
          Enrolls {studentIds.length} selected student(s) into a new academic session
        </p>

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="label">Target Academic Year *</label>
            <CustomSelect
              value={targetAcademicYearId}
              onChange={setTargetAcademicYearId}
              options={academicYears.map((y) => ({
                value: y._id,
                label: `${y.name}${y.isCurrent ? " (Current)" : ""}`,
              }))}
              ariaLabel="Target academic year"
              className="w-full"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Target Class *</label>
              <CustomSelect
                value={targetClassId}
                onChange={handleClassChange}
                options={classes.map((c) => ({ value: c._id, label: c.name }))}
                ariaLabel="Target class"
                className="w-full"
              />
            </div>

            <div>
              <label className="label">Target Section *</label>
              <CustomSelect
                value={targetSectionId}
                onChange={setTargetSectionId}
                options={sections.map((s) => ({
                  value: s._id,
                  label: `Sec ${s.name}`,
                }))}
                ariaLabel="Target section"
                className="w-full"
              />
            </div>
          </div>

          <div>
            <label className="label">Outcome Status</label>
            <CustomSelect
              value={outcome}
              onChange={setOutcome}
              options={[
                { value: "promoted", label: "Promoted (Advanced to next grade)" },
                { value: "repeated", label: "Repeated (Same grade)" },
              ]}
              ariaLabel="Outcome status"
              className="w-full"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">{isSubmitting ? "Promoting…" : "Confirm Promotion"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Profile Modal ────────────────────────────────────────────────────────────

export function StudentProfileModal({ student, onClose }) {
  const [profileData, setProfileData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (student?._id) {
      setIsLoading(true);
      getStudentByIdAPI(student._id)
        .then((res) => setProfileData(res?.data))
        .catch(() => setProfileData(student))
        .finally(() => setIsLoading(false));
    }
  }, [student]);

  if (!student) return null;
  const s = profileData || student;

  return (
    <Modal
      open={!!student}
      onClose={onClose}
      title="Student Profile & ID Card"
      subtitle={`${s.className || "Class"} · Section ${s.sectionName || "A"}`}
      size="lg"
      footer={
        <div className="flex w-full items-center justify-between">
          <button className="btn-secondary" onClick={() => window.print()} title="Print ID Card">
            <Printer className="h-4 w-4" /> Print ID Card
          </button>
          <button className="btn-primary" onClick={onClose}>Close</button>
        </div>
      }
    >
      <div id="printable-id-card" className="space-y-4 print-area bg-white p-2">
        <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-br from-brand-50 to-slate-50 p-5 ring-1 ring-brand-100">
          <Avatar name={s.name} size="lg" />
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{s.name}</h3>
              <span className="badge bg-brand-100 text-brand-700 font-mono text-xs">
                {s.admissionNo}
              </span>
            </div>
            <p className="text-sm font-medium text-slate-600">
              {s.className} · Section {s.sectionName} · Roll #{s.rollNo}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Gender: <span className="capitalize">{s.gender}</span> · Blood Group: {s.bloodGroup || "—"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Parent / Guardian</p>
            <p className="mt-1 text-sm font-semibold text-slate-800">{s.parentName}</p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Emergency Phone</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <Phone className="h-3.5 w-3.5 text-slate-400" />
              {s.parentPhone || s.emergencyPhone || "—"}
            </p>
          </div>
          <div className="col-span-2 rounded-xl border border-slate-100 bg-slate-50/50 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Residential Address</p>
            <p className="mt-1 text-sm font-medium text-slate-700">{s.address || "—"}</p>
          </div>
        </div>

        {/* Academic History */}
        {s.enrollmentHistory && s.enrollmentHistory.length > 0 && (
          <div className="border-t border-slate-100 pt-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Enrollment & Promotion History
            </h4>
            <div className="space-y-1.5">
              {s.enrollmentHistory.map((h, i) => (
                <div key={i} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
                  <span className="font-semibold text-slate-800">{h.academicYearId?.name || "Session"}</span>
                  <span className="text-slate-600">{h.classId?.name} - Sec {h.sectionId?.name}</span>
                  <span className="capitalize font-medium text-brand-700 bg-brand-50 px-2 py-0.5 rounded">
                    {h.outcome}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
