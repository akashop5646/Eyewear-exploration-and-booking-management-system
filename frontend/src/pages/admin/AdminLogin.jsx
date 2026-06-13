import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAdmin } from "../../context/AdminContext";
import { useGoogleLogin } from "@react-oauth/google";
import axios from "axios";
import { API_PREFIX } from "../../config/api";

const API = API_PREFIX;

const AdminLogin = () => {
  const navigate = useNavigate();
  const { login, googleLogin, admin } = useAdmin();

  // Login state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Forgot password state
  const [forgotMode, setForgotMode] = useState(false); // show forgot-password UI
  const [forgotStep, setForgotStep] = useState(1); // 1=email, 2=OTP, 3=new password
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotOtp, setForgotOtp] = useState("");
  const [forgotNewPw, setForgotNewPw] = useState("");
  const [forgotConfirmPw, setForgotConfirmPw] = useState("");
  const [showForgotNewPw, setShowForgotNewPw] = useState(false);
  const [showForgotConfirmPw, setShowForgotConfirmPw] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState("");
  const [forgotSuccess, setForgotSuccess] = useState("");

  useEffect(() => {
    if (admin) {
      navigate("/admin/dashboard", { replace: true });
    }
  }, [admin, navigate]);

  // Redirect if already logged in
  if (admin) return null;

  // ─── Login ─────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    try {
      await login(email, password);
      navigate("/admin/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSuccess = useCallback(async (tokenResponse) => {
    setError("");
    setIsLoading(true);
    try {
      await googleLogin(tokenResponse.access_token);
      navigate("/admin/dashboard");
    } catch (err) {
      setError(err.message || "Google sign-in failed");
    } finally {
      setIsLoading(false);
    }
  }, [googleLogin, navigate]);

  const handleGoogleError = useCallback(() => {
    setError("Google sign-in was cancelled or failed. Please try again.");
  }, []);

  const startGoogleLogin = useGoogleLogin({
    flow: "implicit",
    scope: "openid email profile",
    onSuccess: handleGoogleSuccess,
    onError: handleGoogleError,
  });

  const handleGoogleAuth = () => {
    setError("");
    startGoogleLogin();
  };

  // ─── Forgot Password: Step 1 — Send OTP ───────────────────────
  const handleSendForgotOTP = async (e) => {
    e.preventDefault();
    setForgotError("");
    if (!forgotEmail) {
      setForgotError("Please enter your email");
      return;
    }
    try {
      setForgotLoading(true);
      await axios.post(`${API}/admin/forgot-password`, { email: forgotEmail });
      setForgotStep(2);
    } catch (err) {
      setForgotError(err.response?.data?.message || "Failed to send OTP");
    } finally {
      setForgotLoading(false);
    }
  };

  // ─── Forgot Password: Step 2 — Verify OTP ─────────────────────
  const handleVerifyForgotOTP = async (e) => {
    e.preventDefault();
    setForgotError("");
    if (!forgotOtp || forgotOtp.length !== 6) {
      setForgotError("Please enter the 6-digit OTP");
      return;
    }
    // We'll move to step 3 and verify + reset in one call
    setForgotStep(3);
  };

  // ─── Forgot Password: Step 3 — Set New Password ───────────────
  const handleResetPassword = async (e) => {
    e.preventDefault();
    setForgotError("");
    if (!forgotNewPw || forgotNewPw.length < 6) {
      setForgotError("Password must be at least 6 characters");
      return;
    }
    if (forgotNewPw !== forgotConfirmPw) {
      setForgotError("Passwords do not match");
      return;
    }
    try {
      setForgotLoading(true);
      const { data } = await axios.post(`${API}/admin/forgot-password/verify`, {
        email: forgotEmail,
        otp: forgotOtp,
        newPassword: forgotNewPw,
      });
      setForgotSuccess(data.message);
      setTimeout(() => {
        resetForgot();
      }, 3000);
    } catch (err) {
      setForgotError(err.response?.data?.message || "Failed to reset password");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResendForgotOTP = async () => {
    setForgotError("");
    try {
      setForgotLoading(true);
      await axios.post(`${API}/admin/forgot-password`, { email: forgotEmail });
      setForgotSuccess("OTP resent!");
      setTimeout(() => setForgotSuccess(""), 3000);
    } catch (err) {
      setForgotError(err.response?.data?.message || "Failed to resend OTP");
    } finally {
      setForgotLoading(false);
    }
  };

  const resetForgot = () => {
    setForgotMode(false);
    setForgotStep(1);
    setForgotEmail("");
    setForgotOtp("");
    setForgotNewPw("");
    setForgotConfirmPw("");
    setForgotError("");
    setForgotSuccess("");
    setShowForgotNewPw(false);
    setShowForgotConfirmPw(false);
  };

  // ─── Render ────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-4">
            <span className="material-symbols-outlined text-primary text-4xl">
              visibility
            </span>
            <span className="text-2xl font-bold text-white">
              Prashant Opticals
            </span>
          </div>
          <h1 className="text-3xl font-bold text-white">Admin Portal</h1>
          <p className="text-gray-400 mt-2">
            {forgotMode
              ? "Reset your password"
              : "Sign in to manage your store"}
          </p>
        </div>

        <div className="bg-gray-800 rounded-2xl p-8 shadow-xl">
          {!forgotMode ? (
            /* ──────────── LOGIN FORM ──────────── */
            <>
              {error && (
                <div className="mb-4 p-3 bg-red-900/50 border border-red-500 text-red-300 rounded-lg text-sm flex items-center gap-2">
                  <span className="material-symbols-outlined text-lg">
                    error
                  </span>
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <button
                  type="button"
                  onClick={handleGoogleAuth}
                  disabled={isLoading}
                  className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-lg border border-gray-300 bg-white text-gray-900 font-semibold hover:bg-gray-100 transition-colors"
                >
                  <svg
                    aria-hidden="true"
                    className="h-5 w-5"
                    viewBox="0 0 24 24"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M21.805 10.023h-9.18v3.955h5.271c-.227 1.273-.954 2.354-2.043 3.08v2.557h3.304c1.934-1.78 3.048-4.404 3.048-7.537 0-.68-.06-1.335-.176-1.955z"
                      fill="#4285F4"
                    />
                    <path
                      d="M12.625 22c2.767 0 5.084-.915 6.78-2.385l-3.304-2.557c-.916.614-2.087.977-3.476.977-2.672 0-4.938-1.804-5.747-4.23H3.463v2.637A10.235 10.235 0 0012.625 22z"
                      fill="#34A853"
                    />
                    <path
                      d="M6.878 13.805a6.154 6.154 0 01-.322-1.947c0-.676.116-1.33.322-1.947V7.273H3.463A10.235 10.235 0 002.375 11.858c0 1.639.392 3.188 1.088 4.585l3.415-2.638z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M12.625 5.68c1.505 0 2.857.518 3.921 1.535l2.944-2.944C17.706 2.61 15.39 1.75 12.625 1.75a10.235 10.235 0 00-9.162 5.523l3.415 2.638c.809-2.426 3.075-4.231 5.747-4.231z"
                      fill="#EA4335"
                    />
                  </svg>
                  Continue with Google
                </button>

                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-gray-600" />
                  <span className="text-xs font-semibold tracking-wide text-gray-400">
                    OR
                  </span>
                  <div className="h-px flex-1 bg-gray-600" />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                    placeholder="admin@prashantopticals.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPw ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-primary focus:border-transparent outline-none pr-12"
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw(!showPw)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 transition-colors"
                    >
                      <span className="material-symbols-outlined text-xl">
                        {showPw ? "visibility_off" : "visibility"}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Forgot password link */}
                <div className="text-right">
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(true);
                      setError("");
                    }}
                    className="text-sm text-primary hover:text-primary/80 font-medium transition-colors"
                  >
                    Forgot Password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-primary text-white py-3 rounded-lg font-bold hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <span className="animate-spin material-symbols-outlined text-lg">
                        progress_activity
                      </span>
                      Signing in...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined">login</span>
                      Sign In
                    </>
                  )}
                </button>
              </form>
            </>
          ) : (
            /* ──────────── FORGOT PASSWORD FLOW ──────────── */
            <>
              {/* Step indicator */}
              <div className="flex items-center gap-2 mb-6">
                {[1, 2, 3].map((s) => (
                  <div key={s} className="flex items-center gap-2 flex-1">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${forgotStep >= s ? "bg-primary text-white" : "bg-gray-600 text-gray-400"}`}
                    >
                      {forgotStep > s ? (
                        <span className="material-symbols-outlined text-sm">
                          check
                        </span>
                      ) : (
                        s
                      )}
                    </div>
                    {s < 3 && (
                      <div
                        className={`flex-1 h-0.5 ${forgotStep > s ? "bg-primary" : "bg-gray-600"}`}
                      />
                    )}
                  </div>
                ))}
              </div>

              {forgotSuccess && (
                <div className="mb-4 p-3 bg-emerald-900/50 border border-emerald-500 text-emerald-300 rounded-lg text-sm flex items-center gap-2">
                  <span className="material-symbols-outlined text-lg">
                    check_circle
                  </span>
                  {forgotSuccess}
                </div>
              )}
              {forgotError && (
                <div className="mb-4 p-3 bg-red-900/50 border border-red-500 text-red-300 rounded-lg text-sm flex items-center gap-2">
                  <span className="material-symbols-outlined text-lg">
                    error
                  </span>
                  {forgotError}
                </div>
              )}

              {/* Step 1: Enter Email */}
              {forgotStep === 1 && (
                <form onSubmit={handleSendForgotOTP} className="space-y-5">
                  <div className="text-center mb-2">
                    <div className="w-14 h-14 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-3">
                      <span className="material-symbols-outlined text-3xl text-primary">
                        mail
                      </span>
                    </div>
                    <p className="text-gray-400 text-sm">
                      Enter your registered email to receive a verification code
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                      placeholder="your@email.com"
                      autoFocus
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="w-full bg-primary text-white py-3 rounded-lg font-bold hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {forgotLoading ? (
                      <>
                        <span className="animate-spin material-symbols-outlined text-lg">
                          progress_activity
                        </span>
                        Sending OTP...
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined">send</span>
                        Send OTP
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* Step 2: Enter OTP */}
              {forgotStep === 2 && (
                <form onSubmit={handleVerifyForgotOTP} className="space-y-5">
                  <div className="text-center mb-2">
                    <div className="w-14 h-14 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-3">
                      <span className="material-symbols-outlined text-3xl text-primary">
                        mark_email_read
                      </span>
                    </div>
                    <p className="text-gray-400 text-sm">
                      Enter the 6-digit code sent to
                    </p>
                    <p className="text-white font-semibold mt-1">
                      {forgotEmail}
                    </p>
                  </div>
                  <div>
                    <input
                      type="text"
                      value={forgotOtp}
                      onChange={(e) =>
                        setForgotOtp(
                          e.target.value.replace(/\D/g, "").slice(0, 6),
                        )
                      }
                      className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white text-center text-2xl font-bold tracking-[0.5em] placeholder-gray-500 focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                      placeholder="● ● ● ● ● ●"
                      maxLength={6}
                      autoFocus
                    />
                  </div>
                  <div className="flex items-center justify-center gap-1 text-sm text-gray-400">
                    Didn't receive it?
                    <button
                      type="button"
                      onClick={handleResendForgotOTP}
                      disabled={forgotLoading}
                      className="text-primary font-semibold hover:underline disabled:opacity-50"
                    >
                      {forgotLoading ? "Resending..." : "Resend"}
                    </button>
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setForgotStep(1)}
                      className="flex-1 py-3 border border-gray-600 text-gray-300 rounded-lg font-medium hover:bg-gray-700 transition-colors"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={forgotOtp.length !== 6}
                      className="flex-1 bg-primary text-white py-3 rounded-lg font-bold hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      <span className="material-symbols-outlined">
                        verified
                      </span>
                      Verify
                    </button>
                  </div>
                </form>
              )}

              {/* Step 3: Set New Password */}
              {forgotStep === 3 && (
                <form onSubmit={handleResetPassword} className="space-y-5">
                  <div className="text-center mb-2">
                    <div className="w-14 h-14 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-3">
                      <span className="material-symbols-outlined text-3xl text-primary">
                        lock_reset
                      </span>
                    </div>
                    <p className="text-gray-400 text-sm">
                      Create a new password for your account
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">
                      New Password
                    </label>
                    <div className="relative">
                      <input
                        type={showForgotNewPw ? "text" : "password"}
                        value={forgotNewPw}
                        onChange={(e) => setForgotNewPw(e.target.value)}
                        className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-primary focus:border-transparent outline-none pr-12"
                        placeholder="Min 6 characters"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => setShowForgotNewPw(!showForgotNewPw)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 transition-colors"
                      >
                        <span className="material-symbols-outlined text-xl">
                          {showForgotNewPw ? "visibility_off" : "visibility"}
                        </span>
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <input
                        type={showForgotConfirmPw ? "text" : "password"}
                        value={forgotConfirmPw}
                        onChange={(e) => setForgotConfirmPw(e.target.value)}
                        className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-primary focus:border-transparent outline-none pr-12"
                        placeholder="Re-enter password"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setShowForgotConfirmPw(!showForgotConfirmPw)
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 transition-colors"
                      >
                        <span className="material-symbols-outlined text-xl">
                          {showForgotConfirmPw
                            ? "visibility_off"
                            : "visibility"}
                        </span>
                      </button>
                    </div>
                    {forgotNewPw &&
                      forgotConfirmPw &&
                      forgotNewPw !== forgotConfirmPw && (
                        <p className="text-red-400 text-xs mt-1">
                          Passwords do not match
                        </p>
                      )}
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setForgotStep(2)}
                      className="flex-1 py-3 border border-gray-600 text-gray-300 rounded-lg font-medium hover:bg-gray-700 transition-colors"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={forgotLoading}
                      className="flex-1 bg-primary text-white py-3 rounded-lg font-bold hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {forgotLoading ? (
                        <>
                          <span className="animate-spin material-symbols-outlined text-lg">
                            progress_activity
                          </span>
                          Resetting...
                        </>
                      ) : (
                        <>
                          <span className="material-symbols-outlined">
                            lock_reset
                          </span>
                          Reset Password
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* Back to login */}
              <button
                onClick={resetForgot}
                className="w-full mt-4 text-center text-sm text-gray-400 hover:text-primary transition-colors"
              >
                ← Back to Sign In
              </button>
            </>
          )}

          <div className="mt-6 text-center">
            <a href="/" className="text-gray-400 hover:text-primary text-sm">
              ← Back to Store
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminLogin;
