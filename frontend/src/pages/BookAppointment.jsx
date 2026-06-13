import { useState, useEffect } from "react";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useProfileCompletion } from "../context/ProfileCompletionContext";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import LoginModal from "../components/LoginModal";
import SmoothModal from "../components/SmoothModal";
import ReservationLimitModal from "../components/ReservationLimitModal";
import { resolveMediaUrl } from "../utils/mediaUrl";

const REASONS = [
  {
    id: "Eye Checkup",
    label: "Eye Checkup",
    icon: "visibility",
    description: "Comprehensive eye examination",
  },
  {
    id: "Consultation",
    label: "Consultation",
    icon: "chat",
    description: "Expert advice on eye health",
  },
  {
    id: "Frame Fitting",
    label: "Frame Fitting",
    icon: "eyeglasses",
    description: "Adjustment & repair of frames",
  },
  {
    id: "Prescription Renewal",
    label: "Prescription Renewal",
    icon: "assignment",
    description: "Update your eyewear power",
  },
];

const SESSION_CARDS = {
  Morning: {
    title: "Morning Checkup",
    time: "10:00 AM - 11:30 AM",
    description: "Available Monday to Saturday",
    icon: "wb_sunny",
  },
  Evening: {
    title: "Evening Checkup",
    time: "5:00 PM - 7:00 PM",
    description: "Available Monday to Friday",
    icon: "nights_stay",
  },
};

const getSessionLabel = (session) => {
  if (!session || !SESSION_CARDS[session]) return session || "N/A";
  return `${SESSION_CARDS[session].title} (${SESSION_CARDS[session].time})`;
};

const getSessionsForISODate = (isoDate) => {
  if (!isoDate) return [];
  const day = new Date(`${isoDate}T00:00:00`).getDay(); // 0=Sun
  if (day === 0) return [];
  if (day === 6) return ["Morning"]; // Saturday
  return ["Morning", "Evening"];
};

// Generate selectable dates: today + next 6 days, Sundays are disabled.
const getAvailableDates = () => {
  const dates = [];
  const today = new Date();
  for (let i = 0; i <= 6; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const isSunday = d.getDay() === 0;
    dates.push({ date: d, disabled: isSunday });
  }
  return dates;
};

const toISODate = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

// Determine session state: Available, Expiring Soon, or Passed
const getSessionTimeState = (sessionName, selectedDate) => {
  if (!selectedDate) return "Available";
  
  const now = new Date();
  const todayStr = toISODate(now);
  const selectedStr = toISODate(selectedDate);
  
  if (selectedStr > todayStr) return "Available";
  if (selectedStr < todayStr) return "Passed";

  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  let endMinutes = 0;
  let cutoffMinutes = 0;

  if (String(sessionName).toLowerCase().includes("morning")) {
    endMinutes = 690; // 11:30 AM
    cutoffMinutes = 630; // 10:30 AM
  } else if (String(sessionName).toLowerCase().includes("evening")) {
    endMinutes = 1140; // 7:00 PM
    cutoffMinutes = 1080; // 6:00 PM
  }

  if (currentMinutes >= endMinutes) return "Passed";
  if (currentMinutes >= cutoffMinutes) return "Expiring Soon";

  return "Available";
};

