import React, { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar";
import Navbar from "./components/Navbar";
import { ToastProvider } from "./components/Toast";
import Dashboard from "./pages/Dashboard";
import Portal from "./pages/Portal";
import Students, { StudentProfileModal } from "./pages/Students";
import StudentAdmission from "./pages/StudentAdmission";
import Teachers from "./pages/Teachers";
import Attendance from "./pages/Attendance";
import Fees from "./pages/Fees";
import Exams from "./pages/Exams";
import Timetable from "./pages/Timetable";
import Notices from "./pages/Notices";
import Reports from "./pages/Reports";
import UsersPage from "./pages/Users";
import Settings from "./pages/Settings";
import Login from "./pages/Login";
import ForcePasswordChangeModal from "./components/ForcePasswordChangeModal";
import RequireRole from "./components/RequireRole";
import { AuthProvider, useAuth } from "./lib/auth-context";
import { ThemeProvider } from "./lib/theme-context";
import { ROLES } from "./lib/permissions";
import { STUDENTS } from "./data/mock";
import { fetchStudentsFromAPI } from "./services/api";
import { School, Loader2, WifiOff, AlertTriangle, RefreshCw } from "lucide-react";
import schoolLogo from "./assets/school-logo.png";
import { useToast } from "./components/Toast";

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("UI ErrorBoundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center dark:bg-slate-950">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
            Something went wrong
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
            An unexpected display error occurred. Reloading the page usually resolves this right away.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-primary mt-5"
          >
            <RefreshCw className="h-4 w-4" />
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function AuthenticatedWorkspace() {
  const { isLoggingOut } = useAuth();
  const { push } = useToast();
  const [active, setActive] = useState("dashboard");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine === false : false
  );

  const [students, setStudents] = useState(STUDENTS);
  const [_isBackendConnected, setIsBackendConnected] = useState(false);
  const [viewStudent, setViewStudent] = useState(null);
  const [collectFeeOpen, setCollectFeeOpen] = useState(false);

  useEffect(() => {
    async function loadInitialData() {
      try {
        const liveStudents = await fetchStudentsFromAPI();
        if (Array.isArray(liveStudents) && liveStudents.length > 0) {
          setStudents(liveStudents);
          setIsBackendConnected(true);
        }
      } catch (_err) {
        // Fallback to initial mock state if server is offline
      }
    }
    loadInitialData();
  }, []);

  useEffect(() => {
    const handleOffline = () => {
      setIsOffline(true);
      push("Internet connection lost. Changes may not save until you reconnect.", "warning");
    };
    const handleOnline = () => {
      setIsOffline(false);
      push("Internet connection restored!", "success");
    };
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [push]);

  const navigate = (id) => {
    setActive(id);
    setMobileOpen(false);
    setQuery("");
  };

  const newAdmission = () => {
    setActive("student-admission");
    setMobileOpen(false);
  };

  const collectFee = () => {
    setActive("fees");
    setCollectFeeOpen(true);
  };

  const markAttendance = () => setActive("attendance");

  const renderContent = () => {
    switch (active) {
      case "dashboard":
        return (
          <Dashboard
            students={students}
            onNavigate={navigate}
            onNewAdmission={newAdmission}
            onMarkAttendance={markAttendance}
            onCollectFee={collectFee}
          />
        );
      case "portal":
        return (
          <RequireRole roles={[ROLES.PARENT, ROLES.STUDENT, ROLES.SUPER_ADMIN, ROLES.ADMIN]}>
            <Portal />
          </RequireRole>
        );
      case "students":
        return (
          <RequireRole roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.TEACHER]}>
            <Students
              globalQuery={query}
              onOpenAdd={newAdmission}
              onView={setViewStudent}
            />
          </RequireRole>
        );
      case "student-admission":
        return (
          <RequireRole roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.TEACHER]}>
            <StudentAdmission
              onCancel={() => setActive("students")}
              onSuccess={() => setActive("students")}
              onGoToSettings={() => setActive("settings")}
            />
          </RequireRole>
        );
      case "teachers":
        return (
          <RequireRole roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN]}>
            <Teachers globalQuery={query} />
          </RequireRole>
        );
      case "attendance":
        return (
          <RequireRole roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT, ROLES.PARENT]}>
            <Attendance students={students} />
          </RequireRole>
        );
      case "fees":
        return (
          <RequireRole roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.STUDENT, ROLES.PARENT]}>
            <Fees
              students={students}
              setStudents={setStudents}
              openCollect={collectFeeOpen}
              onCloseCollect={() => setCollectFeeOpen(false)}
            />
          </RequireRole>
        );
      case "exams":
        return (
          <RequireRole roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT, ROLES.PARENT]}>
            <Exams students={students} />
          </RequireRole>
        );
      case "timetable":
        return (
          <RequireRole roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT, ROLES.PARENT]}>
            <Timetable />
          </RequireRole>
        );
      case "reports":
        return (
          <RequireRole roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.TEACHER, ROLES.ACCOUNTANT]}>
            <Reports />
          </RequireRole>
        );
      case "notices":
        return (
          <RequireRole roles={Object.values(ROLES)}>
            <Notices />
          </RequireRole>
        );
      case "users":
        return (
          <RequireRole roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN]}>
            <UsersPage />
          </RequireRole>
        );
      case "settings":
        return (
          <RequireRole roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.TEACHER, ROLES.ACCOUNTANT]}>
            <Settings />
          </RequireRole>
        );
      default:
        return (
          <Dashboard
            students={students}
            onNavigate={navigate}
            onNewAdmission={newAdmission}
            onMarkAttendance={markAttendance}
            onCollectFee={collectFee}
          />
        );
    }
  };

  return (
    <div
      className={`flex h-screen overflow-hidden bg-[#eef2f6] dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-all duration-200 ease-out ${
        isLoggingOut ? "pointer-events-none opacity-0 scale-[0.99]" : "opacity-100 scale-100"
      }`}
    >
      <Sidebar
        active={active === "student-admission" ? "students" : active}
        onNavigate={navigate}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Navbar
          onOpenMobile={() => setMobileOpen(true)}
          onNewAdmission={newAdmission}
          query={query}
          onQueryChange={setQuery}
          onNavigate={navigate}
        />
        {isOffline && (
          <div className="flex items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-200">
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            <span>You are currently offline. Some features and saving changes require an active internet connection.</span>
          </div>
        )}
        <main className="flex-1 overflow-y-auto px-4 py-6 lg:px-8">
          <div key={active} className="animate-page-in">
            {renderContent()}
          </div>
        </main>
      </div>

      <StudentProfileModal student={viewStudent} onClose={() => setViewStudent(null)} />
      <ForcePasswordChangeModal />
    </div>
  );
}

function MainApp() {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-[#ffffff] p-1 shadow-md ring-1 ring-slate-200">
          <img
            src={schoolLogo}
            alt="Swat Ideal Academy"
            className="h-full w-full object-contain"
          />
        </div>
        <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
          <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
          <span>Loading…</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login />;
  }

  return <AuthenticatedWorkspace key={user?._id || user?.email || "authed"} />;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AppErrorBoundary>
          <AuthProvider>
            <MainApp />
          </AuthProvider>
        </AppErrorBoundary>
      </ToastProvider>
    </ThemeProvider>
  );
}
