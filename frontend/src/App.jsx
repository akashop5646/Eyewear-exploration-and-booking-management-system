import { lazy, Suspense, useState } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import CartDrawer from "./components/CartDrawer";
import Toast from "./components/Toast";
import ScrollToTop from "./components/ScrollToTop";
import AuthStatusModal from "./components/AuthStatusModal";
import RouteLoader from "./components/RouteLoader";
import AppErrorBoundary from "./components/AppErrorBoundary";
import SmoothModal from "./components/SmoothModal";
import InstallPWA from "./components/InstallPWA";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import { AdminProvider } from "./context/AdminContext";
import { ProfileCompletionProvider } from "./context/ProfileCompletionContext";
import { LensSelectionProvider } from "./context/LensSelectionContext";

const Home = lazy(() => import("./pages/Home"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const Store = lazy(() => import("./pages/Store"));
const ProductDetails = lazy(() => import("./pages/ProductDetails"));
const Checkout = lazy(() => import("./pages/Checkout"));
const BookAppointment = lazy(() => import("./pages/BookAppointment"));
const MyAccount = lazy(() => import("./pages/MyAccount"));
const MyOrders = lazy(() => import("./pages/MyOrders"));

const AdminLogin = lazy(() => import("./pages/admin/AdminLogin"));
const Dashboard = lazy(() => import("./pages/admin/Dashboard"));
const ProductManagement = lazy(() => import("./pages/admin/ProductManagement"));
const Orders = lazy(() => import("./pages/admin/Orders"));
const Appointments = lazy(() => import("./pages/admin/Appointments"));
const Customers = lazy(() => import("./pages/admin/Customers"));
const StoreProfile = lazy(() => import("./pages/admin/StoreProfile"));
const FAQManagement = lazy(() => import("./pages/admin/FAQManagement"));
const Settings = lazy(() => import("./pages/admin/Settings"));

const SuspenseRoute = ({ children }) => (
  <Suspense fallback={<RouteLoader />}>{children}</Suspense>
);

function App() {
  const [showProcessModal, setShowProcessModal] = useState(false);

  return (
    <AuthProvider>
      <ProfileCompletionProvider>
        <LensSelectionProvider>
          <CartProvider>
            <AdminProvider>
            <Router>
              <AppErrorBoundary>
                <InstallPWA />
                <ScrollToTop />
                <Routes>
                  {/* Admin Routes (no navbar/footer) */}
                  <Route path="/admin" element={<SuspenseRoute><AdminLogin /></SuspenseRoute>} />
                  <Route path="/admin/login" element={<SuspenseRoute><AdminLogin /></SuspenseRoute>} />
                  <Route path="/admin/dashboard" element={<SuspenseRoute><Dashboard /></SuspenseRoute>} />
                  <Route path="/admin/products" element={<SuspenseRoute><ProductManagement /></SuspenseRoute>} />
                  <Route path="/admin/orders" element={<SuspenseRoute><Orders /></SuspenseRoute>} />
                  <Route path="/admin/appointments" element={<SuspenseRoute><Appointments /></SuspenseRoute>} />
                  <Route path="/admin/customers" element={<SuspenseRoute><Customers /></SuspenseRoute>} />
                  <Route path="/admin/store-profile" element={<SuspenseRoute><StoreProfile /></SuspenseRoute>} />
                  <Route path="/admin/faqs" element={<SuspenseRoute><FAQManagement /></SuspenseRoute>} />
                  <Route path="/admin/settings" element={<SuspenseRoute><Settings /></SuspenseRoute>} />
                  <Route path="/admin/profile" element={<SuspenseRoute><Settings /></SuspenseRoute>} />

                  {/* Main Site Routes */}
                  <Route
                    path="/*"
                    element={
                      <div className="flex flex-col min-h-screen">
                        <Navbar />
                        <CartDrawer />
                        <Toast />
                        <AuthStatusModal />
                        <main className="flex-grow">
                          <Routes>
                            <Route path="/" element={<SuspenseRoute><Home /></SuspenseRoute>} />
                            <Route path="/about" element={<SuspenseRoute><AboutPage /></SuspenseRoute>} />
                            <Route path="/store" element={<SuspenseRoute><Store /></SuspenseRoute>} />
                            <Route
                              path="/product/:id"
                              element={<SuspenseRoute><ProductDetails /></SuspenseRoute>}
                            />
                            <Route path="/checkout" element={<SuspenseRoute><Checkout /></SuspenseRoute>} />
                            <Route
                              path="/book-appointment"
                              element={<SuspenseRoute><BookAppointment /></SuspenseRoute>}
                            />
                            <Route path="/my-account" element={<SuspenseRoute><MyAccount /></SuspenseRoute>} />
                            <Route path="/my-orders" element={<SuspenseRoute><MyOrders /></SuspenseRoute>} />
                          </Routes>
                        </main>
                        <Footer />
                        {/* Floating Actions */}
                        <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
                          <button
                            type="button"
                            onClick={() => setShowProcessModal(true)}
                            className="relative w-14 h-14 rounded-full bg-white text-primary shadow-[0_4px_20px_rgba(0,0,0,0.15)] border border-gray-100 hover:scale-105 transition-all duration-300 flex items-center justify-center group"
                            title="Our Process"
                            aria-label="Open our process"
                          >
                            <span className="material-symbols-outlined !text-[32px] font-light text-[#1f7a7a] group-hover:text-[#0f5f5f]">
                              info
                            </span>
                          </button>

                          <a
                            href="https://wa.me/917002497670"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group relative"
                            title="Chat with us on WhatsApp"
                          >
                            <span className="absolute inset-0 rounded-full bg-[#25D366] animate-ping opacity-30"></span>
                            <span className="relative flex items-center justify-center w-14 h-14 bg-[#25D366] rounded-full shadow-lg hover:bg-[#1ebe57] transition-colors">
                              {/* WhatsApp SVG icon */}
                              <svg
                                viewBox="0 0 32 32"
                                fill="white"
                                xmlns="http://www.w3.org/2000/svg"
                                className="w-7 h-7"
                              >
                                <path d="M16.004 2.667C8.64 2.667 2.667 8.64 2.667 16c0 2.347.64 4.64 1.853 6.64L2.667 29.333l6.88-1.813A13.253 13.253 0 0016.004 29.333C23.36 29.333 29.333 23.36 29.333 16S23.36 2.667 16.004 2.667zm0 24c-2.08 0-4.107-.56-5.867-1.6l-.426-.253-4.08 1.08 1.093-3.987-.28-.44A10.614 10.614 0 015.333 16c0-5.88 4.787-10.667 10.667-10.667S26.667 10.12 26.667 16 21.88 26.667 16.004 26.667zm5.866-7.947c-.32-.16-1.893-.92-2.186-1.027-.293-.107-.507-.16-.72.16-.213.32-.827 1.027-1.013 1.24-.187.213-.373.24-.693.08-.32-.16-1.36-.493-2.587-1.573-.96-.853-1.6-1.907-1.787-2.227-.187-.32-.02-.493.14-.653.147-.147.32-.373.48-.56.16-.187.213-.32.32-.533.107-.213.053-.4-.027-.56-.08-.16-.72-1.733-.987-2.373-.26-.627-.52-.533-.72-.547h-.613c-.213 0-.56.08-.853.4-.293.32-1.12 1.093-1.12 2.667s1.147 3.093 1.307 3.307c.16.213 2.253 3.44 5.467 4.827.76.333 1.36.533 1.827.68.76.24 1.453.213 2 .133.613-.093 1.893-.773 2.16-1.52.267-.747.267-1.387.187-1.52-.08-.133-.293-.213-.613-.373z" />
                              </svg>
                            </span>
                            {/* Tooltip */}
                            <span className="absolute right-16 top-1/2 -translate-y-1/2 bg-gray-900 text-white text-xs font-medium px-3 py-1.5 rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                              Chat on WhatsApp
                            </span>
                          </a>
                        </div>

                        <SmoothModal
                          isOpen={showProcessModal}
                          onClose={() => setShowProcessModal(false)}
                        >
                          <div
                            className="bg-white rounded-2xl max-w-lg w-full shadow-2xl p-2 sm:p-2.5 max-h-[82vh] overflow-y-auto"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="sticky top-0 z-10 flex items-center justify-between mb-1">
                              <h3 className="text-sm sm:text-base font-semibold text-[#1f7a7a] tracking-wide">
                                Our Process
                              </h3>
                              <button
                                type="button"
                                onClick={() => setShowProcessModal(false)}
                                className="w-6 h-6 rounded-full bg-white border border-[#d6e8e8] text-[#1f7a7a] hover:bg-[#f3f8f8] transition-colors flex items-center justify-center shadow-sm"
                                aria-label="Close process modal"
                              >
                                <span className="material-symbols-outlined !text-[14px]">
                                  close
                                </span>
                              </button>
                            </div>

                            <div className="grid grid-cols-1 gap-2">
                              {[
                                {
                                  icon: "desktop_windows",
                                  title: "1. Browse Online",
                                  text: "Explore our curated collection of designer frames from the comfort of your home.",
                                },
                                {
                                  icon: "calendar_today",
                                  title: "2. Reserve for Free",
                                  text: "Found something you love? Reserve up to 3 frames online without any upfront payment.",
                                },
                                {
                                  icon: "storefront",
                                  title: "3. Try in Store",
                                  text: "Visit our boutique for a personalized fitting session. Pay only for what you decide to keep.",
                                },
                              ].map((step) => (
                                <div
                                  key={step.title}
                                  className="p-2.5 rounded-xl bg-[#f6f8f8] border border-[#e4eded] shadow-sm flex gap-2 items-start"
                                >
                                  <div className="w-8 h-8 rounded-md bg-[#1f7a7a]/10 flex items-center justify-center text-[#1f7a7a] flex-shrink-0 mt-0.5">
                                    <span className="material-symbols-outlined !text-[17px]">
                                      {step.icon}
                                    </span>
                                  </div>
                                  <div>
                                    <p className="text-base sm:text-lg leading-tight font-bold text-[#578e8e] tracking-tight">
                                      {step.title}
                                    </p>
                                    <p className="text-[#101919] text-xs sm:text-sm leading-relaxed mt-0.5">
                                      {step.text}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </SmoothModal>
                        <Analytics />
                      </div>
                    }
                  />
                </Routes>
              </AppErrorBoundary>
            </Router>
            </AdminProvider>
          </CartProvider>
        </LensSelectionProvider>
      </ProfileCompletionProvider>
    </AuthProvider>
  );
}

export default App;
