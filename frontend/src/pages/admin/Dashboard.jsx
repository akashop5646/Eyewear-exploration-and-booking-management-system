import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAdmin } from "../../context/AdminContext";
import AdminLayout from "../../components/admin/AdminLayout";
import WalkInModal from "../../components/admin/WalkInModal";

const ActionHelp = ({ text, label }) => {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const handleOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);

    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={label}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className="w-6 h-6 rounded-full border border-gray-300 bg-white text-gray-400 hover:text-gray-600 transition-colors flex items-center justify-center"
      >
        <span className="material-symbols-outlined text-[13px]">help</span>
      </button>

      <div
        className={`absolute top-full left-1/2 -translate-x-1/2 mt-2 w-56 max-w-[calc(100vw-1.5rem)] rounded-lg border border-gray-200 bg-white text-gray-800 text-xs sm:text-sm font-normal p-3 shadow-[0_4px_6px_-1px_rgba(0,0,0,0.1),0_2px_4px_-1px_rgba(0,0,0,0.06)] z-80 origin-top transition-all duration-200 ${
          open
            ? "opacity-100 scale-100 pointer-events-auto"
            : "opacity-0 scale-95 pointer-events-none"
        }`}
      >
        {text}
      </div>
    </div>
  );
};

const Dashboard = () => {
  const navigate = useNavigate();
  const { admin, adminApi } = useAdmin();
  const [stats, setStats] = useState(null);
  const [showWalkInModal, setShowWalkInModal] = useState(false);

  const fetchStats = async () => {
    try {
      const { data } = await adminApi.get("/stats");
      setStats(data);
    } catch (error) {
      console.error("Failed to fetch stats:", error);
    }
  };

  useEffect(() => {
    if (!admin) {
      navigate("/admin");
      return;
    }

    fetchStats();
  }, [admin, navigate, adminApi]);

  // Handle auto reload on walk in success
  const handleWalkInSuccess = () => {
    fetchStats();
    alert(
      "Walk-in appointment booked successfully! Alert email has been dispatched via Gmail automatically.",
    );
  };

  if (!admin) return null;

  return (
    <AdminLayout>
      <div className="p-4 sm:p-6 lg:p-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6 lg:mb-8">
          <div className="max-w-xl">
            <h1 className="text-2xl sm:text-[2rem] font-bold text-gray-900 leading-tight">
              Business Overview
            </h1>
            <p className="text-gray-500 mt-1 text-sm">
              Welcome back! Here's what's happening at the store today.
            </p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap lg:justify-end">
            <div className="flex items-center gap-2">
              <button
                onClick={() => navigate('/admin/products', { state: { openAddModal: true } })}
                className="inline-flex items-center justify-center gap-2 h-10 px-3 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors whitespace-nowrap min-w-fit"
              >
                <span className="material-symbols-outlined text-lg">
                  add_circle
                </span>
                <span className="text-xs sm:text-sm font-medium">
                  Add Spectacles
                </span>
              </button>
              <ActionHelp
                label="Add Spectacles info"
                text="Click here to add new frames or sunglasses to the website. Customers will see them right and can reserve them to try in the shop."
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowWalkInModal(true)}
                className="inline-flex items-center justify-center gap-2 h-10 px-3 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors whitespace-nowrap min-w-fit"
              >
                <span className="material-symbols-outlined text-lg">
                  directions_walk
                </span>
                <span className="text-xs sm:text-sm font-medium">
                  Walk-In Appt
                </span>
              </button>
              <ActionHelp
                label="Walk-In Appointment info"
                text="Use this to quickly book an eye test for a customer who is right there in the shop. It saves their spot so nobody else can book the same time online."
              />
            </div>
          </div>
        </div>

        {/* Split Section: Recent Reservations & Recent Appointments */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* Recent Reservations */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-gray-700">
                  receipt_long
                </span>
                <h2 className="text-lg font-bold text-gray-900">
                  Recent Reservations
                </h2>
              </div>
              <Link
                to="/admin/orders"
                className="flex items-center gap-1 text-primary text-sm font-medium hover:underline"
              >
                View All
                <span className="material-symbols-outlined text-lg">
                  arrow_forward
                </span>
              </Link>
            </div>
            <div className="overflow-x-auto flex-1">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">
                      Customer Name
                    </th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">
                      Status
                    </th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {stats?.recentReservations?.length > 0 ? (
                    stats.recentReservations.slice(0, 4).map((reservation) => {
                      const user = reservation.userId;
                      const userName = user?.name || "Unknown";
                      const initials =
                        userName !== "Unknown"
                          ? userName
                              .split(" ")
                              .map((n) => n[0])
                              .join("")
                              .toUpperCase()
                              .slice(0, 2)
                          : "U";

                      let statusLabel = reservation.status;
                      let statusClass =
                        "bg-gray-50 text-gray-600 border-gray-200";
                      switch (reservation.status) {
                        case "Pending":
                          statusLabel = "Pending";
                          statusClass =
                            "bg-yellow-50 text-yellow-700 border-yellow-200";
                          break;
                        case "Ready for Pickup":
                          statusLabel = "Awaiting Pickup";
                          statusClass =
                            "bg-orange-50 text-orange-600 border-orange-200";
                          break;
                        case "Completed":
                          statusLabel = "Collected";
                          statusClass =
                            "bg-green-50 text-green-600 border-green-200";
                          break;
                        case "Cancelled":
                          statusLabel = "Cancelled";
                          statusClass = "bg-red-50 text-red-600 border-red-200";
                          break;
                        case "Expired":
                          statusLabel = "Expired";
                          statusClass = "bg-red-50 text-red-600 border-red-200";
                          break;
                      }

                      return (
                        <tr
                          key={reservation._id}
                          className="border-b border-gray-50 hover:bg-gray-50 cursor-pointer relative group/row"
                          onClick={() => navigate("/admin/orders")}
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
                                {initials}
                              </div>
                              <p className="font-medium text-gray-900 truncate max-w-[120px]">
                                {userName}
                              </p>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-medium border ${statusClass}`}
                            >
                              {statusLabel}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="hidden sm:block text-gray-400 hover:text-gray-600">
                              <span className="material-symbols-outlined">
                                visibility
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan="3"
                        className="px-6 py-12 text-center text-gray-500"
                      >
                        <span className="material-symbols-outlined text-4xl text-gray-300 mb-2 block">
                          inbox
                        </span>
                        No reservations yet
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Appointments */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-gray-700">
                  calendar_month
                </span>
                <h2 className="text-lg font-bold text-gray-900">
                  Recent Appointments
                </h2>
              </div>
              <Link
                to="/admin/appointments"
                className="flex items-center gap-1 text-primary text-sm font-medium hover:underline"
              >
                View All
                <span className="material-symbols-outlined text-lg">
                  arrow_forward
                </span>
              </Link>
            </div>
            <div className="overflow-x-auto flex-1">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">
                      Patient Name
                    </th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">
                      Status
                    </th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {stats?.recentAppointments?.length > 0 ? (
                    stats.recentAppointments.slice(0, 4).map((appt) => {
                      const user = appt.userId;
                      const userName = user?.name || "Unknown";
                      const initials =
                        userName !== "Unknown"
                          ? userName
                              .split(" ")
                              .map((n) => n[0])
                              .join("")
                              .toUpperCase()
                              .slice(0, 2)
                          : "U";

                      let statusClass =
                        "bg-gray-50 text-gray-600 border-gray-200";
                      switch (appt.status) {
                        case "Scheduled":
                          statusClass =
                            "bg-blue-50 text-blue-700 border-blue-200";
                          break;
                        case "Completed":
                          statusClass =
                            "bg-green-50 text-green-700 border-green-200";
                          break;
                        case "Cancelled":
                          statusClass = "bg-red-50 text-red-700 border-red-200";
                          break;
                        case "Reschedule Requested":
                          statusClass =
                            "bg-amber-50 text-amber-700 border-amber-200";
                          break;
                      }

                      return (
                        <tr
                          key={appt._id}
                          className="border-b border-gray-50 hover:bg-gray-50 cursor-pointer relative group/row"
                          onClick={() => navigate("/admin/appointments")}
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-sm">
                                {initials}
                              </div>
                              <div>
                                <p className="font-medium text-gray-900 truncate max-w-[120px]">
                                  {userName}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {appt.date} - {appt.session === "Morning"
                                    ? "Morning Checkup (10:00 AM - 11:30 AM)"
                                    : appt.session === "Evening"
                                      ? "Evening Checkup (5:00 PM - 7:00 PM)"
                                      : appt.timeSlot}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-medium border ${statusClass}`}
                            >
                              {appt.status}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="hidden sm:block text-gray-400 hover:text-gray-600">
                              <span className="material-symbols-outlined">
                                visibility
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan="3"
                        className="px-6 py-12 text-center text-gray-500"
                      >
                        <span className="material-symbols-outlined text-4xl text-gray-300 mb-2 block">
                          calendar_today
                        </span>
                        No appointments yet
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <WalkInModal
        isOpen={showWalkInModal}
        onClose={() => setShowWalkInModal(false)}
        onSuccess={handleWalkInSuccess}
      />
    </AdminLayout>
  );
};

export default Dashboard;
