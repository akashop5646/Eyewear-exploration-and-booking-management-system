import { useEffect, useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAdmin } from "../../context/AdminContext";
import AdminLayout from "../../components/admin/AdminLayout";
import { exportRowsToExcel } from "../../utils/exportExcel";
import ReadyConfirmationModal from "../../components/admin/ReadyConfirmationModal";

const REPORT_TIME_FILTERS = [
  { key: "today", label: "Today" },
  { key: "week", label: "Last 1 Week" },
  { key: "month", label: "Last 1 Month" },
  { key: "sixMonths", label: "Last 6 Months" },
  { key: "year", label: "Last 1 Year" },
  { key: "all", label: "All Time" },
];

const Orders = () => {
  const navigate = useNavigate();
  const { admin, adminApi } = useAdmin();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [updating, setUpdating] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [isReportMenuOpen, setIsReportMenuOpen] = useState(false);
  const [readyModalOrder, setReadyModalOrder] = useState(null);
  const [readyAction, setReadyAction] = useState("");
  const reportMenuRef = useRef(null);

  useEffect(() => {
    if (!admin) {
      navigate("/admin");
    } else {
      fetchOrders();
    }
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

  const fetchOrders = async () => {
    try {
      const { data } = await adminApi.get("/reservations");
      setOrders(data);
    } catch (error) {
      console.error("Error fetching orders:", error);
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (orderId, newStatus) => {
    setUpdating(orderId);
    try {
      await adminApi.put(`/reservations/${orderId}`, { status: newStatus });
      setOrders((prev) =>
        prev.map((order) =>
          order._id === orderId ? { ...order, status: newStatus } : order,
        ),
      );
      return true;
    } catch (error) {
      console.error("Error updating status:", error);
      alert("Failed to update status");
      return false;
    } finally {
      setUpdating(null);
    }
  };

  const collectOrder = async (orderId) => {
    setUpdating(orderId);
    try {
      await adminApi.put(`/reservations/${orderId}/collect`);
      setOrders((prev) =>
        prev.map((order) =>
          order._id === orderId ? { ...order, status: "Completed" } : order,
        ),
      );
    } catch (error) {
      console.error("Error collecting order:", error);
      alert("Failed to mark as collected");
    } finally {
      setUpdating(null);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "Pending":
        return "bg-yellow-100 text-yellow-700 border-yellow-200";
      case "Ready for Pickup":
        return "bg-blue-100 text-blue-700 border-blue-200";
      case "Completed":
        return "bg-green-100 text-green-700 border-green-200";
      case "Expired":
        return "bg-gray-100 text-gray-600 border-gray-200";
      case "Cancelled":
        return "bg-red-100 text-red-700 border-red-200";
      default:
        return "bg-gray-100 text-gray-600 border-gray-200";
    }
  };

  const getImageUrl = (path) => {
    if (!path) return "https://placehold.co/60x60?text=No+Image";
    if (path.startsWith("http")) return path;
    const cleanPath = path.replace(/\\/g, "/");
    return cleanPath.startsWith("/") ? cleanPath : `/${cleanPath}`;
  };

  const isWithinDateRange = (date, range) => {
    if (range === "all") return true;
    const orderDate = new Date(date);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    switch (range) {
      case "today":
        return orderDate >= today;
      case "week":
        return orderDate >= new Date(today.getTime() - 7 * 86400000);
      case "month":
        return (
          orderDate >=
          new Date(today.getFullYear(), today.getMonth() - 1, today.getDate())
        );
      default:
        return true;
    }
  };

  const filteredOrders = orders
    .filter((order) => {
      if (filter !== "all" && order.status !== filter) return false;
      if (!isWithinDateRange(order.createdAt, dateFilter)) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (
          order._id.toLowerCase().includes(q) ||
          order.userId?.name?.toLowerCase().includes(q) ||
          order.userId?.email?.toLowerCase().includes(q) ||
          order.userId?.phoneNumber?.includes(q) ||
          order.items?.some((item) => item.name?.toLowerCase().includes(q))
        );
      }
      return true;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case "oldest":
          return new Date(a.createdAt) - new Date(b.createdAt);
        case "amount":
          return (b.totalAmount || 0) - (a.totalAmount || 0);
        default:
          return new Date(b.createdAt) - new Date(a.createdAt);
      }
    });

  const getPrescriptionFileUrl = (order) => {
    if (order?.prescriptionFile) return order.prescriptionFile;
    return order?.userId?.prescription?.prescriptionFile || "";
  };

  const stats = {
    total: orders.length,
    pending: orders.filter((o) => o.status === "Pending").length,
    ready: orders.filter((o) => o.status === "Ready for Pickup").length,
    completed: orders.filter((o) => o.status === "Completed").length,
    expired: orders.filter((o) => o.status === "Expired").length,
  };

  // Check if order is terminal (no actions allowed)
  const isTerminal = (status) =>
    ["Completed", "Cancelled", "Expired"].includes(status);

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

  const handleExportOrdersReportByTime = (timeFilter) => {
    const rangeStart = getRangeStartDate(timeFilter);
    const sourceRows = rangeStart
      ? filteredOrders.filter((order) => {
          const dateValue = order.createdAt || order.pickupDate;
          return dateValue ? new Date(dateValue) >= rangeStart : false;
        })
      : filteredOrders;

    if (sourceRows.length === 0) {
      alert("No orders found for the selected time range.");
      setIsReportMenuOpen(false);
      return;
    }

    const rows = sourceRows.map((order) => {
      const itemNames = order.items?.length
        ? order.items.map((item) => item.name).join(", ")
        : order.productId?.name || "N/A";

      const totalAmount =
        order.totalAmount ||
        order.items?.reduce((sum, item) => sum + (item.price || 0), 0) ||
        order.productId?.price ||
        0;

      return {
        orderId: order._id,
        createdAt: order.createdAt
          ? new Date(order.createdAt).toLocaleString("en-IN")
          : "",
        customerName: order.userId?.name || "Unknown",
        customerEmail: order.userId?.email || "",
        customerPhone: order.userId?.phoneNumber || "",
        status: order.status || "",
        itemCount: order.items?.length || (order.productId ? 1 : 0),
        items: itemNames,
        pickupDate: order.pickupDate
          ? new Date(order.pickupDate).toLocaleDateString("en-IN")
          : "",
        totalAmount,
        lensCategory: order.lensCategory || "",
        lensCoating: order.lensCoating || "",
        prescriptionMethod: order.prescriptionMethod || "",
        prescriptionFile: getPrescriptionFileUrl(order) || "",
      };
    });

    exportRowsToExcel({
      rows,
      fileName: `orders-report-${timeFilter}-${new Date().toISOString().slice(0, 10)}.xlsx`,
      sheetName: "Orders",
    });

    setIsReportMenuOpen(false);
  };

  const handleReadyByEmail = async () => {
    if (!readyModalOrder?._id) return;

    setReadyAction("email");
    try {
      const { data } = await adminApi.put(
        `/reservations/${readyModalOrder._id}/ready-email`,
      );
      setOrders((prev) =>
        prev.map((order) =>
          order._id === readyModalOrder._id
            ? { ...order, status: "Ready for Pickup" }
            : order,
        ),
      );
      setReadyModalOrder(null);
      if (data?.message) {
        alert(data.message);
      }
    } catch (error) {
      console.error("Error marking ready via email:", error);
      alert(
        error.response?.data?.message ||
          "Failed to send email and mark this order ready.",
      );
    } finally {
      setReadyAction("");
    }
  };

  if (!admin) return null;

  return (
    <AdminLayout>
      <div className="p-3 sm:p-4 md:p-8">
        {/* Header */}
        <div className="mb-4 md:mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900">
              Orders
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">
              Manage customer reservations and orders
            </p>
          </div>
          <div className="relative" ref={reportMenuRef}>
            <button
              onClick={() => setIsReportMenuOpen((prev) => !prev)}
              disabled={filteredOrders.length === 0}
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
                    onClick={() => handleExportOrdersReportByTime(option.key)}
                    className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-4 mb-4 md:mb-6">
          <div className="bg-white rounded-xl p-3 sm:p-4 border border-gray-100">
            <p className="text-[11px] sm:text-sm text-gray-500">Total</p>
            <p className="text-xl sm:text-2xl font-bold text-gray-900">
              {stats.total}
            </p>
          </div>
          <div className="bg-yellow-50 rounded-xl p-3 sm:p-4 border border-yellow-100">
            <p className="text-[11px] sm:text-sm text-yellow-700">Pending</p>
            <p className="text-xl sm:text-2xl font-bold text-yellow-700">
              {stats.pending}
            </p>
          </div>
          <div className="bg-blue-50 rounded-xl p-3 sm:p-4 border border-blue-100">
            <p className="text-[11px] sm:text-sm text-blue-700">Ready</p>
            <p className="text-xl sm:text-2xl font-bold text-blue-700">
              {stats.ready}
            </p>
          </div>
          <div className="bg-green-50 rounded-xl p-3 sm:p-4 border border-green-100">
            <p className="text-[11px] sm:text-sm text-green-700">Completed</p>
            <p className="text-xl sm:text-2xl font-bold text-green-700">
              {stats.completed}
            </p>
          </div>
          <div className="bg-gray-50 rounded-xl p-3 sm:p-4 border border-gray-200 col-span-2 sm:col-span-1">
            <p className="text-[11px] sm:text-sm text-gray-500">Expired</p>
            <p className="text-xl sm:text-2xl font-bold text-gray-500">
              {stats.expired}
            </p>
          </div>
        </div>

        {/* Filter Tabs — scrollable on mobile */}
        <div className="flex gap-1.5 sm:gap-2 mb-3 md:mb-4 overflow-x-auto pb-1 -mx-3 px-3 sm:mx-0 sm:px-0 no-scrollbar">
          {[
            "all",
            "Pending",
            "Ready for Pickup",
            "Completed",
            "Expired",
            "Cancelled",
          ].map((status) => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-colors flex-shrink-0 ${
                filter === status
                  ? "bg-primary text-white"
                  : "bg-white text-gray-600 hover:bg-gray-50 border border-gray-200"
              }`}
            >
              {status === "all" ? "All Orders" : status}
            </button>
          ))}
        </div>

        {/* Search & Filters */}
        <div className="bg-white rounded-xl p-3 sm:p-4 mb-4 md:mb-6 border border-gray-100">
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-4">
            <div className="flex-1 relative">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-lg">
                search
              </span>
              <input
                type="text"
                placeholder="Search order ID, name, email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-8 py-2 sm:py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none text-sm"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <span className="material-symbols-outlined text-sm">
                    close
                  </span>
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="flex-1 sm:flex-none px-3 py-2 sm:py-2.5 border border-gray-200 rounded-lg bg-white text-gray-700 text-sm focus:ring-2 focus:ring-primary outline-none"
              >
                <option value="all">All Time</option>
                <option value="today">Today</option>
                <option value="week">Last 7 Days</option>
                <option value="month">Last 30 Days</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="flex-1 sm:flex-none px-3 py-2 sm:py-2.5 border border-gray-200 rounded-lg bg-white text-gray-700 text-sm focus:ring-2 focus:ring-primary outline-none"
              >
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
                <option value="amount">Amount ↓</option>
              </select>
            </div>
          </div>

          {(searchQuery || dateFilter !== "all" || filter !== "all") && (
            <div className="flex items-center gap-2 mt-2 pt-2 border-t border-gray-100">
              <span className="text-xs text-gray-500">
                Showing {filteredOrders.length} of {orders.length} orders
              </span>
              <button
                onClick={() => {
                  setSearchQuery("");
                  setDateFilter("all");
                  setFilter("all");
                  setSortBy("newest");
                }}
                className="text-xs text-primary hover:underline ml-auto"
              >
                Clear all filters
              </button>
            </div>
          )}
        </div>

        {/* Orders List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-white rounded-xl p-4 sm:p-6 animate-pulse"
              >
                <div className="h-5 bg-gray-200 rounded w-1/4 mb-3"></div>
                <div className="h-4 bg-gray-200 rounded w-1/2"></div>
              </div>
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 sm:p-12 text-center">
            <span className="material-symbols-outlined text-4xl sm:text-5xl text-gray-300 mb-3 block">
              inbox
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-1">
              No orders found
            </h2>
            <p className="text-gray-500 text-sm">
              Orders will appear here when customers make reservations.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredOrders.map((order) => {
              const terminal = isTerminal(order.status);
              const userName = order.userId?.name || "Unknown";
              const userEmail = order.userId?.email || "";
              const itemCount = order.items?.length || 1;
              const totalAmount =
                order.totalAmount || order.productId?.price || 0;

              return (
                <div
                  key={order._id}
                  className={`bg-white rounded-xl border overflow-hidden transition-shadow hover:shadow-md ${terminal ? "border-gray-100 opacity-80" : "border-gray-100"}`}
                >
                  {/* ─── Order Header ─── */}
                  <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-gray-50 bg-gray-50/50">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="material-symbols-outlined text-primary text-lg sm:text-xl flex-shrink-0">
                        receipt_long
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-gray-900 text-sm sm:text-base">
                          Order #{order._id.slice(-8).toUpperCase()}
                        </p>
                        <p className="text-[10px] sm:text-xs text-gray-500">
                          {new Date(order.createdAt).toLocaleString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-semibold whitespace-nowrap border ${getStatusColor(order.status)}`}
                    >
                      {order.status}
                    </span>
                  </div>

                  {/* ─── Order Body ─── */}
                  <div className="px-3 sm:px-4 py-3 sm:py-4">
                    {/* DESKTOP: 3-column grid */}
                    <div className="hidden md:grid md:grid-cols-3 gap-4">
                      {/* Customer */}
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0">
                          <span className="material-symbols-outlined text-gray-500">
                            person
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-gray-900 truncate">
                            {userName}
                          </p>
                          <p className="text-sm text-gray-500 truncate">
                            {userEmail}
                          </p>
                          <Link
                            to={`/admin/customers?id=${order.userId?._id}`}
                            className="text-xs text-primary hover:underline"
                          >
                            View Customer →
                          </Link>
                        </div>
                      </div>

                      {/* Items */}
                      <div>
                        <p className="text-xs text-gray-500 mb-2">
                          Items ({itemCount})
                        </p>
                        <div className="flex gap-2 flex-wrap">
                          {order.items?.length > 0 ? (
                            order.items.map((item, idx) => (
                              <div key={idx} className="space-y-2 border border-gray-100 rounded-lg p-2 max-w-[250px]">
                                <div className="flex items-center gap-2 bg-gray-50 rounded-lg p-2">
                                  <img
                                    src={getImageUrl(item.image)}
                                    alt={item.name}
                                    loading="lazy"
                                    decoding="async"
                                    width="40"
                                    height="40"
                                    className="w-10 h-10 rounded object-cover"
                                  />
                                  <div>
                                    <p className="text-xs font-medium text-gray-900 line-clamp-1">
                                      {item.name}
                                    </p>
                                    <p className="text-xs text-primary">
                                      ₹{item.price}
                                    </p>
                                  </div>
                                </div>
                                {order.lensCategory && (
                                  <div className="bg-blue-50/50 rounded-lg p-2 space-y-1.5 min-w-[200px]">
                                    <p className="text-xs text-gray-600">
                                      <span className="font-medium text-gray-800">Lens:</span> {order.lensCategory} {order.lensCoating && `(${order.lensCoating})`}
                                    </p>
                                    {order.prescriptionMethod === "Test at Store" && (
                                      <div className="inline-block bg-blue-100 text-blue-700 text-xs px-2 py-1 rounded font-semibold">
                                        📍 Customer requested Eye Test
                                      </div>
                                    )}
                                    {getPrescriptionFileUrl(order) && (
                                      <a href={getPrescriptionFileUrl(order)} target="_blank" rel="noopener noreferrer" className="inline-block bg-primary/10 text-primary hover:bg-primary/20 transition-colors text-xs px-2 py-1 rounded font-semibold">
                                        📄 View Prescription
                                      </a>
                                    )}
                                    {(order.prescriptionMethod === "Manual Entry" || order.prescriptionMethod === "Enter Manually" || order.prescriptionMethod === "Use Saved Profile Prescription") && order.powerDetails && (
                                      <div className="mt-2 pt-2 border-t border-blue-100/50">
                                        <p className="text-[10px] font-bold text-gray-700 mb-1">Prescription Details:</p>
                                        <div className="grid grid-cols-2 gap-2 text-[10px] bg-white p-1.5 rounded">
                                          <div>
                                            <p className="font-semibold text-gray-800 border-b border-gray-100 mb-0.5">OD (Right)</p>
                                            <p className="text-gray-600">SPH: {order.powerDetails.rightEyeOD?.sph || '-'}</p>
                                            <p className="text-gray-600">CYL: {order.powerDetails.rightEyeOD?.cyl || '-'}</p>
                                            <p className="text-gray-600">AXIS: {order.powerDetails.rightEyeOD?.axis || '-'}</p>
                                            <p className="text-gray-600">ADD: {order.powerDetails.rightEyeOD?.add || '-'}</p>
                                          </div>
                                          <div>
                                            <p className="font-semibold text-gray-800 border-b border-gray-100 mb-0.5">OS (Left)</p>
                                            <p className="text-gray-600">SPH: {order.powerDetails.leftEyeOS?.sph || '-'}</p>
                                            <p className="text-gray-600">CYL: {order.powerDetails.leftEyeOS?.cyl || '-'}</p>
                                            <p className="text-gray-600">AXIS: {order.powerDetails.leftEyeOS?.axis || '-'}</p>
                                            <p className="text-gray-600">ADD: {order.powerDetails.leftEyeOS?.add || '-'}</p>
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            ))
                          ) : order.productId ? (
                            <div className="flex items-center gap-2 bg-gray-50 rounded-lg p-2">
                              <img
                                src={getImageUrl(order.productId?.images?.[0])}
                                alt={order.productId?.name}
                                loading="lazy"
                                decoding="async"
                                width="40"
                                height="40"
                                className="w-10 h-10 rounded object-cover"
                              />
                              <div>
                                <p className="text-xs font-medium text-gray-900">
                                  {order.productId?.name}
                                </p>
                                <p className="text-xs text-primary">
                                  ₹{order.productId?.price}
                                </p>
                              </div>
                            </div>
                          ) : (
                            <p className="text-sm text-gray-400">No items</p>
                          )}
                        </div>
                      </div>

                      {/* Pickup & Total */}
                      <div>
                        <p className="text-xs text-gray-500 mb-1">
                          Pickup Date
                        </p>
                        <p className="font-medium text-gray-900">
                          {order.pickupDate
                            ? new Date(order.pickupDate).toLocaleDateString(
                                "en-IN",
                                {
                                  weekday: "short",
                                  day: "numeric",
                                  month: "short",
                                },
                              )
                            : "Not set"}
                        </p>
                        <p className="text-lg font-bold text-primary mt-1">
                          ₹{totalAmount}
                        </p>
                      </div>
                    </div>

                    {/* MOBILE: Compact stacked layout */}
                    <div className="md:hidden space-y-2.5">
                      {/* Customer row */}
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0">
                          <span className="material-symbols-outlined text-gray-500 text-base">
                            person
                          </span>
                        </div>
                        <div
                          className="min-w-0 flex-1 cursor-pointer"
                          onClick={() =>
                            navigate(`/admin/customers?id=${order.userId?._id}`)
                          }
                        >
                          <p className="font-medium text-gray-900 text-sm truncate">
                            {userName}
                          </p>
                          <p className="text-xs text-gray-500 truncate">
                            {userEmail}
                          </p>
                        </div>
                        <Link
                          to={`/admin/customers?id=${order.userId?._id}`}
                          className="text-[10px] text-primary flex-shrink-0 hidden md:block"
                        >
                          View →
                        </Link>
                      </div>

                      {/* Items — compact horizontal scroll */}
                      <div>
                        <p className="text-[10px] text-gray-400 uppercase tracking-wider mb-1">
                          Items ({itemCount})
                        </p>
                        <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1">
                          {order.items?.length > 0 ? (
                            order.items.map((item, idx) => (
                              <div key={idx} className="space-y-1.5 border border-gray-100 rounded-lg p-1.5 flex-shrink-0 min-w-[200px]">
                                <div className="flex items-center gap-1.5 bg-gray-50 rounded-lg px-2 py-1.5">
                                  <img
                                    src={getImageUrl(item.image)}
                                    alt={item.name}
                                    loading="lazy"
                                    decoding="async"
                                    width="32"
                                    height="32"
                                    className="w-8 h-8 rounded object-cover"
                                  />
                                  <div>
                                    <p className="text-[11px] font-medium text-gray-900 line-clamp-1 max-w-[80px]">
                                      {item.name}
                                    </p>
                                    <p className="text-[10px] text-primary font-semibold">
                                      ₹{item.price}
                                    </p>
                                  </div>
                                </div>

                                {/* Lens Details */}
                                {(order.lensCategory || order.lensCoating || order.prescriptionMethod || getPrescriptionFileUrl(order)) && (
                                  <div className="bg-blue-50/50 rounded px-2 py-1.5 space-y-1">
                                    {order.lensCategory && (
                                      <p className="text-[10px] text-gray-600 line-clamp-1">
                                        <span className="font-semibold text-gray-800">Lens:</span> {order.lensCategory} {order.lensCoating && `(${order.lensCoating})`}
                                      </p>
                                    )}
                                    {order.prescriptionMethod === "Test at Store" && (
                                      <p className="text-[10px] font-semibold text-blue-700 bg-blue-100 rounded px-1.5 py-0.5 inline-block">
                                        📍 Test at Store
                                      </p>
                                    )}
                                    {getPrescriptionFileUrl(order) && (
                                      <a href={getPrescriptionFileUrl(order)} target="_blank" rel="noopener noreferrer" className="text-[10px] text-primary font-semibold bg-primary/10 rounded px-1.5 py-0.5 block hover:underline w-max">
                                        📄 View Prescription
                                      </a>
                                    )}
                                    {(order.prescriptionMethod === "Manual Entry" || order.prescriptionMethod === "Enter Manually" || order.prescriptionMethod === "Use Saved Profile Prescription") && order.powerDetails && (
                                      <div className="bg-white rounded p-1 text-[9px] mt-1 border border-blue-100">
                                        <div className="flex gap-2 font-mono">
                                          <div>
                                            <span className="text-gray-500">OD:</span>{' '}
                                            {order.powerDetails.rightEyeOD?.sph||'-'}
                                          </div>
                                          <div>
                                            <span className="text-gray-500">OS:</span>{' '}
                                            {order.powerDetails.leftEyeOS?.sph||'-'}
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            ))
                          ) : order.productId ? (
                            <div className="flex items-center gap-1.5 bg-gray-50 rounded-lg px-2 py-1.5">
                              <img
                                src={getImageUrl(order.productId?.images?.[0])}
                                alt={order.productId?.name}
                                loading="lazy"
                                decoding="async"
                                width="32"
                                height="32"
                                className="w-8 h-8 rounded object-cover"
                              />
                              <div>
                                <p className="text-[11px] font-medium text-gray-900">
                                  {order.productId?.name}
                                </p>
                                <p className="text-[10px] text-primary font-semibold">
                                  ₹{order.productId?.price}
                                </p>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      </div>

                      {/* Pickup + Total row */}
                      <div className="flex items-center justify-between pt-1 border-t border-gray-100">
                        <div>
                          <p className="text-[10px] text-gray-400">Pickup</p>
                          <p className="text-xs font-medium text-gray-900">
                            {order.pickupDate
                              ? new Date(order.pickupDate).toLocaleDateString(
                                  "en-IN",
                                  {
                                    weekday: "short",
                                    day: "numeric",
                                    month: "short",
                                  },
                                )
                              : "—"}
                          </p>
                        </div>
                        <p className="text-base font-bold text-primary">
                          ₹{totalAmount}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* ─── Actions — hidden for terminal statuses ─── */}
                  {!terminal && (
                    <div className="flex gap-1.5 sm:gap-2 px-3 sm:px-4 pb-3 sm:pb-4">
                      {order.status === "Pending" && (
                        <button
                          onClick={() => setReadyModalOrder(order)}
                          disabled={updating === order._id}
                          className="flex-1 sm:flex-none px-3 sm:px-4 py-1.5 sm:py-2 bg-blue-500 text-white rounded-lg text-xs sm:text-sm font-medium hover:bg-blue-600 disabled:opacity-50 flex items-center justify-center gap-1"
                        >
                          {updating === order._id ? (
                            <span className="animate-spin material-symbols-outlined text-sm">
                              progress_activity
                            </span>
                          ) : (
                            <span className="material-symbols-outlined text-sm">
                              local_shipping
                            </span>
                          )}
                          <span className="hidden sm:inline">Mark</span> Ready
                        </button>
                      )}
                      {(order.status === "Pending" ||
                        order.status === "Ready for Pickup") && (
                        <button
                          onClick={() => collectOrder(order._id)}
                          disabled={updating === order._id}
                          className="flex-1 sm:flex-none px-3 sm:px-4 py-1.5 sm:py-2 bg-green-500 text-white rounded-lg text-xs sm:text-sm font-medium hover:bg-green-600 disabled:opacity-50 flex items-center justify-center gap-1"
                        >
                          {updating === order._id ? (
                            <span className="animate-spin material-symbols-outlined text-sm">
                              progress_activity
                            </span>
                          ) : (
                            <span className="material-symbols-outlined text-sm">
                              check_circle
                            </span>
                          )}
                          Collected
                        </button>
                      )}
                      <button
                        onClick={() => updateStatus(order._id, "Cancelled")}
                        disabled={updating === order._id}
                        className="px-3 sm:px-4 py-1.5 sm:py-2 border border-red-200 text-red-600 rounded-lg text-xs sm:text-sm font-medium hover:bg-red-50 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Global utility style for hiding scrollbar */}
      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      <ReadyConfirmationModal
        isOpen={Boolean(readyModalOrder)}
        order={readyModalOrder}
        processingAction={readyAction}
        onClose={() => {
          if (!readyAction) setReadyModalOrder(null);
        }}
        onSendEmail={handleReadyByEmail}
      />
    </AdminLayout>
  );
};

export default Orders;
