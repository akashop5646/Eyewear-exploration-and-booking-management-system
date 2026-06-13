import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { useProfileCompletion } from "../context/ProfileCompletionContext";
import axios from "axios";
import LoginModal from "../components/LoginModal";
import AuthPromptModal from "../components/AuthPromptModal";
import SmoothModal from "../components/SmoothModal";
import ReservationLimitModal from "../components/ReservationLimitModal";
import { resolveMediaUrl } from "../utils/mediaUrl";
import { useLensSelection } from "../context/LensSelectionContext";

// Generate available pickup dates: today+1, today+2, today+3
// Generate available pickup dates: next 3 working days (lock Sundays)
const getPickupDates = () => {
  const dates = [];
  const today = new Date();
  let validDays = 0;
  let i = 1;
  while (validDays < 3) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const isSunday = d.getDay() === 0;
    dates.push({ date: d, isSunday });
    if (!isSunday) {
      validDays++;
    }
    i++;
  }
  return dates;
};

const formatDateLabel = (date) => {
  const day = date.toLocaleDateString("en-IN", { weekday: "short" });
  const d = date.getDate();
  const mon = date.toLocaleDateString("en-IN", { month: "short" });
  const yr = date.getFullYear();
  return { day, d, mon, yr };
};

const toISODate = (date) => date.toISOString().split("T")[0];

