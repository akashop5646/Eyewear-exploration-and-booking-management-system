import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useProfileCompletion } from "../context/ProfileCompletionContext";
import LensSelectionModal from "./LensSelectionModal";
import { useLensSelection } from "../context/LensSelectionContext";

const CartDrawer = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { ensureProfileCompleted } = useProfileCompletion();
  const { setLensSelection, setPrescriptionFile } = useLensSelection();
  const {
    cartItems,
    isCartOpen,
    setIsCartOpen,
    removeFromCart,
    clearCart,
    MAX_CART_ITEMS,
  } = useCart();
  const [showLensSelectionModal, setShowLensSelectionModal] = useState(false);
  const [lensModalSeed, setLensModalSeed] = useState(0);

  if (!isCartOpen) return null;

  const totalPrice = cartItems.reduce((sum, item) => sum + item.price, 0);

  const getImageUrl = (path) => {
    if (!path) return "https://placehold.co/80x80?text=No+Image";
    if (path.startsWith("http")) return path;
    const cleanPath = path.replace(/\\/g, "/");
    return cleanPath.startsWith("/") ? cleanPath : `/${cleanPath}`;
  };

  const handleCheckout = () => {
    const proceedToLensModal = () => {
      setIsCartOpen(false);
      setLensModalSeed((prev) => prev + 1);
      setShowLensSelectionModal(true);
    };

    if (!user) {
      setIsCartOpen(false);
      navigate("/checkout");
      return;
    }

    if (!ensureProfileCompleted(proceedToLensModal)) return;
    proceedToLensModal();
  };

  const handleLensFlowConfirm = (selectionPayload) => {
    setLensSelection(selectionPayload);
    setPrescriptionFile(selectionPayload.prescriptionFile || null);
    setShowLensSelectionModal(false);
    navigate("/checkout");
  };

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/50 z-40"
        onClick={() => setIsCartOpen(false)}
      />

      {/* Drawer */}
      <div className="fixed right-0 top-0 h-full w-full max-w-md bg-white z-50 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">
              shopping_cart
            </span>
            <h2 className="text-xl font-bold text-text-dark">Your Cart</h2>
            <span className="bg-primary text-white text-xs px-2 py-0.5 rounded-full font-medium">
              {cartItems.length}/{MAX_CART_ITEMS}
            </span>
          </div>
          <button
            onClick={() => setIsCartOpen(false)}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-6">
          {cartItems.length === 0 ? (
            <div className="text-center py-12">
              <span className="material-symbols-outlined text-6xl text-gray-300 mb-4">
                shopping_cart
              </span>
              <p className="text-gray-500 mb-2">Your cart is empty</p>
              <Link
                to="/store"
                onClick={() => setIsCartOpen(false)}
                className="text-primary font-medium hover:underline inline-block"
              >
                Browse collection →
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {cartItems.map((item) => (
                <div
                  key={item._id}
                  className="flex gap-4 p-4 bg-gray-50 rounded-xl relative group"
                >
                  {/* Remove Button - Always visible */}
                  <button
                    onClick={() => removeFromCart(item._id)}
                    className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center shadow-md hover:bg-red-600 transition-colors z-10"
                    title="Remove from cart"
                  >
                    <span className="material-symbols-outlined text-sm">
                      close
                    </span>
                  </button>

                  {/* Product Image */}
                  <div className="w-20 h-20 bg-white rounded-lg flex-shrink-0 overflow-hidden border border-gray-100">
                    <img
                      src={getImageUrl(item.images?.[0])}
                      alt={item.name}
                      loading="lazy"
                      decoding="async"
                      width="80"
                      height="80"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* Product Info */}
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-text-dark truncate">
                      {item.name}
                    </h3>
                    <p className="text-sm text-gray-500">{item.category}</p>
                    <p className="text-primary font-bold mt-1">₹{item.price}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {cartItems.length > 0 && (
          <div className="border-t border-gray-200 p-6 space-y-4 bg-gray-50">
            <div className="flex justify-between items-center">
              <span className="text-gray-600 font-medium">Subtotal</span>
              <span className="text-2xl font-bold text-text-dark">
                ₹{totalPrice}
              </span>
            </div>

            <p className="text-xs text-gray-500">
              * Reserve items and pay at store when you collect them.
            </p>

            <button
              onClick={handleCheckout}
              className="block w-full py-3 bg-primary text-white text-center rounded-lg font-bold hover:bg-primary/90 transition-colors shadow-lg shadow-primary/20"
            >
              <span className="flex items-center justify-center gap-2">
                <span className="material-symbols-outlined">
                  shopping_cart_checkout
                </span>
                Proceed to Checkout
              </span>
            </button>

            <button
              onClick={clearCart}
              className="block w-full py-2 text-gray-500 text-center hover:text-red-500 transition-colors text-sm font-medium border border-gray-200 rounded-lg hover:border-red-200 hover:bg-red-50"
            >
              Clear Cart
            </button>
          </div>
        )}
      </div>

      <LensSelectionModal
        key={lensModalSeed}
        isOpen={showLensSelectionModal}
        onClose={() => setShowLensSelectionModal(false)}
        onConfirm={handleLensFlowConfirm}
      />
    </>
  );
};

export default CartDrawer;
