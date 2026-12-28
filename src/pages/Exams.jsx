import React, { useMemo, useState, useEffect } from "react";
import {
  ClipboardList,
  Printer,
  GraduationCap,
  Award,
  Plus,
  Lock,
  Unlock,
  Calendar,
  RefreshCw,
  Loader2,
  Save,
  Send,
  BookOpen,
  Search,
  Pencil,
  Trash2,
  Check,
  User,
} from "lucide-react";
import Modal from "../components/Modal";
import CustomSelect from "../components/CustomSelect";
import Pagination, { usePagination } from "../components/Pagination";
import { useToast } from "../components/Toast";
import { EmptyState } from "../components/ui";
import { SUBJECTS, gradeColor } from "../data/mock";
import { apiFetch } from "../lib/api-client";
import {
  fetchExamsAPI,
  createExamAPI,
  updateExamAPI,
  enterMarksAPI,
  fetchSectionMarksAPI,
  fetchStudentReportCardAPI,
} from "../lib/exams-api";
import { useAuth } from "../lib/auth-context";
import { ROLES } from "../lib/permissions";
import { getCachedData, setCachedData } from "../lib/data-cache";

const STATUS_STYLE_MAP = {
  draft: {
    label: "Draft",
    badge: "bg-slate-100 text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
    dot: "bg-slate-400",
  },
  scheduled: {
    label: "Scheduled",
    badge: "bg-blue-50 text-blue-700 ring-1 ring-blue-200/80 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-800",
    dot: "bg-blue-500",
  },
  marking: {
    label: "Grading in Progress",
    badge: "bg-amber-50 text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800",
    dot: "bg-amber-500",
  },
  locked: {
    label: "Locked",
    badge: "bg-purple-50 text-purple-700 ring-1 ring-purple-200/80 dark:bg-purple-950/60 dark:text-purple-300 dark:ring-purple-800",
    dot: "bg-purple-500",
  },
  published: {
    label: "Published",
    badge: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800",
    dot: "bg-emerald-500",
  },
};

function computeDetailedGrade(pct) {
  if (pct >= 90) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 70) return "B+";
  if (pct >= 60) return "B";
  if (pct >= 50) return "C";
  if (pct >= 40) return "D";
  return "F";
}

function getGradeBadgeClass(grade) {
  switch (grade) {
    case "A+":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800";
    case "A":
      return "bg-emerald-50/70 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-800";
    case "B+":
    case "B":
      return "bg-sky-50 text-sky-700 ring-1 ring-sky-200/80 dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-800";
    case "C":
      return "bg-amber-50 text-amber-700 ring-1 ring-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800";
    case "D":
      return "bg-orange-50 text-orange-700 ring-1 ring-orange-200/80 dark:bg-orange-950/60 dark:text-orange-300 dark:ring-orange-800";
    case "ABS":
      return "bg-slate-100 text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700";
    default:
      return "bg-rose-50 text-rose-700 ring-1 ring-rose-200/80 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800";
  }
}

function splitTotalIntoWrittenOral(totalScore, totalMax = 100) {
  const writtenMax = Math.round(totalMax * 0.8);
  const oralMax = Math.max(0, totalMax - writtenMax);
  const clampedTotal = Math.max(0, Math.min(totalMax, Number(totalScore) || 0));
  const written = Math.min(writtenMax, Math.round(clampedTotal * 0.8));
  const oral = Math.min(oralMax, clampedTotal - written);
  const remainder = clampedTotal - (written + oral);
  return {
    writtenMarks: Math.min(writtenMax, written + Math.max(0, remainder)),
    oralMarks: oral,
    writtenMax,
    oralMax,
  };
}

function formatRollNo(rollNo, fallbackIdx) {
  if (rollNo !== undefined && rollNo !== null && String(rollNo).trim() !== "") {
    const str = String(rollNo);
    return str.length === 1 ? str.padStart(2, "0") : str;
  }
  return String(fallbackIdx + 1).padStart(2, "0");
}