const Checkout = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { ensureProfileCompleted } = useProfileCompletion();
  const { cartItems, clearCart, removeFromCart, MAX_CART_ITEMS } = useCart();
  const {
    lensSelection,
    setLensSelection,
    clearLensSelection,
    prescriptionFile,
    setPrescriptionFile,
  } = useLensSelection();
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pickupDate, setPickupDate] = useState("");
  const [selectedDateObj, setSelectedDateObj] = useState(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showReserveConfirm, setShowReserveConfirm] = useState(false);
  const [showReservationLimitModal, setShowReservationLimitModal] = useState(false);
  const [reservationError, setReservationError] = useState("");
  const [activeItemCount, setActiveItemCount] = useState(0);
  const [checkingOrders, setCheckingOrders] = useState(true);
  const [uploadingPrescription, setUploadingPrescription] = useState(false);

  const MAX_TOTAL_ITEMS = 3;
  const availableDates = getPickupDates();

  // Redirect or show login modal if not authenticated
  useEffect(() => {
    if (!user) {
      setShowAuthPrompt(true);
    }
  }, [user]);

  // Check active items count when user is logged in
  useEffect(() => {
    const checkActiveItems = async () => {
      if (user) {
        try {
          const { data } = await axios.get(
            `/api/reservations/user/${user._id}`,
          );
          const activeOrders = data.filter((order) =>
            ["Pending", "Ready for Pickup"].includes(order.status),
          );
          const totalActiveItems = activeOrders.reduce((sum, order) => {
            return sum + (order.items?.length || 1);
          }, 0);
          setActiveItemCount(totalActiveItems);
        } catch (error) {
          console.error("Error checking orders:", error);
        }
      }
      setCheckingOrders(false);
    };
    checkActiveItems();
  }, [user]);

  const availableSlots = MAX_TOTAL_ITEMS - activeItemCount;
  const canReserve = cartItems.length <= availableSlots;
  const itemsToRemove = cartItems.length - availableSlots;
  const lensSummary =
    lensSelection?.lensCategory === "Frame Only"
      ? "Frame Only"
      : `${lensSelection?.lensCategory || "Frame Only"} - ${lensSelection?.lensCoating || "Standard"} - ${lensSelection?.prescriptionMethod || "Test at Store"}`;

  const getImageUrl = (path) => {
    return resolveMediaUrl(path, "https://placehold.co/100x100?text=No+Image");
  };

  const totalAmount = cartItems.reduce((sum, item) => sum + item.price, 0);

  const handleSelectDate = (date) => {
    setSelectedDateObj(date);
    setPickupDate(toISODate(date));
  };

  const handleReserve = async () => {
    if (!user) {
      setShowAuthPrompt(true);
      return;
    }

    if (!pickupDate) {
      alert("Please select a pickup date");
      return;
    }

    if (!canReserve) {
      alert(
        `You can only reserve ${availableSlots} more item(s). Please remove ${itemsToRemove} item(s) from your cart.`,
      );
      return;
    }

    if (!ensureProfileCompleted(() => setShowReserveConfirm(true))) {
      return;
    }

    setReservationError("");
    setShowReserveConfirm(true);
  };

  const confirmReserve = async () => {
    setShowReserveConfirm(false);

    setLoading(true);
    setReservationError("");
    
    let finalPrescriptionFile = lensSelection?.prescriptionFileUrl || "";
    try {
      if (
        lensSelection?.lensCategory !== "Frame Only" &&
        lensSelection?.prescriptionMethod === "Upload Prescription" &&
        prescriptionFile
      ) {
        setUploadingPrescription(true);
        const formData = new FormData();
        formData.append("prescriptions", prescriptionFile);
        
        try {
          const uploadRes = await axios.post("/api/upload/prescriptions", formData, {
            headers: {
              "Content-Type": "multipart/form-data",
              Authorization: `Bearer ${user.token}`,
            },
          });
          if (uploadRes.data?.prescriptions?.length > 0) {
            finalPrescriptionFile = uploadRes.data.prescriptions[0].url;
            setLensSelection({
              ...lensSelection,
              prescriptionFileUrl: finalPrescriptionFile,
              prescriptionFileName: prescriptionFile?.name || "",
            });
            setPrescriptionFile(null);
          }
        } catch {
          setReservationError("Failed to upload prescription file. Please try again.");
          setLoading(false);
          setUploadingPrescription(false);
          return;
        }
        setUploadingPrescription(false);
      }

      await axios.post("/api/reservations", {
        userId: user._id,
        items: cartItems.map((item) => ({
          productId: item._id,
          name: item.name,
          price: item.price,
          image: item.images?.[0],
        })),
        pickupDate,
        totalAmount,
        lensCategory: lensSelection?.lensCategory || "Frame Only",
        lensCoating:
          lensSelection?.lensCategory === "Frame Only"
            ? "None"
            : lensSelection?.lensCoating === "Standard"
              ? "None"
              : lensSelection?.lensCoating || "None",
        prescriptionMethod:
          lensSelection?.lensCategory === "Frame Only"
            ? undefined
            : lensSelection?.prescriptionMethod === "Enter Manually"
              ? "Manual Entry"
              : lensSelection?.prescriptionMethod === "Upload Prescription"
                ? "Uploaded File"
                : lensSelection?.prescriptionMethod || "Test at Store",
        prescriptionFile: finalPrescriptionFile,
        powerDetails:
          lensSelection?.prescriptionMethod === "Enter Manually"
            ? lensSelection?.powerDetails
            : undefined,
      });

      setShowSuccess(true);
      clearCart();
      clearLensSelection();
    } catch (error) {
      const code = error.response?.data?.code;
      const message = error.response?.data?.message || error.message;

      if (code === "PROFILE_INCOMPLETE") {
        ensureProfileCompleted(() => setShowReserveConfirm(true));
        return;
      }

      if (code === "RESERVATION_COOLDOWN_ACTIVE") {
        setShowReservationLimitModal(true);
        setReservationError("");
        return;
      }

      setReservationError(message);
    } finally {
      setLoading(false);
    }
  };

  // Show loading while checking active orders
  if (checkingOrders && user) {
    return (
      <div className="min-h-screen pt-24 pb-12 bg-gray-50 flex items-center justify-center">
        <span className="animate-spin material-symbols-outlined text-4xl text-primary">
          progress_activity
        </span>
      </div>
    );
  }

  // Show warning if user has reached max items limit
  if (user && availableSlots <= 0 && !showSuccess) {
    return (
      <div className="min-h-screen pt-24 pb-12 bg-gray-50">
        <div className="container mx-auto px-4 max-w-2xl text-center">
          <div className="bg-white rounded-2xl p-12 shadow-sm">
            <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="material-symbols-outlined text-3xl text-yellow-600">
                inventory_2
              </span>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Item Limit Reached
            </h2>
            <p className="text-gray-500 mb-2">
              You already have <strong>{activeItemCount}</strong> item(s) in
              active reservations.
            </p>
            <p className="text-gray-500 mb-6">
              Maximum is {MAX_TOTAL_ITEMS} items. Complete or cancel existing
              reservations to reserve more.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                to="/my-orders"
                className="inline-flex items-center justify-center gap-2 bg-primary text-white px-6 py-3 rounded-xl font-semibold hover:bg-primary/90"
              >
                <span className="material-symbols-outlined">shopping_bag</span>
                View My Orders
              </Link>
              <Link
                to="/store"
                className="inline-flex items-center justify-center gap-2 border border-gray-200 text-gray-700 px-6 py-3 rounded-xl font-semibold hover:bg-gray-50"
              >
                <span className="material-symbols-outlined">storefront</span>
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (user && cartItems.length === 0 && !showSuccess) {
    return (
      <div className="min-h-screen pt-24 pb-12 bg-gray-50">
        <div className="container mx-auto px-4 max-w-2xl text-center">
          <div className="bg-white rounded-2xl p-12 shadow-sm">
            <span className="material-symbols-outlined text-6xl text-gray-300 mb-4">
              shopping_cart
            </span>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Your cart is empty
            </h2>
            <p className="text-gray-500 mb-6">
              Add some products to reserve them for pickup
            </p>
            <Link
              to="/store"
              className="inline-flex items-center gap-2 bg-primary text-white px-6 py-3 rounded-xl font-semibold hover:bg-primary/90 transition-colors"
            >
              <span className="material-symbols-outlined">storefront</span>
              Browse Store
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-12 bg-gray-50">
      {/* Auth Prompt Modal */}
      <AuthPromptModal
        isOpen={showAuthPrompt}
        onClose={() => {
          setShowAuthPrompt(false);
          if (!user) navigate("/store");
        }}
        onLogin={() => setShowLoginModal(true)}
        action="reserve"
      />

      {/* Login Modal for unauthenticated users */}
      <LoginModal
        isOpen={showLoginModal}
        onClose={() => {
          setShowLoginModal(false);
          if (!user) navigate("/store");
        }}
      />

      <ReservationLimitModal
        isOpen={showReservationLimitModal}
        onClose={() => setShowReservationLimitModal(false)}
      />

      {user && (
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="mb-6">
            <Link
              to="/store"
              className="inline-flex items-center gap-1 text-gray-500 hover:text-primary mb-4"
            >
              <span className="material-symbols-outlined text-lg">
                arrow_back
              </span>
              Continue Shopping
            </Link>
            <h1 className="text-3xl font-bold text-gray-900">Checkout</h1>
            <p className="text-gray-500">
              Complete your reservation ({cartItems.length}/{MAX_CART_ITEMS}{" "}
              items in cart)
            </p>
          </div>

          {/* Warning Banner - when cart exceeds available slots */}
          {reservationError && (
            <div className="mb-6 bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3">
              <span className="material-symbols-outlined text-red-600">
                timer_off
              </span>
              <div>
                <p className="font-medium text-red-800">Reservation blocked</p>
                <p className="text-sm text-red-700">{reservationError}</p>
              </div>
            </div>
          )}

          {!canReserve && availableSlots > 0 && (
            <div className="mb-6 bg-yellow-50 border border-yellow-200 rounded-xl p-4 flex items-start gap-3">
              <span className="material-symbols-outlined text-yellow-600">
                warning
              </span>
              <div>
                <p className="font-medium text-yellow-800">
                  You can only reserve {availableSlots} more item(s)
                </p>
                <p className="text-sm text-yellow-700">
                  You have {activeItemCount} item(s) in active reservations (max{" "}
                  {MAX_TOTAL_ITEMS}). Please remove {itemsToRemove} item(s) from
                  your cart to proceed.
                </p>
              </div>
            </div>
          )}

          {/* Info Banner - showing available slots */}
          {canReserve && activeItemCount > 0 && (
            <div className="mb-6 bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3">
              <span className="material-symbols-outlined text-blue-600">
                info
              </span>
              <p className="text-sm text-blue-700">
                You have {activeItemCount} item(s) in active reservations. You
                can reserve up to {availableSlots} more item(s).
              </p>
            </div>
          )}

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Cart Items */}
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                <div className="p-4 border-b border-gray-100">
                  <h2 className="font-bold text-lg">Reserved Items</h2>
                </div>
                <div className="divide-y divide-gray-100">
                  {cartItems.map((item) => (
                    <div
                      key={item._id}
                      className="flex gap-4 p-4 relative group"
                    >
                      {/* Remove Button */}
                      <button
                        onClick={() => removeFromCart(item._id)}
                        className="absolute top-2 right-2 w-6 h-6 bg-red-100 text-red-500 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-red-500 hover:text-white transition-all"
                        title="Remove from cart"
                      >
                        <span className="material-symbols-outlined text-sm">
                          close
                        </span>
                      </button>
                      <div className="w-20 h-20 bg-gray-100 rounded-xl overflow-hidden flex-shrink-0">
                        <img
                          src={getImageUrl(item.images?.[0])}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-gray-900 truncate">
                          {item.name}
                        </h3>
                        <p className="text-sm text-gray-500">{item.category}</p>
                        <p className="text-primary font-bold mt-1">
                          ₹{item.price}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Order Summary */}
            <div className="lg:col-span-1">
              <div className="bg-white rounded-2xl shadow-sm p-6 sticky top-24">
                <h2 className="font-bold text-lg mb-4">Order Summary</h2>

                <div className="space-y-3 mb-6">
                  <div className="flex justify-between text-gray-600">
                    <span>Subtotal ({cartItems.length} items)</span>
                    <span>₹{totalAmount}</span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>Reservation Fee</span>
                    <span className="text-green-600">Free</span>
                  </div>
                  <div className="border-t pt-3 flex justify-between font-bold text-lg">
                    <span>Total</span>
                    <span className="text-primary">₹{totalAmount}</span>
                  </div>
                </div>

                {/* Lens & Prescription Summary */}
                <div className="mb-6 pt-6 border-t border-gray-100">
                  <h3 className="font-bold text-gray-900 mb-3">Lens & Prescription Summary</h3>

                  <div className="rounded-xl border border-gray-200 bg-gradient-to-r from-primary/10 to-white p-4">
                    <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Selection</p>
                    <p className="font-semibold text-gray-900">{lensSummary}</p>

                    {lensSelection?.prescriptionMethod === "Upload Prescription" && (
                      <p className="text-sm text-gray-600 mt-2">
                        File: {lensSelection?.prescriptionFileName || "Will be uploaded at submission"}
                      </p>
                    )}

                    {lensSelection?.prescriptionMethod === "Enter Manually" && (
                      <div className="mt-3 text-xs text-gray-600 space-y-1">
                        <p>
                          OD: SPH {lensSelection?.powerDetails?.rightEyeOD?.sph || "-"}, CYL {lensSelection?.powerDetails?.rightEyeOD?.cyl || "-"}, AXIS {lensSelection?.powerDetails?.rightEyeOD?.axis || "-"}, ADD {lensSelection?.powerDetails?.rightEyeOD?.add || "-"}
                        </p>
                        <p>
                          OS: SPH {lensSelection?.powerDetails?.leftEyeOS?.sph || "-"}, CYL {lensSelection?.powerDetails?.leftEyeOS?.cyl || "-"}, AXIS {lensSelection?.powerDetails?.leftEyeOS?.axis || "-"}, ADD {lensSelection?.powerDetails?.leftEyeOS?.add || "-"}
                        </p>
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-gray-500 mt-2">
                    Need to change this? Go back to product page and start Reserve Now again.
                  </p>
                </div>

                {/* Pickup Date Selection — Smart date buttons */}
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Select Pickup Date *
                  </label>
                  <p className="text-xs text-gray-500 mb-3 flex items-center gap-1">
                    <span className="material-symbols-outlined text-xs align-middle">
                      info
                    </span>{" "}
                    Choose from the next 3 available days
                  </p>
                  <div
                    className="grid gap-2"
                    style={{
                      gridTemplateColumns: `repeat(${availableDates.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {availableDates.map((item, idx) => {
                      const date = item.date;
                      const isSunday = item.isSunday;
                      const { day, d, mon, yr } = formatDateLabel(date);
                      const isoDate = toISODate(date);
                      const isSelected = pickupDate === isoDate;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={isSunday}
                          title={isSunday ? "Store is closed on Sundays" : ""}
                          onClick={() => handleSelectDate(date)}
                          className={`flex flex-col items-center py-3 px-2 rounded-xl border-2 transition-all duration-200 ${
                            isSunday
                              ? "border-red-100 bg-red-50/50 text-red-300 cursor-not-allowed opacity-60"
                              : isSelected
                                ? "border-primary bg-primary/10 text-primary shadow-md scale-[1.03]"
                                : "border-gray-100 bg-gray-50 text-gray-700 hover:border-primary/40 hover:bg-primary/5"
                          }`}
                        >
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider opacity-70 ${isSunday ? "text-red-400" : ""}`}
                          >
                            {day}
                          </span>
                          <span
                            className={`text-2xl font-extrabold leading-tight ${isSunday ? "line-through decoration-red-300" : ""}`}
                          >
                            {d}
                          </span>
                          <span className="text-xs font-semibold">{mon}</span>
                          <span className="text-[10px] text-gray-400">
                            {yr}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {pickupDate && (
                    <p className="text-xs text-green-600 mt-2 flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs">
                        check_circle
                      </span>
                      Pickup:{" "}
                      {selectedDateObj?.toLocaleDateString("en-IN", {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </p>
                  )}
                </div>

                <button
                  onClick={handleReserve}
                  disabled={loading || !pickupDate}
                  className="w-full bg-primary text-white py-4 rounded-xl font-bold text-lg hover:bg-primary/90 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <span className="animate-spin material-symbols-outlined">
                        progress_activity
                      </span>
                      Processing...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined">
                        bookmark_check
                      </span>
                      Confirm Reservation
                    </>
                  )}
                </button>

                <p className="text-xs text-center text-gray-500 mt-4">
                  Pay at store when you collect your items
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      <SmoothModal isOpen={showSuccess} onClose={() => {}}>
        <div className="bg-white p-8 rounded-2xl max-w-md w-full text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="material-symbols-outlined text-3xl text-green-600">
              check_circle
            </span>
          </div>
          <h3 className="text-2xl font-bold mb-2">Reservation Confirmed!</h3>
          <p className="text-gray-600 mb-6">
            Your items have been reserved. Please visit our store by{" "}
            <strong>
              {selectedDateObj?.toLocaleDateString("en-IN", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </strong>{" "}
            to complete your purchase.
          </p>
          <button
            onClick={() => navigate("/store")}
            className="bg-primary text-white px-8 py-3 rounded-xl font-bold hover:bg-primary/90 transition-colors"
          >
            Continue Shopping
          </button>
        </div>
      </SmoothModal>

      {/* Reserve Confirmation Modal */}
      <SmoothModal
        isOpen={showReserveConfirm}
        onClose={() => setShowReserveConfirm(false)}
      >
        <div className="bg-white p-8 rounded-2xl max-w-md w-full">
          <h3 className="text-2xl font-bold mb-2 text-gray-900">
            Confirm Reservation
          </h3>
          <p className="text-gray-600 mb-5">
            Are you sure you want to reserve the following items?
          </p>

          <div className="max-h-44 overflow-y-auto space-y-2 mb-4 border border-gray-100 rounded-xl p-3 bg-gray-50">
            {cartItems.map((item) => (
              <div key={item._id} className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-gray-800 truncate">{item.name}</p>
                <p className="text-sm font-bold text-primary whitespace-nowrap">₹{item.price}</p>
              </div>
            ))}
          </div>

          <div className="space-y-2 text-sm mb-6 text-gray-700">
            <p>
              <span className="font-semibold">Pickup Date:</span>{" "}
              {selectedDateObj?.toLocaleDateString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
            <p>
              <span className="font-semibold">Total Amount:</span> ₹{totalAmount}
            </p>
          </div>

          {(lensSelection?.lensCategory !== "Frame Only" && (lensSelection?.prescriptionMethod === "Enter Manually" || lensSelection?.prescriptionMethod === "Upload Prescription")) && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl">
              <p className="text-red-700 text-sm font-semibold flex items-center gap-2">
                <span className="material-symbols-outlined text-red-500 text-xl">warning</span>
                Please confirm your prescription details are correct before reserving.
              </p>
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={() => setShowReserveConfirm(false)}
              className="flex-1 py-3 border border-gray-200 text-gray-700 rounded-xl font-semibold hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={confirmReserve}
              disabled={uploadingPrescription || loading}
              className="flex-1 py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 disabled:bg-primary/50"
            >
              {uploadingPrescription ? "Uploading..." : "Yes, Reserve"}
            </button>
          </div>
        </div>
      </SmoothModal>
    </div>
  );
};

export default Checkout;
