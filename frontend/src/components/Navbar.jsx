import { useState, useRef, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  HiBars3,
  HiXMark,
  HiOutlineShoppingBag,
  HiOutlineEye,
} from "react-icons/hi2";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useProfileCompletion } from "../context/ProfileCompletionContext";
import { getAvatarUrl } from "../utils/avatar";
import LoginModal from "./LoginModal";
import StoreTimingModal from "./StoreTimingModal";
import AuthPromptModal from "./AuthPromptModal";

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const { ensureProfileCompleted } = useProfileCompletion();
  const { cartCount, setIsCartOpen } = useCart();
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isTimingModalOpen, setIsTimingModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showApptAuthPrompt, setShowApptAuthPrompt] = useState(false);
  const profileMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target)
      ) {
        setIsProfileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const closeMobile = () => setIsMobileMenuOpen(false);

  const handleLogout = () => {
    setIsProfileMenuOpen(false);
    setIsMobileMenuOpen(false);
    logout();
    navigate("/");
  };

  // Smart scroll-to-section: if already on '/', scroll directly; else navigate then scroll
  const scrollToSection = (sectionId) => {
    closeMobile();
    if (location.pathname === "/") {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      navigate("/");
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 380);
    }
  };

  const pageLinks = [
    { label: "Home", to: "/" },
    { label: "Store", to: "/store" },
  ];

  const handleBookAppointmentClick = () => {
    closeMobile();
    if (user) {
      const proceed = () => navigate("/book-appointment");
      if (!ensureProfileCompleted(proceed)) return;
      proceed();
    } else {
      setShowApptAuthPrompt(true);
    }
  };

  const sectionLinks = [
    { label: "About Us", sectionId: "about-us" },
    { label: "FAQ", sectionId: "faq" },
  ];

  return (
    <>
      <nav className="sticky top-0 z-50 w-full bg-secondary/95 backdrop-blur-md border-b border-gray-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 relative">
            {/* MOBILE: hamburger */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="md:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors flex-shrink-0"
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? (
                <HiXMark className="text-text-dark text-2xl" aria-hidden="true" />
              ) : (
                <HiBars3 className="text-text-dark text-2xl" aria-hidden="true" />
              )}
            </button>

            {/* Logo */}
            <Link
              to="/"
              onClick={closeMobile}
              className="flex-1 flex justify-center md:justify-start items-center gap-1.5 min-w-0"
            >
              <HiOutlineEye
                className="text-primary text-2xl flex-shrink-0"
                aria-hidden="true"
              />
              <span className="text-base sm:text-xl font-bold tracking-tight text-text-dark truncate">
                Prashant Opticals
              </span>
            </Link>

            {/* Desktop Nav Links */}
            <div className="hidden md:flex items-center gap-5 lg:gap-6">
              {pageLinks.map(({ label, to }) => (
                <Link
                  key={to}
                  to={to}
                  className="text-sm font-semibold text-text-dark hover:text-primary transition-colors"
                >
                  {label}
                </Link>
              ))}
              <button
                onClick={handleBookAppointmentClick}
                className="text-sm font-semibold text-text-dark hover:text-primary transition-colors"
              >
                Book Appointment
              </button>
              {sectionLinks.map(({ label, sectionId }) => (
                <button
                  key={sectionId}
                  onClick={() => scrollToSection(sectionId)}
                  className="text-sm font-semibold text-text-dark hover:text-primary transition-colors"
                >
                  {label}
                </button>
              ))}
              <button
                onClick={() => setIsTimingModalOpen(true)}
                className="flex items-center gap-1.5 text-sm font-semibold text-text-dark hover:text-primary transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">
                  schedule
                </span>
                Store Timing
              </button>
            </div>

            {/* Right side actions */}
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                onClick={() => setIsCartOpen(true)}
                className="relative p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <HiOutlineShoppingBag
                  className="text-text-dark text-[22px]"
                  aria-hidden="true"
                />
                {cartCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 size-5 bg-primary text-white text-xs font-bold rounded-full flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </button>

              {user ? (
                <div className="relative" ref={profileMenuRef}>
                  <button
                    onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                    className="flex items-center gap-2 p-1 hover:bg-gray-100 rounded-full transition-colors"
                  >
                    <img
                      src={getAvatarUrl(user.email, user.name, 32)}
                      alt={user.name}
                      loading="lazy"
                      decoding="async"
                      width="32"
                      height="32"
                      className="w-8 h-8 rounded-full object-cover"
                    />
                    <span className="material-symbols-outlined text-gray-500 text-sm hidden sm:block">
                      {isProfileMenuOpen ? "expand_less" : "expand_more"}
                    </span>
                  </button>
                  {isProfileMenuOpen && (
                    <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-xl shadow-lg border border-gray-100 py-2 animate-fade-in">
                      <div className="px-4 py-3 border-b border-gray-100">
                        <p className="font-semibold text-gray-900 truncate">
                          {user.name}
                        </p>
                        <p className="text-sm text-gray-500 truncate">
                          {user.email}
                        </p>
                      </div>
                      <div className="py-2">
                        <Link
                          to="/my-account"
                          onClick={() => setIsProfileMenuOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                          <span className="material-symbols-outlined text-gray-500">
                            person
                          </span>
                          My Account
                        </Link>
                        <Link
                          to="/my-orders"
                          onClick={() => setIsProfileMenuOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                          <span className="material-symbols-outlined text-gray-500">
                            shopping_bag
                          </span>
                          My Orders
                        </Link>
                      </div>
                      <div className="border-t border-gray-100 pt-2">
                        <button
                          onClick={handleLogout}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors w-full"
                        >
                          <span className="material-symbols-outlined">
                            logout
                          </span>
                          Logout
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  onClick={() => setIsLoginModalOpen(true)}
                  className="hidden sm:flex items-center gap-2 text-sm bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 transition-colors font-medium"
                >
                  <span className="material-symbols-outlined text-lg">
                    person
                  </span>
                  <span>Login</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Mobile menu */}
        <div
          className={`md:hidden border-t border-gray-100 bg-white shadow-lg overflow-hidden transition-[max-height,opacity] duration-300 ease-in-out ${
            isMobileMenuOpen ? "max-h-[520px] opacity-100" : "max-h-0 opacity-0"
          }`}
        >
          <div className="max-w-[1280px] mx-auto px-4 py-3 flex flex-col gap-2">
            <button
              onClick={() => {
                setIsMobileMenuOpen(false);
                setIsTimingModalOpen(true);
              }}
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-primary/40 bg-primary/10 text-sm font-semibold text-primary hover:bg-primary/15 transition-colors text-center w-full"
            >
              <span className="material-symbols-outlined text-[18px] text-primary">
                schedule
              </span>
              Store Timing
            </button>
            {pageLinks.map(({ label, to }) => (
              <Link
                key={to}
                to={to}
                onClick={closeMobile}
                className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl border text-sm font-semibold transition-colors ${
                  location.pathname === to
                    ? "border-primary/45 bg-primary/10 text-primary"
                    : "border-gray-200 bg-white text-gray-700 hover:border-primary/40 hover:bg-gray-50 hover:text-primary"
                }`}
              >
                {label}
              </Link>
            ))}
            <button
              onClick={handleBookAppointmentClick}
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:border-primary/40 hover:bg-gray-50 hover:text-primary transition-colors text-center w-full"
            >
              Book Appointment
            </button>
            {sectionLinks.map(({ label, sectionId }) => (
              <button
                key={sectionId}
                onClick={() => scrollToSection(sectionId)}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:border-primary/40 hover:bg-gray-50 hover:text-primary transition-colors text-center w-full"
              >
                {label}
              </button>
            ))}
            {!user && (
              <button
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsLoginModalOpen(true);
                }}
                className="mt-2 flex items-center justify-center gap-2 py-3 bg-primary text-white rounded-lg text-sm font-semibold hover:bg-primary/90 transition-colors"
              >
                <span className="material-symbols-outlined text-lg">
                  person
                </span>
                Login / Sign up
              </button>
            )}
          </div>
        </div>
      </nav>

      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />
      <StoreTimingModal
        isOpen={isTimingModalOpen}
        onClose={() => setIsTimingModalOpen(false)}
      />
      <AuthPromptModal
        isOpen={showApptAuthPrompt}
        onClose={() => setShowApptAuthPrompt(false)}
        onLogin={() => setIsLoginModalOpen(true)}
        action="appointment"
      />
    </>
  );
};

export default Navbar;
