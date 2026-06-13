import { createContext, useState, useContext, useEffect } from "react";

const CartContext = createContext();

export const useCart = () => useContext(CartContext);

// Helper to get initial cart from localStorage
const getInitialCart = () => {
  try {
    const storedCart = localStorage.getItem("luminar_cart");
    if (storedCart) {
      return JSON.parse(storedCart);
    }
  } catch (error) {
    console.error("Error loading cart:", error);
  }
  return [];
};

export const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState(getInitialCart);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [notification, setNotification] = useState(null);

  // Save cart to localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem("luminar_cart", JSON.stringify(cartItems));
    } catch (error) {
      console.error("Error saving cart:", error);
    }
  }, [cartItems]);

  // Auto-hide notification after 3 seconds
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => {
        setNotification(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  // Keep in-memory cart in sync with auth logout actions from anywhere in the app.
  useEffect(() => {
    const handleAuthLogout = () => {
      setCartItems([]);
      setIsCartOpen(false);
    };

    window.addEventListener("auth:logout", handleAuthLogout);
    return () => window.removeEventListener("auth:logout", handleAuthLogout);
  }, []);

  const MAX_CART_ITEMS = 3;

  const addToCart = (product) => {
    // Check cart limit
    if (cartItems.length >= MAX_CART_ITEMS) {
      setNotification({
        type: "warning",
        message: `Cart is full! Maximum ${MAX_CART_ITEMS} items allowed for reservation.`,
      });
      return false;
    }

    // Check if already in cart
    const exists = cartItems.find((item) => item._id === product._id);
    if (exists) {
      setNotification({
        type: "info",
        message: `${product.name} is already in your cart!`,
      });
      return false;
    }

    const newItem = {
      ...product,
      addedAt: new Date().toISOString(),
      reservationId: `RES-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    };

    setCartItems((prev) => [...prev, newItem]);
    setNotification({
      type: "success",
      message: `${product.name} added to cart! (${cartItems.length + 1}/${MAX_CART_ITEMS})`,
    });
    return true;
  };

  const removeFromCart = (productId) => {
    const product = cartItems.find((item) => item._id === productId);
    if (product) {
      setCartItems((prev) => prev.filter((item) => item._id !== productId));
      setNotification({
        type: "info",
        message: `${product.name} reservation cancelled`,
      });
    }
  };

  const clearCart = () => {
    setCartItems([]);
    setNotification({
      type: "info",
      message: "All reservations cleared",
    });
  };

  const isInCart = (productId) => {
    return cartItems.some((item) => item._id === productId);
  };

  const cartCount = cartItems.length;
  const isCartFull = cartItems.length >= MAX_CART_ITEMS;

  return (
    <CartContext.Provider
      value={{
        cartItems,
        cartCount,
        isCartOpen,
        setIsCartOpen,
        addToCart,
        removeFromCart,
        clearCart,
        isInCart,
        notification,
        setNotification,
        MAX_CART_ITEMS,
        isCartFull,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};
