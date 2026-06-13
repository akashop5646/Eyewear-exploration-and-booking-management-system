import { useState, useEffect } from "react";
import axios from "axios";
import { useAdmin } from "../../context/AdminContext";

const SESSION_CARDS = {
  Morning: {
    title: "Morning Checkup",
    time: "10:00 AM - 11:30 AM",
    description: "Mon-Sat",
    icon: "wb_sunny",
  },
  Evening: {
    title: "Evening Checkup",
    time: "5:00 PM - 7:00 PM",
    description: "Mon-Fri",
    icon: "nights_stay",
  },
};

const toISODate = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const getSessionsForISODate = (isoDate) => {
  if (!isoDate) return [];
  const day = new Date(`${isoDate}T00:00:00`).getDay();
  if (day === 0) return [];
  if (day === 6) return ["Morning"];
  return ["Morning", "Evening"];
};

const isSessionPassed = (sessionKey, selectedDateStr) => {
  if (!selectedDateStr) return false;
  const now = new Date();
  const nowStr = toISODate(now);
  
  if (selectedDateStr < nowStr) return true;
  if (selectedDateStr > nowStr) return false;
  
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const currentTime = currentHour + currentMinute / 60;
  
  if (sessionKey === "Morning") return currentTime >= 11.5;
  if (sessionKey === "Evening") return currentTime >= 19.0;
  return false;
};