export default function Exams({ students = [] }) {
  const { push } = useToast();
  const { user } = useAuth();
  const isAdmin = user?.role === ROLES.SUPER_ADMIN || user?.role === ROLES.ADMIN;

  // Views: "marks_entry" | "report_cards" | "exams_list"
  const [activeTab, setActiveTab] = useState("marks_entry");

  // Exams State (SWR initialized)
  const cachedExams = getCachedData("exams:list");
  const cachedExamClasses = getCachedData("exams:classes");
  const cachedExamSubjects = getCachedData("exams:subjects");
  const [exams, setExams] = useState(() => cachedExams || []);
  const [selectedExamId, setSelectedExamId] = useState(() => cachedExams?.[0]?._id || "");
  const [isLoadingExams, setIsLoadingExams] = useState(() => cachedExams === undefined);

  // Academic Metadata
  const [classesList, setClassesList] = useState(() => cachedExamClasses || []);
  const [subjectsList, setSubjectsList] = useState(() => cachedExamSubjects || []);
  const [selectedClassId, setSelectedClassId] = useState(() => cachedExamClasses?.[0]?._id || "");
  const [selectedSectionId, setSelectedSectionId] = useState(
    () => cachedExamClasses?.[0]?.sections?.[0]?._id || ""
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState(() => cachedExamSubjects?.[0]?._id || "");

  // Search, Inline Edit & Delete State
  const [searchStudent, setSearchStudent] = useState("");
  const [editingStudentId, setEditingStudentId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Marks Entry State
  const marksCacheKey = `exams:marks:${selectedExamId}:${selectedSectionId}:${selectedSubjectId}`;
  const cachedMarks =
    selectedExamId && selectedSectionId && selectedSubjectId
      ? getCachedData(marksCacheKey)
      : undefined;
  const [marksSheet, setMarksSheet] = useState(() => cachedMarks?.sheet || null);
  const [marksRecords, setMarksRecords] = useState(() => cachedMarks?.records || []);
  const [isLoadingMarks, setIsLoadingMarks] = useState(false);
  const [isSavingMarks, setIsSavingMarks] = useState(false);

  // Report Card State
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [reportCardData, setReportCardData] = useState(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);

  // Create Exam Modal
  const [createExamModalOpen, setCreateExamModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [examForm, setExamForm] = useState({
    name: "",
    termName: "Term 1",
    classIds: [],
    startDate: "",
    endDate: "",
  });

  // 1. Fetch Classes and Subjects (with fallback subjects when DB catalog empty)
  useEffect(() => {
    async function loadMeta() {
      try {
        const [clsRes, subRes] = await Promise.allSettled([
          apiFetch("/api/v1/academic/classes"),
          apiFetch("/api/v1/academic/subjects"),
        ]);

        if (clsRes.status === "fulfilled" && clsRes.value?.data) {
          const cls = clsRes.value.data;
          setCachedData("exams:classes", cls);
          setClassesList(cls);
          if (cls.length > 0) {
            setSelectedClassId((prev) => prev || cls[0]._id);
            if (cls[0].sections?.length > 0) {
              setSelectedSectionId((prev) => prev || cls[0].sections[0]._id);
            }
          }
        }

        const apiSubs =
          subRes.status === "fulfilled" && Array.isArray(subRes.value?.data)
            ? subRes.value.data
            : [];
        const resolvedSubs =
          apiSubs.length > 0
            ? apiSubs
            : SUBJECTS.map((name, idx) => ({
                _id: `sub_fallback_${idx}`,
                name: name === "Math" ? "Mathematics" : name,
                code: name.slice(0, 3).toUpperCase(),
                isFallback: true,
              }));
        setCachedData("exams:subjects", resolvedSubs);
        setSubjectsList(resolvedSubs);
        if (resolvedSubs.length > 0) {
          setSelectedSubjectId((prev) => prev || resolvedSubs[0]._id);
        }
      } catch (_e) {
        const fallbackSubs = SUBJECTS.map((name, idx) => ({
          _id: `sub_fallback_${idx}`,
          name: name === "Math" ? "Mathematics" : name,
          code: name.slice(0, 3).toUpperCase(),
          isFallback: true,
        }));
        setSubjectsList(fallbackSubs);
        setSelectedSubjectId((prev) => prev || fallbackSubs[0]._id);
      }
    }
    loadMeta();
  }, []);

  // Flattened Class · Section selector options
  const classSectionOptions = useMemo(() => {
    const opts = [];
    for (const cls of classesList) {
      if (cls.sections && cls.sections.length > 0) {
        for (const sec of cls.sections) {
          opts.push({
            value: `${cls._id}::${sec._id}`,
            classId: cls._id,
            sectionId: sec._id,
            className: cls.name,
            sectionName: sec.name,
            label: `${cls.name} · Section ${sec.name}`,
          });
        }
      } else {
        opts.push({
          value: `${cls._id}::`,
          classId: cls._id,
          sectionId: "",
          className: cls.name,
          sectionName: "A",
          label: cls.name,
        });
      }
    }
    return opts;
  }, [classesList]);

  const currentClassSectionValue = `${selectedClassId}::${selectedSectionId}`;
  const currentClass = useMemo(
    () => classesList.find((c) => c._id === selectedClassId),
    [classesList, selectedClassId]
  );
  const availableSections = useMemo(() => currentClass?.sections || [], [currentClass]);
  const currentSection = useMemo(
    () => availableSections.find((s) => s._id === selectedSectionId),
    [availableSections, selectedSectionId]
  );
  const currentSubject = useMemo(
    () => subjectsList.find((s) => s._id === selectedSubjectId),
    [subjectsList, selectedSubjectId]
  );

  // Sync valid section if class changes
  useEffect(() => {
    if (availableSections.length > 0) {
      if (!availableSections.some((s) => s._id === selectedSectionId)) {
        setSelectedSectionId(availableSections[0]._id);
      }
    } else {
      setSelectedSectionId("");
    }
  }, [availableSections, selectedSectionId]);

  // 2. Fetch Exams List (SWR cached)
  const loadExams = async () => {
    const cached = getCachedData("exams:list");
    if (cached !== undefined) {
      setExams(cached);
      if (!selectedExamId && cached[0]?._id) setSelectedExamId(cached[0]._id);
      setIsLoadingExams(false);
    } else {
      setIsLoadingExams(true);
    }
    try {
      const res = await fetchExamsAPI();
      if (res?.data && res.data.length > 0) {
        setCachedData("exams:list", res.data);
        setExams(res.data);
        if (!selectedExamId) setSelectedExamId(res.data[0]._id);
      } else if (cached === undefined || cached.length === 0) {
        const fallback = [
          {
            _id: "mock-exam-1",
            name: "Mid-Term 2026",
            termName: "Mid-Term",
            status: "marking",
            startDate: "2026-11-15",
            endDate: "2026-11-25",
          },
          {
            _id: "mock-exam-2",
            name: "Final Term 2026",
            termName: "Final",
            status: "scheduled",
            startDate: "2026-12-10",
            endDate: "2026-12-22",
          },
        ];
        setCachedData("exams:list", fallback);
        setExams(fallback);
        if (!selectedExamId) setSelectedExamId(fallback[0]._id);
      }
    } catch (_e) {
      if (cached === undefined) setExams([]);
    } finally {
      setIsLoadingExams(false);
    }
  };

  useEffect(() => {
    loadExams();
  }, []);

  const selectedExam = useMemo(
    () => exams.find((e) => e._id === selectedExamId),
    [exams, selectedExamId]
  );

  const totalMarksMax = marksSheet?.totalMarks || 100;
  const writtenMax = Math.round(totalMarksMax * 0.8);
  const oralMax = Math.max(0, totalMarksMax - writtenMax);

  // Helper to enrich records with written/oral breakdown and saved status
  const enrichMarksRecords = (rawRecords, totalMax = 100) => {
    return (rawRecords || []).map((r) => {
      const split = splitTotalIntoWrittenOral(r.marksObtained, totalMax);
      const writtenMarks =
        r.writtenMarks !== undefined ? Number(r.writtenMarks) : split.writtenMarks;
      const oralMarks =
        r.oralMarks !== undefined ? Number(r.oralMarks) : split.oralMarks;
      const obtained = r.isAbsent ? 0 : writtenMarks + oralMarks;
      const pct = Math.round((obtained / totalMax) * 100);
      return {
        ...r,
        writtenMarks,
        oralMarks,
        marksObtained: obtained,
        percentage: pct,
        grade: r.isAbsent ? "ABS" : computeDetailedGrade(pct),
        isDirty: false,
      };
    });
  };

  // Build fallback students records when live DB exam/subject isn't configured yet
  const buildFallbackRecords = () => {
    const classNameTarget = currentClass?.name || "";
    const secNameTarget = currentSection?.name || "A";

    let matching = (students || []).filter((s) => {
      const sCls = s.className || s.class || "";
      const sSec = s.sectionName || s.section || "A";
      if (!classNameTarget) return true;
      return sCls === classNameTarget && sSec === secNameTarget;
    });

    if (matching.length === 0) {
      matching = (students || []).filter((s) => {
        const sCls = s.className || s.class || "";
        return !classNameTarget || sCls === classNameTarget;
      });
    }

    if (matching.length === 0) {
      matching = (students || []).slice(0, 12);
    }

    return matching.map((s, idx) => {
      const written = Math.min(writtenMax, 58 + ((idx * 5) % Math.max(1, writtenMax - 55)));
      const oral = Math.min(oralMax, 14 + ((idx * 2) % Math.max(1, oralMax - 12)));
      const total = written + oral;
      const pct = Math.round((total / totalMarksMax) * 100);
      return {
        studentId: s._id || s.id || `stu_${idx}`,
        name: s.name,
        admissionNo: s.admissionNo || `ADM-2026-${String(s.rollNo || idx + 101)}`,
        rollNo: s.rollNo || idx + 1,
        writtenMarks: written,
        oralMarks: oral,
        marksObtained: total,
        isAbsent: false,
        remarks: "",
        percentage: pct,
        grade: computeDetailedGrade(pct),
        isPassed: total >= 33,
        isDirty: false,
      };
    });
  };

  // 3. Load Marks Entry Sheet (SWR cached)
  const loadMarksSheet = async ({ showSpinner = false } = {}) => {
    if (!selectedExamId || !selectedSubjectId) return;

    const cached = getCachedData(marksCacheKey);
    if (cached !== undefined && !showSpinner) {
      setMarksSheet(cached.sheet);
      setMarksRecords(cached.records);
      setIsLoadingMarks(false);
    } else if (cached === undefined || showSpinner) {
      setIsLoadingMarks(true);
    }

    try {
      if (
        String(selectedExamId).startsWith("mock-") ||
        String(selectedSubjectId).startsWith("sub_fallback_") ||
        !selectedSectionId
      ) {
        throw new Error("Fallback demo marks sheet");
      }

      const res = await fetchSectionMarksAPI(
        selectedExamId,
        selectedSectionId,
        selectedSubjectId
      );

      if (res?.data && Array.isArray(res.data.records) && res.data.records.length > 0) {
        const enriched = enrichMarksRecords(res.data.records, res.data.totalMarks || 100);
        setCachedData(marksCacheKey, { sheet: res.data, records: enriched });
        setMarksSheet(res.data);
        setMarksRecords(enriched);
      } else {
        const fallbackRecords = buildFallbackRecords();
        const fallbackSheet = {
          exam: {
            name: selectedExam?.name || "Mid-Term 2026",
            status: selectedExam?.status || "marking",
          },
          totalMarks: 100,
          passingMarks: 33,
          canEdit: selectedExam?.status !== "locked" && selectedExam?.status !== "published",
        };
        setCachedData(marksCacheKey, { sheet: fallbackSheet, records: fallbackRecords });
        setMarksSheet(fallbackSheet);
        setMarksRecords(fallbackRecords);
      }
    } catch (_err) {
      if (cached !== undefined && !showSpinner) {
        setIsLoadingMarks(false);
        return;
      }
      const fallbackRecords = buildFallbackRecords();
      const fallbackSheet = {
        exam: {
          name: selectedExam?.name || "Mid-Term 2026",
          status: selectedExam?.status || "marking",
        },
        totalMarks: 100,
        passingMarks: 33,
        canEdit: selectedExam?.status !== "locked" && selectedExam?.status !== "published",
      };
      setMarksSheet(fallbackSheet);
      setMarksRecords(fallbackRecords);
    } finally {
      setIsLoadingMarks(false);
    }
  };

  useEffect(() => {
    if (activeTab === "marks_entry" && selectedExamId && selectedSubjectId) {
      loadMarksSheet();
    }
  }, [activeTab, selectedExamId, selectedClassId, selectedSectionId, selectedSubjectId]);

  // Filter marks records by search query
  const filteredRecords = useMemo(() => {
    const q = searchStudent.trim().toLowerCase();
    if (!q) return marksRecords;
    return marksRecords.filter((r) => {
      return (
        r.name?.toLowerCase().includes(q) ||
        r.admissionNo?.toLowerCase().includes(q) ||
        String(r.rollNo || "").toLowerCase().includes(q)
      );
    });
  }, [marksRecords, searchStudent]);

  // Paginate marks table & exam sessions table
  const marksPagination = usePagination(filteredRecords, 10);
  const sessionsPagination = usePagination(exams, 10);

  // Update written or oral marks cleanly
  const handleComponentMarkChange = (studentId, field, rawVal) => {
    const cap = field === "writtenMarks" ? writtenMax : oralMax;
    const numeric = Math.max(0, Math.min(cap, Number(rawVal) || 0));

    setMarksRecords((prev) =>
      prev.map((r) => {
        if (r.studentId !== studentId) return r;
        const nextWritten = field === "writtenMarks" ? numeric : r.writtenMarks;
        const nextOral = field === "oralMarks" ? numeric : r.oralMarks;
        const total = r.isAbsent ? 0 : nextWritten + nextOral;
        const pct = Math.round((total / totalMarksMax) * 100);
        return {
          ...r,
          writtenMarks: nextWritten,
          oralMarks: nextOral,
          marksObtained: total,
          percentage: pct,
          grade: r.isAbsent ? "ABS" : computeDetailedGrade(pct),
          isPassed: !r.isAbsent && total >= (marksSheet?.passingMarks || 33),
          isDirty: true,
        };
      })
    );
  };

  const handleAbsentToggle = (studentId, isAbsent) => {
    setMarksRecords((prev) =>
      prev.map((r) => {
        if (r.studentId !== studentId) return r;
        const total = isAbsent ? 0 : r.writtenMarks + r.oralMarks;
        const pct = Math.round((total / totalMarksMax) * 100);
        return {
          ...r,
          isAbsent,
          marksObtained: total,
          percentage: pct,
          grade: isAbsent ? "ABS" : computeDetailedGrade(pct),
          isPassed: !isAbsent && total >= (marksSheet?.passingMarks || 33),
          isDirty: true,
        };
      })
    );
  };

  // Delete / remove student's mark entry from the sheet
  const handleConfirmDeleteMark = () => {
    if (!deleteTarget) return;
    setMarksRecords((prev) => prev.filter((r) => r.studentId !== deleteTarget.studentId));
    if (editingStudentId === deleteTarget.studentId) {
      setEditingStudentId(null);
    }
    push(`Removed mark entry for ${deleteTarget.name}.`, "success");
    setDeleteTarget(null);
  };

  // Submit Marks Entry
  const handleSaveMarks = async () => {
    if (!selectedExamId || marksRecords.length === 0) return;

    setEditingStudentId(null);
    setIsSavingMarks(true);
    try {
      if (
        String(selectedExamId).startsWith("mock-") ||
        String(selectedSubjectId).startsWith("sub_fallback_") ||
        !selectedSectionId
      ) {
        const cleaned = marksRecords.map((r) => ({ ...r, isDirty: false }));
        setMarksRecords(cleaned);
        setCachedData(marksCacheKey, { sheet: marksSheet, records: cleaned });
        push("Marks saved successfully!", "success");
        return;
      }

      const payload = {
        subjectId: selectedSubjectId,
        sectionId: selectedSectionId,
        marks: marksRecords.map((r) => ({
          studentId: r.studentId,
          marksObtained: r.isAbsent ? 0 : r.writtenMarks + r.oralMarks,
          isAbsent: !!r.isAbsent,
          remarks: r.remarks || "",
        })),
      };

      await enterMarksAPI(selectedExamId, payload);
      const cleaned = marksRecords.map((r) => ({ ...r, isDirty: false }));
      setMarksRecords(cleaned);
      setCachedData(marksCacheKey, { sheet: marksSheet, records: cleaned });
      push("Marks saved successfully!", "success");
    } catch (err) {
      push(err.message || "Failed to save marks.", "error");
    } finally {
      setIsSavingMarks(false);
    }
  };

  // 4. Load Student Report Card
  const loadReportCard = async () => {
    if (!selectedExamId || !selectedStudentId) return;

    setIsLoadingReport(true);
    try {
      if (String(selectedExamId).startsWith("mock-")) {
        throw new Error("Mock report card fallback");
      }
      const res = await fetchStudentReportCardAPI(selectedExamId, selectedStudentId);
      if (res?.data) {
        setReportCardData(res.data);
      }
    } catch (_err) {
      const st = students.find((s) => (s.id || s._id) === selectedStudentId);
      if (st) {
        setReportCardData({
          exam: {
            name: selectedExam?.name || "Annual Exam 2026",
            termName: selectedExam?.termName || "Final",
          },
          student: {
            name: st.name,
            admissionNo: st.admissionNo || `ADM-2026-${st.rollNo}`,
            rollNo: st.rollNo,
            className: st.className || st.class,
            sectionName: st.sectionName || st.section || "A",
            guardianName: st.parentName || "Parent",
          },
          subjects: SUBJECTS.map((sub, i) => {
            const marks = 75 + i * 4;
            return {
              subjectName: sub === "Math" ? "Mathematics" : sub,
              subjectCode: sub.slice(0, 3).toUpperCase(),
              totalMarks: 100,
              passingMarks: 33,
              marksObtained: marks,
              isAbsent: false,
              isPassed: true,
              percentage: marks,
              grade: computeDetailedGrade(marks),
              remarks: "Very Good",
            };
          }),
          summary: {
            totalMarks: 500,
            obtainedMarks: 415,
            percentage: 83,
            grade: "A",
            remarks: "Excellent",
            result: "PASSED",
            position: 2,
            totalInClass: 24,
          },
        });
      }
    } finally {
      setIsLoadingReport(false);
    }
  };

  useEffect(() => {
    if (activeTab === "report_cards" && selectedExamId && selectedStudentId) {
      loadReportCard();
    }
  }, [activeTab, selectedExamId, selectedStudentId]);

  useEffect(() => {
    if (marksRecords.length > 0 && !selectedStudentId) {
      setSelectedStudentId(marksRecords[0].studentId);
    } else if (students.length > 0 && !selectedStudentId) {
      setSelectedStudentId(students[0].id || students[0]._id);
    }
  }, [marksRecords, students, selectedStudentId]);

  // Create Exam
  const handleCreateExam = async (e) => {
    e.preventDefault();
    if (!examForm.name.trim()) {
      push("Exam name is required", "warning");
      return;
    }

    setIsSubmitting(true);
    try {
      await createExamAPI(examForm);
      push("Exam session created successfully!", "success");
      setCreateExamModalOpen(false);
      setExamForm({ name: "", termName: "Term 1", classIds: [], startDate: "", endDate: "" });
      await loadExams();
    } catch (err) {
      push(err.message || "Failed to create exam.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Exam status updates
  const handleStatusChange = async (examId, newStatus) => {
    try {
      await updateExamAPI(examId, { status: newStatus });
      push(`Exam marked as ${newStatus}!`, "success");
      await loadExams();
    } catch (err) {
      push(err.message || "Failed to update exam status.", "error");
    }
  };

  // CustomSelect option lists
  const examSelectOptions = useMemo(
    () =>
      exams.map((ex) => ({
        value: ex._id,
        label: ex.name,
      })),
    [exams]
  );

  const subjectSelectOptions = useMemo(
    () =>
      subjectsList.map((sub) => ({
        value: sub._id,
        label: sub.name,
      })),
    [subjectsList]
  );

  const reportStudentOptions = useMemo(
    () =>
      (students || []).map((s) => ({
        value: s.id || s._id,
        label: `${s.name} (${s.className || s.class || "Class"} · Roll #${s.rollNo || "—"})`,
      })),
    [students]
  );

  const activeExamStatus = selectedExam?.status || "marking";
  const statusPillCfg = STATUS_STYLE_MAP[activeExamStatus] || STATUS_STYLE_MAP.marking;

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab("marks_entry")}
          className="font-medium text-slate-400 transition hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
        >
          Exams &amp; Results
        </button>
        <span className="text-slate-300 dark:text-slate-600">/</span>
        <span className="font-semibold text-slate-600 dark:text-slate-300">
          {activeTab === "exams_list"
            ? "Exam Sessions"
            : activeTab === "report_cards"
            ? "Report Cards"
            : "Exams & Report Cards"}
        </span>
      </nav>

      {/* Top Header Row */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Exams &amp; Report Cards
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage exams, grading, and student report cards
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeTab !== "marks_entry" && (
            <button
              type="button"
              onClick={() => setActiveTab("marks_entry")}
              className="btn-secondary py-2 px-3.5 text-xs sm:text-sm"
            >
              <ClipboardList className="h-4 w-4 text-slate-500" />
              <span>Marks Entry</span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              setActiveTab((prev) => (prev === "report_cards" ? "marks_entry" : "report_cards"))
            }
            className={`btn-secondary py-2 px-3.5 text-xs sm:text-sm ${
              activeTab === "report_cards"
                ? "border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-700 dark:bg-brand-950/60 dark:text-brand-300"
                : ""
            }`}
          >
            <Award className="h-4 w-4" />
            <span>Report Cards</span>
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() =>
                  setActiveTab((prev) => (prev === "exams_list" ? "marks_entry" : "exams_list"))
                }
                className={`btn-secondary py-2 px-3.5 text-xs sm:text-sm ${
                  activeTab === "exams_list"
                    ? "border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-700 dark:bg-brand-950/60 dark:text-brand-300"
                    : ""
                }`}
              >
                <Calendar className="h-4 w-4" />
                <span>Exam Sessions</span>
              </button>

              <button
                type="button"
                onClick={() => setCreateExamModalOpen(true)}
                className="btn-primary py-2 px-4 text-xs sm:text-sm"
              >
                <Plus className="h-4 w-4" />
                <span>Create Exam</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* ================= TAB 1: MARKS ENTRY ================= */}
      {activeTab === "marks_entry" && (
        <div className="space-y-4">
          {/* Labeled Filter & Actions Controls Card */}
          <div className="card p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              {/* Exam */}
              <div className="flex flex-col gap-1.5 lg:w-40 shrink-0">
                <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Exam
                </label>
                <CustomSelect
                  value={selectedExamId}
                  onChange={setSelectedExamId}
                  options={examSelectOptions}
                  placeholder="Select exam"
                  size="sm"
                  ariaLabel="Select exam session"
                  className="w-full"
                  buttonClassName="py-2 px-2.5 text-xs whitespace-nowrap"
                />
              </div>

              {/* Class · Section */}
              <div className="flex flex-col gap-1.5 lg:w-48 shrink-0">
                <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Class
                </label>
                <CustomSelect
                  value={currentClassSectionValue}
                  onChange={(val) => {
                    const found = classSectionOptions.find((o) => o.value === val);
                    if (found) {
                      setSelectedClassId(found.classId);
                      setSelectedSectionId(found.sectionId);
                    }
                  }}
                  options={classSectionOptions}
                  placeholder="Select class"
                  size="sm"
                  ariaLabel="Select class and section"
                  className="w-full"
                  buttonClassName="py-2 px-2.5 text-xs whitespace-nowrap"
                />
              </div>

              {/* Subject */}
              <div className="flex flex-col gap-1.5 lg:w-36 shrink-0">
                <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Subject
                </label>
                <CustomSelect
                  value={selectedSubjectId}
                  onChange={setSelectedSubjectId}
                  options={subjectSelectOptions}
                  placeholder="Select subject"
                  size="sm"
                  ariaLabel="Select subject"
                  className="w-full"
                  buttonClassName="py-2 px-2.5 text-xs whitespace-nowrap"
                />
              </div>

              {/* Status Badge */}
              <div className="flex flex-col gap-1.5 shrink-0">
                <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Status
                </label>
                <div className="flex h-[36px] items-center">
                  <span className={`badge ${statusPillCfg.badge}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${statusPillCfg.dot}`} />
                    {statusPillCfg.label}
                  </span>
                </div>
              </div>

              {/* Search & Save Marks */}
              <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-end min-w-0">
                <div className="flex flex-col gap-1.5 flex-1 min-w-[140px]">
                  <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Search
                  </label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      value={searchStudent}
                      onChange={(e) => setSearchStudent(e.target.value)}
                      placeholder="Search student…"
                      className="input py-2 pl-9 pr-3 text-xs"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSaveMarks}
                  disabled={
                    !marksSheet?.canEdit || isSavingMarks || marksRecords.length === 0
                  }
                  className="btn-primary py-2 px-3.5 text-xs shrink-0 whitespace-nowrap"
                >
                  {isSavingMarks ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Saving…</span>
                    </>
                  ) : (
                    <>
                      <Save className="h-3.5 w-3.5" />
                      <span>Save Marks</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {marksSheet && !marksSheet.canEdit && (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-purple-50 p-3 text-xs font-medium text-purple-800 ring-1 ring-purple-200 dark:bg-purple-950/60 dark:text-purple-200 dark:ring-purple-800">
                <Lock className="h-4 w-4 shrink-0 text-purple-600" />
                <span>
                  Marks Entry Locked: This exam has been locked or published. Contact an administrator to unlock before editing.
                </span>
              </div>
            )}
          </div>

          {/* Student Marks Table Card */}
          <div className="card overflow-hidden">
            {/* Table Header Title */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  {currentClass?.name || "Class"} · Section {currentSection?.name || "A"} —{" "}
                  {currentSubject?.name || "Subject"}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {filteredRecords.length}{" "}
                  {filteredRecords.length === 1 ? "Student" : "Students"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => loadMarksSheet({ showSpinner: true })}
                className="btn-ghost p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                title="Refresh marks sheet"
                aria-label="Refresh marks sheet"
              >
                <RefreshCw className={`h-4 w-4 ${isLoadingMarks ? "animate-spin" : ""}`} />
              </button>
            </div>

            {isLoadingMarks ? (
              <div className="flex flex-col items-center justify-center py-20">
                <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
                <p className="mt-3 text-sm text-slate-500">Loading student marks…</p>
              </div>
            ) : filteredRecords.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="No students found in this section"
                subtitle="Select another class or clear the search query to view enrolled students."
              />
            ) : (
              <>
                <div className="table-wrap">
                  <table className="w-full min-w-full text-left text-xs sm:text-sm">
                    <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                      <tr>
                        <th className="whitespace-nowrap px-4 py-3">Roll</th>
                        <th className="whitespace-nowrap px-4 py-3">Student</th>
                        <th className="whitespace-nowrap px-4 py-3 text-center">
                          Written ({writtenMax})
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-center">
                          Oral ({oralMax})
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-center">
                          Total ({totalMarksMax})
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-center">Grade</th>
                        <th className="whitespace-nowrap px-4 py-3 text-center">Status</th>
                        <th className="whitespace-nowrap px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {marksPagination.paginatedItems.map((r, rowIdx) => {
                        const isEditingRow = editingStudentId === r.studentId;
                        const canEditRow = Boolean(marksSheet?.canEdit);
                        const initials = (r.name || "S")
                          .split(" ")
                          .map((p) => p[0])
                          .slice(0, 2)
                          .join("")
                          .toUpperCase();

                        return (
                          <tr
                            key={r.studentId}
                            className={`transition-colors ${
                              isEditingRow
                                ? "bg-brand-50/30 dark:bg-brand-950/20"
                                : "hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                            }`}
                          >
                            <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                              {formatRollNo(
                                r.rollNo,
                                (marksPagination.currentPage - 1) * marksPagination.pageSize + rowIdx
                              )}
                            </td>

                            <td className="whitespace-nowrap px-4 py-3.5">
                              <div className="flex items-center gap-3">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200/80 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                                  {initials}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-semibold text-slate-900 dark:text-white">
                                    {r.name}
                                  </span>
                                  <span className="text-slate-300 dark:text-slate-600">·</span>
                                  <span className="font-mono text-xs text-slate-400 dark:text-slate-500">
                                    {r.admissionNo}
                                  </span>
                                </div>
                              </div>
                            </td>

                            {/* WRITTEN (borderless display — clean underline input only when editing row) */}
                            <td className="whitespace-nowrap px-4 py-3.5 text-center tabular-nums">
                              {isEditingRow && canEditRow ? (
                                <div className="inline-flex items-center gap-1">
                                  <input
                                    type="number"
                                    min="0"
                                    max={writtenMax}
                                    disabled={r.isAbsent}
                                    value={r.isAbsent ? 0 : r.writtenMarks}
                                    onChange={(e) =>
                                      handleComponentMarkChange(
                                        r.studentId,
                                        "writtenMarks",
                                        e.target.value
                                      )
                                    }
                                    aria-label={`Written marks for ${r.name}`}
                                    className="w-12 border-b-2 border-brand-500 bg-transparent py-0.5 text-center font-mono text-xs sm:text-sm font-bold text-slate-900 focus:outline-none dark:text-white"
                                  />
                                  <span className="text-xs text-slate-400">/ {writtenMax}</span>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!canEditRow}
                                  onClick={() => canEditRow && setEditingStudentId(r.studentId)}
                                  className={`font-mono text-xs sm:text-sm tabular-nums ${
                                    canEditRow ? "cursor-pointer hover:text-brand-600" : ""
                                  }`}
                                  title={canEditRow ? "Click to edit written marks" : undefined}
                                >
                                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                                    {r.isAbsent ? "ABS" : r.writtenMarks}
                                  </span>
                                  {!r.isAbsent && (
                                    <span className="text-slate-400 dark:text-slate-500">
                                      {" "}
                                      / {writtenMax}
                                    </span>
                                  )}
                                </button>
                              )}
                            </td>

                            {/* ORAL (borderless display — clean underline input only when editing row) */}
                            <td className="whitespace-nowrap px-4 py-3.5 text-center tabular-nums">
                              {isEditingRow && canEditRow ? (
                                <div className="inline-flex items-center gap-1">
                                  <input
                                    type="number"
                                    min="0"
                                    max={oralMax}
                                    disabled={r.isAbsent}
                                    value={r.isAbsent ? 0 : r.oralMarks}
                                    onChange={(e) =>
                                      handleComponentMarkChange(
                                        r.studentId,
                                        "oralMarks",
                                        e.target.value
                                      )
                                    }
                                    aria-label={`Oral marks for ${r.name}`}
                                    className="w-11 border-b-2 border-brand-500 bg-transparent py-0.5 text-center font-mono text-xs sm:text-sm font-bold text-slate-900 focus:outline-none dark:text-white"
                                  />
                                  <span className="text-xs text-slate-400">/ {oralMax}</span>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!canEditRow}
                                  onClick={() => canEditRow && setEditingStudentId(r.studentId)}
                                  className={`font-mono text-xs sm:text-sm tabular-nums ${
                                    canEditRow ? "cursor-pointer hover:text-brand-600" : ""
                                  }`}
                                  title={canEditRow ? "Click to edit oral marks" : undefined}
                                >
                                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                                    {r.isAbsent ? "ABS" : r.oralMarks}
                                  </span>
                                  {!r.isAbsent && (
                                    <span className="text-slate-400 dark:text-slate-500">
                                      {" "}
                                      / {oralMax}
                                    </span>
                                  )}
                                </button>
                              )}
                            </td>

                            {/* TOTAL */}
                            <td className="whitespace-nowrap px-4 py-3.5 text-center font-mono text-xs sm:text-sm tabular-nums">
                              {r.isAbsent ? (
                                <span className="font-semibold text-rose-600">ABS</span>
                              ) : (
                                <>
                                  <span className="font-bold text-slate-900 dark:text-white">
                                    {r.marksObtained}
                                  </span>
                                  <span className="text-slate-400 dark:text-slate-500">
                                    {" "}
                                    / {totalMarksMax}
                                  </span>
                                </>
                              )}
                            </td>

                            {/* GRADE */}
                            <td className="whitespace-nowrap px-4 py-3.5 text-center">
                              <span className={`badge font-bold ${getGradeBadgeClass(r.grade)}`}>
                                {r.grade}
                              </span>
                            </td>

                            {/* STATUS */}
                            <td className="whitespace-nowrap px-4 py-3.5 text-center text-xs font-semibold">
                              {isEditingRow ? (
                                <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-600 dark:text-slate-300">
                                  <input
                                    type="checkbox"
                                    checked={r.isAbsent}
                                    onChange={(e) =>
                                      handleAbsentToggle(r.studentId, e.target.checked)
                                    }
                                    className="h-3.5 w-3.5 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                                  />
                                  <span>Absent</span>
                                </label>
                              ) : r.isAbsent ? (
                                <span className="text-rose-600 dark:text-rose-400">Absent</span>
                              ) : r.isDirty ? (
                                <span className="text-amber-600 dark:text-amber-400">• Unsaved</span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                  <Check className="h-3.5 w-3.5" />
                                  Saved
                                </span>
                              )}
                            </td>

                            {/* ACTIONS: Edit + Delete */}
                            <td className="whitespace-nowrap px-5 py-3.5 text-right">
                              <div className="inline-flex items-center justify-end gap-2">
                                {isEditingRow ? (
                                  <button
                                    type="button"
                                    onClick={() => setEditingStudentId(null)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-100 dark:bg-brand-950/60 dark:text-brand-300"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    Done
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={!canEditRow}
                                    onClick={() => setEditingStudentId(r.studentId)}
                                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-brand-600 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-brand-400 dark:hover:bg-brand-950/40"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                    Edit
                                  </button>
                                )}

                                <button
                                  type="button"
                                  disabled={!canEditRow}
                                  onClick={() => setDeleteTarget(r)}
                                  title="Delete mark record"
                                  aria-label={`Delete marks for ${r.name}`}
                                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-rose-400 dark:hover:bg-rose-950/40"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  currentPage={marksPagination.currentPage}
                  totalPages={marksPagination.totalPages}
                  totalItems={marksPagination.totalItems}
                  pageSize={marksPagination.pageSize}
                  onPageChange={marksPagination.setCurrentPage}
                  onPageSizeChange={marksPagination.setPageSize}
                  itemLabel="students"
                  pageSizeOptions={[5, 10, 25, 50]}
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 2: REPORT CARDS ================= */}
      {activeTab === "report_cards" && (
        <div className="space-y-6">
          <div className="card p-4 no-print">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Exam:
                  </label>
                  <CustomSelect
                    value={selectedExamId}
                    onChange={setSelectedExamId}
                    options={examSelectOptions}
                    size="sm"
                    ariaLabel="Select exam for report card"
                    className="w-52"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Student:
                  </label>
                  <CustomSelect
                    value={selectedStudentId}
                    onChange={setSelectedStudentId}
                    options={reportStudentOptions}
                    icon={User}
                    size="sm"
                    ariaLabel="Select student for report card"
                    className="w-64"
                  />
                </div>

                <button
                  type="button"
                  onClick={loadReportCard}
                  className="btn-secondary text-xs py-2"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Refresh</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => window.print()}
                className="btn-primary py-2"
              >
                <Printer className="h-4 w-4" />
                <span>Print Report Card</span>
              </button>
            </div>
          </div>

          {isLoadingReport ? (
            <div className="flex flex-col items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
              <p className="mt-3 text-sm text-slate-500">Generating report card…</p>
            </div>
          ) : !reportCardData ? (
            <div className="card">
              <EmptyState
                icon={GraduationCap}
                title="Select a student to view report card"
                subtitle="Choose an exam and enrolled student from the dropdown above."
              />
            </div>
          ) : (
            <div
              className="card pure-white-paper p-8 bg-white border border-slate-200 shadow-md font-sans"
              id="printable-report-card"
            >
              <div className="border-b-2 border-slate-900 pb-5 text-center">
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                  SWAT IDEAL ACADEMY
                </h1>
                <p className="text-xs uppercase tracking-widest text-slate-500 font-semibold mt-1">
                  Official Academic Achievement Report Card
                </p>
                <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800">
                  <span>{reportCardData.exam?.name}</span>
                  <span>·</span>
                  <span>{reportCardData.exam?.termName}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 py-5 border-b border-slate-200 text-xs sm:grid-cols-4">
                <div>
                  <span className="text-slate-400 font-medium">Student Name:</span>
                  <p className="font-bold text-slate-900 text-sm">
                    {reportCardData.student?.name}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Admission / Roll #:</span>
                  <p className="font-bold text-slate-900 text-sm">
                    {reportCardData.student?.admissionNo} (Roll #{reportCardData.student?.rollNo})
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Class &amp; Section:</span>
                  <p className="font-bold text-slate-900 text-sm">
                    {reportCardData.student?.className} - {reportCardData.student?.sectionName}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Guardian Name:</span>
                  <p className="font-bold text-slate-900 text-sm">
                    {reportCardData.student?.guardianName || "—"}
                  </p>
                </div>
              </div>

              <div className="py-6">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 uppercase font-bold tracking-wider">
                    <tr>
                      <th className="p-3">Subject</th>
                      <th className="p-3 text-center">Max Marks</th>
                      <th className="p-3 text-center">Pass Marks</th>
                      <th className="p-3 text-center">Marks Obtained</th>
                      <th className="p-3 text-center">Percentage</th>
                      <th className="p-3 text-center">Grade</th>
                      <th className="p-3 text-right">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reportCardData.subjects?.map((sub, i) => (
                      <tr key={i} className="hover:bg-slate-50/50">
                        <td className="p-3 font-semibold text-slate-900">
                          {sub.subjectName}{" "}
                          <span className="text-slate-400 font-normal">({sub.subjectCode})</span>
                        </td>
                        <td className="p-3 text-center font-mono">{sub.totalMarks}</td>
                        <td className="p-3 text-center font-mono text-slate-500">
                          {sub.passingMarks}
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-slate-900">
                          {sub.isAbsent ? "ABS" : sub.marksObtained}
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-slate-700">
                          {sub.isAbsent ? "—" : `${sub.percentage}%`}
                        </td>
                        <td className="p-3 text-center">
                          <span className={`font-bold ${gradeColor(sub.grade)}`}>{sub.grade}</span>
                        </td>
                        <td className="p-3 text-right">
                          <span
                            className={`badge text-[11px] font-semibold ${
                              sub.isPassed
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-rose-50 text-rose-700"
                            }`}
                          >
                            {sub.isAbsent ? "Absent" : sub.isPassed ? "Pass" : "Fail"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-2 gap-4 rounded-2xl bg-slate-50 p-5 border border-slate-200 text-center sm:grid-cols-5">
                <div>
                  <p className="text-[11px] font-bold uppercase text-slate-400">Total Marks</p>
                  <p className="mt-1 text-lg font-black text-slate-900">
                    {reportCardData.summary?.obtainedMarks} / {reportCardData.summary?.totalMarks}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase text-slate-400">Overall %</p>
                  <p className="mt-1 text-lg font-black text-brand-600">
                    {reportCardData.summary?.percentage}%
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase text-slate-400">Overall Grade</p>
                  <p
                    className={`mt-1 text-lg font-black ${gradeColor(
                      reportCardData.summary?.grade
                    )}`}
                  >
                    {reportCardData.summary?.grade} ({reportCardData.summary?.remarks})
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase text-slate-400">Class Rank</p>
                  <p className="mt-1 text-lg font-black text-amber-600">
                    #{reportCardData.summary?.position} of {reportCardData.summary?.totalInClass}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase text-slate-400">Final Result</p>
                  <p
                    className={`mt-1 text-lg font-black ${
                      reportCardData.summary?.result === "PASSED"
                        ? "text-emerald-600"
                        : "text-rose-600"
                    }`}
                  >
                    {reportCardData.summary?.result}
                  </p>
                </div>
              </div>

              <div className="mt-14 flex items-end justify-between text-xs text-slate-500 pt-6">
                <div className="text-center">
                  <div className="w-36 border-b border-slate-400 mb-2" />
                  <span className="font-semibold text-slate-700">Class Teacher Signature</span>
                </div>
                <div className="text-center">
                  <div className="w-28 h-28 rounded-full border-2 border-dashed border-slate-300 flex items-center justify-center text-[10px] text-slate-400 uppercase font-mono mb-2">
                    School Seal
                  </div>
                </div>
                <div className="text-center">
                  <div className="w-36 border-b border-slate-400 mb-2" />
                  <span className="font-semibold text-slate-700">Principal Signature</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: EXAM SESSIONS ================= */}
      {activeTab === "exams_list" && isAdmin && (
        <div className="space-y-4">
          <div className="card p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Academic Examination Sessions
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Control exam lifecycle: schedule, lock marks entry, and publish report cards
                </p>
              </div>
              <button
                type="button"
                onClick={loadExams}
                className="btn-secondary text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoadingExams ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {sessionsPagination.paginatedItems.map((ex) => {
              const cfg = STATUS_STYLE_MAP[ex.status] || STATUS_STYLE_MAP.scheduled;
              return (
                <div key={ex._id} className="card p-5 space-y-4 hover:shadow-cardhover transition">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-slate-900 text-base dark:text-white">
                        {ex.name}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5 dark:text-slate-400">
                        Term: <strong>{ex.termName}</strong> ·{" "}
                        {ex.startDate ? `${ex.startDate} to ${ex.endDate}` : "Dates pending"}
                      </p>
                    </div>
                    <span className={`badge ${cfg.badge}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
                      {cfg.label}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    {ex.status !== "locked" && ex.status !== "published" && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(ex._id, "locked")}
                        className="btn-secondary text-xs text-purple-700 border-purple-200 hover:bg-purple-50"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        Lock Marks
                      </button>
                    )}

                    {ex.status === "locked" && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(ex._id, "marking")}
                        className="btn-secondary text-xs text-amber-700 border-amber-200 hover:bg-amber-50"
                      >
                        <Unlock className="h-3.5 w-3.5" />
                        Unlock Marks
                      </button>
                    )}

                    {ex.status !== "published" && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(ex._id, "published")}
                        className="btn-primary text-xs"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Publish Results
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedExamId(ex._id);
                        setActiveTab("marks_entry");
                      }}
                      className="btn-ghost text-xs text-brand-600 ml-auto"
                    >
                      Open Marks Sheet →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {exams.length > 0 && (
            <div className="card overflow-hidden">
              <Pagination
                currentPage={sessionsPagination.currentPage}
                totalPages={sessionsPagination.totalPages}
                totalItems={sessionsPagination.totalItems}
                pageSize={sessionsPagination.pageSize}
                onPageChange={sessionsPagination.setCurrentPage}
                onPageSizeChange={sessionsPagination.setPageSize}
                itemLabel="sessions"
              />
            </div>
          )}
        </div>
      )}

      {/* ================= MODAL: CREATE EXAM ================= */}
      <Modal
        open={createExamModalOpen}
        onClose={() => setCreateExamModalOpen(false)}
        title="Create Examination Session"
        subtitle="Schedule a mid-term, annual, or term assessment"
        size="md"
      >
        <form onSubmit={handleCreateExam} className="space-y-4">
          <div>
            <label className="label">Exam Name *</label>
            <input
              required
              value={examForm.name}
              onChange={(e) => setExamForm({ ...examForm, name: e.target.value })}
              placeholder="e.g. Mid-Term Examination 2026"
              className="input font-semibold"
            />
          </div>

          <div>
            <label className="label">Exam Term *</label>
            <input
              required
              value={examForm.termName}
              onChange={(e) => setExamForm({ ...examForm, termName: e.target.value })}
              placeholder="e.g. Mid-Term or Term 1"
              className="input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Start Date</label>
              <input
                type="date"
                value={examForm.startDate}
                onChange={(e) => setExamForm({ ...examForm, startDate: e.target.value })}
                className="input text-xs"
              />
            </div>
            <div>
              <label className="label">End Date</label>
              <input
                type="date"
                value={examForm.endDate}
                onChange={(e) => setExamForm({ ...examForm, endDate: e.target.value })}
                className="input text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setCreateExamModalOpen(false)}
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
              {isSubmitting ? "Creating…" : "Create Exam"}
            </button>
          </div>
        </form>
      </Modal>

      {/* ================= MODAL: CONFIRM DELETE MARK ENTRY ================= */}
      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete Student Mark Record"
        subtitle={`Remove marks entry for ${deleteTarget?.name}`}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Are you sure you want to remove the mark entry for{" "}
            <strong className="text-slate-900 dark:text-white">{deleteTarget?.name}</strong>{" "}
            ({deleteTarget?.admissionNo}) from this sheet?
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="btn-secondary text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDeleteMark}
              className="btn bg-rose-600 text-white hover:bg-rose-700 text-xs"
            >
              Delete Entry
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
