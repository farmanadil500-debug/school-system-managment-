import React, { useState } from "react";
import { useAuth } from "../lib/auth-context";
import { formatErrorMessage } from "../lib/error-utils";
import {
  Lock,
  User,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  ShieldCheck,
  LogIn,
  BookOpen,
  Info,
} from "lucide-react";
import loginBg from "../assets/login-bg.jpg";

export default function Login() {
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState(() => {
    try {
      return localStorage.getItem("apex_remember_id") || "";
    } catch {
      return "";
    }
  });
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return !!localStorage.getItem("apex_remember_id");
    } catch {
      return false;
    }
  });
  const [showPassword, setShowPassword] = useState(false);
  const [forgotNotice, setForgotNotice] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setForgotNotice(false);
    setIsLoading(true);

    try {
      if (rememberMe && identifier.trim()) {
        localStorage.setItem("apex_remember_id", identifier.trim());
      } else {
        localStorage.removeItem("apex_remember_id");
      }
    } catch {
      // ignore
    }

    try {
      await login(identifier, password);
    } catch (err) {
      setError(
        formatErrorMessage(err, "Incorrect username/email or password. Please try again.")
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      style={{
        background:
          "linear-gradient(180deg, #07387f 0%, #062b63 52%, #041b42 100%)",
        colorScheme: "light",
      }}
      className="relative flex min-h-[100dvh] w-full flex-col items-center justify-start overflow-x-hidden px-4 pt-[clamp(200px,55vw,410px)] pb-6 animate-fade-in lg:h-screen lg:min-h-0 lg:w-screen lg:flex-row lg:items-center lg:justify-end lg:overflow-hidden lg:p-0 lg:pr-10 xl:pr-16"
    >
      {/* Desktop: Full-Screen (100vw x 100vh) 16:9 Uncropped Original Background */}
      <div className="pointer-events-none fixed inset-0 hidden h-screen w-screen overflow-hidden lg:block select-none">
        <div
          style={{
            height: "100vh",
            width: "calc(100vh * 16 / 9)",
          }}
          className="relative top-0 left-0"
        >
          <img
            src={loginBg}
            alt="Swat Ideal Academy Ghar Shin"
            className="block h-full w-full"
          />
          {/* Seamless edge extension for ultra-wide / browser-chrome viewports (>16:9) without cropping or stretching original 16:9 artwork */}
          <img
            src={loginBg}
            alt=""
            aria-hidden="true"
            style={{
              left: "calc(100% - 1px)",
              transform: "scaleX(-1)",
            }}
            className="pointer-events-none absolute top-0 block h-full w-full max-w-none"
          />
        </div>
      </div>

      {/* Mobile / Tablet: Seamless Full-Bleed Background Layer Underneath Login Card */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden lg:hidden select-none">
        <div className="relative w-full">
          <img
            src={loginBg}
            alt="Swat Ideal Academy Ghar Shin"
            className="block h-auto w-full object-contain"
          />
          <div
            aria-hidden="true"
            style={{
              background:
                "linear-gradient(180deg, rgba(6,45,107,0) 0%, rgba(6,45,107,0.75) 68%, #062b63 100%)",
            }}
            className="pointer-events-none absolute inset-x-0 bottom-0 h-8"
          />
        </div>
      </div>

      {/* Floating Login Card (Foreground on top of background across all screens) */}
      <div className="login-card-light relative z-10 w-full max-w-[390px] xl:max-w-[420px] animate-modal-in">
        <div
          style={{ backgroundColor: "#ffffff", color: "#08244b" }}
          className="rounded-[22px] border border-white/85 bg-white px-5 py-6 sm:px-7 sm:py-7 shadow-[0_20px_50px_rgba(4,24,62,0.45)]"
        >
          {/* Heading + Subtitle + Gold Accent Line */}
          <div className="text-center">
            <h1
              style={{ color: "#08244b" }}
              className="text-[28px] font-extrabold leading-tight tracking-tight"
            >
              Welcome Back!
            </h1>
            <p
              style={{ color: "#334155" }}
              className="mt-1 text-sm font-semibold"
            >
              Sign in to your School Account
            </p>
            <div
              style={{ backgroundColor: "#f2b705" }}
              className="mx-auto mt-2.5 h-[3.5px] w-24 rounded-full"
            />
          </div>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 animate-shake">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {forgotNotice && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs font-medium text-sky-800">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
              <span>
                Please contact your School Administrator to reset your portal password.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {/* Username / Email */}
            <div className="relative">
              <User
                style={{ color: "#08244b" }}
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
              />
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Username / Email"
                style={{
                  backgroundColor: "#f8fafc",
                  color: "#0f172a",
                  borderColor: "#e2e8f0",
                }}
                className="w-full rounded-xl border py-2.5 pl-10 pr-3.5 text-sm font-medium placeholder:text-slate-500 transition focus:border-[#082b5c] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#082b5c]/15"
              />
            </div>

            {/* Password */}
            <div className="relative">
              <Lock
                style={{ color: "#08244b" }}
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
              />
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                style={{
                  backgroundColor: "#f8fafc",
                  color: "#0f172a",
                  borderColor: "#e2e8f0",
                }}
                className="w-full rounded-xl border py-2.5 pl-10 pr-10 text-sm font-medium placeholder:text-slate-500 transition focus:border-[#082b5c] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#082b5c]/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 transition hover:text-slate-900"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {/* Remember Me & Forgot Password */}
            <div className="flex items-center justify-between pt-0.5 text-xs font-semibold">
              <label
                style={{ color: "#08244b" }}
                className="flex cursor-pointer items-center gap-2 select-none"
              >
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#082b5c] focus:ring-[#082b5c]"
                />
                <span>Remember Me</span>
              </label>

              <button
                type="button"
                onClick={() => setForgotNotice((v) => !v)}
                style={{ color: "#1d4ed8" }}
                className="font-semibold transition hover:underline"
              >
                Forgot Password?
              </button>
            </div>

            {/* Primary Login Button */}
            <button
              type="submit"
              disabled={isLoading}
              style={{ backgroundColor: "#082b5c", color: "#ffffff" }}
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-base font-bold text-white shadow-md transition hover:opacity-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Signing in…</span>
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" />
                  <span>Login</span>
                </>
              )}
            </button>
          </form>

          {/* "or" Divider */}
          <div className="my-3.5 flex items-center gap-3">
            <div style={{ backgroundColor: "#e2e8f0" }} className="h-px flex-1" />
            <span style={{ color: "#334155" }} className="text-xs font-semibold">
              or
            </span>
            <div style={{ backgroundColor: "#e2e8f0" }} className="h-px flex-1" />
          </div>

          {/* Secure & Reliable Pill */}
          <div
            style={{ backgroundColor: "#eef2f7", color: "#08244b" }}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-xs font-bold"
          >
            <ShieldCheck style={{ color: "#082b5c" }} className="h-4 w-4 shrink-0" />
            <span>Secure &amp; Reliable</span>
          </div>

          {/* Bottom Open Book Emblem */}
          <div className="mt-4 flex items-center justify-center gap-3">
            <div
              style={{
                background: "linear-gradient(to left, #94a3b8, transparent)",
              }}
              className="h-[1.5px] w-20 rounded-full opacity-60"
            />
            <BookOpen style={{ color: "#64748b" }} className="h-5 w-5" />
            <div
              style={{
                background: "linear-gradient(to right, #94a3b8, transparent)",
              }}
              className="h-[1.5px] w-20 rounded-full opacity-60"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
