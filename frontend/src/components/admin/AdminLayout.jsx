import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAdmin } from "../../context/AdminContext";

const HelpTooltip = ({ text, label }) => {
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
        className="w-4 h-4 rounded-full border border-gray-300 bg-white text-gray-400 hover:text-gray-600 transition-colors flex items-center justify-center"
      >
        <span className="material-symbols-outlined text-[11px]">help</span>
      </button>

      <div
        className={`absolute top-full left-1/2 -translate-x-1/2 mt-2 w-56 max-w-[calc(100vw-1.5rem)] rounded-lg border border-gray-200 bg-white text-gray-800 text-xs font-normal p-3 shadow-[0_4px_6px_-1px_rgba(0,0,0,0.1),0_2px_4px_-1px_rgba(0,0,0,0.06)] z-50 origin-top transition-all duration-200 ${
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

const AdminLayout = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { admin, logout, adminApi } = useAdmin();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [storeOpen, setStoreOpen] = useState(null);
  const [adminOverride, setAdminOverride] = useState(false);
  const [togglingStore, setTogglingStore] = useState(false);

  // Close sidebar on route change (mobile)
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  // Close sidebar when pressing Escape
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, []);

  // Prevent body scroll when sidebar is open on mobile
  useEffect(() => {
    if (sidebarOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [sidebarOpen]);

  const navItems = [
    { path: "/admin/dashboard", icon: "dashboard", label: "Dashboard" },
    { path: "/admin/products", icon: "inventory_2", label: "Spectacles" },
    { path: "/admin/orders", icon: "shopping_cart", label: "Orders" },
    {
      path: "/admin/appointments",
      icon: "calendar_month",
      label: "Appointments",
    },
    { path: "/admin/customers", icon: "group", label: "Customers" },
    {
      path: "/admin/store-profile",
      icon: "storefront",
      label: "Store Profile",
    },
    { path: "/admin/faqs", icon: "quiz", label: "FAQs" },
  ];

  const handleLogout = () => {
    logout();
    navigate("/admin");
  };

  const fetchStoreStatus = async () => {
    try {
      const { data } = await adminApi.get("/store-status");
      setStoreOpen(data.isOpen);
      setAdminOverride(data.adminOverride);
    } catch (error) {
      console.error("Failed to fetch store status:", error);
      setStoreOpen(true);
      setAdminOverride(false);
    }
  };

  useEffect(() => {
    if (!admin) return;
    fetchStoreStatus();
  }, [admin, adminApi]);

  const handleToggleStore = async () => {
    setTogglingStore(true);
    try {
      const { data } = await adminApi.put("/store-status", {
        isOpen: !storeOpen,
        adminOverride: true,
      });
      setStoreOpen(data.isOpen);
      setAdminOverride(data.adminOverride);
    } catch (error) {
      console.error("Failed to update store status:", error);
    } finally {
      setTogglingStore(false);
    }
  };

  const handleResetToAuto = async () => {
    setTogglingStore(true);
    try {
      const { data } = await adminApi.put("/store-status", {
        isOpen: storeOpen,
        adminOverride: false,
      });
      setStoreOpen(data.isOpen);
      setAdminOverride(data.adminOverride);
    } catch (error) {
      console.error("Failed to reset store status:", error);
    } finally {
      setTogglingStore(false);
    }
  };

  // Get initials from name
  const getInitials = (name) => {
    if (!name) return "A";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile Header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 bg-white border-b border-gray-200 z-40">
        <div className="flex items-center justify-between px-4 h-16">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <span className="material-symbols-outlined text-2xl text-gray-700">
              menu
            </span>
          </button>
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-2xl">
              visibility
            </span>
            <span className="font-bold text-gray-900">Prashant Opticals</span>
          </div>
          <button
            onClick={() => navigate("/admin/profile")}
            className="w-10 h-10 bg-primary/10 text-primary rounded-full flex items-center justify-center font-bold text-sm hover:bg-primary/15 transition-colors"
            title="Open profile"
          >
            {getInitials(admin?.name)}
          </button>
        </div>
      </header>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
        fixed top-0 left-0 h-full bg-white border-r border-gray-200 flex flex-col z-50
        w-72 lg:w-64
        transition-transform duration-300 ease-in-out
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        lg:translate-x-0
      `}
      >
        {/* Logo */}
        <div className="p-6 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-2xl">
              visibility
            </span>
            <div>
              <p className="font-bold text-gray-900">Prashant Opticals</p>
              <p className="text-xs text-gray-500">Admin Console</p>
            </div>
          </div>
          {/* Close button for mobile */}
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <span className="material-symbols-outlined text-gray-500">
              close
            </span>
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 overflow-y-auto">
          <ul className="space-y-1">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <li key={item.path}>
                  <Link
                    to={item.path}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                      isActive
                        ? "bg-primary text-white"
                        : "text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    <span className="material-symbols-outlined text-xl">
                      {item.icon}
                    </span>
                    <span className="font-medium">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Bottom Section */}
        <div className="p-4 border-t border-gray-100">
          {/* Profile */}
          <Link
            to="/admin/profile"
            className="flex items-center gap-3 px-4 py-3 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors mb-4"
          >
            <span className="material-symbols-outlined text-xl">account_circle</span>
            <span className="font-medium">Profile</span>
          </Link>

          {/* Store Status Toggle */}
          <div className="mb-4 px-4 py-3 bg-gray-50 rounded-lg border border-gray-100">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${storeOpen ? "bg-green-500" : "bg-red-500"}`}
                ></span>
                <span className="text-sm font-medium text-gray-700 truncate">
                  {storeOpen === null
                    ? "Loading..."
                    : storeOpen
                      ? "Store Open"
                      : "Store Closed"}
                </span>
              </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={handleToggleStore}
                    disabled={togglingStore || storeOpen === null}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      storeOpen ? "bg-green-500" : "bg-gray-300"
                    } disabled:opacity-50`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg transition duration-200 ease-in-out ${
                        storeOpen ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                  <HelpTooltip
                    label="Store status help"
                    text="If your store is closed for any reason, you can use this button to let your customer know about that"
                  />
                </div>
            </div>
            {adminOverride && (
              <button
                onClick={handleResetToAuto}
                disabled={togglingStore}
                className="mt-2 text-[11px] text-amber-600 hover:text-amber-800 underline disabled:opacity-50"
              >
                Reset to Auto Schedule
              </button>
            )}
          </div>

          {/* User Profile */}
          <div className="flex items-center gap-3 px-4 py-3 bg-gray-50 rounded-lg">
            <div className="w-10 h-10 bg-primary/10 text-primary rounded-full flex items-center justify-center font-bold text-sm">
              {getInitials(admin?.name)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900 truncate">
                {admin?.name || "Admin"}
              </p>
              <p className="text-xs text-gray-500">Store Owner</p>
            </div>
            <button
              onClick={handleLogout}
              className="text-gray-400 hover:text-gray-600"
              title="Logout"
            >
              <span className="material-symbols-outlined text-xl">logout</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="lg:ml-64 pt-16 lg:pt-0 min-h-screen">
        <div key={location.pathname} className="admin-page-content">
          {children}
        </div>
      </main>
    </div>
  );
};

export default AdminLayout;
