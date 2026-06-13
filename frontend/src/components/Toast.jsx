import { useCart } from "../context/CartContext";

const Toast = () => {
  const { notification, setNotification } = useCart();

  if (!notification) return null;

  const bgColor =
    notification.type === "success"
      ? "bg-green-500"
      : notification.type === "error"
        ? "bg-red-500"
        : "bg-primary";

  const icon =
    notification.type === "success"
      ? "check_circle"
      : notification.type === "error"
        ? "error"
        : "info";

  return (
    <div className="fixed bottom-6 right-6 z-[100] animate-slide-up">
      <div
        className={`${bgColor} text-white px-6 py-4 rounded-xl shadow-2xl flex items-center gap-3 max-w-sm`}
      >
        <span className="material-symbols-outlined">{icon}</span>
        <p className="font-medium">{notification.message}</p>
        <button
          onClick={() => setNotification(null)}
          className="ml-2 hover:bg-white/20 p-1 rounded-full transition-colors"
        >
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>
    </div>
  );
};

export default Toast;
