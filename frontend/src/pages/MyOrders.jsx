import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import axios from "axios";
import SmoothModal from "../components/SmoothModal";

const MyOrders = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(null);
  const [confirmCancelOrder, setConfirmCancelOrder] = useState(null);

  useEffect(() => {
    if (!user) {
      navigate("/");
    } else {
      fetchOrders();
    }
  }, [user, navigate]);

  const fetchOrders = async () => {
    try {
      const { data } = await axios.get(`/api/reservations/user/${user._id}`);
      setOrders(data);
    } catch (error) {
      console.error("Error fetching orders:", error);
    } finally {
      setLoading(false);
    }
  };

  const cancelOrder = async (orderId) => {
    setCancelling(orderId);
    try {
      await axios.put(`/api/reservations/${orderId}/cancel`);
      setOrders((prev) =>
        prev.map((order) =>
          order._id === orderId ? { ...order, status: "Cancelled" } : order,
        ),
      );
    } catch (error) {
      alert(
        "Failed to cancel: " + (error.response?.data?.message || error.message),
      );
    } finally {
      setCancelling(null);
    }
  };

  const openCancelOrderConfirm = (order) => {
    setConfirmCancelOrder(order);
  };

  const confirmCancelReservation = async () => {
    if (!confirmCancelOrder?._id) return;
    const targetId = confirmCancelOrder._id;
    setConfirmCancelOrder(null);
    await cancelOrder(targetId);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "Pending":
        return "bg-yellow-100 text-yellow-700";
      case "Ready for Pickup":
        return "bg-blue-100 text-blue-700";
      case "Completed":
        return "bg-green-100 text-green-700";
      case "Expired":
        return "bg-gray-100 text-gray-600";
      case "Cancelled":
        return "bg-red-100 text-red-700";
      default:
        return "bg-gray-100 text-gray-600";
    }
  };

  const getImageUrl = (path) => {
    if (!path) return "https://placehold.co/60x60?text=No+Image";
    if (path.startsWith("http")) return path;
    const cleanPath = path.replace(/\\/g, "/");
    return cleanPath.startsWith("/") ? cleanPath : `/${cleanPath}`;
  };

  const activeOrders = orders.filter((o) =>
    ["Pending", "Ready for Pickup"].includes(o.status),
  );
  const pastOrders = orders.filter((o) =>
    ["Completed", "Cancelled", "Expired"].includes(o.status),
  );

  if (!user) return null;

  return (
    <div className="min-h-screen pt-24 pb-12 bg-gray-50">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-gray-500 hover:text-primary mb-4"
          >
            <span className="material-symbols-outlined text-lg">
              arrow_back
            </span>
            Back to Home
          </Link>
          <h1 className="text-3xl font-bold text-gray-900">My Orders</h1>
          <p className="text-gray-500">View and manage your reservations</p>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-xl p-6 animate-pulse">
                <div className="h-6 bg-gray-200 rounded w-1/4 mb-4"></div>
                <div className="h-4 bg-gray-200 rounded w-1/2"></div>
              </div>
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center shadow-sm">
            <span className="material-symbols-outlined text-6xl text-gray-300 mb-4">
              shopping_bag
            </span>
            <h2 className="text-xl font-bold text-gray-900 mb-2">
              No orders yet
            </h2>
            <p className="text-gray-500 mb-6">
              Start shopping to make your first reservation!
            </p>
            <Link
              to="/store"
              className="inline-flex items-center gap-2 bg-primary text-white px-6 py-3 rounded-xl font-semibold hover:bg-primary/90"
            >
              <span className="material-symbols-outlined">storefront</span>
              Browse Store
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Active Orders */}
            {activeOrders.length > 0 && (
              <div>
                <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary">
                    pending
                  </span>
                  Active Reservations ({activeOrders.length})
                </h2>
                <div className="space-y-4">
                  {activeOrders.map((order) => (
                    <div
                      key={order._id}
                      className="bg-white rounded-xl shadow-sm overflow-hidden"
                    >
                      {/* Order Header */}
                      <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-gray-100 bg-gray-50">
                        <div>
                          <p className="font-bold text-gray-900">
                            Order #{order._id.slice(-8).toUpperCase()}
                          </p>
                          <p className="text-xs text-gray-500">
                            Placed on{" "}
                            {new Date(order.createdAt).toLocaleDateString(
                              "en-IN",
                              {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              },
                            )}
                          </p>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(order.status)}`}
                        >
                          {order.status}
                        </span>
                      </div>

                      {/* Items */}
                      <div className="p-4">
                        <div className="space-y-3">
                          {order.items?.length > 0
                            ? order.items.map((item, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-center gap-3"
                                >
                                  <img
                                    src={getImageUrl(item.image)}
                                    alt={item.name}
                                    loading="lazy"
                                    decoding="async"
                                    width="56"
                                    height="56"
                                    className="w-14 h-14 rounded-lg object-cover"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <p className="font-medium text-gray-900 truncate">
                                      {item.name}
                                    </p>
                                    <p className="text-primary font-bold">
                                      ₹{item.price}
                                    </p>
                                  </div>
                                </div>
                              ))
                            : order.productId && (
                                <div className="flex items-center gap-3">
                                  <img
                                    src={getImageUrl(
                                      order.productId?.images?.[0],
                                    )}
                                    alt={order.productId?.name}
                                    loading="lazy"
                                    decoding="async"
                                    width="56"
                                    height="56"
                                    className="w-14 h-14 rounded-lg object-cover"
                                  />
                                  <div>
                                    <p className="font-medium text-gray-900">
                                      {order.productId?.name}
                                    </p>
                                    <p className="text-primary font-bold">
                                      ₹{order.productId?.price}
                                    </p>
                                  </div>
                                </div>
                              )}
                        </div>

                        {/* Pickup Info & Actions */}
                        <div className="flex flex-wrap items-center justify-between gap-4 mt-4 pt-4 border-t border-gray-100">
                          <div>
                            <p className="text-xs text-gray-500">Pickup by</p>
                            <p className="font-medium text-gray-900">
                              {order.pickupDate
                                ? new Date(order.pickupDate).toLocaleDateString(
                                    "en-IN",
                                    {
                                      weekday: "short",
                                      day: "numeric",
                                      month: "short",
                                      year: "numeric",
                                    },
                                  )
                                : "Not set"}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-gray-500">Total</p>
                            <p className="text-xl font-bold text-primary">
                              ₹
                              {order.totalAmount || order.productId?.price || 0}
                            </p>
                          </div>
                        </div>

                        {/* Cancel Button */}
                        <button
                          onClick={() => openCancelOrderConfirm(order)}
                          disabled={cancelling === order._id}
                          className="mt-4 w-full py-2 border border-red-200 text-red-600 rounded-lg text-sm font-medium hover:bg-red-50 disabled:opacity-50 flex items-center justify-center gap-1"
                        >
                          {cancelling === order._id ? (
                            <span className="animate-spin material-symbols-outlined text-sm">
                              progress_activity
                            </span>
                          ) : (
                            <span className="material-symbols-outlined text-sm">
                              cancel
                            </span>
                          )}
                          Cancel Reservation
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Past Orders */}
            {pastOrders.length > 0 && (
              <div>
                <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <span className="material-symbols-outlined text-gray-500">
                    history
                  </span>
                  Past Orders ({pastOrders.length})
                </h2>
                <div className="space-y-3">
                  {pastOrders.map((order) => (
                    <div
                      key={order._id}
                      className="bg-white rounded-xl shadow-sm p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="flex -space-x-2">
                            {order.items?.length > 0
                              ? order.items
                                  .slice(0, 3)
                                  .map((item, idx) => (
                                    <img
                                      key={idx}
                                      src={getImageUrl(item.image)}
                                      alt={item.name}
                                      loading="lazy"
                                      decoding="async"
                                      width="40"
                                      height="40"
                                      className="w-10 h-10 rounded-lg object-cover border-2 border-white"
                                    />
                                  ))
                              : order.productId && (
                                  <img
                                    src={getImageUrl(
                                      order.productId?.images?.[0],
                                    )}
                                    alt={order.productId?.name}
                                    loading="lazy"
                                    decoding="async"
                                    width="40"
                                    height="40"
                                    className="w-10 h-10 rounded-lg object-cover"
                                  />
                                )}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">
                              {order.items?.length > 0
                                ? `${order.items.length} item(s)`
                                : order.productId?.name}
                            </p>
                            <p className="text-xs text-gray-500">
                              {new Date(order.createdAt).toLocaleDateString(
                                "en-IN",
                                {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                },
                              )}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(order.status)}`}
                          >
                            {order.status}
                          </span>
                          <p className="font-bold text-gray-900">
                            ₹{order.totalAmount || order.productId?.price || 0}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <SmoothModal
        isOpen={Boolean(confirmCancelOrder)}
        onClose={() => setConfirmCancelOrder(null)}
      >
        <div className="bg-white p-6 rounded-2xl max-w-sm w-full">
          <h3 className="text-xl font-bold text-gray-900 mb-2">
            Cancel Reservation?
          </h3>
          <p className="text-sm text-gray-600 mb-5">
            Are you sure you want to cancel this reservation?
          </p>

          <div className="flex gap-3">
            <button
              onClick={() => setConfirmCancelOrder(null)}
              className="flex-1 py-2.5 border border-gray-200 text-gray-700 rounded-lg font-semibold hover:bg-gray-50"
            >
              No
            </button>
            <button
              onClick={confirmCancelReservation}
              className="flex-1 py-2.5 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700"
            >
              Yes, Cancel
            </button>
          </div>
        </div>
      </SmoothModal>
    </div>
  );
};

export default MyOrders;