const WalkInModal = ({ isOpen, onClose, onSuccess }) => {
  const { adminApi } = useAdmin();
  const [isAnimating, setIsAnimating] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);

  const [loading, setLoading] = useState(false);
  const [doctors, setDoctors] = useState([]);
  const [dateAvailability, setDateAvailability] = useState({
    isFullyBooked: false,
    message: "",
  });

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    date: toISODate(new Date()),
    session: "",
    reason: "Eye Checkup",
    notes: "",
    doctorId: "",
  });

  // Fetch doctors on mount
  useEffect(() => {
    const fetchDoctors = async () => {
      try {
        const { data } = await adminApi.get("/doctors");
        setDoctors(data.filter((d) => d.isActive));
      } catch (err) {
        console.error("Failed to fetch doctors", err);
      }
    };
    fetchDoctors();
  }, [adminApi]);

  // Fetch daily availability when date changes
  useEffect(() => {
    const fetchDateAvailability = async () => {
      if (!formData.date) {
        setDateAvailability({ isFullyBooked: false, message: "" });
        return;
      }
      try {
        const { data } = await axios.get(
          `/appointments/availability?date=${formData.date}`,
        );
        setDateAvailability({
          isFullyBooked: Boolean(data?.isFullyBooked),
          message: data?.message || "",
        });
      } catch (err) {
        console.error("Failed to fetch date availability:", err);
        setDateAvailability({ isFullyBooked: false, message: "" });
      }
    };
    fetchDateAvailability();
    setFormData((prev) => ({ ...prev, session: "" }));
  }, [adminApi, formData.date]);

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (
      !formData.name ||
      !formData.date ||
      !formData.session ||
      !formData.doctorId
    ) {
      alert("Please fill out all required fields, including assigning a doctor.");
      return;
    }

    setLoading(true);
    try {
      await adminApi.post("/appointments/walk-in", formData);
      onSuccess?.();
      onClose();
    } catch (err) {
      alert(
        err.response?.data?.message || "Failed to book walk-in appointment",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 transition-opacity duration-300 ${isAnimating ? "opacity-100" : "opacity-0"}`}
    >
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      ></div>

      <div
        className={`relative w-full max-w-2xl bg-white rounded-2xl shadow-xl flex flex-col max-h-[90vh] transition-all duration-300 ${isAnimating ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-4"}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
              <span className="material-symbols-outlined max-sm:text-lg">
                directions_walk
              </span>
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900 border-b-none pb-0">
                Walk-In Appointment
              </h2>
              <p className="text-xs text-gray-500 font-normal">
                Rapid booking for physical customers
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-400 transition-colors"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto custom-scrollbar">
          <form id="walkInForm" onSubmit={handleSubmit} className="space-y-6">
            {/* Minimalistic Patient Details */}
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-2">
                <span className="material-symbols-outlined text-base">
                  person
                </span>
                Patient Details
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                    placeholder="e.g. Rahul Sharma"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Phone Number (Optional)
                  </label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                    placeholder="e.g. 9876543210"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                    placeholder="For booking confirmation"
                  />
                </div>
              </div>
            </div>

            {/* Appointment Details */}
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-2">
                <span className="material-symbols-outlined text-base">
                  event_note
                </span>
                Appointment Details
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Date (Fixed for Walk-ins) *
                  </label>
                  <input
                    type="date"
                    disabled
                    value={formData.date}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-primary focus:border-transparent bg-gray-50 text-gray-600 cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Reason for Visit *
                  </label>
                  <select
                    value={formData.reason}
                    onChange={(e) =>
                      setFormData({ ...formData, reason: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-primary focus:border-transparent bg-white"
                  >
                    <option value="Eye Checkup">Routine Eye Checkup</option>
                    <option value="Consultation">Consultation</option>
                    <option value="Frame Fitting">Frame Fitting</option>
                    <option value="Prescription Renewal">
                      Prescription Renewal
                    </option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-2">
                  Select Session *
                </label>
                {formData.date && dateAvailability.isFullyBooked && (
                  <p className="mb-2 text-xs text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                    {dateAvailability.message ||
                      "Fully booked for today. No more walk-ins can be added."}
                  </p>
                )}
                {formData.date && getSessionsForISODate(formData.date).length === 0 && (
                  <p className="mb-2 text-xs text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                    Doctor is unavailable on Sunday.
                  </p>
                )}
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {getSessionsForISODate(formData.date).map((sessionKey) => {
                    const sessionMeta = SESSION_CARDS[sessionKey];
                    const isSelected = formData.session === sessionKey;
                    const isPassed = isSessionPassed(sessionKey, formData.date);
                    const isDisabled =
                      !formData.date || dateAvailability.isFullyBooked || isPassed;

                    return (
                      <button
                        key={sessionKey}
                        type="button"
                        disabled={isDisabled}
                        onClick={() =>
                          setFormData({ ...formData, session: sessionKey })
                        }
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          isSelected
                            ? "bg-primary/10 border-primary text-primary"
                            : isDisabled
                              ? "border-gray-100 bg-gray-50 text-gray-400 cursor-not-allowed"
                              : "border-gray-200 bg-white text-gray-700 hover:border-primary/40 hover:bg-primary/5"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold">
                              {sessionMeta.title} {isPassed && <span className="text-xs text-red-500 font-normal ml-1">(Passed)</span>}
                            </p>
                            <p className="text-xs mt-0.5">{sessionMeta.time}</p>
                            <p className="text-[11px] text-gray-500 mt-1">{sessionMeta.description}</p>
                          </div>
                          <span className="material-symbols-outlined text-base">
                            {sessionMeta.icon}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Immediate Assignment */}
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-2">
                <span className="material-symbols-outlined text-base">
                  stethoscope
                </span>
                Clinic Assignment
              </h3>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Assign Doctor *
                </label>
                <select
                  value={formData.doctorId}
                  required
                  onChange={(e) =>
                    setFormData({ ...formData, doctorId: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-primary focus:border-transparent bg-white"
                >
                  <option value="" disabled>-- Select a Doctor --</option>
                  {doctors.map((d) => (
                    <option key={d._id} value={d._id}>
                      Dr. {d.name} ({d.specialization})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Notes (Optional)
                </label>
                <textarea
                  value={formData.notes}
                  onChange={(e) =>
                    setFormData({ ...formData, notes: e.target.value })
                  }
                  placeholder="Additional details about the walk-in..."
                  rows="2"
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
                />
              </div>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50/50 rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="walkInForm"
            disabled={loading || !formData.doctorId}
            className="px-5 py-2 text-sm font-bold text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-70 flex items-center gap-2"
          >
            {loading ? (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
            ) : (
              <span className="material-symbols-outlined text-[18px]">
                how_to_reg
              </span>
            )}
            {loading ? "Booking..." : "Book Walk-In"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default WalkInModal;
