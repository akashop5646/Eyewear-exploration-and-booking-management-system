import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useGoogleLogin } from "@react-oauth/google";
import axios from "axios";

const AUTH_STATUS_KEY = "authStatusNotice";

const LoginModal = ({ isOpen, onClose }) => {
  const { login, updateUser } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState("form"); // 'form' or 'otp'
  const [isLoading, setIsLoading] = useState(false);
  const [otpValues, setOtpValues] = useState(["", "", "", "", "", ""]);
  const [resendTimer, setResendTimer] = useState(0);
  const otpInputRefs = useRef([]);
  // Animation state for smooth open/close
  const [isAnimating, setIsAnimating] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [forgotPasswordData, setForgotPasswordData] = useState({
    newPassword: "",
    confirmPassword: "",
  });
  const [showForgotPw, setShowForgotPw] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    phoneNumber: "",
  });

  // Reset form when modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      setFormData({ name: "", email: "", password: "", phoneNumber: "" });
      setError("");
      setIsLogin(true);
      setShowPassword(false);
      setStep("form");
      setOtpValues(["", "", "", "", "", ""]);
      setResendTimer(0);
      setSuccessMsg("");
      setForgotPasswordData({ newPassword: "", confirmPassword: "" });
      setShowForgotPw(false);
    }
  }, [isOpen]);

  // Resend timer countdown
  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);

  // Close on Escape key
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  const handleChange = (e) => {
    const { name, value } = e.target;

    // Phone number validation - only digits, max 10
    if (name === "phoneNumber") {
      const digitsOnly = value.replace(/\D/g, "").slice(0, 10);
      setFormData({ ...formData, phoneNumber: digitsOnly });
      return;
    }

    setFormData({ ...formData, [name]: value });
  };

  const handleOtpChange = (index, value) => {
    if (!/^\d*$/.test(value)) return; // Only allow digits

    const newOtpValues = [...otpValues];
    newOtpValues[index] = value.slice(-1); // Only take last character
    setOtpValues(newOtpValues);

    // Auto-focus next input
    if (value && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otpValues[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").slice(0, 6);
    if (!/^\d+$/.test(pastedData)) return;

    const newOtpValues = [...otpValues];
    pastedData.split("").forEach((char, i) => {
      if (i < 6) newOtpValues[i] = char;
    });
    setOtpValues(newOtpValues);

    // Focus last filled input or next empty one
    const focusIndex = Math.min(pastedData.length, 5);
    otpInputRefs.current[focusIndex]?.focus();
  };

  const handleSendOTP = async () => {
    setError("");
    setIsLoading(true);

    try {
      await axios.post("/api/auth/send-otp", {
        name: formData.name,
        email: formData.email,
        password: formData.password,
        phoneNumber: formData.phoneNumber,
      });

      setStep("otp");
      setResendTimer(60); // 60 second cooldown for resend

      // Focus first OTP input after transition
      setTimeout(() => otpInputRefs.current[0]?.focus(), 100);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to send OTP");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    const otp = otpValues.join("");
    if (otp.length !== 6) {
      setError("Please enter the complete 6-digit OTP");
      return;
    }

    setError("");
    setIsLoading(true);

    try {
      const { data } = await axios.post("/api/auth/verify-otp", {
        email: formData.email,
        otp,
      });

      // Login with the returned data
      localStorage.setItem("userInfo", JSON.stringify(data));
      sessionStorage.setItem(AUTH_STATUS_KEY, "signin");
      window.location.reload(); // Refresh to update auth state
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "Invalid OTP");
      setOtpValues(["", "", "", "", "", ""]);
      otpInputRefs.current[0]?.focus();
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (resendTimer > 0) return;
    if (step === "forgot-otp") {
      await handleForgotSendOTP(new Event("submit"));
    } else {
      await handleSendOTP();
    }
  };

  const handleForgotSendOTP = async (e) => {
    e?.preventDefault();
    if (!formData.email) {
      setError("Please enter your email first");
      return;
    }
    setError("");
    setSuccessMsg("");
    setIsLoading(true);
    try {
      const { data } = await axios.post("/api/auth/forgot-password", {
        email: formData.email,
      });
      setStep("forgot-otp");
      setResendTimer(60);
      setSuccessMsg(data.message || "OTP sent to your email");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to send OTP");
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotReset = async () => {
    const otp = otpValues.join("");
    if (otp.length !== 6) {
      setError("Please enter the complete 6-digit OTP");
      return;
    }
    if (forgotPasswordData.newPassword.length < 6) {
      setError("New password must be at least 6 characters");
      return;
    }
    if (forgotPasswordData.newPassword !== forgotPasswordData.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setError("");
    setSuccessMsg("");
    setIsLoading(true);
    try {
      const { data } = await axios.post("/api/auth/forgot-password/verify", {
        email: formData.email,
        otp,
        newPassword: forgotPasswordData.newPassword,
      });
      setSuccessMsg(data.message);
      setTimeout(() => {
        setStep("form");
        setOtpValues(["", "", "", "", "", ""]);
        setForgotPasswordData({ newPassword: "", confirmPassword: "" });
        setSuccessMsg("");
        setIsLogin(true);
        setError("");
      }, 2000);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to reset password");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSuccess = useCallback(async (tokenResponse) => {
    setError("");
    setIsLoading(true);
    try {
      const { data } = await axios.post("/api/auth/google", {
        accessToken: tokenResponse.access_token,
      });
      localStorage.setItem("userInfo", JSON.stringify(data));
      sessionStorage.setItem(AUTH_STATUS_KEY, "signin");
      updateUser(data);
      onClose();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Google sign-in failed. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [updateUser, onClose]);

  const handleGoogleError = useCallback(() => {
    setError("Google sign-in was cancelled or failed. Please try again.");
  }, []);

  const startGoogleLogin = useGoogleLogin({
    flow: "implicit",
    scope: "openid email profile",
    onSuccess: handleGoogleSuccess,
    onError: handleGoogleError,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!isLogin) {
      // Validate phone number is exactly 10 digits
      if (formData.phoneNumber.length !== 10) {
        setError("Phone number must be exactly 10 digits");
        return;
      }
      // Registration - send OTP first
      await handleSendOTP();
      return;
    }

    // Login flow
    setIsLoading(true);
    try {
      const userData = await login(formData.email, formData.password);
      onClose();
      navigate("/store");
    } catch (err) {
      setError(err.message || "Authentication failed");
    } finally {
      setIsLoading(false);
    }
  };

  // Animation effect for open/close
  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => setIsAnimating(true)),
      );
    } else {
      setIsAnimating(false);
      const timer = setTimeout(() => setShouldRender(false), 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  if (!shouldRender) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center transition-opacity duration-300 ${isAnimating ? "opacity-100" : "opacity-0"}`}
      onClick={onClose}
    >
      {/* Backdrop */}
      <div
        className={`absolute inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${isAnimating ? "opacity-100" : "opacity-0"}`}
      />

      {/* Modal */}
      <div
        className={`relative bg-white p-8 rounded-2xl shadow-2xl w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto transition-all duration-300 ${isAnimating ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-4"}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1 hover:bg-gray-100 rounded-full transition-colors"
        >
          <span className="material-symbols-outlined text-gray-500">close</span>
        </button>

        {step === "form" && (
          <>
            {/* Back button when on signup */}
            {!isLogin && (
              <button
                onClick={() => {
                  setIsLogin(true);
                  setError("");
                }}
                className="absolute top-4 left-4 p-1 hover:bg-gray-100 rounded-full transition-colors"
              >
                <span className="material-symbols-outlined text-gray-500">
                  arrow_back
                </span>
              </button>
            )}

            <h3 className="text-2xl font-bold mb-2 text-center text-text-dark">
              {isLogin ? "Sign In" : "Create Account"}
            </h3>
            <p className="text-gray-500 mb-5 text-center text-sm">
              {isLogin
                ? "Access your reservations and profile"
                : "Join Prashant Opticals to reserve premium eyewear"}
            </p>

            {/* Google Sign In/Up — TOP */}
            <div
              className="google-btn-wrapper mb-4 w-full"
              style={{ borderRadius: "8px", overflow: "hidden" }}
            >
              <button
                type="button"
                onClick={() => startGoogleLogin()}
                disabled={isLoading}
                className="w-full h-11 border border-gray-300 rounded-lg bg-white hover:bg-gray-50 transition-colors flex items-center justify-center gap-2 text-sm font-medium text-gray-700 disabled:opacity-60 disabled:cursor-not-allowed"
                aria-label="Sign in with Google"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 48 48"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.73 1.22 9.24 3.61l6.9-6.9C35.95 2.39 30.37 0 24 0 14.62 0 6.51 5.38 2.56 13.22l8.06 6.25C12.58 13.55 17.86 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.5 24.55c0-1.57-.14-3.07-.4-4.5H24v8.51h12.66c-.55 2.96-2.22 5.47-4.73 7.15l7.33 5.69c4.29-3.95 6.74-9.77 6.74-16.85z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.62 28.53c-.49-1.46-.77-3.02-.77-4.63s.28-3.17.77-4.63l-8.06-6.25A23.94 23.94 0 000 23.9c0 3.87.93 7.53 2.56 10.87l8.06-6.24z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 47.8c6.37 0 11.73-2.09 15.64-5.7l-7.33-5.69c-2.04 1.37-4.65 2.18-8.31 2.18-6.14 0-11.42-4.05-13.38-9.97l-8.06 6.24C6.51 42.42 14.62 47.8 24 47.8z"
                  />
                </svg>
                <span>{isLogin ? "Sign in with Google" : "Sign up with Google"}</span>
              </button>
            </div>

            {/* OR divider */}
            <div className="flex items-center gap-3 mb-4">
              <div className="flex-1 h-px bg-gray-200" />
              <span className="text-xs text-gray-400 font-medium uppercase tracking-wider">
                or
              </span>
              <div className="flex-1 h-px bg-gray-200" />
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLogin && (
                <div>
                  <label
                    htmlFor="modal-name"
                    className="block text-sm font-medium text-gray-700 mb-1"
                  >
                    Full Name
                  </label>
                  <input
                    type="text"
                    id="modal-name"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required={!isLogin}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                    placeholder="John Doe"
                  />
                </div>
              )}

              {!isLogin && (
                <div>
                  <label
                    htmlFor="modal-phone"
                    className="block text-sm font-medium text-gray-700 mb-1"
                  >
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    id="modal-phone"
                    name="phoneNumber"
                    value={formData.phoneNumber}
                    onChange={handleChange}
                    required={!isLogin}
                    maxLength={10}
                    pattern="[0-9]{10}"
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                    placeholder="9876543210"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    {formData.phoneNumber.length}/10 digits
                  </p>
                </div>
              )}

              <div>
                <label
                  htmlFor="modal-email"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Email Address
                </label>
                <input
                  type="email"
                  id="modal-email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                  placeholder="you@example.com"
                />
              </div>

              <div>
                <label
                  htmlFor="modal-password"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    id="modal-password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    required
                    minLength={6}
                    className="w-full px-4 py-2.5 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-primary"
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {showPassword ? "visibility_off" : "visibility"}
                    </span>
                  </button>
                </div>
                {!isLogin ? (
                  <p className="text-xs text-gray-500 mt-1">
                    Minimum 6 characters
                  </p>
                ) : (
                  <div className="flex justify-end mt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setStep("forgot-email");
                        setError("");
                        setSuccessMsg("");
                        setFormData({ ...formData, email: "" });
                      }}
                      className="text-sm text-primary hover:underline font-medium"
                    >
                      Forgot Password?
                    </button>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-primary text-white py-2.5 rounded-lg font-bold hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <span className="animate-spin material-symbols-outlined text-lg">
                      progress_activity
                    </span>
                    {isLogin ? "Signing in..." : "Sending OTP..."}
                  </>
                ) : isLogin ? (
                  "Sign In"
                ) : (
                  "Continue"
                )}
              </button>
            </form>

            <div className="mt-4 text-center">
              <button
                onClick={() => {
                  setIsLogin(!isLogin);
                  setError("");
                  setFormData({
                    name: "",
                    email: "",
                    password: "",
                    phoneNumber: "",
                  });
                }}
                className="text-primary hover:underline text-sm font-medium"
              >
                {isLogin
                  ? "Don't have an account? Sign up"
                  : "Already have an account? Sign in"}
              </button>
            </div>
          </>
        )}

        {step === "otp" && (
          /* OTP Verification Step */
          <>
            <button
              onClick={() => {
                setStep("form");
                setOtpValues(["", "", "", "", "", ""]);
                setError("");
              }}
              className="absolute top-4 left-4 p-1 hover:bg-gray-100 rounded-full transition-colors"
            >
              <span className="material-symbols-outlined text-gray-500">
                arrow_back
              </span>
            </button>

            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="material-symbols-outlined text-primary text-3xl">
                  mail
                </span>
              </div>
              <h3 className="text-2xl font-bold text-text-dark">
                Verify Your Email
              </h3>
              <p className="text-gray-500 text-sm mt-2">
                We've sent a 6-digit code to
                <br />
                <span className="font-medium text-text-dark">
                  {formData.email}
                </span>
              </p>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-sm text-center">
                {error}
              </div>
            )}

            {/* OTP Input Boxes */}
            <div className="flex justify-center gap-2 mb-6">
              {otpValues.map((value, index) => (
                <input
                  key={index}
                  ref={(el) => (otpInputRefs.current[index] = el)}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={value}
                  onChange={(e) => handleOtpChange(index, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(index, e)}
                  onPaste={handleOtpPaste}
                  className="w-12 h-14 text-center text-xl font-bold border-2 border-gray-300 rounded-lg focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                />
              ))}
            </div>

            <button
              onClick={handleVerifyOTP}
              disabled={isLoading || otpValues.join("").length !== 6}
              className="w-full bg-primary text-white py-2.5 rounded-lg font-bold hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <span className="animate-spin material-symbols-outlined text-lg">
                    progress_activity
                  </span>
                  Verifying...
                </>
              ) : (
                "Verify & Create Account"
              )}
            </button>

            <div className="mt-4 text-center">
              <p className="text-sm text-gray-500">
                Didn't receive the code?{" "}
                {resendTimer > 0 ? (
                  <span className="text-gray-400">
                    Resend in {resendTimer}s
                  </span>
                ) : (
                  <button
                    onClick={handleResendOTP}
                    disabled={isLoading}
                    className="text-primary hover:underline font-medium"
                  >
                    Resend
                  </button>
                )}
              </p>
            </div>
          </>
        )}

        {step === "forgot-email" && (
          <>
            <button
              onClick={() => {
                setStep("form");
                setError("");
                setSuccessMsg("");
              }}
              className="absolute top-4 left-4 p-1 hover:bg-gray-100 rounded-full transition-colors"
            >
              <span className="material-symbols-outlined text-gray-500">
                arrow_back
              </span>
            </button>

            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="material-symbols-outlined text-primary text-3xl">
                  lock_reset
                </span>
              </div>
              <h3 className="text-2xl font-bold text-text-dark">
                Reset Password
              </h3>
              <p className="text-gray-500 text-sm mt-2">
                Enter your email to receive a password reset OTP
              </p>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-sm text-center">
                {error}
              </div>
            )}
            {successMsg && (
              <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-lg text-sm text-center">
                {successMsg}
              </div>
            )}

            <form onSubmit={handleForgotSendOTP} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                  placeholder="you@example.com"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-primary text-white py-2.5 rounded-lg font-bold hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <span className="animate-spin material-symbols-outlined text-lg">
                      progress_activity
                    </span>
                    Sending OTP...
                  </>
                ) : (
                  "Send OTP"
                )}
              </button>
            </form>
          </>
        )}

        {step === "forgot-otp" && (
          <>
            <button
              onClick={() => {
                setStep("forgot-email");
                setOtpValues(["", "", "", "", "", ""]);
                setError("");
                setSuccessMsg("");
              }}
              className="absolute top-4 left-4 p-1 hover:bg-gray-100 rounded-full transition-colors"
            >
              <span className="material-symbols-outlined text-gray-500">
                arrow_back
              </span>
            </button>

            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="material-symbols-outlined text-primary text-3xl">
                  vpn_key
                </span>
              </div>
              <h3 className="text-2xl font-bold text-text-dark">
                Verify & Reset
              </h3>
              <p className="text-gray-500 text-sm mt-2">
                We've sent a 6-digit code to
                <br />
                <span className="font-medium text-text-dark">
                  {formData.email}
                </span>
              </p>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-sm text-center">
                {error}
              </div>
            )}
            {successMsg && (
              <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-lg text-sm text-center">
                {successMsg}
              </div>
            )}

            <div className="flex justify-center gap-2 mb-4">
              {otpValues.map((value, index) => (
                <input
                  key={index}
                  ref={(el) => (otpInputRefs.current[index] = el)}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={value}
                  onChange={(e) => handleOtpChange(index, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(index, e)}
                  onPaste={handleOtpPaste}
                  className="w-12 h-14 text-center text-xl font-bold border-2 border-gray-300 rounded-lg focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                />
              ))}
            </div>

            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showForgotPw ? "text" : "password"}
                    value={forgotPasswordData.newPassword}
                    onChange={(e) =>
                      setForgotPasswordData({
                        ...forgotPasswordData,
                        newPassword: e.target.value,
                      })
                    }
                    required
                    minLength={6}
                    className="w-full px-4 py-2.5 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                    placeholder="Min 6 characters"
                  />
                  <button
                    type="button"
                    onClick={() => setShowForgotPw(!showForgotPw)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-primary"
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {showForgotPw ? "visibility_off" : "visibility"}
                    </span>
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Confirm Password
                </label>
                <input
                  type="password"
                  value={forgotPasswordData.confirmPassword}
                  onChange={(e) =>
                    setForgotPasswordData({
                      ...forgotPasswordData,
                      confirmPassword: e.target.value,
                    })
                  }
                  required
                  minLength={6}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                  placeholder="Re-enter password"
                />
              </div>
            </div>

            <button
              onClick={handleForgotReset}
              disabled={isLoading || otpValues.join("").length !== 6}
              className="w-full bg-primary text-white py-2.5 rounded-lg font-bold hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <span className="animate-spin material-symbols-outlined text-lg">
                    progress_activity
                  </span>
                  Resetting...
                </>
              ) : (
                "Reset Password"
              )}
            </button>

            <div className="mt-4 text-center">
              <p className="text-sm text-gray-500">
                Didn't receive the code?{" "}
                {resendTimer > 0 ? (
                  <span className="text-gray-400">
                    Resend in {resendTimer}s
                  </span>
                ) : (
                  <button
                    onClick={handleResendOTP}
                    disabled={isLoading}
                    className="text-primary hover:underline font-medium"
                  >
                    Resend
                  </button>
                )}
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default LoginModal;
