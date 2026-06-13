import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAdmin } from "../../context/AdminContext";
import AdminLayout from "../../components/admin/AdminLayout";
import SmoothModal from "../../components/SmoothModal";

const Settings = () => {
  const { admin, adminApi, updateAdminProfile, logout } = useAdmin();
  const navigate = useNavigate();

  // Profile state
  const [profileName, setProfileName] = useState("");
  const [initialProfileName, setInitialProfileName] = useState("");
  const [isEditingName, setIsEditingName] = useState(false);
  const [updatingName, setUpdatingName] = useState(false);
  const [nameError, setNameError] = useState("");
  const [nameSuccess, setNameSuccess] = useState("");

  // Email notifications toggle state
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [togglingNotif, setTogglingNotif] = useState(false);
  const [notifError, setNotifError] = useState("");
  const [notifSuccess, setNotifSuccess] = useState("");

  // Leave role state
  const [showLeaveRoleModal, setShowLeaveRoleModal] = useState(false);
  const [leaveRoleOtpStep, setLeaveRoleOtpStep] = useState(false);
  const [leaveRoleOtp, setLeaveRoleOtp] = useState("");
  const [leaveRoleLoading, setLeaveRoleLoading] = useState(false);
  const [leaveRoleError, setLeaveRoleError] = useState("");
  const [leaveRoleSuccess, setLeaveRoleSuccess] = useState("");

  // Staff state
  const [staff, setStaff] = useState([]);
  const [loadingStaff, setLoadingStaff] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newStaff, setNewStaff] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [addingStaff, setAddingStaff] = useState(false);
  const [staffError, setStaffError] = useState("");
  const [staffSuccess, setStaffSuccess] = useState("");
  const [showAddPw, setShowAddPw] = useState(false);

  // OTP verification state
  const [otpStep, setOtpStep] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [verifying, setVerifying] = useState(false);

  // Staff profile modal state
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [staffNewPw, setStaffNewPw] = useState("");
  const [staffConfirmPw, setStaffConfirmPw] = useState("");
  const [showStaffPw, setShowStaffPw] = useState(false);
  const [resettingPw, setResettingPw] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");

  // Password state (own)
  const [passwords, setPasswords] = useState({
    current: "",
    new: "",
    confirm: "",
  });
  const [changingPw, setChangingPw] = useState(false);
  const [pwError, setPwError] = useState("");
  const [pwSuccess, setPwSuccess] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [isPasswordSectionOpen, setIsPasswordSectionOpen] = useState(false);

  const [forgotPwMode, setForgotPwMode] = useState(false);
  const [forgotOtp, setForgotOtp] = useState("");
  const [resendTimer, setResendTimer] = useState(0);

  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);

  useEffect(() => {
    if (admin?.name) {
      setProfileName(admin.name);
      setInitialProfileName(admin.name);
      setIsEditingName(false);
    }
    // Seed notification toggle from persisted admin context
    setNotifEnabled(Boolean(admin?.receiveEmailNotifications));
  }, [admin]);

  const handleToggleNotifications = async () => {
    const newValue = !notifEnabled;
    setNotifEnabled(newValue); // optimistic update
    setNotifError("");
    setNotifSuccess("");
    try {
      setTogglingNotif(true);
      const { data } = await adminApi.put("/profile/notifications", {
        receiveEmailNotifications: newValue,
      });
      updateAdminProfile({ receiveEmailNotifications: data.receiveEmailNotifications });
      setNotifSuccess(
        newValue
          ? "Email notifications enabled. You will now receive booking alerts."
          : "Email notifications disabled. You will no longer receive booking alerts."
      );
      setTimeout(() => setNotifSuccess(""), 4000);
    } catch (err) {
      setNotifEnabled(!newValue); // revert on failure
      setNotifError(err.response?.data?.message || "Failed to update notification preference");
      setTimeout(() => setNotifError(""), 4000);
    } finally {
      setTogglingNotif(false);
    }
  };

  const handleUpdateName = async (e) => {
    e.preventDefault();
    setNameError("");
    setNameSuccess("");

    const trimmedName = profileName.trim();
    if (!trimmedName || trimmedName.length < 2) {
      setNameError("Please enter a valid name");
      return;
    }

    try {
      setUpdatingName(true);
      const { data } = await adminApi.put("/profile/name", { name: trimmedName });
      updateAdminProfile({ name: data.name });
      setProfileName(data.name);
      setInitialProfileName(data.name);
      setIsEditingName(false);
      setNameSuccess("Name updated successfully");
      setTimeout(() => setNameSuccess(""), 3000);
    } catch (err) {
      setNameError(err.response?.data?.message || "Failed to update name");
    } finally {
      setUpdatingName(false);
    }
  };

  const resetLeaveRoleState = () => {
    setShowLeaveRoleModal(false);
    setLeaveRoleOtpStep(false);
    setLeaveRoleOtp("");
    setLeaveRoleError("");
    setLeaveRoleSuccess("");
  };

  const handleRequestLeaveRoleOTP = async () => {
    setLeaveRoleError("");
    setLeaveRoleSuccess("");
    try {
      setLeaveRoleLoading(true);
      const { data } = await adminApi.post("/leave-role/request-otp");
      setLeaveRoleOtpStep(true);
      setLeaveRoleSuccess(data.message || "OTP sent to your email");
    } catch (err) {
      setLeaveRoleError(err.response?.data?.message || "Failed to send OTP");
    } finally {
      setLeaveRoleLoading(false);
    }
  };

  const handleVerifyLeaveRoleOTP = async (e) => {
    e.preventDefault();
    setLeaveRoleError("");
    setLeaveRoleSuccess("");

    if (!leaveRoleOtp || leaveRoleOtp.length !== 6) {
      setLeaveRoleError("Please enter the 6-digit OTP");
      return;
    }

    try {
      setLeaveRoleLoading(true);
      const { data } = await adminApi.post("/leave-role/verify", { otp: leaveRoleOtp });
      setLeaveRoleSuccess(data.message || "Role left successfully");

      setTimeout(() => {
        alert("You have successfully left your role and are no longer a member of the admin system.");
        logout();
        navigate("/admin");
      }, 800);
    } catch (err) {
      setLeaveRoleError(err.response?.data?.message || "OTP verification failed");
    } finally {
      setLeaveRoleLoading(false);
    }
  };

  const handleForgotPwSendOTP = async () => {
    setPwError("");
    setPwSuccess("");
    try {
      setChangingPw(true);
      await adminApi.post("/forgot-password", { email: admin.email });
      setForgotPwMode(true);
      setResendTimer(60);
      setPwSuccess("OTP sent to your email");
      setTimeout(() => setPwSuccess(""), 4000);
    } catch (err) {
      setPwError(err.response?.data?.message || "Failed to send OTP");
    } finally {
      setChangingPw(false);
    }
  };

  const handleForgotPwReset = async (e) => {
    e.preventDefault();
    setPwError("");
    setPwSuccess("");
    if (!forgotOtp || forgotOtp.length !== 6) {
      setPwError("Please enter the 6-digit OTP");
      return;
    }
    if (!passwords.new || !passwords.confirm) {
      setPwError("New passwords are required");
      return;
    }
    if (passwords.new.length < 6) {
      setPwError("New password must be at least 6 characters");
      return;
    }
    if (passwords.new !== passwords.confirm) {
      setPwError("New passwords do not match");
      return;
    }
    try {
      setChangingPw(true);
      await adminApi.post("/forgot-password/verify", {
        email: admin.email,
        otp: forgotOtp,
        newPassword: passwords.new,
      });
      setPwSuccess("Password reset successfully!");
      setPasswords({ current: "", new: "", confirm: "" });
      setForgotOtp("");
      setForgotPwMode(false);
      setTimeout(() => setPwSuccess(""), 4000);
    } catch (err) {
      setPwError(err.response?.data?.message || "Failed to reset password");
    } finally {
      setChangingPw(false);
    }
  };

  // Delete confirmation
  const [deleteId, setDeleteId] = useState(null);
  const [changingRole, setChangingRole] = useState(false);

  useEffect(() => {
    if (!admin) {
      navigate("/admin");
      return;
    }
    fetchStaff();
  }, [admin, navigate]);

  const fetchStaff = useCallback(async () => {
    try {
      setLoadingStaff(true);
      const { data } = await adminApi.get("/staff");
      setStaff(data);
    } catch (err) {
      setStaffError(err.response?.data?.message || "Failed to load staff");
    } finally {
      setLoadingStaff(false);
    }
  }, [adminApi]);

  // ─── Add Staff (Step 1: Send OTP) ──────────────────────────────
  const handleSendOTP = async (e) => {
    e.preventDefault();
    setStaffError("");
    if (!newStaff.name || !newStaff.email || !newStaff.password) {
      setStaffError("All fields are required");
      return;
    }
    if (newStaff.password.length < 6) {
      setStaffError("Password must be at least 6 characters");
      return;
    }
    try {
      setAddingStaff(true);
      await adminApi.post("/staff", newStaff);
      setPendingEmail(newStaff.email);
      setOtpStep(true);
      setStaffError("");
    } catch (err) {
      setStaffError(err.response?.data?.message || "Failed to send OTP");
    } finally {
      setAddingStaff(false);
    }
  };

  // Step 2: Verify OTP
  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setStaffError("");
    if (!otp || otp.length !== 6) {
      setStaffError("Please enter the 6-digit OTP");
      return;
    }
    try {
      setVerifying(true);
      await adminApi.post("/staff/verify", { email: pendingEmail, otp });
      setStaffSuccess("Staff member verified and added successfully!");
      resetAddModal();
      fetchStaff();
      setTimeout(() => setStaffSuccess(""), 4000);
    } catch (err) {
      setStaffError(err.response?.data?.message || "OTP verification failed");
    } finally {
      setVerifying(false);
    }
  };

  const handleResendOTP = async () => {
    setStaffError("");
    try {
      setAddingStaff(true);
      await adminApi.post("/staff", newStaff);
      setStaffSuccess("OTP resent to " + pendingEmail);
      setTimeout(() => setStaffSuccess(""), 3000);
    } catch (err) {
      setStaffError(err.response?.data?.message || "Failed to resend OTP");
    } finally {
      setAddingStaff(false);
    }
  };

  const resetAddModal = () => {
    setShowAddModal(false);
    setOtpStep(false);
    setNewStaff({ name: "", email: "", password: "" });
    setPendingEmail("");
    setOtp("");
    setStaffError("");
    setShowAddPw(false);
  };

  // ─── Staff Profile Modal ──────────────────────────────────────
  const openProfile = (member) => {
    setSelectedStaff(member);
    setStaffNewPw("");
    setStaffConfirmPw("");
    setShowStaffPw(false);
    setProfileError("");
    setProfileSuccess("");
    setDeleteId(null);
  };

  const handleResetStaffPassword = async (e) => {
    e.preventDefault();
    setProfileError("");
    setProfileSuccess("");
    if (!staffNewPw) {
      setProfileError("Please enter a new password");
      return;
    }
    if (staffNewPw.length < 6) {
      setProfileError("Password must be at least 6 characters");
      return;
    }
    if (staffNewPw !== staffConfirmPw) {
      setProfileError("Passwords do not match");
      return;
    }
    try {
      setResettingPw(true);
      const { data } = await adminApi.put(
        `/staff/${selectedStaff._id}/password`,
        { newPassword: staffNewPw },
      );
      setProfileSuccess(data.message);
      setStaffNewPw("");
      setStaffConfirmPw("");
      setTimeout(() => setProfileSuccess(""), 4000);
    } catch (err) {
      setProfileError(
        err.response?.data?.message || "Failed to reset password",
      );
    } finally {
      setResettingPw(false);
    }
  };

  // ─── Remove Staff ──────────────────────────────────────────────
  const handleRemoveStaff = async (id) => {
    setStaffError("");
    setStaffSuccess("");
    try {
      await adminApi.delete(`/staff/${id}`);
      setStaffSuccess("Staff member removed");
      setDeleteId(null);
      fetchStaff();
      setTimeout(() => setStaffSuccess(""), 3000);
    } catch (err) {
      setStaffError(err.response?.data?.message || "Failed to remove staff");
      setDeleteId(null);
    }
  };

  // ─── Change Role ──────────────────────────────────────────────
  const handleChangeRole = async (newRole) => {
    if (!selectedStaff) return;
    setChangingRole(true);
    setProfileError("");
    setProfileSuccess("");
    try {
      const { data } = await adminApi.put(`/staff/${selectedStaff._id}/role`, {
        role: newRole,
      });
      // Update local state
      setSelectedStaff((prev) => ({ ...prev, role: data.role }));
      setStaff((prev) =>
        prev.map((m) => (m._id === data._id ? { ...m, role: data.role } : m)),
      );
      setProfileSuccess(data.message);
      setTimeout(() => setProfileSuccess(""), 4000);
    } catch (err) {
      setProfileError(err.response?.data?.message || "Failed to change role");
    } finally {
      setChangingRole(false);
    }
  };

  // ─── Change Own Password ───────────────────────────────────────
  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwError("");
    setPwSuccess("");
    if (!passwords.current || !passwords.new || !passwords.confirm) {
      setPwError("All fields are required");
      return;
    }
    if (passwords.current === passwords.new) {
      setPwError(
        "Your current and new password are the same, kindly enter a new password.",
      );
      return;
    }
    if (passwords.new.length < 6) {
      setPwError("New password must be at least 6 characters");
      return;
    }
    if (passwords.new !== passwords.confirm) {
      setPwError("New passwords do not match");
      return;
    }
    try {
      setChangingPw(true);
      await adminApi.put("/change-password", {
        currentPassword: passwords.current,
        newPassword: passwords.new,
      });
      setPwSuccess("Password changed successfully!");
      setPasswords({ current: "", new: "", confirm: "" });
      setTimeout(() => setPwSuccess(""), 4000);
    } catch (err) {
      setPwError(err.response?.data?.message || "Failed to change password");
    } finally {
      setChangingPw(false);
    }
  };

  // ─── Helpers ────────────────────────────────────────────────────
  const getInitials = (name) => {
    if (!name) return "?";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const getRoleBadge = (role) => {
    if (role === "admin") {
      return (
        <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-[10px] font-bold rounded-full uppercase tracking-wide">
          Admin
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-[10px] font-bold rounded-full uppercase tracking-wide">
        Staff
      </span>
    );
  };

  const formatDate = (d) =>
    new Date(d).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const trimmedProfileName = profileName.trim();
  const trimmedInitialProfileName = initialProfileName.trim();
  const canUpdateName =
    isEditingName &&
    trimmedProfileName.length >= 2 &&
    trimmedProfileName !== trimmedInitialProfileName &&
    !updatingName;

  const isSameCurrentAndNewPassword =
    passwords.current !== "" &&
    passwords.new !== "" &&
    passwords.current === passwords.new;
  const samePasswordMessage =
    "Your current and new password are the same, kindly enter a new password.";

  // Role hierarchy helpers for the profile modal
  const isSelf = selectedStaff?._id === admin?._id;
  const isAdminRole = admin?.role === "admin";
  const isTargetAdmin = selectedStaff?.role === "admin";
  const canManageSelectedStaffOnly =
    selectedStaff && !isSelf && isAdminRole && selectedStaff.role === "staff";
  const isStaffViewingAdmin =
    admin?.role === "staff" && selectedStaff?.role === "admin";

  return (
    <AdminLayout>
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto flex flex-col gap-8">
        {/* Page Header */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">
              account_circle
            </span>
            Profile
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Manage your profile, account security, and staff access
          </p>
        </div>

        {/* ─── Email Notifications Toggle ─────────────────────────────── */}
        <section className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-gray-100">
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <span className="material-symbols-outlined text-xl text-primary">notifications</span>
              Email Notifications
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Receive email alerts when bookings or reservations are made or updated
            </p>
          </div>

          <div className="p-5 sm:p-6">
            {notifSuccess && (
              <div className="mb-4 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm flex items-center gap-2">
                <span className="material-symbols-outlined text-lg">check_circle</span>
                {notifSuccess}
              </div>
            )}
            {notifError && (
              <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm flex items-center gap-2">
                <span className="material-symbols-outlined text-lg">error</span>
                {notifError}
              </div>
            )}

            <button
              type="button"
              onClick={handleToggleNotifications}
              disabled={togglingNotif}
              className="w-full flex items-center justify-between p-4 rounded-xl border transition-all duration-200 cursor-pointer group hover:border-primary/30 hover:bg-primary/5 disabled:opacity-60 disabled:cursor-not-allowed"
              style={{ borderColor: notifEnabled ? 'var(--color-primary, #6366f1)' : '#e5e7eb', backgroundColor: notifEnabled ? 'color-mix(in srgb, var(--color-primary, #6366f1) 5%, white)' : '' }}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors duration-200 ${
                    notifEnabled ? "bg-primary/15 text-primary" : "bg-gray-100 text-gray-400"
                  }`}
                >
                  <span className="material-symbols-outlined text-xl">
                    {notifEnabled ? "mark_email_read" : "mail_off"}
                  </span>
                </div>
                <div className="text-left">
                  <p className={`font-semibold text-sm transition-colors ${
                    notifEnabled ? "text-gray-900" : "text-gray-500"
                  }`}>
                    {notifEnabled ? "Notifications On" : "Notifications Off"}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {notifEnabled
                      ? "You will receive email alerts for new bookings & updates"
                      : "You will not receive any booking notification emails"}
                  </p>
                </div>
              </div>

              {/* Toggle Switch */}
              <div className="relative shrink-0 ml-4">
                <div
                  className={`w-12 h-6 rounded-full transition-colors duration-300 ${
                    notifEnabled ? "bg-primary" : "bg-gray-300"
                  }`}
                />
                <div
                  className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow-md transition-transform duration-300 ${
                    notifEnabled ? "translate-x-6" : "translate-x-0"
                  }`}
                />
                {togglingNotif && (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="material-symbols-outlined text-xs text-white animate-spin">progress_activity</span>
                  </span>
                )}
              </div>
            </button>

            <p className="mt-3 text-xs text-gray-400 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-sm">info</span>
              Default is <strong>Off</strong>. Only admins who enable this will receive notification emails.
            </p>
          </div>
        </section>

        {/* ─── Staff Management ───────────────────────────────────────── */}
        <section className="order-1 bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <span className="material-symbols-outlined text-xl text-primary">
                  group
                </span>
                Staff Members
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Click on a member to view profile & manage password
              </p>
            </div>
            <button
              onClick={() => {
                setShowAddModal(true);
                setStaffError("");
              }}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors shadow-sm"
            >
              <span className="material-symbols-outlined text-lg">
                person_add
              </span>
              Add Staff
            </button>
          </div>

          {staffSuccess && (
            <div className="mx-5 mt-4 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm flex items-center gap-2">
              <span className="material-symbols-outlined text-lg">
                check_circle
              </span>
              {staffSuccess}
            </div>
          )}
          {staffError && !showAddModal && (
            <div className="mx-5 mt-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm flex items-center gap-2">
              <span className="material-symbols-outlined text-lg">error</span>
              {staffError}
            </div>
          )}

          <div className="p-5 sm:p-6">
            {loadingStaff ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-16 bg-gray-100 rounded-xl animate-pulse"
                  />
                ))}
              </div>
            ) : staff.length === 0 ? (
              <p className="text-gray-400 text-sm text-center py-8">
                No staff members found
              </p>
            ) : (
              <div className="space-y-3">
                {staff.map((member) => {
                  const memberIsSelf = member._id === admin?._id;
                  return (
                    <div
                      key={member._id}
                      onClick={() => openProfile(member)}
                      className={`flex items-center gap-4 p-4 rounded-xl border transition-all cursor-pointer group ${
                        memberIsSelf
                          ? "border-primary/40 bg-primary/5"
                          : "border-gray-100 hover:border-primary/30 hover:bg-primary/5"
                      }`}
                    >
                      <div className="w-10 h-10 bg-primary/10 text-primary rounded-full flex items-center justify-center font-bold text-sm shrink-0">
                        {getInitials(member.name)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-gray-900 truncate">
                            {member.name}
                          </p>
                          {getRoleBadge(member.role)}
                          {memberIsSelf && (
                            <span className="px-2 py-0.5 bg-primary/20 text-primary text-[10px] font-bold rounded-full uppercase tracking-wide">
                              Current Session
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-500 truncate">
                          {member.email}
                        </p>
                      </div>
                      <p className="text-xs text-gray-400 hidden sm:block whitespace-nowrap">
                        Added {formatDate(member.createdAt)}
                      </p>
                      <span className="material-symbols-outlined text-lg text-gray-300 group-hover:text-primary transition-colors">
                        chevron_right
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* ─── Change Name ─────────────────────────────────────────────── */}
        <section className="order-2 bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-gray-100">
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <span className="material-symbols-outlined text-xl text-primary">
                badge
              </span>
              Change My Name
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Update your display name used across the admin dashboard
            </p>
          </div>
          <form onSubmit={handleUpdateName} className="p-5 sm:p-6 space-y-4 max-w-md">
            {nameSuccess && (
              <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm flex items-center gap-2">
                <span className="material-symbols-outlined text-lg">check_circle</span>
                {nameSuccess}
              </div>
            )}
            {nameError && (
              <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm flex items-center gap-2">
                <span className="material-symbols-outlined text-lg">error</span>
                {nameError}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Full Name
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  disabled={!isEditingName}
                  className="w-full px-4 py-2.5 pr-12 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed"
                  placeholder="Enter your name"
                />
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingName(true);
                    setNameError("");
                    setNameSuccess("");
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-gray-500 hover:text-primary hover:bg-primary/10 transition-colors"
                  aria-label="Edit full name"
                  title="Edit full name"
                >
                  <span className="material-symbols-outlined text-lg">edit</span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={!canUpdateName}
              className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              {updatingName ? (
                <>
                  <span className="material-symbols-outlined text-lg animate-spin">progress_activity</span>
                  Updating...
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-lg">save</span>
                  Update Name
                </>
              )}
            </button>
          </form>
        </section>

        {/* ─── Change Password (Own) ──────────────────────────────────── */}
        <section className="order-3 bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => setIsPasswordSectionOpen((prev) => !prev)}
            className="w-full p-5 sm:p-6 border-b border-gray-100 flex items-center justify-between text-left"
          >
            <div>
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <span className="material-symbols-outlined text-xl text-primary">
                  lock
                </span>
                Change My Password
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Update your own account password
              </p>
            </div>
            <span className="material-symbols-outlined text-gray-500">
              {isPasswordSectionOpen ? "expand_less" : "expand_more"}
            </span>
          </button>

          {isPasswordSectionOpen && (forgotPwMode ? (
            <form
              onSubmit={handleForgotPwReset}
              className="p-5 sm:p-6 space-y-4 max-w-md"
            >
              {pwSuccess && (
                <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm flex items-center gap-2">
                  <span className="material-symbols-outlined text-lg">
                    check_circle
                  </span>
                  {pwSuccess}
                </div>
              )}
              {pwError && (
                <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm flex items-center gap-2">
                  <span className="material-symbols-outlined text-lg">
                    error
                  </span>
                  {pwError}
                </div>
              )}

              <div className="bg-primary/5 p-4 rounded-xl border border-primary/20 text-center">
                <span className="material-symbols-outlined text-primary text-2xl mb-1">
                  mark_email_read
                </span>
                <p className="text-sm font-medium text-gray-900">
                  Verify Your Identity
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  We've sent a 6-digit OTP to {admin.email}
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Enter OTP
                </label>
                <input
                  type="text"
                  value={forgotOtp}
                  onChange={(e) =>
                    setForgotOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-center text-xl font-bold tracking-[0.5em]"
                  placeholder="●●●●●●"
                  maxLength={6}
                />
                <div className="flex justify-between items-center mt-2 px-1">
                  <button
                    type="button"
                    onClick={() => {
                      setForgotPwMode(false);
                      setPwError("");
                      setPwSuccess("");
                      setForgotOtp("");
                    }}
                    className="text-xs font-medium text-gray-500 hover:text-gray-900 transition-colors"
                  >
                    Back directly change
                  </button>
                  {resendTimer > 0 ? (
                    <span className="text-xs text-gray-400">
                      Resend in {resendTimer}s
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleForgotPwSendOTP}
                      disabled={changingPw}
                      className="text-xs font-semibold text-primary hover:underline disabled:opacity-50"
                    >
                      Resend OTP
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showNewPw ? "text" : "password"}
                    value={passwords.new}
                    onChange={(e) =>
                      setPasswords({ ...passwords, new: e.target.value })
                    }
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm pr-11"
                    placeholder="Min 6 characters"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw(!showNewPw)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <span className="material-symbols-outlined text-xl">
                      {showNewPw ? "visibility_off" : "visibility"}
                    </span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  value={passwords.confirm}
                  onChange={(e) =>
                    setPasswords({ ...passwords, confirm: e.target.value })
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm"
                  placeholder="Re-enter new password"
                />
                {passwords.new &&
                  passwords.confirm &&
                  passwords.new !== passwords.confirm && (
                    <p className="text-red-500 text-xs mt-1">
                      Passwords do not match
                    </p>
                  )}
              </div>

              <button
                type="submit"
                disabled={changingPw || forgotOtp.length !== 6}
                className="flex w-full justify-center items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 shadow-sm"
              >
                {changingPw ? (
                  <>
                    <span className="material-symbols-outlined text-lg animate-spin">
                      progress_activity
                    </span>
                    Resetting...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-lg">
                      lock_reset
                    </span>
                    Reset Password
                  </>
                )}
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleChangePassword}
              className="p-5 sm:p-6 space-y-4 max-w-md"
            >
              {pwSuccess && (
                <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm flex items-center gap-2">
                  <span className="material-symbols-outlined text-lg">
                    check_circle
                  </span>
                  {pwSuccess}
                </div>
              )}
              {pwError && (
                <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm flex items-center gap-2">
                  <span className="material-symbols-outlined text-lg">
                    error
                  </span>
                  {pwError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Current Password
                </label>
                <div className="relative">
                  <input
                    type={showCurrentPw ? "text" : "password"}
                    value={passwords.current}
                    onChange={(e) =>
                      setPasswords({ ...passwords, current: e.target.value })
                    }
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm pr-11"
                    placeholder="Enter current password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw(!showCurrentPw)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <span className="material-symbols-outlined text-xl">
                      {showCurrentPw ? "visibility_off" : "visibility"}
                    </span>
                  </button>
                </div>
                <div className="flex justify-end mt-1">
                  <button
                    type="button"
                    onClick={handleForgotPwSendOTP}
                    disabled={changingPw}
                    className="text-xs text-primary font-medium hover:underline disabled:opacity-50"
                  >
                    Forgot Current Password?
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showNewPw ? "text" : "password"}
                    value={passwords.new}
                    onChange={(e) =>
                      setPasswords({ ...passwords, new: e.target.value })
                    }
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm pr-11"
                    placeholder="Min 6 characters"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw(!showNewPw)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <span className="material-symbols-outlined text-xl">
                      {showNewPw ? "visibility_off" : "visibility"}
                    </span>
                  </button>
                </div>
                {isSameCurrentAndNewPassword && (
                  <p className="text-red-500 text-xs mt-1">{samePasswordMessage}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  value={passwords.confirm}
                  onChange={(e) =>
                    setPasswords({ ...passwords, confirm: e.target.value })
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm"
                  placeholder="Re-enter new password"
                />
                {passwords.new &&
                  passwords.confirm &&
                  passwords.new !== passwords.confirm && (
                    <p className="text-red-500 text-xs mt-1">
                      Passwords do not match
                    </p>
                  )}
              </div>

              <button
                type="submit"
                disabled={changingPw || !passwords.new || isSameCurrentAndNewPassword}
                className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 shadow-sm"
              >
                {changingPw ? (
                  <>
                    <span className="material-symbols-outlined text-lg animate-spin">
                      progress_activity
                    </span>
                    Changing...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-lg">
                      lock_reset
                    </span>
                    Update Password
                  </>
                )}
              </button>
            </form>
          ))}
        </section>

        {/* ─── Leave Role ─────────────────────────────────────────────── */}
        <section className="order-4 bg-white rounded-2xl border border-red-100 shadow-sm overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-red-100">
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <span className="material-symbols-outlined text-xl text-red-500">
                logout
              </span>
              Leave Role and Exit
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Permanently leave your admin/staff role after OTP verification
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <button
              onClick={() => setShowLeaveRoleModal(true)}
              className="flex items-center gap-2 px-6 py-2.5 border border-red-200 text-red-500 rounded-xl text-sm font-semibold hover:bg-red-50 transition-colors"
            >
              <span className="material-symbols-outlined text-lg">logout</span>
              Leave My Role
            </button>
          </div>
        </section>
      </div>

      {/* ─── Staff Profile Modal ──────────────────────────────────────── */}
      <SmoothModal
        isOpen={!!selectedStaff}
        onClose={() => setSelectedStaff(null)}
      >
        {selectedStaff && (
          <div
            className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-gray-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <h3 className="text-lg font-bold text-gray-900">Member Profile</h3>
              <button
                onClick={() => setSelectedStaff(null)}
                className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <span className="material-symbols-outlined text-gray-500">
                  close
                </span>
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Profile card */}
              <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl">
                <div className="w-14 h-14 bg-primary/10 text-primary rounded-full flex items-center justify-center font-bold text-lg shrink-0">
                  {getInitials(selectedStaff.name)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-bold text-gray-900 text-lg">
                      {selectedStaff.name}
                    </p>
                    {getRoleBadge(selectedStaff.role)}
                    {isSelf && (
                      <span className="px-2 py-0.5 bg-primary/20 text-primary text-[10px] font-bold rounded-full uppercase tracking-wide">
                        Current Session
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500 truncate">
                    {selectedStaff.email}
                  </p>
                </div>
              </div>

              {/* Details */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-gray-50 rounded-xl">
                  <p className="text-[10px] text-gray-400 uppercase tracking-wide font-semibold mb-1">
                    Role
                  </p>
                  <p className="text-sm font-semibold text-gray-900 capitalize">
                    {selectedStaff.role}
                  </p>
                </div>
                <div className="p-3 bg-gray-50 rounded-xl">
                  <p className="text-[10px] text-gray-400 uppercase tracking-wide font-semibold mb-1">
                    Member Since
                  </p>
                  <p className="text-sm font-semibold text-gray-900">
                    {formatDate(selectedStaff.createdAt)}
                  </p>
                </div>
                <div className="col-span-2 p-3 bg-gray-50 rounded-xl">
                  <p className="text-[10px] text-gray-400 uppercase tracking-wide font-semibold mb-1">
                    Email
                  </p>
                  <p className="text-sm font-semibold text-gray-900">
                    {selectedStaff.email}
                  </p>
                </div>
              </div>

              {/* Reset Password — only if canManage (not self, not staff→admin) */}
              {canManageSelectedStaffOnly && (
                <div className="border-t border-gray-100 pt-5">
                  <h4 className="text-sm font-bold text-gray-900 flex items-center gap-1.5 mb-3">
                    <span className="material-symbols-outlined text-lg text-primary">
                      lock_reset
                    </span>
                    Reset Password
                  </h4>

                  {profileSuccess && (
                    <div className="mb-3 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm flex items-center gap-2">
                      <span className="material-symbols-outlined text-lg">
                        check_circle
                      </span>
                      {profileSuccess}
                    </div>
                  )}
                  {profileError && (
                    <div className="mb-3 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm flex items-center gap-2">
                      <span className="material-symbols-outlined text-lg">
                        error
                      </span>
                      {profileError}
                    </div>
                  )}

                  <form
                    onSubmit={handleResetStaffPassword}
                    className="space-y-3"
                  >
                    <div className="relative">
                      <input
                        type={showStaffPw ? "text" : "password"}
                        value={staffNewPw}
                        onChange={(e) => setStaffNewPw(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm pr-11"
                        placeholder="New password (min 6 characters)"
                      />
                      <button
                        type="button"
                        onClick={() => setShowStaffPw(!showStaffPw)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      >
                        <span className="material-symbols-outlined text-xl">
                          {showStaffPw ? "visibility_off" : "visibility"}
                        </span>
                      </button>
                    </div>
                    <div>
                      <input
                        type="password"
                        value={staffConfirmPw}
                        onChange={(e) => setStaffConfirmPw(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm"
                        placeholder="Confirm new password"
                      />
                      {staffNewPw &&
                        staffConfirmPw &&
                        staffNewPw !== staffConfirmPw && (
                          <p className="text-red-500 text-xs mt-1">
                            Passwords do not match
                          </p>
                        )}
                    </div>
                    <button
                      type="submit"
                      disabled={resettingPw}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
                    >
                      {resettingPw ? (
                        <>
                          <span className="material-symbols-outlined text-lg animate-spin">
                            progress_activity
                          </span>
                          Resetting...
                        </>
                      ) : (
                        <>
                          <span className="material-symbols-outlined text-lg">
                            lock_reset
                          </span>
                          Reset Password
                        </>
                      )}
                    </button>
                  </form>
                </div>
              )}

              {/* Change Role — only admins, not self */}
              {canManageSelectedStaffOnly && (
                <div className="border-t border-gray-100 pt-4">
                  <h4 className="text-sm font-bold text-gray-900 flex items-center gap-1.5 mb-3">
                    <span className="material-symbols-outlined text-lg text-primary">
                      admin_panel_settings
                    </span>
                    Change Role
                  </h4>
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-gray-600">Current role:</span>
                    {getRoleBadge(selectedStaff.role)}
                    <div className="flex-1" />
                    {selectedStaff.role === "staff" ? (
                      <button
                        onClick={() => handleChangeRole("admin")}
                        disabled={changingRole}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg text-sm font-semibold hover:bg-amber-100 transition-colors disabled:opacity-50"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          upgrade
                        </span>
                        {changingRole ? "Updating…" : "Promote to Admin"}
                      </button>
                    ) : (
                      <button
                        onClick={() => handleChangeRole("staff")}
                        disabled={changingRole}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-600 border border-blue-200 rounded-lg text-sm font-semibold hover:bg-blue-100 transition-colors disabled:opacity-50"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          arrow_downward
                        </span>
                        {changingRole ? "Updating…" : "Demote to Staff"}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Remove button — only if canManage */}
              {canManageSelectedStaffOnly && (
                <div className="border-t border-gray-100 pt-4">
                  {deleteId === selectedStaff._id ? (
                    <div className="flex items-center gap-3">
                      <p className="text-sm text-red-600 flex-1">
                        Remove this member?
                      </p>
                      <button
                        onClick={() => {
                          handleRemoveStaff(selectedStaff._id);
                          setSelectedStaff(null);
                        }}
                        className="px-4 py-2 bg-red-500 text-white text-xs font-semibold rounded-lg hover:bg-red-600 transition-colors"
                      >
                        Yes, Remove
                      </button>
                      <button
                        onClick={() => setDeleteId(null)}
                        className="px-4 py-2 bg-gray-100 text-gray-600 text-xs font-semibold rounded-lg hover:bg-gray-200 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setDeleteId(selectedStaff._id)}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 border border-red-200 text-red-500 rounded-xl text-sm font-medium hover:bg-red-50 transition-colors"
                    >
                      <span className="material-symbols-outlined text-lg">
                        person_remove
                      </span>
                      Remove Member
                    </button>
                  )}
                </div>
              )}

              {/* Leave role option for currently logged in member */}
              {isSelf && (
                <div className="border-t border-gray-100 pt-4">
                  <button
                    onClick={() => setShowLeaveRoleModal(true)}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 border border-red-200 text-red-500 rounded-xl text-sm font-medium hover:bg-red-50 transition-colors"
                  >
                    <span className="material-symbols-outlined text-lg">logout</span>
                    Leave Role and Exit
                  </button>
                </div>
              )}

              {/* Notice: staff can't manage admin */}
              {!isSelf && (isStaffViewingAdmin || (isAdminRole && isTargetAdmin)) && (
                <div className="border-t border-gray-100 pt-4">
                  <div className="px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-700 text-sm flex items-center gap-2">
                    <span className="material-symbols-outlined text-lg">
                      shield
                    </span>
                    Admin accounts cannot be modified by another member
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </SmoothModal>

      {/* ─── Leave Role Modal ─────────────────────────────────────────── */}
      <SmoothModal isOpen={showLeaveRoleModal} onClose={resetLeaveRoleState}>
        <div
          className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="p-5 border-b border-gray-100 flex items-center justify-between">
            <h3 className="text-lg font-bold text-gray-900">
              {leaveRoleOtpStep ? "Verify OTP" : "Leave Role and Exit"}
            </h3>
            <button
              onClick={resetLeaveRoleState}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <span className="material-symbols-outlined text-gray-500">close</span>
            </button>
          </div>

          <div className="p-5 space-y-4">
            {leaveRoleSuccess && (
              <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm flex items-center gap-2">
                <span className="material-symbols-outlined text-lg">check_circle</span>
                {leaveRoleSuccess}
              </div>
            )}
            {leaveRoleError && (
              <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm flex items-center gap-2">
                <span className="material-symbols-outlined text-lg">error</span>
                {leaveRoleError}
              </div>
            )}

            {!leaveRoleOtpStep ? (
              <>
                <p className="text-sm text-gray-600">
                  We will send a verification OTP to your registered email ({admin?.email}).
                  After successful verification, your account will immediately leave the admin/staff system.
                </p>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={resetLeaveRoleState}
                    className="flex-1 py-2.5 border border-gray-200 text-gray-600 rounded-xl font-medium text-sm hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleRequestLeaveRoleOTP}
                    disabled={leaveRoleLoading}
                    className="flex-1 py-2.5 bg-red-500 text-white rounded-xl font-semibold text-sm hover:bg-red-600 transition-colors disabled:opacity-50"
                  >
                    {leaveRoleLoading ? "Sending..." : "Send OTP"}
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={handleVerifyLeaveRoleOTP} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Enter OTP
                  </label>
                  <input
                    type="text"
                    value={leaveRoleOtp}
                    onChange={(e) =>
                      setLeaveRoleOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-center text-xl font-bold tracking-[0.5em]"
                    placeholder="●●●●●●"
                    maxLength={6}
                    autoFocus
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLeaveRoleOtpStep(false);
                      setLeaveRoleOtp("");
                      setLeaveRoleError("");
                      setLeaveRoleSuccess("");
                    }}
                    className="flex-1 py-2.5 border border-gray-200 text-gray-600 rounded-xl font-medium text-sm hover:bg-gray-50 transition-colors"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={leaveRoleLoading || leaveRoleOtp.length !== 6}
                    className="flex-1 py-2.5 bg-red-500 text-white rounded-xl font-semibold text-sm hover:bg-red-600 transition-colors disabled:opacity-50"
                  >
                    {leaveRoleLoading ? "Verifying..." : "Verify and Exit"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </SmoothModal>

      {/* ─── Add Staff Modal ───────────────────────────────────────────── */}
      <SmoothModal isOpen={showAddModal} onClose={resetAddModal}>
        <div
          className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="p-5 border-b border-gray-100 flex items-center justify-between">
            <h3 className="text-lg font-bold text-gray-900">
              {otpStep ? "Verify Email" : "Add Staff Member"}
            </h3>
            <button
              onClick={resetAddModal}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <span className="material-symbols-outlined text-gray-500">
                close
              </span>
            </button>
          </div>

          {/* Step indicator */}
          <div className="px-5 pt-4 flex items-center gap-3">
            <div
              className={`flex items-center gap-1.5 text-xs font-semibold ${!otpStep ? "text-primary" : "text-gray-400"}`}
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-xs ${!otpStep ? "bg-primary" : "bg-gray-300"}`}
              >
                1
              </span>
              Details
            </div>
            <div className="flex-1 h-px bg-gray-200" />
            <div
              className={`flex items-center gap-1.5 text-xs font-semibold ${otpStep ? "text-primary" : "text-gray-400"}`}
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-xs ${otpStep ? "bg-primary" : "bg-gray-300"}`}
              >
                2
              </span>
              Verify OTP
            </div>
          </div>

          {staffError && showAddModal && (
            <div className="mx-5 mt-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm flex items-center gap-2">
              <span className="material-symbols-outlined text-lg">error</span>
              {staffError}
            </div>
          )}
          {staffSuccess && showAddModal && (
            <div className="mx-5 mt-4 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm flex items-center gap-2">
              <span className="material-symbols-outlined text-lg">
                check_circle
              </span>
              {staffSuccess}
            </div>
          )}

          {!otpStep ? (
            <form onSubmit={handleSendOTP} className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={newStaff.name}
                  onChange={(e) =>
                    setNewStaff({ ...newStaff, name: e.target.value })
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm"
                  placeholder="e.g. Rajesh Kumar"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  value={newStaff.email}
                  onChange={(e) =>
                    setNewStaff({ ...newStaff, email: e.target.value })
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm"
                  placeholder="staff@example.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Password *
                </label>
                <div className="relative">
                  <input
                    type={showAddPw ? "text" : "password"}
                    value={newStaff.password}
                    onChange={(e) =>
                      setNewStaff({ ...newStaff, password: e.target.value })
                    }
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm pr-11"
                    placeholder="Min 6 characters"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAddPw(!showAddPw)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <span className="material-symbols-outlined text-xl">
                      {showAddPw ? "visibility_off" : "visibility"}
                    </span>
                  </button>
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={resetAddModal}
                  className="flex-1 py-2.5 border border-gray-200 text-gray-600 rounded-xl font-medium text-sm hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingStaff}
                  className="flex-1 py-2.5 bg-primary text-white rounded-xl font-semibold text-sm hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {addingStaff ? (
                    <>
                      <span className="material-symbols-outlined text-lg animate-spin">
                        progress_activity
                      </span>
                      Sending OTP...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-lg">
                        mail
                      </span>
                      Send OTP
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleVerifyOTP} className="p-5 space-y-4">
              <div className="text-center py-2">
                <div className="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
                  <span className="material-symbols-outlined text-3xl text-primary">
                    mark_email_read
                  </span>
                </div>
                <p className="text-sm text-gray-600">
                  We've sent a 6-digit OTP to
                </p>
                <p className="font-semibold text-gray-900 mt-1">
                  {pendingEmail}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Enter OTP
                </label>
                <input
                  type="text"
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-center text-2xl font-bold tracking-[0.5em]"
                  placeholder="● ● ● ● ● ●"
                  maxLength={6}
                  autoFocus
                />
              </div>
              <div className="flex items-center justify-center gap-1 text-sm text-gray-500">
                Didn't receive it?
                <button
                  type="button"
                  onClick={handleResendOTP}
                  disabled={addingStaff}
                  className="text-primary font-semibold hover:underline disabled:opacity-50"
                >
                  {addingStaff ? "Resending..." : "Resend OTP"}
                </button>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep(false);
                    setOtp("");
                    setStaffError("");
                  }}
                  className="flex-1 py-2.5 border border-gray-200 text-gray-600 rounded-xl font-medium text-sm hover:bg-gray-50 transition-colors"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={verifying || otp.length !== 6}
                  className="flex-1 py-2.5 bg-primary text-white rounded-xl font-semibold text-sm hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {verifying ? (
                    <>
                      <span className="material-symbols-outlined text-lg animate-spin">
                        progress_activity
                      </span>
                      Verifying...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-lg">
                        verified
                      </span>
                      Verify & Add
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </SmoothModal>
    </AdminLayout>
  );
};

export default Settings;
