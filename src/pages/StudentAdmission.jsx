import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  User,
  GraduationCap,
  Users,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  UserPlus,
  ChevronRight,
  Settings as SettingsIcon,
} from "lucide-react";
import { apiFetch } from "../lib/api-client";
import { admitStudentAPI } from "../lib/students-api";
import { getCachedData, setCachedData, invalidateCachePrefix } from "../lib/data-cache";
import { useToast } from "../components/Toast";

const CATEGORIES = [
  {
    id: "student",
    step: 1,
    title: "Student Info",
    shortLabel: "Student Info",
    subtitle: "Personal details & identity",
    icon: User,
  },
  {
    id: "academic",
    step: 2,
    title: "Academic Class",
    shortLabel: "Class & Section",
    subtitle: "Session, grade & roll no",
    icon: GraduationCap,
  },
  {
    id: "guardian",
    step: 3,
    title: "Guardian & Contact",
    shortLabel: "Guardian & Address",
    subtitle: "Parent details & address",
    icon: Users,
  },
  {
    id: "review",
    step: 4,
    title: "Portal & Review",
    shortLabel: "Portal & Review",
    subtitle: "Logins & confirmation",
    icon: ShieldCheck,
  },
];

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];

export default function StudentAdmission({ onCancel, onSuccess, onGoToSettings }) {
  const { push } = useToast();

  const today = new Date().toISOString().split("T")[0];
  const [activeCategory, setActiveCategory] = useState("student");
  const navTrackRef = useRef(null);
  const categoryBtnRefs = useRef({});
  const [categoryHighlight, setCategoryHighlight] = useState({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const updateHighlight = () => {
      const btn = categoryBtnRefs.current[activeCategory];
      if (!btn) return;
      setCategoryHighlight({
        left: btn.offsetLeft,
        top: btn.offsetTop,
        width: btn.offsetWidth,
        height: btn.offsetHeight,
        ready: true,
      });
    };
    updateHighlight();

    const activeBtn = categoryBtnRefs.current[activeCategory];
    if (activeBtn && typeof activeBtn.scrollIntoView === "function") {
      activeBtn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }

    const track = navTrackRef.current;
    if (!track || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateHighlight);
    ro.observe(track);
    return () => ro.disconnect();
  }, [activeCategory]);

  const [classes, setClasses] = useState(() => getCachedData("students:classes") || []);
  const [academicYears, setAcademicYears] = useState(() => getCachedData("students:years") || []);
  const [metaLoading, setMetaLoading] = useState(
    () => getCachedData("students:classes") === undefined
  );

  // Category 1: Student Info
  const [name, setName] = useState("");
  const [dob, setDob] = useState("2015-05-10");
  const [gender, setGender] = useState("male");
  const [bloodGroup, setBloodGroup] = useState("A+");
  const [admissionDate, setAdmissionDate] = useState(today);

  // Category 2: Academic Placement
  const [academicYearId, setAcademicYearId] = useState(() => {
    const yrs = getCachedData("students:years") || [];
    return (yrs.find((y) => y.isCurrent) || yrs[0])?._id || "";
  });
  const [classId, setClassId] = useState(() => (getCachedData("students:classes") || [])[0]?._id || "");
  const [sectionId, setSectionId] = useState(
    () => (getCachedData("students:classes") || [])[0]?.sections?.[0]?._id || ""
  );
  const [rollNo, setRollNo] = useState("");

  // Category 3: Guardian & Contact
  const [guardianName, setGuardianName] = useState("");
  const [guardianRelation, setGuardianRelation] = useState("father");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [guardianEmail, setGuardianEmail] = useState("");
  const [guardianCnic, setGuardianCnic] = useState("");
  const [guardianOccupation, setGuardianOccupation] = useState("");
  const [address, setAddress] = useState("");

  // Category 4: Portal & Review
  const [createParentLogin, setCreateParentLogin] = useState(true);
  const [createStudentLogin, setCreateStudentLogin] = useState(false);

  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load academic metadata (SWR cached)
  useEffect(() => {
    let active = true;
    async function loadMeta() {
      try {
        const [clsRes, yearsRes] = await Promise.allSettled([
          apiFetch("/api/v1/academic/classes"),
          apiFetch("/api/v1/academic/years"),
        ]);
        if (!active) return;

        if (clsRes.status === "fulfilled" && clsRes.value?.data) {
          const nextClasses = clsRes.value.data;
          setCachedData("students:classes", nextClasses);
          setClasses(nextClasses);
          if (nextClasses.length > 0) {
            setClassId((prev) => prev || nextClasses[0]._id);
            setSectionId((prev) => prev || nextClasses[0]?.sections?.[0]?._id || "");
          }
        }

        if (yearsRes.status === "fulfilled" && yearsRes.value?.data) {
          const nextYears = yearsRes.value.data;
          setCachedData("students:years", nextYears);
          setAcademicYears(nextYears);
          const cur = nextYears.find((y) => y.isCurrent) || nextYears[0];
          if (cur) setAcademicYearId((prev) => prev || cur._id);
        }
      } catch (_err) {
        // Fallback silently if cache available
      } finally {
        if (active) setMetaLoading(false);
      }
    }
    loadMeta();
    return () => {
      active = false;
    };
  }, []);

  const selectedClass = useMemo(
    () => classes.find((c) => c._id === classId) || null,
    [classes, classId]
  );
  const sectionsForClass = useMemo(
    () => selectedClass?.sections || [],
    [selectedClass]
  );
  const selectedSection = useMemo(
    () => sectionsForClass.find((s) => s._id === sectionId) || null,
    [sectionsForClass, sectionId]
  );
  const selectedYear = useMemo(
    () => academicYears.find((y) => y._id === academicYearId) || null,
    [academicYears, academicYearId]
  );

  const handleClassChange = (nextClassId) => {
    setClassId(nextClassId);
    const cls = classes.find((c) => c._id === nextClassId);
    setSectionId(cls?.sections?.[0]?._id || "");
  };

  // Completion indicators for category sidebar
  const completionMap = useMemo(
    () => ({
      student: Boolean(name.trim() && dob && gender),
      academic: Boolean(classId && sectionId),
      guardian: Boolean(guardianName.trim() && guardianPhone.trim().length >= 5),
      review: Boolean(name.trim() && dob && classId && sectionId && guardianName.trim() && guardianPhone.trim().length >= 5),
    }),
    [name, dob, gender, classId, sectionId, guardianName, guardianPhone]
  );

  const validateCategory = (categoryId) => {
    if (categoryId === "student") {
      if (!name.trim()) return "Please enter the student's full name.";
      if (!dob) return "Please select the student's date of birth.";
    } else if (categoryId === "academic") {
      if (!classId) return "Please select a grade level / class.";
      if (!sectionId) return "Please select a section (create one in Settings if empty).";
    } else if (categoryId === "guardian") {
      if (!guardianName.trim()) return "Please enter the guardian's full name.";
      if (!guardianPhone.trim() || guardianPhone.trim().length < 5) {
        return "Please enter a valid primary mobile phone number (at least 5 characters).";
      }
      if (guardianEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail.trim())) {
        return "Please enter a valid guardian email address or leave it blank.";
      }
    }
    return "";
  };

  const currentIdx = CATEGORIES.findIndex((c) => c.id === activeCategory);

  const handleSelectCategory = (targetId) => {
    setError("");
    setActiveCategory(targetId);
  };

  const handleNext = () => {
    const errMsg = validateCategory(activeCategory);
    if (errMsg) {
      setError(errMsg);
      return;
    }
    setError("");
    if (currentIdx < CATEGORIES.length - 1) {
      setActiveCategory(CATEGORIES[currentIdx + 1].id);
    }
  };

  const handlePrev = () => {
    setError("");
    if (currentIdx > 0) {
      setActiveCategory(CATEGORIES[currentIdx - 1].id);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    for (const cat of ["student", "academic", "guardian"]) {
      const errMsg = validateCategory(cat);
      if (errMsg) {
        setActiveCategory(cat);
        setError(errMsg);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        dob,
        gender,
        bloodGroup,
        admissionDate: admissionDate || undefined,
        classId,
        sectionId,
        academicYearId: academicYearId || undefined,
        rollNo: rollNo ? Number(rollNo) : undefined,
        address: address.trim(),
        emergencyPhone: emergencyPhone.trim() || guardianPhone.trim(),
        guardian: {
          name: guardianName.trim(),
          relation: guardianRelation,
          phone: guardianPhone.trim(),
          email: guardianEmail.trim(),
          occupation: guardianOccupation.trim(),
          cnic: guardianCnic.trim(),
        },
        createParentLogin,
        createStudentLogin,
      };

      const res = await admitStudentAPI(payload);
      const admNo = res?.data?.student?.admissionNo;
      invalidateCachePrefix("students:");
      invalidateCachePrefix("reports:");
      push(
        admNo
          ? `Student admitted successfully! Admission No: ${admNo}`
          : "Student admitted successfully!",
        "success"
      );
      onSuccess?.(res?.data);
    } catch (err) {
      setError(err.message || "Unable to complete student admission. Please review your details.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Compact Breadcrumb & Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 -ml-2 text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-slate-800 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Students
            </button>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-slate-700 dark:text-slate-300">New Admission</span>
          </div>
          <h1 className="mt-0.5 text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Student Admission Form
          </h1>
        </div>

        <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-600 shadow-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          Step {currentIdx + 1} of {CATEGORIES.length}
        </span>
      </div>

      {/* Compact Top Horizontal Category Tabs (Clean Transparent Buttons + Sliding Bottom Line) */}
      <div className="card px-3 sm:px-5 pt-1">
        <div
          ref={navTrackRef}
          className="relative flex items-center gap-2 overflow-x-auto scroll-smooth border-b border-slate-200 dark:border-slate-800 lg:grid lg:grid-cols-4 lg:gap-4"
        >
          {/* Smooth sliding horizontal underline */}
          <div
            aria-hidden="true"
            style={{
              transform: `translate3d(${categoryHighlight.left}px, 0, 0)`,
              width: `${categoryHighlight.width}px`,
              opacity: categoryHighlight.ready ? 1 : 0,
            }}
            className="pointer-events-none absolute bottom-0 left-0 z-10 h-[2.5px] rounded-full bg-brand-600 transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform dark:bg-brand-400"
          />

          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isActive = activeCategory === cat.id;
            const isDone = completionMap[cat.id];
            return (
              <button
                key={cat.id}
                type="button"
                ref={(el) => {
                  categoryBtnRefs.current[cat.id] = el;
                }}
                onClick={() => handleSelectCategory(cat.id)}
                className={`relative flex min-w-max shrink-0 items-center justify-center gap-2 bg-transparent px-3 py-3 text-left transition-colors duration-200 lg:min-w-0 ${
                  isActive
                    ? "text-brand-600 dark:text-brand-400"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                }`}
              >
                {isDone && !isActive ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                      isActive ? "scale-105 text-brand-600 dark:text-brand-400" : "text-slate-400"
                    }`}
                  />
                )}
                <span className="truncate text-xs font-bold sm:text-[13px]">
                  {cat.step}. {cat.title}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Form Card Smoothly Opening Right Underneath */}
      <form onSubmit={handleSubmit} className="w-full">
        <div
          key={activeCategory}
          className="card p-5 sm:p-6 space-y-4 animate-modal-in"
        >
            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            {/* CATEGORY 1: STUDENT INFORMATION */}
            {activeCategory === "student" && (
              <div key="cat-student" className="space-y-3.5">
                <div className="border-b border-slate-100 pb-2.5 dark:border-slate-800">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <User className="h-4 w-4 text-brand-600" />
                    1. Student Information
                  </h2>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="label">Student Full Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Zainab Bibi"
                      className="input"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="label">Date of Birth *</label>
                    <input
                      type="date"
                      required
                      className="input"
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="label">Gender *</label>
                    <select
                      className="input"
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="label">Blood Group</label>
                    <select
                      className="input"
                      value={bloodGroup}
                      onChange={(e) => setBloodGroup(e.target.value)}
                    >
                      <option value="">Not Known</option>
                      {BLOOD_GROUPS.map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="label">Admission Date</label>
                    <input
                      type="date"
                      className="input"
                      value={admissionDate}
                      onChange={(e) => setAdmissionDate(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* CATEGORY 2: ACADEMIC PLACEMENT */}
            {activeCategory === "academic" && (
              <div key="cat-academic" className="space-y-3.5">
                <div className="border-b border-slate-100 pb-2.5 dark:border-slate-800">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-brand-600" />
                    2. Academic Placement
                  </h2>
                </div>

                {metaLoading ? (
                  <div className="py-8 text-center text-slate-400">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-brand-600" />
                    <p className="mt-2 text-xs">Loading classes and sessions…</p>
                  </div>
                ) : classes.length === 0 ? (
                  <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-medium text-amber-800 sm:flex-row sm:items-center sm:justify-between dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <span>
                        No classes or sections configured yet. Please add a Class & Section in Settings before admitting students.
                      </span>
                    </div>
                    {onGoToSettings && (
                      <button
                        type="button"
                        onClick={onGoToSettings}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                      >
                        <SettingsIcon className="h-3.5 w-3.5" />
                        Open Settings
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label">Academic Session</label>
                      <select
                        className="input"
                        value={academicYearId}
                        onChange={(e) => setAcademicYearId(e.target.value)}
                      >
                        {academicYears.length === 0 ? (
                          <option value="">Active Default Session</option>
                        ) : (
                          academicYears.map((yr) => (
                            <option key={yr._id} value={yr._id}>
                              {yr.name}
                              {yr.isCurrent ? " (Current)" : ""}
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="label">Roll Number (Optional)</label>
                      <input
                        type="number"
                        min={1}
                        placeholder="Leave blank to auto-assign"
                        className="input"
                        value={rollNo}
                        onChange={(e) => setRollNo(e.target.value)}
                      />
                    </div>

                    <div>
                      <label className="label">Grade Level / Class *</label>
                      <select
                        required
                        className="input"
                        value={classId}
                        onChange={(e) => handleClassChange(e.target.value)}
                      >
                        {classes.map((c) => (
                          <option key={c._id} value={c._id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="label">Section *</label>
                      <select
                        required
                        className="input"
                        value={sectionId}
                        onChange={(e) => setSectionId(e.target.value)}
                      >
                        {sectionsForClass.length === 0 ? (
                          <option value="">No sections available</option>
                        ) : (
                          sectionsForClass.map((s) => (
                            <option key={s._id} value={s._id}>
                              Section {s.name} ({s.capacity} max)
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* CATEGORY 3: GUARDIAN & CONTACT DETAILS */}
            {activeCategory === "guardian" && (
              <div key="cat-guardian" className="space-y-3.5">
                <div className="border-b border-slate-100 pb-2.5 dark:border-slate-800">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Users className="h-4 w-4 text-brand-600" />
                    3. Guardian & Contact Information
                  </h2>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="label">Guardian Full Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="Parent / Guardian full name"
                      className="input"
                      value={guardianName}
                      onChange={(e) => setGuardianName(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="label">Relationship</label>
                    <select
                      className="input"
                      value={guardianRelation}
                      onChange={(e) => setGuardianRelation(e.target.value)}
                    >
                      <option value="father">Father</option>
                      <option value="mother">Mother</option>
                      <option value="guardian">Guardian</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="label">Primary Phone (SMS & Login) *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. +92 300 1234567"
                      className="input"
                      value={guardianPhone}
                      onChange={(e) => setGuardianPhone(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="label">Emergency Phone (Optional)</label>
                    <input
                      type="text"
                      placeholder="Alternate phone number"
                      className="input"
                      value={emergencyPhone}
                      onChange={(e) => setEmergencyPhone(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="label">Guardian Email (Optional)</label>
                    <input
                      type="email"
                      placeholder="e.g. parent@example.com"
                      className="input"
                      value={guardianEmail}
                      onChange={(e) => setGuardianEmail(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="label">Guardian CNIC (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. 15602-1234567-1"
                      className="input"
                      value={guardianCnic}
                      onChange={(e) => setGuardianCnic(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="label">Occupation (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. Business, Teaching"
                      className="input"
                      value={guardianOccupation}
                      onChange={(e) => setGuardianOccupation(e.target.value)}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="label">Residential Address</label>
                    <input
                      type="text"
                      placeholder="House / Street / Village / Mohalla"
                      className="input"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* CATEGORY 4: PORTAL ACCESS & CONFIRMATION */}
            {activeCategory === "review" && (
              <div key="cat-review" className="space-y-3.5">
                <div className="border-b border-slate-100 pb-2.5 dark:border-slate-800">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-brand-600" />
                    4. Portal Access & Final Review
                  </h2>
                </div>

                {/* Portal Account Toggles */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-brand-300 dark:border-slate-800 dark:bg-slate-800/50">
                    <input
                      type="checkbox"
                      checked={createParentLogin}
                      onChange={(e) => setCreateParentLogin(e.target.checked)}
                      className="mt-1 rounded text-brand-600"
                    />
                    <div>
                      <p className="text-sm font-bold text-slate-800 dark:text-white">
                        Create Parent Portal Login
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Login with phone/email · Default Password: <strong>Parent@123</strong>
                      </p>
                    </div>
                  </label>

                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-brand-300 dark:border-slate-800 dark:bg-slate-800/50">
                    <input
                      type="checkbox"
                      checked={createStudentLogin}
                      onChange={(e) => setCreateStudentLogin(e.target.checked)}
                      className="mt-1 rounded text-brand-600"
                    />
                    <div>
                      <p className="text-sm font-bold text-slate-800 dark:text-white">
                        Create Student Portal Login
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Login with Admission No · Default Password: <strong>Student@123</strong>
                      </p>
                    </div>
                  </label>
                </div>

                {/* Review Summary Cards */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Student Info
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectCategory("student")}
                        className="text-xs font-semibold text-brand-600 hover:underline"
                      >
                        Edit
                      </button>
                    </div>
                    <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                      {name || "— Not entered —"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      DOB: {dob || "—"} · Gender: {gender}
                    </p>
                    <p className="text-xs text-slate-500">
                      Blood Group: {bloodGroup || "N/A"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Academic Class
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectCategory("academic")}
                        className="text-xs font-semibold text-brand-600 hover:underline"
                      >
                        Edit
                      </button>
                    </div>
                    <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                      {selectedClass?.name || "—"} {selectedSection ? `· Sec ${selectedSection.name}` : ""}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Session: {selectedYear?.name || "Active Session"}
                    </p>
                    <p className="text-xs text-slate-500">
                      Roll No: {rollNo || "Auto-assigned"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Guardian & Address
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectCategory("guardian")}
                        className="text-xs font-semibold text-brand-600 hover:underline"
                      >
                        Edit
                      </button>
                    </div>
                    <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                      {guardianName || "— Not entered —"} ({guardianRelation})
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Phone: {guardianPhone || "—"}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {address || "No address provided"}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Category Step Navigation & Submit Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
              <div className="flex items-center gap-2">
                {currentIdx > 0 ? (
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="btn-secondary"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Previous
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onCancel}
                    className="btn-secondary"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {currentIdx < CATEGORIES.length - 1 ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="btn-primary"
                  >
                    Next: {CATEGORIES[currentIdx + 1].shortLabel}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="btn-primary"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Admitting Student…
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4" />
                        Confirm & Admit Student
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </form>
      </div>
  );
}
