import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAdmin } from "../../context/AdminContext";
import AdminLayout from "../../components/admin/AdminLayout";
import SmoothModal from "../../components/SmoothModal";
import { resolveMediaUrl } from "../../utils/mediaUrl";
import { exportRowsToExcel } from "../../utils/exportExcel";

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const EDITABLE_WORKING_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const REPORT_TIME_FILTERS = [
  { key: "today", label: "Today" },
  { key: "week", label: "Last 1 Week" },
  { key: "month", label: "Last 1 Month" },
  { key: "sixMonths", label: "Last 6 Months" },
  { key: "year", label: "Last 1 Year" },
  { key: "all", label: "All Time" },
];

const getDateKey = (dateValue = new Date()) => {
  const d = new Date(dateValue);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const getDoctorLimitForToday = (doctor) => {
  const todayKey = getDateKey(new Date());
  const override = doctor?.dailyPatientLimitOverride;
  if (override?.date === todayKey && Number(override?.limit) > 0) {
    return Number(override.limit);
  }
  return Number(doctor?.dailyPatientLimit) || 20;
};

const statusColor = (status) => {
  switch (status) {
    case "Scheduled":
      return "bg-blue-100 text-blue-700";
    case "Completed":
      return "bg-green-100 text-green-700";
    case "Cancelled":
      return "bg-red-100 text-red-700";
    case "Reschedule Requested":
      return "bg-amber-100 text-amber-700";
    default:
      return "bg-gray-100 text-gray-600";
  }
};

const formatAppointmentTiming = (appt) => {
  if (appt?.session === "Morning") return "Morning Checkup (10:00 AM - 11:30 AM)";
  if (appt?.session === "Evening") return "Evening Checkup (5:00 PM - 7:00 PM)";
  return appt?.timeSlot || "N/A";
};

const Appointments = () => {
  const navigate = useNavigate();
  const { admin, adminApi } = useAdmin();
  const [activeTab, setActiveTab] = useState("appointments"); // 'appointments' | 'doctors'

  // --- Appointments State ---
  const [appointments, setAppointments] = useState([]);
  const [apptLoading, setApptLoading] = useState(true);
  const [apptFilter, setApptFilter] = useState("all");
  const [apptSearch, setApptSearch] = useState("");
  const [apptDateFilter, setApptDateFilter] = useState("all");
  const [updatingAppt, setUpdatingAppt] = useState(null);
  const [assigningAppt, setAssigningAppt] = useState(null);
  const [requestingAppt, setRequestingAppt] = useState(null);
  const [apptSortOrder, setApptSortOrder] = useState("newest");
  const [isReportMenuOpen, setIsReportMenuOpen] = useState(false);
  const reportMenuRef = useRef(null);

  // --- Doctor State ---
  const [doctors, setDoctors] = useState([]);
  const [doctorLoading, setDoctorLoading] = useState(true);
  const [showDoctorModal, setShowDoctorModal] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState(null);
  const [doctorForm, setDoctorForm] = useState({
    name: "",
    specialization: "Optometrist",
    dailyPatientLimit: "",
    email: "",
    qualifications: "",
    workingDays: [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ],
    isActive: true,
  });
  const [doctorSaving, setDoctorSaving] = useState(false);
  const [photoFile, setPhotoFile] = useState(null); // new File selected
  const [photoPreview, setPhotoPreview] = useState(null); // data URL for preview

  useEffect(() => {
    if (!admin) {
      navigate("/admin");
      return;
    }
    fetchAppointments();
    fetchDoctors();
  }, [admin, navigate]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        isReportMenuOpen &&
        reportMenuRef.current &&
        !reportMenuRef.current.contains(event.target)
      ) {
        setIsReportMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isReportMenuOpen]);

  const fetchAppointments = async () => {
    try {
      setApptLoading(true);
      const { data } = await adminApi.get("/appointments");
      setAppointments(data);
    } catch (e) {
      console.error(e);
    } finally {
      setApptLoading(false);
    }
  };

  const fetchDoctors = async () => {
    try {
      setDoctorLoading(true);
      const { data } = await adminApi.get("/doctors");
      setDoctors(data);
    } catch (e) {
      console.error(e);
    } finally {
      setDoctorLoading(false);
    }
  };

  const updateApptStatus = async (id, status) => {
    setUpdatingAppt(id);
    try {
      await adminApi.put(`/appointments/${id}`, { status });
      setAppointments((prev) =>
        prev.map((a) => (a._id === id ? { ...a, status } : a)),
      );
    } catch {
      alert("Failed to update status");
    } finally {
      setUpdatingAppt(null);
    }
  };

  const assignDoctorToAppt = async (apptId, doctorId) => {
    setAssigningAppt(apptId);
    try {
      const { data } = await adminApi.put(`/appointments/${apptId}/assign`, {
        doctorId: doctorId || null,
      });
      setAppointments((prev) => prev.map((a) => (a._id === apptId ? data : a)));
    } catch {
      alert("Failed to assign doctor");
    } finally {
      setAssigningAppt(null);
    }
  };

  const handleRequestReschedule = async (apptId) => {
    if (
      !window.confirm(
        "Are you sure you want to request a reschedule for this appointment? This will send an email to the user.",
      )
    )
      return;
    setRequestingAppt(apptId);
    try {
      const { data } = await adminApi.post(
        `/appointments/${apptId}/reschedule`,
      );
      setAppointments((prev) =>
        prev.map((a) => (a._id === apptId ? data.appointment : a)),
      );
      alert("Reschedule request email sent to user successfully.");
    } catch (e) {
      alert(e.response?.data?.message || "Failed to send reschedule request");
    } finally {
      setRequestingAppt(null);
    }
  };

  // Doctor form handlers
  const openAddDoctor = () => {
    setEditingDoctor(null);
    setDoctorForm({
      name: "",
      specialization: "Optometrist",
      dailyPatientLimit: "",
      email: "",
      qualifications: "",
      workingDays: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ],
      isActive: true,
    });
    setPhotoFile(null);
    setPhotoPreview(null);
    setShowDoctorModal(true);
  };

  const openEditDoctor = (doc) => {
    setEditingDoctor(doc);
    setDoctorForm({
      name: doc.name,
      specialization: doc.specialization,
      dailyPatientLimit: getDoctorLimitForToday(doc) !== null ? getDoctorLimitForToday(doc) : "",
      email: doc.email || "",
      qualifications: doc.qualifications || "",
      workingDays: (doc.workingDays || []).filter((day) =>
        EDITABLE_WORKING_DAYS.includes(day),
      ),
      isActive: doc.isActive,
    });
    setPhotoFile(null);
    setPhotoPreview(resolveMediaUrl(doc.photo));
    setShowDoctorModal(true);
  };

  const toggleWorkingDay = (day) => {
    setDoctorForm((prev) => ({
      ...prev,
      workingDays: prev.workingDays.includes(day)
        ? prev.workingDays.filter((d) => d !== day)
        : [...prev.workingDays, day],
    }));
  };

  const saveDoctor = async () => {
    const normalizedName = doctorForm.name.trim();
    const normalizedSpecialization = doctorForm.specialization.trim();
    const normalizedQualifications = doctorForm.qualifications.trim();
    const rawLimit = doctorForm.dailyPatientLimit !== "" && doctorForm.dailyPatientLimit !== null ? Number(doctorForm.dailyPatientLimit) : null;

    if (
      !normalizedName ||
      !normalizedSpecialization ||
      !normalizedQualifications ||
      doctorForm.workingDays.length === 0
    ) {
      alert(
        "Full Name, Specialization, Qualifications, and at least one Working Day are required.",
      );
      return;
    }

    setDoctorSaving(true);
    try {
      // Build multipart FormData so the photo file can be sent
      const fd = new FormData();
      Object.entries(doctorForm).forEach(([k, v]) => {
        if (k === "dailyPatientLimit") {
          if (rawLimit !== null) fd.append(k, rawLimit);
          else fd.append(k, ""); // backend interprets empty as null
        } else if (k === "workingDays") {
          fd.append(k, JSON.stringify(v));
        } else {
          fd.append(k, v);
        }
      });
      if (photoFile) fd.append("photo", photoFile);

      const config = { headers: { "Content-Type": "multipart/form-data" } };

      if (editingDoctor) {
        const { data } = await adminApi.put(
          `/doctors/${editingDoctor._id}`,
          fd,
          config,
        );
        setDoctors((prev) =>
          prev.map((d) => (d._id === editingDoctor._id ? data : d)),
        );
      } else {
        const { data } = await adminApi.post("/doctors", fd, config);
        setDoctors((prev) => [data, ...prev]);
      }
      setShowDoctorModal(false);
      setPhotoFile(null);
      setPhotoPreview(null);
    } catch (e) {
      alert(e.response?.data?.message || "Failed to save doctor");
    } finally {
      setDoctorSaving(false);
    }
  };

  const deleteDoctor = async (id) => {
    if (!window.confirm("Delete this doctor? This cannot be undone.")) return;
    try {
      await adminApi.delete(`/doctors/${id}`);
      setDoctors((prev) => prev.filter((d) => d._id !== id));
    } catch {
      alert("Failed to delete doctor");
    }
  };

  // Filter appointments
  const isWithinDate = (dateStr, range) => {
    if (range === "all") return true;
    const d = new Date(dateStr);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (range === "today")
      return d >= today && d < new Date(today.getTime() + 86400000);
    if (range === "week") return d >= new Date(today.getTime() - 7 * 86400000);
    if (range === "month")
      return (
        d >=
        new Date(today.getFullYear(), today.getMonth() - 1, today.getDate())
      );
    return true;
  };

  const filteredAppts = appointments
    .filter((a) => apptFilter === "all" || a.status === apptFilter)
    .filter((a) => isWithinDate(a.date, apptDateFilter))
    .filter((a) => {
      if (!apptSearch) return true;
      const q = apptSearch.toLowerCase();
      const walkInName = a.walkInDetails?.name?.toLowerCase() || "";
      const walkInEmail = a.walkInDetails?.email?.toLowerCase() || "";
      const walkInPhone = a.walkInDetails?.phone || "";
      return (
        a._id.toLowerCase().includes(q) ||
        a.userId?.name?.toLowerCase().includes(q) ||
        a.userId?.email?.toLowerCase().includes(q) ||
        a.userId?.phoneNumber?.includes(q) ||
        walkInName.includes(q) ||
        walkInEmail.includes(q) ||
        walkInPhone.includes(q) ||
        a.reason?.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      // Create date objects using created date or fallback to absolute date
      const dateA = new Date(a.createdAt || a.date);
      const dateB = new Date(b.createdAt || b.date);
      return apptSortOrder === "newest" ? dateB - dateA : dateA - dateB;
    });

  const stats = {
    total: appointments.length,
    scheduled: appointments.filter((a) => a.status === "Scheduled").length,
    completed: appointments.filter((a) => a.status === "Completed").length,
    cancelled: appointments.filter((a) => a.status === "Cancelled").length,
  };

  if (!admin) return null;

  const getRangeStartDate = (timeFilter) => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    switch (timeFilter) {
      case "today":
        return todayStart;
      case "week":
        return new Date(todayStart.getTime() - 7 * 86400000);
      case "month":
        return new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
      case "sixMonths":
        return new Date(now.getFullYear(), now.getMonth() - 6, now.getDate());
      case "year":
        return new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
      default:
        return null;
    }
  };

  const handleExportAppointmentsReportByTime = (timeFilter) => {
    const rangeStart = getRangeStartDate(timeFilter);
    const sourceRows = rangeStart
      ? filteredAppts.filter((appt) => {
          const dateValue = appt.createdAt || appt.date;
          return dateValue ? new Date(dateValue) >= rangeStart : false;
        })
      : filteredAppts;

    if (sourceRows.length === 0) {
      alert("No appointments found for the selected time range.");
      setIsReportMenuOpen(false);
      return;
    }

    const rows = sourceRows.map((appt) => ({
      appointmentId: appt._id,
      bookingSource: appt.walkInDetails ? "Walk-In (Admin)" : "Online",
      createdAt: appt.createdAt
        ? new Date(appt.createdAt).toLocaleString("en-IN")
        : "",
      date: appt.date ? new Date(appt.date).toLocaleDateString("en-IN") : "",
      session: formatAppointmentTiming(appt),
      status: appt.status || "",
      reason: appt.reason || "",
      customerName: appt.userId?.name || appt.walkInDetails?.name || "Unknown",
      customerEmail: appt.userId?.email || appt.walkInDetails?.email || "",
      customerPhone: appt.userId?.phoneNumber || appt.walkInDetails?.phone || "",
      assignedDoctor: appt.doctorId?.name || "Unassigned",
      assignedDoctorEmail: appt.doctorId?.email || "",
    }));

    exportRowsToExcel({
      rows,
      fileName: `appointments-report-${timeFilter}-${new Date().toISOString().slice(0, 10)}.xlsx`,
      sheetName: "Appointments",
    });

    setIsReportMenuOpen(false);
  };

  return (
    <AdminLayout>
      <div className="p-4 md:p-8">
        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
              Appointments
            </h1>
            <p className="text-gray-500 mt-1">
              Manage eye exam appointments and doctors
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {activeTab === "appointments" && (
              <div className="relative" ref={reportMenuRef}>
                <button
                  onClick={() => setIsReportMenuOpen((prev) => !prev)}
                  disabled={filteredAppts.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-medium hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="material-symbols-outlined text-lg">download</span>
                  Report
                  <span className="material-symbols-outlined text-base">expand_more</span>
                </button>

                {isReportMenuOpen && (
                  <div className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-48 max-w-[calc(100vw-2rem)] bg-white border border-gray-200 rounded-xl shadow-lg z-20 py-1">
                    {REPORT_TIME_FILTERS.map((option) => (
                      <button
                        key={option.key}
                        onClick={() => handleExportAppointmentsReportByTime(option.key)}
                        className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {activeTab === "doctors" && (
              <button
                onClick={openAddDoctor}
                className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors"
              >
                <span className="material-symbols-outlined">person_add</span>
                Add Doctor
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 bg-gray-100 p-1 rounded-xl w-fit">
          {[
            {
              id: "appointments",
              label: "Appointments",
              icon: "calendar_month",
            },
            { id: "doctors", label: "Doctors", icon: "stethoscope" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === tab.id
                  ? "bg-white text-primary shadow-sm"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <span className="material-symbols-outlined text-base">
                {tab.icon}
              </span>
              {tab.label}
            </button>
          ))}
        </div>

        {/* ===== APPOINTMENTS TAB ===== */}
        {activeTab === "appointments" && (
          <>
            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-white rounded-xl p-4 border border-gray-100">
                <p className="text-sm text-gray-500">Total</p>
                <p className="text-2xl font-bold text-gray-900">
                  {stats.total}
                </p>
              </div>
              <div className="bg-blue-50 rounded-xl p-4 border border-blue-100">
                <p className="text-sm text-blue-700">Scheduled</p>
                <p className="text-2xl font-bold text-blue-700">
                  {stats.scheduled}
                </p>
              </div>
              <div className="bg-green-50 rounded-xl p-4 border border-green-100">
                <p className="text-sm text-green-700">Completed</p>
                <p className="text-2xl font-bold text-green-700">
                  {stats.completed}
                </p>
              </div>
              <div className="bg-red-50 rounded-xl p-4 border border-red-100">
                <p className="text-sm text-red-700">Cancelled</p>
                <p className="text-2xl font-bold text-red-700">
                  {stats.cancelled}
                </p>
              </div>
            </div>

            {/* Status Filter Tabs */}
            <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
              {[
                "all",
                "Scheduled",
                "Reschedule Requested",
                "Completed",
                "Cancelled",
              ].map((s) => (
                <button
                  key={s}
                  onClick={() => setApptFilter(s)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                    apptFilter === s
                      ? "bg-primary text-white"
                      : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  {s === "all" ? "All Appointments" : s}
                </button>
              ))}
            </div>

            {/* Search & Filters */}
            <div className="bg-white rounded-xl p-4 mb-6 border border-gray-100">
              <div className="flex flex-col md:flex-row gap-3">
                <div className="flex-1 relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                    search
                  </span>
                  <input
                    type="text"
                    placeholder="Search by name, email, phone, reason..."
                    value={apptSearch}
                    onChange={(e) => setApptSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                  />
                  {apptSearch && (
                    <button
                      onClick={() => setApptSearch("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                    >
                      <span className="material-symbols-outlined text-sm">
                        close
                      </span>
                    </button>
                  )}
                </div>
                <select
                  value={apptDateFilter}
                  onChange={(e) => setApptDateFilter(e.target.value)}
                  className="px-4 py-2.5 border border-gray-200 rounded-lg bg-white text-gray-700 outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="all">All Dates</option>
                  <option value="today">Today</option>
                  <option value="week">This Week</option>
                  <option value="month">This Month</option>
                </select>
                <select
                  value={apptSortOrder}
                  onChange={(e) => setApptSortOrder(e.target.value)}
                  className="px-4 py-2.5 border border-gray-200 rounded-lg bg-white text-gray-700 outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                </select>
              </div>
              {(apptSearch ||
                apptDateFilter !== "all" ||
                apptFilter !== "all") && (
                <div className="flex items-center mt-3 pt-3 border-t border-gray-100">
                  <span className="text-sm text-gray-500">
                    Showing {filteredAppts.length} of {appointments.length}
                  </span>
                  <button
                    onClick={() => {
                      setApptSearch("");
                      setApptDateFilter("all");
                      setApptFilter("all");
                    }}
                    className="text-sm text-primary hover:underline ml-auto"
                  >
                    Clear filters
                  </button>
                </div>
              )}
            </div>

            {/* Appointments List */}
            {apptLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="bg-white rounded-xl p-4 animate-pulse"
                  >
                    <div className="flex gap-4">
                      <div className="w-12 h-12 bg-gray-200 rounded-full"></div>
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-gray-200 rounded w-1/3"></div>
                        <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredAppts.length === 0 ? (
              <div className="bg-white rounded-xl p-12 text-center border border-gray-100">
                <span className="material-symbols-outlined text-5xl text-gray-300 mb-3">
                  event_busy
                </span>
                <p className="text-gray-500">No appointments found</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredAppts.map((appt) => (
                  <div
                    key={appt._id}
                    className="bg-white rounded-xl p-4 border border-gray-100 hover:shadow-sm transition-shadow"
                  >
                    <div className="flex flex-col md:flex-row md:items-center gap-4">
                      {/* Customer Info */}
                      <div className="flex items-center gap-3 flex-1">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <span className="material-symbols-outlined text-primary">
                            person
                          </span>
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900">
                            {appt.userId?.name || appt.walkInDetails?.name || "Unknown"}
                          </p>
                          <p className="text-xs text-gray-500">
                            {appt.userId?.email || appt.walkInDetails?.email}
                          </p>
                          {(appt.userId?.phoneNumber || appt.walkInDetails?.phone) && (
                            <p className="text-xs text-gray-500">
                              {appt.userId?.phoneNumber || appt.walkInDetails?.phone}
                            </p>
                          )}
                          <p className="text-[11px] mt-0.5 text-gray-500">
                            Source: {appt.walkInDetails ? "Walk-In (Admin Modal)" : "Online Booking"}
                          </p>
                        </div>
                      </div>

                      {/* Date & Time */}
                      <div className="flex items-center gap-2 text-sm">
                        <span className="material-symbols-outlined text-gray-400 text-base">
                          calendar_today
                        </span>
                        <div>
                          <p className="font-medium text-gray-900">
                            {new Date(appt.date).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </p>
                          <p className="text-gray-500">{formatAppointmentTiming(appt)}</p>
                        </div>
                      </div>

                      {/* Reason */}
                      <div className="text-sm">
                        <span className="px-2 py-1 bg-indigo-50 text-indigo-700 rounded-full text-xs font-medium">
                          {appt.reason}
                        </span>
                      </div>

                      {/* Doctor Assignment */}
                      <div className="flex items-center gap-2 min-w-[180px]">
                        <span className="material-symbols-outlined text-gray-400 text-base">
                          stethoscope
                        </span>
                        <select
                          value={appt.doctorId?._id || ""}
                          onChange={(e) =>
                            assignDoctorToAppt(appt._id, e.target.value)
                          }
                          disabled={assigningAppt === appt._id}
                          className="flex-1 text-sm border border-gray-200 rounded-lg px-2 py-1.5 bg-white outline-none focus:ring-2 focus:ring-primary"
                        >
                          <option value="">Unassigned</option>
                          {doctors
                            .filter((d) => d.isActive)
                            .map((d) => (
                              <option key={d._id} value={d._id}>
                                {d.name}
                              </option>
                            ))}
                        </select>
                      </div>

                      {/* Status + Actions */}
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${statusColor(appt.status)}`}
                        >
                          {appt.status}
                        </span>
                        {appt.status === "Scheduled" && (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              onClick={() => {
                                if (
                                  window.confirm(
                                    "Mark this appointment as Completed? An email will be sent to the user.",
                                  )
                                ) {
                                  updateApptStatus(appt._id, "Completed");
                                }
                              }}
                              disabled={
                                updatingAppt === appt._id ||
                                requestingAppt === appt._id
                              }
                              className="px-3 py-1.5 bg-green-50 text-green-700 rounded-lg text-xs font-medium hover:bg-green-100 transition-colors disabled:opacity-50"
                              title="Mark as Completed"
                            >
                              {updatingAppt === appt._id ? "..." : "✓ Done"}
                            </button>
                            <button
                              onClick={() => handleRequestReschedule(appt._id)}
                              disabled={
                                requestingAppt === appt._id ||
                                updatingAppt === appt._id
                              }
                              className="px-3 py-1.5 bg-amber-50 text-amber-700 rounded-lg text-xs font-medium hover:bg-amber-100 transition-colors disabled:opacity-50 flex items-center gap-1"
                              title="Request user to reschedule via email"
                            >
                              <span className="material-symbols-outlined text-[14px]">
                                mail
                              </span>
                              {requestingAppt === appt._id
                                ? "..."
                                : "Reschedule"}
                            </button>
                            <button
                              onClick={() => {
                                if (
                                  window.confirm(
                                    "Are you sure you want to Cancel this appointment? An email will be sent to the user.",
                                  )
                                ) {
                                  updateApptStatus(appt._id, "Cancelled");
                                }
                              }}
                              disabled={
                                updatingAppt === appt._id ||
                                requestingAppt === appt._id
                              }
                              className="px-3 py-1.5 bg-red-50 text-red-700 rounded-lg text-xs font-medium hover:bg-red-100 transition-colors disabled:opacity-50"
                              title="Cancel Appointment"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ===== DOCTORS TAB ===== */}
        {activeTab === "doctors" && (
          <>
            {doctorLoading ? (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="bg-white rounded-xl p-5 animate-pulse"
                  >
                    <div className="flex gap-4 mb-4">
                      <div className="w-14 h-14 bg-gray-200 rounded-full"></div>
                      <div className="flex-1 space-y-2 pt-1">
                        <div className="h-4 bg-gray-200 rounded w-2/3"></div>
                        <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : doctors.length === 0 ? (
              <div className="bg-white rounded-xl p-16 text-center border border-gray-100">
                <span className="material-symbols-outlined text-6xl text-gray-300 mb-4">
                  stethoscope
                </span>
                <h2 className="text-xl font-bold text-gray-900 mb-2">
                  No Doctors Added Yet
                </h2>
                <p className="text-gray-500 mb-6">
                  Add your first doctor to start assigning appointments.
                </p>
                <button
                  onClick={openAddDoctor}
                  className="px-6 py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors"
                >
                  Add First Doctor
                </button>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {doctors.map((doc) => (
                  <div
                    key={doc._id}
                    className={`bg-white rounded-xl p-5 border transition-shadow hover:shadow-md ${
                      doc.isActive
                        ? "border-gray-100"
                        : "border-gray-200 opacity-60"
                    }`}
                  >
                    <div className="flex items-start gap-4 mb-4">
                      <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                        {doc.photo ? (
                          <img
                            src={resolveMediaUrl(doc.photo)}
                            alt={doc.name}
                            loading="lazy"
                            decoding="async"
                            width="56"
                            height="56"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="material-symbols-outlined text-2xl text-primary">
                            person
                          </span>
                        )}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-gray-900">
                            Dr. {doc.name}
                          </h3>
                          {!doc.isActive && (
                            <span className="text-xs px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded">
                              Inactive
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-primary font-medium">
                          {doc.specialization}
                        </p>
                        {doc.qualifications && (
                          <p className="text-xs text-gray-500 mt-0.5">
                            {doc.qualifications}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2 text-sm mb-4">
                      {doc.email && (
                        <div className="flex items-center gap-2 text-gray-600">
                          <span className="material-symbols-outlined text-base text-gray-400">
                            mail
                          </span>
                          {doc.email}
                        </div>
                      )}
                    </div>

                    {/* Working Days */}
                    <div className="mb-4">
                      <p className="text-xs text-gray-400 mb-1.5">
                        Working Days
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {DAYS.map((day) => (
                          <span
                            key={day}
                            className={`text-xs px-2 py-0.5 rounded-full ${
                              doc.workingDays.includes(day)
                                ? "bg-primary/10 text-primary"
                                : "bg-gray-100 text-gray-400"
                            }`}
                          >
                            {day.slice(0, 3)}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Doctor's appointment count */}
                    <div className="flex items-center gap-1 text-xs text-gray-500 mb-4">
                      <span className="material-symbols-outlined text-sm">
                        event
                      </span>
                      {
                        appointments.filter(
                          (a) =>
                            a.doctorId?._id === doc._id ||
                            a.doctorId === doc._id,
                        ).length
                      }{" "}
                      appointments assigned
                    </div>

                    <div className="flex items-center gap-1 text-xs text-gray-500 mb-4">
                      <span className="material-symbols-outlined text-sm">
                        monitoring
                      </span>
                      Today's Limit: {getDoctorLimitForToday(doc)} (default {doc.dailyPatientLimit || 20})
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2">
                      <button
                        onClick={() => openEditDoctor(doc)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                      >
                        <span className="material-symbols-outlined text-sm">
                          edit
                        </span>
                        Edit
                      </button>
                      <button
                        onClick={() => deleteDoctor(doc._id)}
                        className="flex items-center justify-center gap-1.5 px-3 py-2 border border-red-100 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <span className="material-symbols-outlined text-sm">
                          delete
                        </span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* ===== DOCTOR MODAL ===== */}
      <SmoothModal
        isOpen={showDoctorModal}
        onClose={() => setShowDoctorModal(false)}
      >
        <div
          className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Header */}
          <div className="flex items-center justify-between p-5 border-b border-gray-100">
            <h2 className="text-lg font-bold text-gray-900">
              {editingDoctor ? "Edit Doctor" : "Add New Doctor"}
            </h2>
            <button
              onClick={() => setShowDoctorModal(false)}
              className="text-gray-400 hover:text-gray-600"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          {/* Modal Body */}
          <div className="p-5 space-y-4">
            {/* Photo upload */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Profile Photo
              </label>
              <div className="flex flex-col items-center gap-3 p-3 border-2 border-dashed border-gray-100 rounded-2xl">
                <div className="w-20 h-20 rounded-full bg-gray-50 flex items-center justify-center overflow-hidden border border-gray-200">
                  {photoPreview ? (
                    <img
                      src={photoPreview}
                      alt="preview"
                      loading="lazy"
                      decoding="async"
                      width="80"
                      height="80"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="material-symbols-outlined text-gray-300 text-3xl">
                      person
                    </span>
                  )}
                </div>
                <label
                  htmlFor="doctor-photo-input"
                  className="px-3 py-1.5 bg-white border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors text-xs font-bold text-gray-700"
                >
                  {photoPreview ? "Change" : "Upload"}
                </label>
                <input
                  id="doctor-photo-input"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files[0];
                    if (file) {
                      setPhotoFile(file);
                      setPhotoPreview(URL.createObjectURL(file));
                    }
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={doctorForm.name}
                  onChange={(e) =>
                    setDoctorForm((p) => ({ ...p, name: e.target.value }))
                  }
                  required
                  placeholder="Dr. Rajesh Kumar"
                  className="w-full px-3 py-2.5 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Specialization *
                </label>
                <input
                  type="text"
                  value={doctorForm.specialization}
                  onChange={(e) =>
                    setDoctorForm((p) => ({
                      ...p,
                      specialization: e.target.value,
                    }))
                  }
                  required
                  placeholder="Optometrist"
                  className="w-full px-3 py-2.5 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Qualifications *
                </label>
                <input
                  type="text"
                  value={doctorForm.qualifications}
                  onChange={(e) =>
                    setDoctorForm((p) => ({
                      ...p,
                      qualifications: e.target.value,
                    }))
                  }
                  required
                  placeholder="MBBS, MS Ophthal"
                  className="w-full px-3 py-2.5 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Daily Patient Limit
                </label>
                <input
                  type="number"
                  min="1"
                  value={doctorForm.dailyPatientLimit}
                  onChange={(e) =>
                    setDoctorForm((p) => ({
                      ...p,
                      dailyPatientLimit: e.target.value,
                    }))
                  }
                  placeholder="Unlimited"
                  className="w-full px-3 py-2.5 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={doctorForm.email}
                  onChange={(e) =>
                    setDoctorForm((p) => ({ ...p, email: e.target.value }))
                  }
                  placeholder="doctor@clinic.com"
                  className="w-full px-3 py-2.5 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            {/* Working Days */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Working Days
              </label>
              <div className="flex flex-wrap gap-2">
                {EDITABLE_WORKING_DAYS.map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleWorkingDay(day)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      doctorForm.workingDays.includes(day)
                        ? "bg-primary text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    {day.slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>

            {/* Active Toggle */}
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
              <div>
                <p className="font-medium text-gray-900 text-sm">
                  Active Status
                </p>
                <p className="text-xs text-gray-500">
                  Inactive doctors won't appear in assignment dropdowns
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDoctorForm((p) => ({ ...p, isActive: !p.isActive }))
                }
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${doctorForm.isActive ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200" : "bg-amber-100 text-amber-700 hover:bg-amber-200"}`}
              >
                {doctorForm.isActive ? "Active" : "Inactive"}
              </button>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="flex gap-3 p-5 border-t border-gray-100">
            <button
              onClick={() => setShowDoctorModal(false)}
              className="flex-1 py-2.5 border border-gray-200 rounded-xl font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={saveDoctor}
              disabled={doctorSaving}
              className="flex-1 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors disabled:opacity-60"
            >
              {doctorSaving
                ? "Saving..."
                : editingDoctor
                  ? "Save Changes"
                  : "Add Doctor"}
            </button>
          </div>
        </div>
      </SmoothModal>
    </AdminLayout>
  );
};

export default Appointments;
