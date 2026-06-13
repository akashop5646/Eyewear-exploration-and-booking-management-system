import { useState, useEffect } from "react";

/**
 * AuthPromptModal
 * A beautiful pre-login modal that explains why the user needs to sign in.
 *
 * Props:
 *  - isOpen       : boolean
 *  - onClose      : () => void
 *  - onLogin      : () => void — called when the user clicks "Sign In"
 *  - action       : 'cart' | 'reserve' | 'appointment'  (controls the icon + message)
 */
const CONFIG = {
  cart: {
    icon: "shopping_cart",
    iconBg: "bg-teal-50",
    iconColor: "text-teal-600",
    title: "Sign In to Add to Cart",
    subtitle:
      "Create a free account or sign in to start adding spectacles to your cart and reserve them for in-store pickup.",
    bullets: [
      { icon: "inventory_2", text: "Reserve up to 3 items at once" },
      { icon: "store", text: "Pick up in-store, pay then" },
      { icon: "notifications_active", text: "Get order status notifications" },
    ],
    cta: "Sign In to Continue",
    ctaStyle: "bg-teal-600 hover:bg-teal-700 shadow-teal-200",
  },
  reserve: {
    icon: "bookmark_check",
    iconBg: "bg-indigo-50",
    iconColor: "text-indigo-600",
    title: "Sign In to Reserve",
    subtitle:
      "You need to be signed in to reserve spectacles. It's free and takes less than a minute!",
    bullets: [
      { icon: "calendar_month", text: "Pick your preferred pickup date" },
      { icon: "payments", text: "Pay only when you collect in-store" },
      { icon: "lock", text: "Secure & hassle-free reservation" },
    ],
    cta: "Sign In & Reserve",
    ctaStyle: "bg-indigo-600 hover:bg-indigo-700 shadow-indigo-200",
  },
  appointment: {
    icon: "calendar_month",
    iconBg: "bg-emerald-50",
    iconColor: "text-emerald-600",
    title: "Sign In to Book Appointment",
    subtitle:
      "Book a personal eye exam with our certified optometrists. Sign in to get started — it only takes a moment.",
    bullets: [
      { icon: "visibility", text: "Comprehensive eye examination" },
      { icon: "stethoscope", text: "Certified professional optometrists" },
      { icon: "history", text: "Access all your past appointments" },
    ],
    cta: "Sign In & Book",
    ctaStyle: "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200",
  },
};

const AuthPromptModal = ({ isOpen, onClose, onLogin, action = "cart" }) => {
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
      const t = setTimeout(() => setShouldRender(false), 300);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      document.addEventListener("keydown", handleKey);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  if (!shouldRender) return null;

  const cfg = CONFIG[action] || CONFIG.cart;

  return (
    <div
      className={`fixed inset-0 z-[110] flex items-center justify-center p-4 transition-opacity duration-300 ${isAnimating ? "opacity-100" : "opacity-0"}`}
      onClick={onClose}
    >
      {/* Blurred backdrop */}
      <div
        className={`absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity duration-300 ${isAnimating ? "opacity-100" : "opacity-0"}`}
      />

      {/* Card */}
      <div
        className={`relative bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden transition-all duration-300 ${isAnimating ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-6"}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 transition-colors z-10"
        >
          <span className="material-symbols-outlined text-lg">close</span>
        </button>

        {/* Decorative top stripe */}
        <div
          className={`h-1.5 w-full ${cfg.ctaStyle.split(" ")[0].replace("hover:", "").replace("bg-", "bg-")}`}
        />

        {/* Body */}
        <div className="px-7 pt-7 pb-6">
          {/* Icon */}
          <div
            className={`w-16 h-16 ${cfg.iconBg} rounded-2xl flex items-center justify-center mb-5 rotate-3`}
          >
            <span
              className={`material-symbols-outlined text-3xl ${cfg.iconColor}`}
            >
              {cfg.icon}
            </span>
          </div>

          {/* Headline */}
          <h2 className="text-xl font-extrabold text-gray-900 mb-2 leading-tight">
            {cfg.title}
          </h2>
          <p className="text-sm text-gray-500 leading-relaxed mb-6">
            {cfg.subtitle}
          </p>

          {/* Bullet points */}
          <ul className="space-y-2.5 mb-7">
            {cfg.bullets.map((b, i) => (
              <li key={i} className="flex items-center gap-3">
                <div
                  className={`w-7 h-7 ${cfg.iconBg} rounded-lg flex items-center justify-center flex-shrink-0`}
                >
                  <span
                    className={`material-symbols-outlined text-sm ${cfg.iconColor}`}
                  >
                    {b.icon}
                  </span>
                </div>
                <span className="text-sm text-gray-700 font-medium">
                  {b.text}
                </span>
              </li>
            ))}
          </ul>

          {/* CTA */}
          <button
            onClick={() => {
              onClose();
              setTimeout(onLogin, 200);
            }}
            className={`w-full py-3.5 rounded-xl text-white font-bold text-base shadow-lg transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2 ${cfg.ctaStyle}`}
          >
            <span className="material-symbols-outlined text-lg">login</span>
            {cfg.cta}
          </button>

          {/* Subtext */}
          <p className="text-center text-xs text-gray-400 mt-3">
            Free to join · No credit card required
          </p>
        </div>
      </div>
    </div>
  );
};

export default AuthPromptModal;
