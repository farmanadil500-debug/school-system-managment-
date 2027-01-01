import React, { useState } from "react";
import { useAuth } from "../lib/auth-context";
import { formatErrorMessage } from "../lib/error-utils";
import { Eye, EyeOff, Loader2, AlertCircle, LogIn, Info } from "lucide-react";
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
        formatErrorMessage(err, "Incorrect email address or password. Please try again.")
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      style={{
        width: "100%",
        minHeight: "100dvh",
        background:
          "radial-gradient(ellipse 75% 42% at 50% 60%, rgba(165, 206, 252, 0.55) 0%, rgba(165, 206, 252, 0) 68%), radial-gradient(ellipse 55% 45% at 15% 88%, rgba(17, 82, 184, 0.85) 0%, rgba(17, 82, 184, 0) 70%), linear-gradient(180deg, #0657C6 0%, #056FE5 26%, #4B9EF5 50%, #7CB7FA 68%, #0F4EB5 86%, #0449AE 100%)",
        colorScheme: "light",
      }}
      className="relative flex min-h-[100dvh] w-full flex-col items-center justify-start overflow-x-hidden px-4 pt-[clamp(198px,54vw,400px)] pb-6 animate-fade-in lg:h-screen lg:min-h-0 lg:flex-row lg:items-center lg:justify-center lg:overflow-hidden lg:p-0"
    >
      {/* Desktop / Laptop Full-Screen Background Stage (>= 1024px) */}
      <div className="pointer-events-none fixed inset-0 hidden overflow-hidden lg:flex lg:items-center lg:justify-center select-none">
        {/* Wide laptop/desktop viewports (>= 16:9, e.g. 1366x640 browser window, 1920x1080): full 100vw coverage without zooming or cropping */}
        <div className="hidden h-full w-full items-stretch [@media(min-aspect-ratio:16/9)]:flex">
          <img
            src={loginBg}
            alt="School Management System — Learn, Grow, Achieve"
            style={{
              height: "100vh",
              width: "calc(100vh * 16 / 9)",
            }}
            className="block shrink-0 max-w-none"
          />
          <div
            aria-hidden="true"
            style={{
              backgroundImage: `url(${loginBg})`,
              backgroundSize: "4500% 100%",
              backgroundPosition: "100% center",
              backgroundRepeat: "no-repeat",
              transform: "scaleX(-1)",
            }}
            className="-ml-px h-full flex-1"
          />
        </div>

        {/* Taller desktop viewports (< 16:9, e.g. 1440x900 16:10): 100vw wide uncropped with matching vertical gradient */}
        <div
          style={{
            width: "100vw",
            height: "calc(100vw * 9 / 16)",
            backgroundImage: `url(${loginBg})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
          }}
          className="auth-bg-frame shrink-0 flex [@media(min-aspect-ratio:16/9)]:hidden"
        />
      </div>

      {/* Mobile / Tablet: Seamless Edge-to-Edge Uncropped Top Background Layer */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden lg:hidden select-none">
        <div
          style={{
            width: "100%",
            aspectRatio: "16 / 9",
            backgroundImage: `url(${loginBg})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
            WebkitMaskImage:
              "linear-gradient(to bottom, black 0%, black 92%, transparent 100%)",
            maskImage:
              "linear-gradient(to bottom, black 0%, black 92%, transparent 100%)",
          }}
        />
      </div>

      {/* Desktop Right-Aligned Stage */}
      <div className="relative z-10 flex w-full items-center justify-center lg:h-full lg:justify-end lg:px-10 lg:pt-12 xl:px-16 xl:pt-14">
        {/* Exact Reference Frosted Glass Login Card */}
        <div className="login-card-light w-full max-w-[375px] xl:max-w-[395px] animate-modal-in">
          <div
            style={{
              background:
                "linear-gradient(155deg, rgba(255, 255, 255, 0.94) 0%, rgba(240, 247, 255, 0.88) 55%, rgba(219, 237, 255, 0.85) 100%)",
              borderColor: "rgba(255, 255, 255, 0.88)",
              boxShadow: "0 20px 50px rgba(4, 54, 132, 0.28)",
              color: "#08244B",
            }}
            className="rounded-[22px] border-[1.5px] px-6 py-6 sm:px-8 sm:py-7 backdrop-blur-md"
          >
            {/* Top Graduation Cap Circular Badge */}
            <div className="flex flex-col items-center text-center">
              <div
                style={{ backgroundColor: "rgba(186, 219, 255, 0.65)" }}
                className="flex h-[68px] w-[68px] items-center justify-center rounded-full"
              >
                <svg
                  viewBox="0 0 64 64"
                  className="h-10 w-10"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M32 14L6 26.5L32 39L52.5 29.15V43.5C52.5 44.6 53.4 45.5 54.5 45.5C55.6 45.5 56.5 44.6 56.5 43.5V27.2L58 26.5L32 14Z"
                    fill="#08244B"
                  />
                  <path
                    d="M17 34.8V44.2C17 47.6 23.7 51 32 51C40.3 51 47 47.6 47 44.2V34.8L32 42L17 34.8Z"
                    fill="#08244B"
                  />
                  <circle cx="54.5" cy="46.5" r="2.6" fill="#08244B" />
                </svg>
              </div>

              <h1
                style={{ color: "#08244B" }}
                className="mt-3 text-[30px] font-extrabold leading-tight tracking-tight"
              >
                Login
              </h1>
              <p
                style={{ color: "#1E3A5F" }}
                className="mt-1 text-[14.5px] font-medium"
              >
                Access your school account
              </p>
            </div>

            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-[10px] border border-rose-200 bg-rose-50/95 p-3 text-xs font-medium text-rose-700 animate-shake">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {forgotNotice && (
              <div className="mt-4 flex items-start gap-2 rounded-[10px] border border-sky-200 bg-sky-50/95 p-3 text-xs font-medium text-sky-900">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                <span>
                  Please contact your School Administrator to reset your portal password.
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              {/* Email Address Input */}
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                  <svg
                    viewBox="0 0 24 24"
                    className="h-[18px] w-[18px]"
                    fill="none"
                    aria-hidden="true"
                  >
                    <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" fill="#08244B" />
                    <path
                      d="M4.5 7.2L12 12.6L19.5 7.2"
                      stroke="#FFFFFF"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <input
                  type="text"
                  inputMode="email"
                  autoComplete="username"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Email Address"
                  style={{
                    backgroundColor: "#ffffff",
                    color: "#0f172a",
                    borderColor: "#c9dcf3",
                  }}
                  className="h-11 w-full rounded-[10px] border pl-10 pr-3.5 text-[14px] font-medium placeholder:text-slate-500 transition focus:border-[#0E63D6] focus:outline-none focus:ring-2 focus:ring-[#0E63D6]/20"
                />
              </div>

              {/* Password Input */}
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                  <svg
                    viewBox="0 0 24 24"
                    className="h-[18px] w-[18px]"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M7.5 10V7.5C7.5 5.01 9.51 3 12 3C14.49 3 16.5 5.01 16.5 7.5V10"
                      stroke="#08244B"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                    <rect x="4.5" y="9.5" width="15" height="11.5" rx="2.5" fill="#08244B" />
                    <circle cx="12" cy="14.6" r="1.3" fill="#FFFFFF" />
                    <rect x="11.35" y="15.3" width="1.3" height="2.4" rx="0.65" fill="#FFFFFF" />
                  </svg>
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  style={{
                    backgroundColor: "#ffffff",
                    color: "#0f172a",
                    borderColor: "#c9dcf3",
                  }}
                  className="h-11 w-full rounded-[10px] border pl-10 pr-10 text-[14px] font-medium placeholder:text-slate-500 transition focus:border-[#0E63D6] focus:outline-none focus:ring-2 focus:ring-[#0E63D6]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  style={{ color: "#08244B" }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 transition hover:opacity-75"
                >
                  {showPassword ? <Eye className="h-[18px] w-[18px]" /> : <EyeOff className="h-[18px] w-[18px]" />}
                </button>
              </div>

              {/* Remember Me & Forgot Password? */}
              <div className="flex items-center justify-between pt-0.5 text-[13px] font-medium">
                <label
                  style={{ color: "#0F2B4C" }}
                  className="flex cursor-pointer items-center gap-2 select-none"
                >
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded-[4px] border-[#0E4A9E] text-[#0E63D6] focus:ring-[#0E63D6]"
                  />
                  <span>Remember Me</span>
                </label>

                <button
                  type="button"
                  onClick={() => setForgotNotice((v) => !v)}
                  style={{ color: "#0E63D6" }}
                  className="font-medium transition hover:underline"
                >
                  Forgot Password?
                </button>
              </div>

              {/* Primary Blue Gradient Login Button */}
              <button
                type="submit"
                disabled={isLoading}
                style={{
                  background: "linear-gradient(180deg, #0E70E8 0%, #074CC2 100%)",
                  boxShadow: "0 6px 16px rgba(7, 76, 194, 0.32)",
                  color: "#ffffff",
                }}
                className="mt-2 flex h-[46px] w-full items-center justify-center gap-2 rounded-[10px] text-[16px] font-bold text-white transition hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-[18px] w-[18px] animate-spin" />
                    <span>Signing in…</span>
                  </>
                ) : (
                  <>
                    <LogIn className="h-[18px] w-[18px] stroke-[2.3]" />
                    <span>Login</span>
                  </>
                )}
              </button>
            </form>

            {/* Bottom Divider Label */}
            <div className="mt-5 flex items-center gap-3">
              <div
                style={{ backgroundColor: "rgba(184, 210, 239, 0.8)" }}
                className="h-px flex-1"
              />
              <span
                style={{ color: "#334E6F" }}
                className="whitespace-nowrap text-[12.5px] font-medium"
              >
                School Management System
              </span>
              <div
                style={{ backgroundColor: "rgba(184, 210, 239, 0.8)" }}
                className="h-px flex-1"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
