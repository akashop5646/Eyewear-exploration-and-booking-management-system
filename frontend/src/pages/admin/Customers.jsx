import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAdmin } from "../../context/AdminContext";
import AdminLayout from "../../components/admin/AdminLayout";
import SmoothModal from "../../components/SmoothModal";
import { exportRowsToExcel } from "../../utils/exportExcel";

const REPORT_TIME_FILTERS = [
  { key: "today", label: "Today" },
  { key: "week", label: "Last 1 Week" },
  { key: "month", label: "Last 1 Month" },
  { key: "sixMonths", label: "Last 6 Months" },
  { key: "year", label: "Last 1 Year" },
  { key: "all", label: "All Time" },
];

const Customers = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { admin, adminApi } = useAdmin();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerDetails, setCustomerDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [blacklisting, setBlacklisting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState("all"); // all | active | blacklisted
  const [sortBy, setSortBy] = useState("newest"); // newest | oldest | name | most-orders
  const [isReportMenuOpen, setIsReportMenuOpen] = useState(false);
  const reportMenuRef = useRef(null);

  const fetchCustomers = async () => {
    try {
      const { data } = await adminApi.get("/customers");
      setCustomers(data);
    } catch (error) {
      console.error("Error fetching customers:", error);
    } finally {
      setLoading(false);
    }
  };

  const viewCustomerDetails = async (customer) => {
    setSelectedCustomer(customer);
    setLoadingDetails(true);
    setConfirmDelete(false);
    try {
      const { data } = await adminApi.get(`/customers/${customer._id}`);
      setCustomerDetails(data);
    } catch (error) {
      console.error("Error fetching customer details:", error);
    } finally {
      setLoadingDetails(false);
    }
  };

  const closeModal = () => {
    setSelectedCustomer(null);
    setCustomerDetails(null);
    setConfirmDelete(false);
  };

  useEffect(() => {
    if (!admin) {
      navigate("/admin");
    } else {
      fetchCustomers();
    }
  }, [admin, navigate, adminApi]);

  useEffect(() => {
    const customerId = searchParams.get("id");
    if (customerId && customers.length > 0) {
      const customer = customers.find((c) => c._id === customerId);
      if (customer) viewCustomerDetails(customer);
    }
  }, [searchParams, customers, adminApi]);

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

  const handleBlacklist = async () => {
    if (!selectedCustomer) return;
    setBlacklisting(true);
    try {
      const { data } = await adminApi.put(
        `/customers/${selectedCustomer._id}/blacklist`,
      );
      setSelectedCustomer((prev) => ({
        ...prev,
        isBlacklisted: data.isBlacklisted,
      }));
      setCustomerDetails((prev) =>
        prev
          ? {
              ...prev,
              customer: { ...prev.customer, isBlacklisted: data.isBlacklisted },
            }
          : prev,
      );
      setCustomers((prev) =>
        prev.map((c) =>
          c._id === selectedCustomer._id
            ? { ...c, isBlacklisted: data.isBlacklisted }
            : c,
        ),
      );
    } catch (error) {
      console.error("Error toggling blacklist:", error);
    } finally {
      setBlacklisting(false);
    }
  };

  const handleDeleteCustomer = async () => {
    if (!selectedCustomer) return;
    setDeleting(true);
    try {
      await adminApi.delete(`/customers/${selectedCustomer._id}`);
      setCustomers((prev) =>
        prev.filter((c) => c._id !== selectedCustomer._id),
      );
      closeModal();
    } catch (error) {
      const msg = error.response?.data?.message || "Failed to delete customer";
      alert(msg);
    } finally {
      setDeleting(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "Pending":
        return "bg-yellow-100 text-yellow-700";
      case "Ready for Pickup":
        return "bg-blue-100 text-blue-700";
      case "Completed":
        return "bg-green-100 text-green-700";
      case "Cancelled":
        return "bg-red-100 text-red-700";
      default:
        return "bg-gray-100 text-gray-600";
    }
  };

  const profilePrescriptionFile =
    customerDetails?.customer?.prescription?.prescriptionFile;
  const latestReservationPrescriptionFile = customerDetails?.reservations?.find(
    (res) => res?.prescriptionFile,
  )?.prescriptionFile;
  const effectivePrescriptionFile =
    profilePrescriptionFile || latestReservationPrescriptionFile;

  // --- Filtering & Sorting ---
  const filteredCustomers = customers
    .filter((customer) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !q ||
        customer.name?.toLowerCase().includes(q) ||
        customer.email?.toLowerCase().includes(q) ||
        customer.phoneNumber?.includes(q);
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "blacklisted" && customer.isBlacklisted) ||
        (statusFilter === "active" && !customer.isBlacklisted);
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case "oldest":
          return new Date(a.createdAt) - new Date(b.createdAt);
        case "name":
          return (a.name || "").localeCompare(b.name || "");
        case "most-orders":
          return (b.reservationCount || 0) - (a.reservationCount || 0);
        case "newest":
        default:
          return new Date(b.createdAt) - new Date(a.createdAt);
      }
    });

  const blacklistedCount = customers.filter((c) => c.isBlacklisted).length;
  const isAdmin = admin?.role === "admin";

  if (!admin) return null;

  const phone = customerDetails?.customer?.phoneNumber;
  const countryCode = customerDetails?.customer?.phoneCountryCode || "+91";
  const cleanPhone = phone ? phone.replace(/\D/g, "") : null;
  const cleanCountryCode = countryCode.replace(/\D/g, "");
  const e164Phone =
    cleanPhone && cleanPhone.length === 10
      ? `${cleanCountryCode}${cleanPhone}`
      : cleanPhone;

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

  const handleExportCustomersReportByTime = (timeFilter) => {
    const rangeStart = getRangeStartDate(timeFilter);
    const sourceRows = rangeStart
      ? filteredCustomers.filter((customer) => {
          return customer.createdAt
            ? new Date(customer.createdAt) >= rangeStart
            : false;
        })
      : filteredCustomers;

    if (sourceRows.length === 0) {
      alert("No customers found for the selected time range.");
      setIsReportMenuOpen(false);
      return;
    }

    const rows = sourceRows.map((customer) => ({
      customerId: customer._id,
      name: customer.name || "",
      email: customer.email || "",
      phoneCountryCode: customer.phoneCountryCode || "",
      phoneNumber: customer.phoneNumber || "",
      isBlacklisted: customer.isBlacklisted ? "Yes" : "No",
      signedInViaGoogleOAuth: customer.isGoogleOAuthUser ? "Yes" : "No",
      reservationCount: customer.reservationCount || 0,
      appointmentCount: customer.appointmentCount || 0,
      joinedAt: customer.createdAt
        ? new Date(customer.createdAt).toLocaleDateString("en-IN")
        : "",
    }));

    exportRowsToExcel({
      rows,
      fileName: `customers-report-${timeFilter}-${new Date().toISOString().slice(0, 10)}.xlsx`,
      sheetName: "Customers",
    });

    setIsReportMenuOpen(false);
  };

  return (
    <AdminLayout>
      <div className="p-4 md:p-8">
        {/* Header */}
        <div className="flex flex-col gap-4 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
                Customers
              </h1>
              <p className="text-gray-500 mt-1">
                {customers.length} registered customers
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative" ref={reportMenuRef}>
                <button
                  onClick={() => setIsReportMenuOpen((prev) => !prev)}
                  disabled={filteredCustomers.length === 0}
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
                        onClick={() => handleExportCustomersReportByTime(option.key)}
                        className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Search */}
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                  search
                </span>
                <input
                  type="text"
                  placeholder="Search by name, email, phone..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent outline-none w-full sm:w-72"
                />
              </div>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Status filter tabs */}
            <div className="flex items-center bg-gray-100 rounded-lg p-0.5 text-sm">
              {[
                { key: "all", label: "All", count: customers.length },
                {
                  key: "active",
                  label: "Active",
                  count: customers.length - blacklistedCount,
                },
                {
                  key: "blacklisted",
                  label: "Blacklisted",
                  count: blacklistedCount,
                },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                    statusFilter === tab.key
                      ? "bg-white text-gray-900 shadow-sm"
                      : "text-gray-500 hover:text-gray-700"
                  }`}
                >
                  {tab.label}
                  <span className="ml-1 text-xs text-gray-400">
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            {/* Sort */}
            <div className="ml-auto flex items-center gap-2">
              <span className="text-xs text-gray-500">Sort:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="text-sm border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:ring-2 focus:ring-primary focus:border-transparent outline-none cursor-pointer"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="name">Name A–Z</option>
                <option value="most-orders">Most Orders</option>
              </select>
            </div>
          </div>
        </div>

        {/* Customers Table */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="p-4 border-b border-gray-50 animate-pulse flex gap-4"
              >
                <div className="w-12 h-12 bg-gray-200 rounded-full"></div>
                <div className="flex-1">
                  <div className="h-4 bg-gray-200 rounded w-1/4 mb-2"></div>
                  <div className="h-3 bg-gray-200 rounded w-1/3"></div>
                </div>
              </div>
            ))}
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
            <span className="material-symbols-outlined text-5xl text-gray-300 mb-4">
              person_search
            </span>
            <h2 className="text-xl font-bold text-gray-900 mb-2">
              No customers found
            </h2>
            <p className="text-gray-500">
              {searchTerm
                ? "Try a different search term"
                : statusFilter !== "all"
                  ? "No customers match this filter"
                  : "Customers will appear here when they register"}
            </p>
            {(searchTerm || statusFilter !== "all") && (
              <button
                onClick={() => {
                  setSearchTerm("");
                  setStatusFilter("all");
                }}
                className="mt-3 text-sm text-primary font-semibold hover:underline"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
            {/* Table Header */}
            <div className="hidden md:grid grid-cols-12 gap-4 p-4 border-b border-gray-100 bg-gray-50 text-sm font-medium text-gray-500">
              <div className="col-span-4">Customer</div>
              <div className="col-span-3">Contact</div>
              <div className="col-span-2 text-center">Orders</div>
              <div className="col-span-2 text-center">Appointments</div>
              <div className="col-span-1"></div>
            </div>

            {filteredCustomers.map((customer) => (
              <div
                key={customer._id}
                onClick={() => viewCustomerDetails(customer)}
                className={`flex items-center md:grid md:grid-cols-12 gap-4 p-4 mb-3 md:mb-0 border border-gray-100 md:border-0 md:border-b md:border-gray-50 rounded-2xl md:rounded-none hover:bg-gray-50 transition-all cursor-pointer bg-white md:bg-transparent shadow-sm md:shadow-none relative ${customer.isBlacklisted ? "bg-red-50/50 border-red-100" : ""}`}
              >
                {/* Customer Core Info - Take up space on mobile */}
                <div className="flex-1 md:col-span-7 flex flex-col md:grid md:grid-cols-7 gap-1 md:gap-4 items-start md:items-center">
                  {/* Customer Info */}
                  <div className="md:col-span-4 flex items-center gap-3 w-full">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${customer.isBlacklisted ? "bg-red-100" : "bg-primary/10"}`}
                    >
                      <span
                        className={`font-bold ${customer.isBlacklisted ? "text-red-500" : "text-primary"}`}
                      >
                        {customer.name?.charAt(0)?.toUpperCase() || "U"}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-bold text-gray-900 truncate">
                          {customer.name || "Unknown"}
                        </p>
                        {customer.isBlacklisted && (
                          <span className="text-[10px] font-bold text-red-600 bg-red-100 border border-red-200 px-1.5 py-0.5 rounded-full flex-shrink-0">
                            Blacklisted
                          </span>
                        )}
                        {customer.isGoogleOAuthUser && (
                          <span className="text-[10px] font-bold text-blue-700 bg-blue-100 border border-blue-200 px-1.5 py-0.5 rounded-full flex-shrink-0">
                            Signed in via Google OAuth
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] md:text-xs text-gray-400">
                        Joined{" "}
                        {new Date(customer.createdAt).toLocaleDateString(
                          "en-IN",
                          { day: "numeric", month: "short", year: "numeric" },
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Contact */}
                  <div className="md:col-span-3 w-full">
                    <p className="text-xs md:text-sm text-gray-500 truncate">
                      {customer.email}
                    </p>
                    <p className="text-xs md:text-sm text-gray-400 font-medium">
                      {customer.phoneNumber || "No phone"}
                    </p>
                  </div>
                </div>

                {/* Counts - Placed on right for mobile */}
                <div className="flex flex-col md:contents items-end gap-1.5">
                  {/* Orders Count */}
                  <div className="md:col-span-2 flex md:justify-center">
                    <span className="inline-flex items-center gap-1.5 px-2 py-1.5 bg-primary/5 text-primary rounded-lg text-xs font-bold border border-primary/10 min-w-[45px] justify-center">
                      <span className="material-symbols-outlined text-sm">
                        shopping_bag
                      </span>
                      {customer.reservationCount || 0}
                    </span>
                  </div>

                  {/* Appointments Count */}
                  <div className="md:col-span-2 flex md:justify-center">
                    <span className="inline-flex items-center gap-1.5 px-2 py-1.5 bg-blue-50 text-blue-600 rounded-lg text-xs font-bold border border-blue-100 min-w-[45px] justify-center">
                      <span className="material-symbols-outlined text-sm">
                        calendar_month
                      </span>
                      {customer.appointmentCount || 0}
                    </span>
                  </div>
                </div>

                {/* Desktop View Action */}
                <div className="md:col-span-1 hidden md:flex justify-end">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      viewCustomerDetails(customer);
                    }}
                    className="px-3 py-1.5 text-primary text-sm font-medium hover:bg-primary/10 rounded-lg transition-colors"
                  >
                    View
                  </button>
                </div>
              </div>
            ))}

            {/* Showing count */}
            <div className="p-3 text-center text-xs text-gray-400">
              Showing {filteredCustomers.length} of {customers.length} customers
            </div>
          </div>
        )}
      </div>

      {/* Customer Details Modal */}
      <SmoothModal isOpen={!!selectedCustomer} onClose={closeModal}>
        {selectedCustomer && (
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              className={`flex items-center justify-between p-5 border-b border-gray-100 ${selectedCustomer.isBlacklisted ? "bg-red-50" : "bg-gray-50"}`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 ${selectedCustomer.isBlacklisted ? "bg-red-100" : "bg-primary/10"}`}
                >
                  <span
                    className={`text-xl font-bold ${selectedCustomer.isBlacklisted ? "text-red-500" : "text-primary"}`}
                  >
                    {selectedCustomer.name?.charAt(0)?.toUpperCase() || "U"}
                  </span>
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-xl font-bold text-gray-900">
                      {selectedCustomer.name}
                    </h2>
                    {selectedCustomer.isBlacklisted && (
                      <span className="text-xs font-bold text-red-600 bg-red-100 border border-red-200 px-2 py-0.5 rounded-full">
                        Blacklisted
                      </span>
                    )}
                    {selectedCustomer.isGoogleOAuthUser && (
                      <span className="text-xs font-bold text-blue-700 bg-blue-100 border border-blue-200 px-2 py-0.5 rounded-full">
                        Signed in via Google OAuth
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500">
                    {selectedCustomer.email}
                  </p>
                </div>
              </div>
              <button
                onClick={closeModal}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {/* Quick action buttons */}
            <div className="flex items-center gap-2 px-5 py-3 border-b border-gray-100 bg-white flex-wrap">
              {/* Call button */}
              {e164Phone ? (
                <a
                  href={`tel:+${e164Phone}`}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-600 border border-blue-200 rounded-lg text-sm font-semibold hover:bg-blue-100 transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    call
                  </span>
                  Call
                </a>
              ) : (
                <span className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-400 rounded-lg text-sm font-semibold cursor-not-allowed">
                  <span className="material-symbols-outlined text-[18px]">
                    call
                  </span>
                  Call
                </span>
              )}

              {/* WhatsApp button */}
              {e164Phone ? (
                <a
                  href={`https://wa.me/${e164Phone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#25D366]/10 text-[#128C7E] border border-[#25D366]/30 rounded-lg text-sm font-semibold hover:bg-[#25D366]/20 transition-colors"
                >
                  <svg
                    viewBox="0 0 32 32"
                    fill="currentColor"
                    className="w-4 h-4"
                  >
                    <path d="M16.004 2.667C8.64 2.667 2.667 8.64 2.667 16c0 2.347.64 4.64 1.853 6.64L2.667 29.333l6.88-1.813A13.253 13.253 0 0016.004 29.333C23.36 29.333 29.333 23.36 29.333 16S23.36 2.667 16.004 2.667zm0 24c-2.08 0-4.107-.56-5.867-1.6l-.426-.253-4.08 1.08 1.093-3.987-.28-.44A10.614 10.614 0 015.333 16c0-5.88 4.787-10.667 10.667-10.667S26.667 10.12 26.667 16 21.88 26.667 16.004 26.667zm5.866-7.947c-.32-.16-1.893-.92-2.186-1.027-.293-.107-.507-.16-.72.16-.213.32-.827 1.027-1.013 1.24-.187.213-.373.24-.693.08-.32-.16-1.36-.493-2.587-1.573-.96-.853-1.6-1.907-1.787-2.227-.187-.32-.02-.493.14-.653.147-.147.32-.373.48-.56.16-.187.213-.32.32-.533.107-.213.053-.4-.027-.56-.08-.16-.72-1.733-.987-2.373-.26-.627-.52-.533-.72-.547h-.613c-.213 0-.56.08-.853.4-.293.32-1.12 1.093-1.12 2.667s1.147 3.093 1.307 3.307c.16.213 2.253 3.44 5.467 4.827.76.333 1.36.533 1.827.68.76.24 1.453.213 2 .133.613-.093 1.893-.773 2.16-1.52.267-.747.267-1.387.187-1.52-.08-.133-.293-.213-.613-.373z" />
                  </svg>
                  WhatsApp
                </a>
              ) : (
                <span className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-400 rounded-lg text-sm font-semibold cursor-not-allowed">
                  <svg
                    viewBox="0 0 32 32"
                    fill="currentColor"
                    className="w-4 h-4 opacity-40"
                  >
                    <path d="M16.004 2.667C8.64 2.667 2.667 8.64 2.667 16c0 2.347.64 4.64 1.853 6.64L2.667 29.333l6.88-1.813A13.253 13.253 0 0016.004 29.333C23.36 29.333 29.333 23.36 29.333 16S23.36 2.667 16.004 2.667zm0 24c-2.08 0-4.107-.56-5.867-1.6l-.426-.253-4.08 1.08 1.093-3.987-.28-.44A10.614 10.614 0 015.333 16c0-5.88 4.787-10.667 10.667-10.667S26.667 10.12 26.667 16 21.88 26.667 16.004 26.667zm5.866-7.947c-.32-.16-1.893-.92-2.186-1.027-.293-.107-.507-.16-.72.16-.213.32-.827 1.027-1.013 1.24-.187.213-.373.24-.693.08-.32-.16-1.36-.493-2.587-1.573-.96-.853-1.6-1.907-1.787-2.227-.187-.32-.02-.493.14-.653.147-.147.32-.373.48-.56.16-.187.213-.32.32-.533.107-.213.053-.4-.027-.56-.08-.16-.72-1.733-.987-2.373-.26-.627-.52-.533-.72-.547h-.613c-.213 0-.56.08-.853.4-.293.32-1.12 1.093-1.12 2.667s1.147 3.093 1.307 3.307c.16.213 2.253 3.44 5.467 4.827.76.333 1.36.533 1.827.68.76.24 1.453.213 2 .133.613-.093 1.893-.773 2.16-1.52.267-.747.267-1.387.187-1.52-.08-.133-.293-.213-.613-.373z" />
                  </svg>
                  WhatsApp
                </span>
              )}

              <div className="flex-1" />

              {/* Blacklist toggle */}
              <button
                onClick={handleBlacklist}
                disabled={blacklisting}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold border transition-colors disabled:opacity-50 ${
                  selectedCustomer.isBlacklisted
                    ? "bg-green-50 text-green-700 border-green-200 hover:bg-green-100"
                    : "bg-red-50 text-red-600 border-red-200 hover:bg-red-100"
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">
                  {selectedCustomer.isBlacklisted ? "check_circle" : "block"}
                </span>
                {blacklisting
                  ? "Updating…"
                  : selectedCustomer.isBlacklisted
                    ? "Remove Blacklist"
                    : "Blacklist"}
              </button>

              {/* Delete button — only visible to admin role */}
              {isAdmin && (
                <button
                  onClick={() => setConfirmDelete(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-600 border border-red-200 rounded-lg text-sm font-semibold hover:bg-red-100 transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    delete
                  </span>
                  Delete
                </button>
              )}
            </div>

            {/* Delete Confirmation Banner */}
            {confirmDelete && (
              <div className="px-5 py-3 bg-red-50 border-b border-red-100 flex items-center gap-3 flex-wrap">
                <span className="material-symbols-outlined text-red-500">
                  warning
                </span>
                <p className="text-sm text-red-700 font-medium flex-1">
                  Delete <strong>{selectedCustomer.name}</strong> and all their
                  orders/appointments? This cannot be undone.
                </p>
                <button
                  onClick={handleDeleteCustomer}
                  disabled={deleting}
                  className="px-4 py-1.5 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700 disabled:opacity-50 transition-colors"
                >
                  {deleting ? "Deleting…" : "Yes, Delete"}
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1.5 bg-white border border-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
              </div>
            )}

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-6">
              {loadingDetails ? (
                <div className="flex items-center justify-center py-12">
                  <span className="animate-spin material-symbols-outlined text-4xl text-gray-400">
                    progress_activity
                  </span>
                </div>
              ) : customerDetails ? (
                <div className="space-y-6">
                  {/* Customer Info Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-gray-50 rounded-xl p-4">
                      <p className="text-xs text-gray-500 mb-1">Phone</p>
                      <p className="font-medium">
                        {customerDetails.customer.phoneNumber
                          ? `${customerDetails.customer.phoneCountryCode || "+91"} ${customerDetails.customer.phoneNumber}`
                          : "Not provided"}
                      </p>
                    </div>
                    {customerDetails.customer.isGoogleOAuthUser && (
                      <div className="bg-blue-50 rounded-xl p-4 sm:col-span-2">
                        <p className="text-xs text-blue-500 mb-1 font-semibold">
                          Profile Source
                        </p>
                        <p className="font-medium text-blue-800">
                          Signed in via Google OAuth
                        </p>
                      </div>
                    )}
                    <div className="bg-gray-50 rounded-xl p-4">
                      <p className="text-xs text-gray-500 mb-1">Member Since</p>
                      <p className="font-medium">
                        {new Date(
                          customerDetails.customer.createdAt,
                        ).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                    {customerDetails.customer.address && (
                      <div className="bg-gray-50 rounded-xl p-4 sm:col-span-2">
                        <p className="text-xs text-gray-500 mb-1">Address</p>
                        <p className="font-medium">
                          {customerDetails.customer.address}
                        </p>
                      </div>
                    )}
                    {customerDetails.customer.frameSize && (
                      <div className="bg-gray-50 rounded-xl p-4">
                        <p className="text-xs text-gray-500 mb-1">Frame Size</p>
                        <p className="font-medium">
                          {customerDetails.customer.frameSize}
                        </p>
                      </div>
                    )}

                    {customerDetails.customer.prescription && (
                      <div className="bg-blue-50 rounded-xl p-4 sm:col-span-2">
                        <p className="text-xs text-blue-600 mb-2 font-semibold uppercase tracking-wider">
                          Saved Prescription
                        </p>
                        <div className="mb-2">
                          <span className="text-xs font-medium text-gray-700 bg-white px-2 py-1 rounded inline-block">
                            Method: {customerDetails.customer.prescription.savedMethod}
                          </span>
                        </div>
                        
                        {effectivePrescriptionFile && (
                          <a
                            href={effectivePrescriptionFile}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-sm text-primary font-semibold hover:underline bg-primary/10 px-3 py-2 rounded-lg mt-1"
                          >
                            <span className="material-symbols-outlined text-base">description</span>
                            View Prescription File
                          </a>
                        )}

                        {customerDetails.customer.prescription.savedMethod === "Manual Entry" && customerDetails.customer.prescription.powerDetails && (
                          <div className="grid grid-cols-2 gap-4 mt-2 bg-white p-3 rounded-lg border border-blue-100">
                            <div>
                              <p className="text-xs font-bold text-gray-800 border-b border-gray-100 pb-1 mb-1">Right Eye (OD)</p>
                              <div className="space-y-0.5 text-xs text-gray-600">
                                <p><span className="font-medium inline-block w-8">SPH:</span> {customerDetails.customer.prescription.powerDetails.rightEyeOD?.sph || "-"}</p>
                                <p><span className="font-medium inline-block w-8">CYL:</span> {customerDetails.customer.prescription.powerDetails.rightEyeOD?.cyl || "-"}</p>
                                <p><span className="font-medium inline-block w-8">AXIS:</span> {customerDetails.customer.prescription.powerDetails.rightEyeOD?.axis || "-"}</p>
                                <p><span className="font-medium inline-block w-8">ADD:</span> {customerDetails.customer.prescription.powerDetails.rightEyeOD?.add || "-"}</p>
                              </div>
                            </div>
                            <div>
                              <p className="text-xs font-bold text-gray-800 border-b border-gray-100 pb-1 mb-1">Left Eye (OS)</p>
                              <div className="space-y-0.5 text-xs text-gray-600">
                                <p><span className="font-medium inline-block w-8">SPH:</span> {customerDetails.customer.prescription.powerDetails.leftEyeOS?.sph || "-"}</p>
                                <p><span className="font-medium inline-block w-8">CYL:</span> {customerDetails.customer.prescription.powerDetails.leftEyeOS?.cyl || "-"}</p>
                                <p><span className="font-medium inline-block w-8">AXIS:</span> {customerDetails.customer.prescription.powerDetails.leftEyeOS?.axis || "-"}</p>
                                <p><span className="font-medium inline-block w-8">ADD:</span> {customerDetails.customer.prescription.powerDetails.leftEyeOS?.add || "-"}</p>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Order History */}
                  <div>
                    <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary">
                        shopping_bag
                      </span>
                      Order History ({customerDetails.reservations?.length || 0}
                      )
                    </h3>
                    {customerDetails.reservations?.length > 0 ? (
                      <div className="space-y-2">
                        {customerDetails.reservations.map((res) => (
                          <div
                            key={res._id}
                            className="flex items-center justify-between p-3 bg-gray-50 rounded-xl"
                          >
                            <div className="text-sm">
                              <p className="font-medium text-gray-900">
                                {res.items?.length > 0
                                  ? `${res.items.length} item(s)`
                                  : res.productId?.name || "Unknown Product"}
                              </p>
                              <p className="text-xs text-gray-500">
                                {new Date(res.createdAt).toLocaleDateString()}
                              </p>
                              {res.prescriptionFile && (
                                <a
                                  href={res.prescriptionFile}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs text-primary font-semibold hover:underline bg-primary/10 px-2 py-1 rounded mt-1"
                                >
                                  <span className="material-symbols-outlined text-sm">description</span>
                                  View Prescription
                                </a>
                              )}
                            </div>
                            <div className="text-right">
                              <span
                                className={`text-xs px-2 py-1 rounded-full ${getStatusColor(res.status)}`}
                              >
                                {res.status}
                              </span>
                              <p className="text-sm font-bold text-primary mt-1">
                                ₹{res.totalAmount || res.productId?.price || 0}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-gray-500 text-sm">No orders yet</p>
                    )}
                  </div>

                  {/* Appointments */}
                  <div>
                    <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                      <span className="material-symbols-outlined text-blue-600">
                        calendar_month
                      </span>
                      Appointments ({customerDetails.appointments?.length || 0})
                    </h3>
                    {customerDetails.appointments?.length > 0 ? (
                      <div className="space-y-2">
                        {customerDetails.appointments.map((apt) => (
                          <div
                            key={apt._id}
                            className="flex items-center justify-between p-3 bg-gray-50 rounded-xl"
                          >
                            <div>
                              <p className="font-medium text-gray-900">
                                {apt.type || "Eye Check-up"}
                              </p>
                              <p className="text-xs text-gray-500">
                                {new Date(apt.date).toLocaleDateString()} at{" "}
                                {apt.session === "Morning"
                                  ? "Morning Checkup (10:00 AM - 11:30 AM)"
                                  : apt.session === "Evening"
                                    ? "Evening Checkup (5:00 PM - 7:00 PM)"
                                    : apt.timeSlot}
                              </p>
                            </div>
                            <span
                              className={`text-xs px-2 py-1 rounded-full ${getStatusColor(apt.status)}`}
                            >
                              {apt.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-gray-500 text-sm">
                        No appointments yet
                      </p>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </SmoothModal>
    </AdminLayout>
  );
};

export default Customers;
