import { useEffect, useState } from "react";
import axios from "axios";

const STORE_TIMINGS = [
  {
    key: "weekday",
    day: "Monday - Saturday",
    hours: "9:00 AM - 2:00 PM\n4:00 PM - 8:00 PM",
  },
  {
    key: "sunday",
    day: "Sunday",
    hours: null,
  },
];

/**
 * Returns true if the store SHOULD be open right now based purely on the schedule.
 * Mon-Sat: 9:00 AM - 2:00 PM and 4:00 PM - 8:00 PM
 * Sunday: closed
 */
function computeAutoOpenStatus() {
  const now = new Date();
  const jsDay = now.getDay(); // 0=Sun … 6=Sat
  const h = now.getHours();
  const m = now.getMinutes();
  const totalMins = h * 60 + m;

  const morningOpen = 9 * 60; // 9:00 AM
  const morningClose = 14 * 60; // 2:00 PM
  const eveningOpen = 16 * 60; // 4:00 PM
  const eveningClose = 20 * 60; // 8:00 PM

  if (jsDay === 0) return false; // Sunday — closed
  return (
    (totalMins >= morningOpen && totalMins < morningClose) ||
    (totalMins >= eveningOpen && totalMins < eveningClose)
  );
}

const isTodayWeekdayGroup = (() => {
  const day = new Date().getDay();
  return day >= 1 && day <= 6;
})();

const StoreTimingModal = ({ isOpen, onClose }) => {
  const [statusLoading, setStatusLoading] = useState(true);
  const [adminOverride, setAdminOverride] = useState(false);
  const [adminIsOpen, setAdminIsOpen] = useState(true);
  const [isAnimating, setIsAnimating] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);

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

  // Auto-computed value, refreshed every minute
  const [autoOpen, setAutoOpen] = useState(computeAutoOpenStatus());
  useEffect(() => {
    const interval = setInterval(
      () => setAutoOpen(computeAutoOpenStatus()),
      60000,
    );
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setStatusLoading(true);
    axios
      .get("/api/admin/store-status")
      .then(({ data }) => {
        setAdminOverride(data.adminOverride);
        setAdminIsOpen(data.isOpen);
      })
      .catch(() => {
        setAdminOverride(false);
      })
      .finally(() => setStatusLoading(false));
  }, [isOpen]);

  if (!shouldRender) return null;

  // Final status shown to user:
  // • If admin has an active override → use admin's value
  // • Otherwise → use automatic schedule computation
  const displayOpen = adminOverride ? adminIsOpen : autoOpen;
  const isOverrideActive = adminOverride && adminIsOpen !== autoOpen;

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] transition-opacity duration-300 ${isAnimating ? "opacity-100" : "opacity-0"}`}
        onClick={onClose}
      />

      {/* Scroll container — ensures modal is always fully visible below the navbar */}
      <div
        className={`fixed inset-0 z-[60] overflow-y-auto transition-opacity duration-300 ${isAnimating ? "opacity-100" : "opacity-0"}`}
      >
        <div className="flex min-h-full items-center justify-center p-4 pt-20 pb-8">
          {/* Modal card */}
          <div
            className={`bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden transition-all duration-300 ${isAnimating ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-4"}`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-[#1f7a7a] px-6 py-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-white text-2xl">
                  schedule
                </span>
                <div>
                  <h2 className="text-xl font-bold text-white">Store Hours</h2>
                  <p className="text-white/70 text-xs">Prashant Opticals</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors flex-shrink-0"
              >
                <span className="material-symbols-outlined text-white text-lg">
                  close
                </span>
              </button>
            </div>

            {/* Live store status */}
            <div className="px-6 pt-5 pb-2">
              <div className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3 border border-gray-100">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-gray-700">
                    Store is currently
                  </span>
                  {statusLoading ? (
                    <span className="text-sm text-gray-400">checking…</span>
                  ) : displayOpen ? (
                    <span className="flex items-center gap-1.5 text-sm font-bold text-green-600">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
                      </span>
                      Open
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 text-sm font-bold text-red-600">
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                      Closed
                    </span>
                  )}
                  {/* Admin override badge */}
                  {isOverrideActive && (
                    <span className="text-[10px] font-semibold bg-amber-100 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full">
                      Admin Override
                    </span>
                  )}
                </div>
                <span className="text-xs text-gray-400 flex-shrink-0">
                  {adminOverride ? "Manual" : "Auto"}
                </span>
              </div>
            </div>

            {/* Timings */}
            <div className="px-6 pb-6 pt-3">
              <div className="divide-y divide-gray-100">
                {STORE_TIMINGS.map((entry) => {
                  const isToday =
                    (entry.key === "weekday" && isTodayWeekdayGroup) ||
                    (entry.key === "sunday" && !isTodayWeekdayGroup);
                  return (
                    <div
                      key={entry.key}
                      className={`flex flex-col gap-2 py-3 px-2 rounded-xl sm:flex-row sm:items-start sm:justify-between sm:gap-0 ${isToday ? "bg-[#1f7a7a]/5" : ""}`}
                    >
                      {/* Day name */}
                      <div className="flex items-center gap-2 sm:min-w-[110px]">
                        {isToday && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#1f7a7a] flex-shrink-0"></span>
                        )}
                        <span
                          className={`text-sm font-semibold ${isToday ? "text-[#1f7a7a]" : "text-gray-700 pl-3.5"}`}
                        >
                          {entry.day}
                        </span>
                      </div>

                      {/* Timings */}
                      {entry.hours ? (
                        <span className="w-full text-sm text-gray-700 text-left pl-3.5 sm:w-auto sm:pl-0 sm:text-right">
                          {entry.hours.split("\n").map((line, index) => (
                            <span
                              key={`${entry.key}-line-${index}`}
                              className={`block ${index > 0 ? "mt-1" : ""}`}
                            >
                              {line}
                            </span>
                          ))}
                        </span>
                      ) : (
                        <span className="text-sm text-red-500 font-medium">
                          Closed
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-amber-700 mb-1">
                  Lunch Break
                </p>
                <p className="text-sm font-semibold text-amber-800">
                  2:00 PM - 3:30 PM (Daily)
                </p>
              </div>

              <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-blue-700 mb-1">
                  Doctor Availability
                </p>
                <p className="text-sm font-semibold text-blue-800">
                  Morning: 10:00 AM - 11:30 AM (Mon-Sat)
                </p>
                <p className="text-sm font-semibold text-blue-800 mt-0.5">
                  Evening: 5:00 PM - 7:00 PM (Mon-Fri)
                </p>
                <p className="text-xs text-blue-700 mt-1.5">
                  Sunday: Doctor unavailable for checkups.
                </p>
              </div>

              {/* Address note */}
              <p className="mt-4 text-xs text-gray-400 text-center leading-relaxed">
                📍 Near Srishti Hospital, Paltan Bazaar,
                <br />
                Dibrugarh, Assam — timings may vary on public holidays.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default StoreTimingModal;