const BookAppointment = () => {
  const { user } = useAuth();
  const { setNotification } = useCart();
  const { ensureProfileCompleted, openProfileCompletion } = useProfileCompletion();
  const navigate = useNavigate();

  // Show login modal if not authenticated
  const [showLoginModal, setShowLoginModal] = useState(!user);

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [doctors, setDoctors] = useState([]);
  const [userAppointments, setUserAppointments] = useState([]);
  const [showAllAppts, setShowAllAppts] = useState(false);
  const [dateAvailability, setDateAvailability] = useState({
    activeCount: 0,
    dailyPatientLimit: null,
    remainingSlots: null,
    hasLimit: false,
    isFullyBooked: false,
    message: "",
    availableSessions: [],
    isDoctorUnavailable: false,
  });
  const [showBookingConfirm, setShowBookingConfirm] = useState(false);
  const [cancellingApptId, setCancellingApptId] = useState("");
  const [confirmCancelAppt, setConfirmCancelAppt] = useState(null);

  const [formData, setFormData] = useState({
    reason: "",
    doctorId: "",
    date: "",
    session: "",
    notes: "",
  });
  const [showUrgentModal, setShowUrgentModal] = useState(false);

  useEffect(() => {
    if (user) {
      setShowLoginModal(false);
      fetchData();

      if (!user.phoneNumber) {
        openProfileCompletion();
      }
    } else {
      setShowLoginModal(true);
    }
  }, [user]);

  useEffect(() => {
    if (formData.date) {
      fetchDateAvailability();
    } else {
      setDateAvailability({
        activeCount: 0,
        dailyPatientLimit: null,
        remainingSlots: null,
        hasLimit: false,
        isFullyBooked: false,
        message: "",
        availableSessions: [],
        isDoctorUnavailable: false,
      });
    }
  }, [formData.date, formData.doctorId]);

  const fetchDateAvailability = async () => {
    try {
      const params = new URLSearchParams({ date: formData.date });
      if (formData.doctorId) {
        params.set("doctorId", formData.doctorId);
      }

      const res = await axios.get(`/api/appointments/availability?${params}`);
      setDateAvailability({
        activeCount: res.data.activeCount ?? 0,
        dailyPatientLimit: res.data.dailyPatientLimit ?? null,
        remainingSlots: res.data.remainingSlots ?? null,
        hasLimit: res.data.hasLimit ?? false,
        isFullyBooked: Boolean(res.data.isFullyBooked),
        message: res.data.message || "",
        availableSessions: Array.isArray(res.data.availableSessions)
          ? res.data.availableSessions
          : [],
        isDoctorUnavailable: Boolean(res.data.isDoctorUnavailable),
      });

      const allowedSessions = getSessionsForISODate(formData.date);
      if (
        res.data.isFullyBooked ||
        !allowedSessions.includes(formData.session)
      ) {
        setFormData((prev) => ({ ...prev, session: "" }));
      }
    } catch (error) {
      console.error("Failed to fetch availability", error);
    }
  };

  const fetchData = async () => {
    try {
      const [docRes, apptRes] = await Promise.all([
        axios.get("/api/admin/doctors/public"),
        axios.get(`/api/appointments/${user._id}`),
      ]);
      setDoctors(docRes.data.filter((d) => d.isActive));
      setUserAppointments(apptRes.data);
    } catch (error) {
      console.error("Error fetching booking data:", error);
    }
  };

  const getImageUrl = (path) => {
    return resolveMediaUrl(path);
  };

  const handleSubmit = async () => {
    if (!ensureProfileCompleted()) return;

    setLoading(true);
    try {
      await axios.post("/api/appointments", {
        userId: user._id,
        ...formData,
        doctorId: formData.doctorId || null,
      });
      setStep(4);
      fetchData();
    } catch (error) {
      if (error.response?.data?.code === "PROFILE_INCOMPLETE") {
        openProfileCompletion();
        return;
      }

      if (error.response?.data?.code === "DAILY_PATIENT_LIMIT_REACHED") {
        setFormData((prev) => ({ ...prev, session: "" }));
        setNotification({ type: "error", message: "Fully Booked for this date. Please select another day." });
        await fetchDateAvailability();
        return;
      }

      setNotification({
        type: "error",
        message: "Booking Failed: " + (error.response?.data?.message || "Please try again")
      });
    } finally {
      setLoading(false);
    }
  };

  const openBookingConfirm = () => {
    setShowBookingConfirm(true);
  };

  const confirmAndSubmitBooking = async () => {
    setShowBookingConfirm(false);
    await handleSubmit();
  };

  const cancelAppointment = async (appointmentId) => {
    const target = userAppointments.find((a) => a._id === appointmentId);
    if (!target || target.status !== "Scheduled") return;

    setCancellingApptId(appointmentId);
    try {
      await axios.put(`/api/appointments/${appointmentId}/cancel`);
      setUserAppointments((prev) =>
        prev.map((appt) =>
          appt._id === appointmentId ? { ...appt, status: "Cancelled" } : appt,
        ),
      );
    } catch (error) {
      setNotification({
        type: "error",
        message: "Cancellation failed: " + (error.response?.data?.message || "Please try again")
      });
    } finally {
      setCancellingApptId("");
    }
  };

  const openCancelAppointmentConfirm = (appointment) => {
    setConfirmCancelAppt(appointment);
  };

  const confirmCancelAppointment = async () => {
    if (!confirmCancelAppt?._id) return;
    const targetId = confirmCancelAppt._id;
    setConfirmCancelAppt(null);
    await cancelAppointment(targetId);
  };

  const nextStep = () => setStep((prev) => prev + 1);
  const prevStep = () => setStep((prev) => prev - 1);

  const getDocName = (id) => {
    if (!id) return "Any Available Doctor";
    const doc = doctors.find((d) => d._id === id);
    return doc ? `Dr. ${doc.name}` : "Any Available Doctor";
  };

  // If the login modal closes without the user logging in, go back home
  const handleLoginModalClose = () => {
    if (!user) {
      navigate("/");
    }
    setShowLoginModal(false);
  };

  return (
    <>
      {/* Login Modal — shown when user is not authenticated */}
      <LoginModal isOpen={showLoginModal} onClose={handleLoginModalClose} />

      {/* Urgent cutoff modal — reused ReservationLimitModal with custom message */}
      <ReservationLimitModal
        isOpen={showUrgentModal}
        onClose={() => setShowUrgentModal(false)}
        title={"Online Booking is Closed"}
        message={
          "Online Booking is Closed. There is less than 1 hour remaining in this session. For urgent checkups, please visit the store and book your appointment directly"
        }
      />

      {/* Only render booking UI when user is authenticated */}
      {user && (
        <div className="min-h-screen bg-[#f6f8f8] pt-24 pb-20 font-['Manrope']">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
            {/* Header */}
            <div className="mb-10">
              <h1 className="text-4xl font-extrabold text-[#101919] tracking-tight mb-2">
                Book an Eye Appointment
              </h1>
              <p className="text-[#578e8e] text-lg font-medium">
                Schedule a visit with our expert optometrists. No payment
                required — pay at the clinic.
              </p>
            </div>

            <div className="grid lg:grid-cols-12 gap-10">
              {/* ── Main Content ── */}
              <div className="lg:col-span-8">
                {/* Stepper */}
                <div className="bg-white rounded-2xl p-5 mb-8 shadow-sm border border-[#e9f1f1]">
                  <div className="flex items-center">
                    {[
                      { id: 1, label: "Select Reason" },
                      { id: 2, label: "Choose Session" },
                      { id: 3, label: "Confirm" },
                    ].map((s, idx) => (
                      <div key={s.id} className="flex items-center flex-1">
                        <div
                          className={`flex items-center gap-2.5 ${step >= s.id ? "text-primary" : "text-gray-400"}`}
                        >
                          <span
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-extrabold border-2 flex-shrink-0 transition-all ${
                              step > s.id
                                ? "bg-primary border-primary text-white"
                                : step === s.id
                                  ? "border-primary text-primary bg-primary/5"
                                  : "border-gray-200 text-gray-400"
                            }`}
                          >
                            {step > s.id ? (
                              <span className="material-symbols-outlined text-sm">
                                check
                              </span>
                            ) : (
                              s.id
                            )}
                          </span>
                          <span
                            className={`text-sm font-bold hidden sm:block ${step >= s.id ? "text-primary" : "text-gray-400"}`}
                          >
                            {s.label}
                          </span>
                        </div>
                        {idx < 2 && (
                          <div
                            className={`flex-1 h-0.5 mx-3 rounded-full ${step > s.id ? "bg-primary" : "bg-gray-100"}`}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Step Content Card */}
                <div className="bg-white rounded-3xl p-8 sm:p-10 shadow-sm border border-[#e9f1f1] min-h-[500px]">
                  <AnimatePresence mode="wait">
                    {/* Step 1 — Select Reason */}
                    {step === 1 && (
                      <motion.div
                        key="step1"
                        initial={{ opacity: 0, x: 24 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -24 }}
                        className="space-y-8"
                      >
                        <div className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 sm:px-5 sm:py-4 flex items-start gap-3">
                          <span className="material-symbols-outlined text-blue-600 mt-0.5">
                            info
                          </span>
                          <div>
                            <p className="text-sm font-bold text-blue-800">
                              Doctor Checkup Timings
                            </p>
                            <p className="text-xs sm:text-sm text-blue-700 mt-1 leading-relaxed">
                              Morning: 10:00 AM - 11:30 AM (Mon-Sat) | Evening:
                              5:00 PM - 7:00 PM (Mon-Fri) | Sunday: Unavailable
                            </p>
                          </div>
                        </div>

                        <div>
                          <h2 className="text-2xl font-bold text-gray-900 mb-1">
                            What brings you in?
                          </h2>
                          <p className="text-gray-500">
                            Select the type of appointment you need
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-3 sm:gap-4">
                          {REASONS.map((r) => (
                            <button
                              key={r.id}
                              onClick={() =>
                                setFormData({ ...formData, reason: r.id })
                              }
                              className={`p-4 sm:p-6 rounded-2xl border-2 text-left transition-all group ${
                                formData.reason === r.id
                                  ? "border-primary bg-primary/5 ring-4 ring-primary/5"
                                  : "border-gray-100 hover:border-primary/30 hover:bg-gray-50"
                              }`}
                            >
                              <div
                                className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center mb-3 sm:mb-4 transition-colors ${
                                  formData.reason === r.id
                                    ? "bg-primary text-white"
                                    : "bg-gray-100 text-gray-500 group-hover:bg-primary/10 group-hover:text-primary"
                                }`}
                              >
                                <span className="material-symbols-outlined text-2xl">
                                  {r.icon}
                                </span>
                              </div>
                              <h3 className="font-bold text-gray-900 mb-1 text-sm sm:text-base leading-tight">
                                {r.label}
                              </h3>
                              <p className="text-[10px] sm:text-xs text-gray-500 leading-relaxed">
                                {r.description}
                              </p>
                            </button>
                          ))}
                        </div>

                        <button
                          onClick={nextStep}
                          disabled={!formData.reason}
                          className="w-full bg-primary text-white py-4 rounded-2xl font-bold text-lg hover:bg-primary/90 transition-all shadow-xl shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                          Continue
                          <span className="material-symbols-outlined">
                            arrow_forward
                          </span>
                        </button>
                      </motion.div>
                    )}

                    {/* Step 2 — Choose Session */}
                    {step === 2 && (
                      <motion.div
                        key="step2"
                        initial={{ opacity: 0, x: 24 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -24 }}
                        className="space-y-8"
                      >
                        <div>
                          <h2 className="text-2xl font-bold text-gray-900 mb-1">
                            Choose your session
                          </h2>
                          <p className="text-gray-500">
                            Select a doctor (optional), date and session
                          </p>
                        </div>

                        {/* Doctor Selection */}
                        <div className="space-y-3">
                          <label className="flex items-center gap-2 text-sm font-bold text-gray-700">
                            <span className="material-symbols-outlined text-base">
                              stethoscope
                            </span>
                            Select Doctor (optional)
                          </label>
                          <div className="grid gap-3">
                            {/* Any Available */}
                            <button
                              onClick={() =>
                                setFormData({ ...formData, doctorId: "" })
                              }
                              className={`flex items-center justify-between p-4 px-5 rounded-2xl border-2 transition-all ${
                                !formData.doctorId
                                  ? "border-primary bg-primary/5 ring-4 ring-primary/5"
                                  : "border-gray-100 hover:border-primary/20 hover:bg-gray-50"
                              }`}
                            >
                              <div className="flex items-center gap-4">
                                <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-400">
                                  <span className="material-symbols-outlined">
                                    group
                                  </span>
                                </div>
                                <div className="text-left">
                                  <p className="font-bold text-gray-900">
                                    Any Available Doctor
                                  </p>
                                  <p className="text-xs text-gray-500">
                                    We'll assign the best available doctor
                                  </p>
                                </div>
                              </div>
                              {!formData.doctorId && (
                                <span className="material-symbols-outlined text-primary">
                                  check_circle
                                </span>
                              )}
                            </button>

                            {doctors.map((doc) => (
                              <button
                                key={doc._id}
                                onClick={() =>
                                  setFormData({
                                    ...formData,
                                    doctorId: doc._id,
                                  })
                                }
                                className={`flex items-center justify-between p-4 px-5 rounded-2xl border-2 transition-all ${
                                  formData.doctorId === doc._id
                                    ? "border-primary bg-primary/5 ring-4 ring-primary/5"
                                    : "border-gray-100 hover:border-primary/20 hover:bg-gray-50"
                                }`}
                              >
                                <div className="flex items-center gap-4">
                                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden flex-shrink-0">
                                    {doc.photo ? (
                                      <img
                                        src={getImageUrl(doc.photo)}
                                        alt={doc.name}
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <span className="material-symbols-outlined text-primary">
                                        person
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-left">
                                    <p className="font-bold text-gray-900">
                                      Dr. {doc.name}
                                    </p>
                                    <p className="text-xs text-primary font-semibold">
                                      {doc.specialization}
                                      {doc.qualifications
                                        ? ` • ${doc.qualifications}`
                                        : ""}
                                    </p>
                                    {doc.workingDays?.length > 0 && (
                                      <p className="text-[11px] text-gray-400 mt-0.5">
                                        {doc.workingDays.join(", ")}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                {formData.doctorId === doc._id && (
                                  <span className="material-symbols-outlined text-primary">
                                    check_circle
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Date — Smart day picker */}
                        {(() => {
                          const availableDates = getAvailableDates();
                          
                          const sessionsForDate = formData.date ? getSessionsForISODate(formData.date) : [];
                          const isEntireDayDead = formData.date && sessionsForDate.length > 0 && sessionsForDate.every((sessionKey) => {
                            const sessionMeta = SESSION_CARDS[sessionKey];
                            const selectedDateObj = new Date(formData.date + "T00:00:00");
                            const timeState = getSessionTimeState(
                              sessionMeta.title || sessionKey,
                              selectedDateObj,
                            );
                            return dateAvailability.isFullyBooked || dateAvailability.isDoctorUnavailable || timeState !== "Available";
                          });

                          return (
                            <div className="space-y-3">
                              <label className="flex items-center gap-2 text-sm font-bold text-gray-700">
                                <span className="material-symbols-outlined text-base">
                                  calendar_today
                                </span>
                                Select Date *
                              </label>
                              <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                                {availableDates.map(
                                  ({ date, disabled }, idx) => {
                                    const isoDate = toISODate(date);
                                    const isSelected =
                                      formData.date === isoDate;
                                    const dayName = date.toLocaleDateString(
                                      "en-IN",
                                      { weekday: "short" },
                                    );
                                    const dayNum = date.getDate();
                                    const monthName = date.toLocaleDateString(
                                      "en-IN",
                                      { month: "short" },
                                    );
                                    const isToday = idx === 0;
                                    return (
                                      <button
                                        key={idx}
                                        type="button"
                                        disabled={disabled}
                                        onClick={() =>
                                          !disabled &&
                                          setFormData({
                                            ...formData,
                                            date: isoDate,
                                            session: "",
                                          })
                                        }
                                        title={
                                          disabled ? "Closed on Sundays" : ""
                                        }
                                        className={`flex flex-col items-center py-2.5 px-1 rounded-xl border-2 transition-all duration-200 ${
                                          disabled
                                            ? "border-gray-100 bg-gray-50 text-gray-300 cursor-not-allowed"
                                            : isSelected
                                              ? "border-primary bg-primary text-white shadow-lg scale-[1.05]"
                                              : "border-gray-100 bg-gray-50 text-gray-700 hover:border-primary/40 hover:bg-primary/5 cursor-pointer"
                                        }`}
                                      >
                                        <span className="text-[9px] font-bold uppercase tracking-wider opacity-80">
                                          {dayName}
                                        </span>
                                        <span className="text-xl font-extrabold leading-tight">
                                          {dayNum}
                                        </span>
                                        <span className="text-[9px] font-semibold">
                                          {monthName}
                                        </span>
                                        {isToday && !disabled && (
                                          <span
                                            className={`text-[8px] font-bold mt-0.5 px-1 rounded-full ${
                                              isSelected
                                                ? "bg-white/30 text-white"
                                                : "bg-primary/10 text-primary"
                                            }`}
                                          >
                                            Today
                                          </span>
                                        )}
                                        {disabled && (
                                          <span className="text-[8px] text-gray-300 mt-0.5">
                                            Closed
                                          </span>
                                        )}
                                      </button>
                                    );
                                  },
                                )}
                              </div>
                              {formData.date && (
                                <p className="text-xs text-green-600 flex items-center gap-1">
                                  <span className="material-symbols-outlined text-xs">
                                    check_circle
                                  </span>
                                  {new Date(
                                    formData.date + "T00:00:00",
                                  ).toLocaleDateString("en-IN", {
                                    weekday: "long",
                                    day: "numeric",
                                    month: "long",
                                    year: "numeric",
                                  })}
                                </p>
                              )}

                              {formData.date && dateAvailability?.hasLimit && (
                                <div
                                  className={`rounded-2xl px-4 py-3 border-2 shadow-sm ${
                                    isEntireDayDead
                                      ? "bg-gray-100 border-gray-300 text-gray-500"
                                      : dateAvailability.isFullyBooked
                                        ? "bg-red-50 border-red-300 text-red-800"
                                        : dateAvailability.remainingSlots <= 2
                                          ? "bg-amber-50 border-amber-300 text-amber-800"
                                          : "bg-emerald-50 border-emerald-300 text-emerald-800"
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-3">
                                    <p className="text-sm sm:text-base font-extrabold tracking-tight">
                                      {dateAvailability.message ||
                                        `Slots Available: ${dateAvailability.remainingSlots}`}
                                    </p>
                                    <span
                                      className={`material-symbols-outlined text-xl ${
                                        isEntireDayDead
                                          ? "text-gray-500"
                                          : dateAvailability.isFullyBooked
                                            ? "text-red-700"
                                            : dateAvailability.remainingSlots <= 2
                                              ? "text-amber-700"
                                              : "text-emerald-700"
                                      }`}
                                    >
                                      {isEntireDayDead
                                        ? "event_busy"
                                        : dateAvailability.isFullyBooked
                                          ? "block"
                                          : dateAvailability.remainingSlots <= 2
                                            ? "priority_high"
                                            : "local_fire_department"}
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* Session Selection */}
                        <div className="space-y-3">
                          <label className="flex items-center gap-2 text-sm font-bold text-gray-700">
                            <span className="material-symbols-outlined text-base">
                              schedule
                            </span>
                            Select Session *
                          </label>

                          {formData.date && dateAvailability.isFullyBooked && (
                            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 flex items-center justify-between gap-2">
                              <p className="text-sm font-semibold text-red-700">
                                Fully Booked for this date. Please select another day.
                              </p>
                              <span className="text-[10px] font-bold uppercase tracking-wide bg-red-600 text-white px-2 py-1 rounded-full">
                                Fully Booked for Today
                              </span>
                            </div>
                          )}

                          {formData.date &&
                            !dateAvailability.isFullyBooked &&
                            getSessionsForISODate(formData.date).length === 0 && (
                              <p className="text-sm text-red-700 bg-red-50 border border-red-100 rounded-xl px-3 py-2">
                                Doctor is unavailable on Sunday. Please choose another date.
                              </p>
                            )}

                          <div className="grid sm:grid-cols-2 gap-3 sm:gap-4">
                            {getSessionsForISODate(formData.date).map((sessionKey) => {
                              const sessionMeta = SESSION_CARDS[sessionKey];
                              const isSelected = formData.session === sessionKey;
                              const selectedDateObj = formData.date
                                ? new Date(formData.date + "T00:00:00")
                                : null;
                              
                              const timeState = getSessionTimeState(
                                sessionMeta.title || sessionKey,
                                selectedDateObj,
                              );

                              const isDisabled =
                                !formData.date ||
                                dateAvailability.isFullyBooked ||
                                dateAvailability.isDoctorUnavailable ||
                                timeState !== "Available";

                              return (
                                <button
                                  key={sessionKey}
                                  type="button"
                                  aria-disabled={isDisabled}
                                  onClick={() => {
                                    if (isDisabled) {
                                      if (!formData.date) {
                                        setNotification({ type: "error", message: "Please select a date from the calendar first." });
                                      } else if (dateAvailability.isDoctorUnavailable) {
                                        setNotification({ type: "error", message: "The doctor is unavailable on this date." });
                                      } else if (dateAvailability.isFullyBooked) {
                                        setNotification({ type: "error", message: "All slots for this date are fully booked." });
                                      } else if (timeState === "Passed") {
                                        setNotification({ type: "error", message: "The booking window for this session has already closed for today. The store is closed." });
                                      } else if (timeState === "Expiring Soon") {
                                        setShowUrgentModal(true);
                                      }
                                      return;
                                    }
                                    setFormData({ ...formData, session: sessionKey });
                                  }}
                                  className={`text-left rounded-2xl border-2 p-4 sm:p-5 transition-all ${
                                    isSelected
                                      ? "border-primary bg-primary/5 ring-4 ring-primary/10"
                                      : isDisabled
                                        ? "border-gray-100 bg-gray-50 text-gray-400 cursor-not-allowed opacity-50 grayscale"
                                        : "border-gray-100 bg-white hover:border-primary/30 hover:bg-primary/5"
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div>
                                      <p className="text-sm sm:text-base font-bold text-gray-900">
                                        {sessionMeta.title}
                                      </p>
                                      <p className="text-xs sm:text-sm text-primary font-semibold mt-1">
                                        {sessionMeta.time}
                                      </p>
                                      <p className="text-xs text-gray-500 mt-1.5">
                                        {sessionMeta.description}
                                      </p>
                                    </div>
                                    <span
                                      className={`material-symbols-outlined ${
                                        isSelected ? "text-primary" : "text-gray-400"
                                      }`}
                                    >
                                      {sessionMeta.icon}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>

                          {!formData.date && (
                            <p className="text-xs text-amber-600 flex items-center gap-1">
                              <span className="material-symbols-outlined text-sm">
                                info
                              </span>
                              Please select a date first to choose a session
                            </p>
                          )}
                        </div>

                        {/* Notes */}
                        <div className="space-y-3">
                          <label className="flex items-center gap-2 text-sm font-bold text-gray-700">
                            <span className="material-symbols-outlined text-base">
                              notes
                            </span>
                            Additional Notes (optional)
                          </label>
                          <textarea
                            rows="3"
                            value={formData.notes}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                notes: e.target.value,
                              })
                            }
                            placeholder="E.g. I have been experiencing headaches, or I need to renew my prescription..."
                            className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary outline-none transition-all resize-none text-gray-700"
                          />
                        </div>

                        <div className="flex gap-4">
                          <button
                            onClick={prevStep}
                            className="flex-1 py-4 border-2 border-gray-100 rounded-2xl font-bold text-gray-600 hover:bg-gray-50 transition-all flex items-center justify-center gap-2"
                          >
                            <span className="material-symbols-outlined">
                              arrow_back
                            </span>
                            Back
                          </button>
                          <button
                            onClick={nextStep}
                            disabled={
                              !formData.date ||
                              !formData.session ||
                              dateAvailability.isFullyBooked
                            }
                            className="flex-[2] bg-primary text-white py-4 rounded-2xl font-bold text-lg hover:bg-primary/90 transition-all shadow-xl shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                          >
                            Review &amp; Confirm
                            <span className="material-symbols-outlined">
                              arrow_forward
                            </span>
                          </button>
                        </div>
                      </motion.div>
                    )}

                    {/* Step 3 — Confirm */}
                    {step === 3 && (
                      <motion.div
                        key="step3"
                        initial={{ opacity: 0, x: 24 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -24 }}
                        className="space-y-8"
                      >
                        <div>
                          <h2 className="text-2xl font-bold text-gray-900 mb-1">
                            Confirm your appointment
                          </h2>
                          <p className="text-gray-500">
                            Please review the details below before confirming
                          </p>
                        </div>

                        <div className="bg-[#f6f8f8] p-7 rounded-3xl border border-gray-100 space-y-7">
                          <div className="flex items-center gap-5 pb-7 border-b border-gray-200/60">
                            <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center text-primary flex-shrink-0">
                              <span className="material-symbols-outlined text-2xl">
                                {REASONS.find((r) => r.id === formData.reason)
                                  ?.icon || "event"}
                              </span>
                            </div>
                            <div>
                              <p className="text-xl font-bold text-gray-900">
                                {formData.reason}
                              </p>
                              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mt-0.5">
                                Appointment Type
                              </p>
                            </div>
                          </div>

                          <div className="grid sm:grid-cols-2 gap-6">
                            {[
                              {
                                label: "Date",
                                value: new Date(
                                  formData.date + "T00:00:00",
                                ).toLocaleDateString("en-IN", {
                                  weekday: "long",
                                  day: "numeric",
                                  month: "long",
                                  year: "numeric",
                                }),
                              },
                              {
                                label: "Session",
                                value: getSessionLabel(formData.session),
                              },
                              {
                                label: "Doctor",
                                value: getDocName(formData.doctorId),
                              },
                              { label: "Patient", value: user.name },
                            ].map(({ label, value }) => (
                              <div key={label} className="space-y-1">
                                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                                  {label}
                                </p>
                                <p className="text-base font-bold text-gray-900">
                                  {value}
                                </p>
                              </div>
                            ))}
                          </div>

                          {formData.notes && (
                            <div className="pt-6 border-t border-gray-200/60">
                              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                                Notes
                              </p>
                              <p className="text-gray-600 italic text-sm">
                                "{formData.notes}"
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="bg-amber-50 p-5 rounded-2xl border border-amber-100 flex items-start gap-4">
                          <span className="material-symbols-outlined text-amber-600 mt-0.5 flex-shrink-0">
                            info
                          </span>
                          <div>
                            <p className="text-amber-800 font-bold text-sm mb-1">
                              No online payment required
                            </p>
                            <p className="text-amber-700/80 text-xs leading-relaxed">
                              A confirmation will be sent to{" "}
                              <span className="font-bold">{user.email}</span>.
                              Pay at the clinic when you arrive.
                            </p>
                          </div>
                        </div>

                        <div className="flex gap-4">
                          <button
                            onClick={prevStep}
                            className="flex-1 py-4 border-2 border-gray-100 rounded-2xl font-bold text-gray-600 hover:bg-gray-50 transition-all flex items-center justify-center gap-2"
                          >
                            <span className="material-symbols-outlined">
                              arrow_back
                            </span>
                            Edit
                          </button>
                          <button
                            onClick={openBookingConfirm}
                            disabled={loading}
                            className="flex-[2] bg-primary text-white py-4 rounded-2xl font-bold text-lg hover:bg-primary/90 transition-all shadow-xl shadow-primary/20 disabled:opacity-50 flex items-center justify-center gap-3"
                          >
                            {loading ? (
                              <span className="animate-spin material-symbols-outlined">
                                progress_activity
                              </span>
                            ) : (
                              <>
                                <span className="material-symbols-outlined">
                                  calendar_add_on
                                </span>{" "}
                                Confirm Booking
                              </>
                            )}
                          </button>
                        </div>
                      </motion.div>
                    )}

                    {/* Step 4 — Success */}
                    {step === 4 && (
                      <motion.div
                        key="step4"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="flex flex-col items-center justify-center text-center py-12"
                      >
                        <div className="w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-8">
                          <span className="material-symbols-outlined text-5xl">
                            check_circle
                          </span>
                        </div>
                        <h2 className="text-4xl font-extrabold text-[#101919] mb-4">
                          Appointment Booked!
                        </h2>
                        <p className="text-[#578e8e] text-lg max-w-sm mx-auto mb-10 leading-relaxed">
                          Your session is confirmed for{" "}
                          <span className="text-primary font-bold">
                            {getSessionLabel(formData.session)}
                          </span>{" "}
                          on{" "}
                          <span className="text-primary font-bold">
                            {new Date(
                              formData.date + "T00:00:00",
                            ).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "long",
                            })}
                            .
                          </span>
                        </p>
                        <div className="flex flex-col sm:flex-row gap-4 w-full max-w-sm">
                          <button
                            onClick={() => navigate("/my-account")}
                            className="flex-1 bg-white border-2 border-gray-100 py-4 rounded-2xl font-bold text-gray-700 hover:bg-gray-50 transition-all"
                          >
                            My Account
                          </button>
                          <button
                            onClick={() => {
                              setStep(1);
                              setFormData({
                                reason: "",
                                doctorId: "",
                                date: "",
                                session: "",
                                notes: "",
                              });
                            }}
                            className="flex-1 bg-primary text-white py-4 rounded-2xl font-bold hover:bg-primary/90 transition-all shadow-lg shadow-primary/10"
                          >
                            Book Another
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* ── Sidebar ── */}
              <div className="lg:col-span-4 space-y-8">
                {/* How It Works */}
                <div className="bg-white rounded-3xl p-7 shadow-sm border border-[#e9f1f1]">
                  <h3 className="text-lg font-bold text-gray-900 mb-6">
                    How It Works
                  </h3>
                  <div className="space-y-5">
                    {[
                      {
                        icon: "edit_calendar",
                        title: "Book Online",
                        desc: "Fill in the form and choose your preferred session.",
                      },
                      {
                        icon: "mail",
                        title: "Get Confirmation",
                        desc: "A confirmation is sent immediately after booking.",
                      },
                      {
                        icon: "storefront",
                        title: "Visit the Store",
                        desc: "Walk in at your scheduled time. Pay at the clinic.",
                      },
                    ].map((item, i) => (
                      <div key={i} className="flex gap-4">
                        <div className="w-10 h-10 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center flex-shrink-0 text-gray-400">
                          <span className="material-symbols-outlined text-xl">
                            {item.icon}
                          </span>
                        </div>
                        <div>
                          <h4 className="font-bold text-gray-900 text-sm mb-0.5">
                            {item.title}
                          </h4>
                          <p className="text-xs text-gray-500 leading-relaxed">
                            {item.desc}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Our Doctors */}
                <div className="bg-white rounded-3xl p-7 shadow-sm border border-[#e9f1f1]">
                  <h3 className="text-lg font-bold text-gray-900 mb-5">
                    Our Doctors
                  </h3>
                  <div className="space-y-4">
                    {doctors.length === 0 && (
                      <p className="text-xs text-gray-400 italic">Loading…</p>
                    )}
                    {doctors.map((doc) => (
                      <div key={doc._id} className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden flex-shrink-0">
                          {doc.photo ? (
                            <img
                              src={getImageUrl(doc.photo)}
                              alt={doc.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="material-symbols-outlined text-primary">
                              person
                            </span>
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-gray-900 text-sm">
                            Dr. {doc.name}
                          </p>
                          <p className="text-xs text-gray-500">
                            {doc.specialization}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Your Appointments */}
                <div className="bg-white rounded-3xl p-7 shadow-sm border border-[#e9f1f1]">
                  <div className="flex items-center justify-between mb-5">
                    <h3 className="text-lg font-bold text-gray-900">
                      Your Appointments
                    </h3>
                    <span className="text-xs font-bold text-gray-400 bg-gray-50 px-2 py-0.5 rounded-md">
                      {userAppointments.length} total
                    </span>
                  </div>
                  <div className="space-y-3">
                    {userAppointments
                      .slice(0, showAllAppts ? 999 : 2)
                      .map((appt) => (
                        <div
                          key={appt._id}
                          className="p-4 rounded-2xl bg-gray-50 border border-gray-100"
                        >
                          <div className="flex justify-between items-start mb-1">
                            <h4 className="font-bold text-gray-900 text-sm">
                              {appt.reason}
                            </h4>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                                appt.status === "Scheduled"
                                  ? "bg-blue-100 text-blue-700"
                                  : appt.status === "Cancelled"
                                    ? "bg-red-100 text-red-700"
                                    : "bg-green-100 text-green-700"
                              }`}
                            >
                              {appt.status}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500">
                            {new Date(appt.date).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}{" "}
                            at {getSessionLabel(appt.session || appt.timeSlot)}
                          </p>
                          {appt.status === "Scheduled" && (
                            <button
                              onClick={() => openCancelAppointmentConfirm(appt)}
                              disabled={cancellingApptId === appt._id}
                              className="mt-3 w-full py-2 rounded-lg border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50 disabled:opacity-60 flex items-center justify-center gap-1"
                            >
                              {cancellingApptId === appt._id ? (
                                <span className="animate-spin material-symbols-outlined text-sm">
                                  progress_activity
                                </span>
                              ) : (
                                <span className="material-symbols-outlined text-sm">
                                  cancel
                                </span>
                              )}
                              Cancel Appointment
                            </button>
                          )}
                        </div>
                      ))}
                    {userAppointments.length === 0 && (
                      <div className="text-center py-4 border-2 border-dashed border-gray-100 rounded-2xl">
                        <p className="text-xs text-gray-400">
                          No appointments yet
                        </p>
                      </div>
                    )}
                    {userAppointments.length > 2 && (
                      <button
                        onClick={() => setShowAllAppts(!showAllAppts)}
                        className="w-full py-2 text-xs font-bold text-primary hover:bg-primary/5 rounded-xl transition-all flex items-center justify-center gap-1"
                      >
                        <span className="material-symbols-outlined text-base">
                          {showAllAppts ? "expand_less" : "expand_more"}
                        </span>
                        {showAllAppts
                          ? "Show less"
                          : `Show ${userAppointments.length - 2} more appointments`}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <SmoothModal
        isOpen={showBookingConfirm}
        onClose={() => setShowBookingConfirm(false)}
      >
        <div className="bg-white p-8 rounded-2xl max-w-md w-full">
          <h3 className="text-2xl font-bold mb-2 text-gray-900">
            Confirm Appointment Booking
          </h3>
          <p className="text-gray-600 mb-5">
            Are you sure you want to book this appointment?
          </p>

          <div className="space-y-2 text-sm text-gray-700 mb-6 bg-gray-50 border border-gray-100 rounded-xl p-4">
            <p>
              <span className="font-semibold">Type:</span> {formData.reason}
            </p>
            <p>
              <span className="font-semibold">Doctor:</span>{" "}
              {getDocName(formData.doctorId)}
            </p>
            <p>
              <span className="font-semibold">Date:</span>{" "}
              {new Date(formData.date + "T00:00:00").toLocaleDateString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
            <p>
              <span className="font-semibold">Session:</span>{" "}
              {getSessionLabel(formData.session)}
            </p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setShowBookingConfirm(false)}
              className="flex-1 py-3 border border-gray-200 text-gray-700 rounded-xl font-semibold hover:bg-gray-50"
            >
              Go Back
            </button>
            <button
              onClick={confirmAndSubmitBooking}
              className="flex-1 py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90"
            >
              Yes, Book Now
            </button>
          </div>
        </div>
      </SmoothModal>

      <SmoothModal
        isOpen={Boolean(confirmCancelAppt)}
        onClose={() => setConfirmCancelAppt(null)}
      >
        <div className="bg-white p-6 rounded-2xl max-w-sm w-full">
          <h3 className="text-xl font-bold text-gray-900 mb-2">
            Cancel Appointment?
          </h3>
          <p className="text-sm text-gray-600 mb-2">
            Are you sure you want to cancel this appointment?
          </p>
          <p className="text-xs text-gray-500 mb-5">
            {confirmCancelAppt
              ? `${new Date(confirmCancelAppt.date).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })} at ${getSessionLabel(confirmCancelAppt.session || confirmCancelAppt.timeSlot)}`
              : ""}
          </p>

          <div className="flex gap-3">
            <button
              onClick={() => setConfirmCancelAppt(null)}
              className="flex-1 py-2.5 border border-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-50"
            >
              No
            </button>
            <button
              onClick={confirmCancelAppointment}
              className="flex-1 py-2.5 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700"
            >
              Yes, Cancel
            </button>
          </div>
        </div>
      </SmoothModal>
    </>
  );
};

export default BookAppointment;
