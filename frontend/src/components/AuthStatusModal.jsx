import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import SmoothModal from "./SmoothModal";
import { useAuth } from "../context/AuthContext";

const AUTH_STATUS_KEY = "authStatusNotice";

const STATUS_CONTENT = {
  signin: {
    title: "Signed In Successfully",
    message: "You are now signed in.",
    icon: "login",
    iconClass: "text-green-600",
    iconBg: "bg-green-100",
  },
  signout: {
    title: "Signed Out Successfully",
    message: "You have been signed out safely.",
    icon: "logout",
    iconClass: "text-blue-600",
    iconBg: "bg-blue-100",
  },
};

const AuthStatusModal = () => {
  const { user } = useAuth();
  const location = useLocation();
  const [status, setStatus] = useState("");

  useEffect(() => {
    const savedStatus = sessionStorage.getItem(AUTH_STATUS_KEY);
    if (!savedStatus || !STATUS_CONTENT[savedStatus]) return;

    setStatus(savedStatus);
    sessionStorage.removeItem(AUTH_STATUS_KEY);
  }, [user, location.pathname]);

  const content = useMemo(() => STATUS_CONTENT[status], [status]);

  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(""), 2200);
    return () => clearTimeout(timer);
  }, [status]);

  if (!content) return null;

  return (
    <SmoothModal isOpen={Boolean(status)} onClose={() => setStatus("")}>
      <div className="bg-white p-8 rounded-2xl max-w-md w-full text-center">
        <div
          className={`w-16 h-16 ${content.iconBg} rounded-full flex items-center justify-center mx-auto mb-4`}
        >
          <span
            className={`material-symbols-outlined text-3xl ${content.iconClass}`}
          >
            {content.icon}
          </span>
        </div>

        <h3 className="text-2xl font-bold mb-2">{content.title}</h3>
        <p className="text-gray-600 mb-6">{content.message}</p>

        <button
          onClick={() => setStatus("")}
          className="bg-primary text-white px-8 py-3 rounded-xl font-bold hover:bg-primary/90 transition-colors"
        >
          OK
        </button>
      </div>
    </SmoothModal>
  );
};

export default AuthStatusModal;
