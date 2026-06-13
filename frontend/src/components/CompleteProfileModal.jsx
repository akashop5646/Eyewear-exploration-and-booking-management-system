import { useMemo, useState } from "react";
import axios from "axios";
import SmoothModal from "./SmoothModal";
import { useAuth } from "../context/AuthContext";

const COUNTRY_CODES = ["+91", "+1", "+44", "+61", "+971"];

const CompleteProfileModal = ({ isOpen, onClose, onCompleted }) => {
  const { user } = useAuth();
  const [phoneCountryCode, setPhoneCountryCode] = useState(user?.phoneCountryCode || "+91");
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const canSubmit = useMemo(() => {
    const cleanPhone = phoneNumber.replace(/\D/g, "");
    return cleanPhone.length === 10;
  }, [phoneNumber]);

  const handleClose = () => {
    if (loading) return;
    setError("");
    onClose?.();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanPhone = phoneNumber.replace(/\D/g, "");

    if (!/^\d{10}$/.test(cleanPhone)) {
      setError("Please enter a valid 10-digit phone number.");
      return;
    }

    if (!user?.token) {
      setError("You are not logged in. Please sign in again.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const { data } = await axios.put(
        "/api/auth/complete-profile",
        {
          phoneCountryCode,
          phoneNumber: cleanPhone,
        },
        {
          headers: {
            Authorization: `Bearer ${user.token}`,
          },
        },
      );

      onCompleted?.(data?.user || {});
    } catch (err) {
      setError(err.response?.data?.message || "Failed to complete profile.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SmoothModal isOpen={isOpen} onClose={handleClose}>
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="p-6 border-b border-gray-100">
          <h2 className="text-2xl font-bold text-gray-900">Complete Your Profile</h2>
          <p className="text-sm text-gray-500 mt-1">
            Add your phone number to continue with reservations or appointments.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Phone Number</label>
            <div className="flex gap-2">
              <select
                value={phoneCountryCode}
                onChange={(e) => setPhoneCountryCode(e.target.value)}
                className="w-24 border border-gray-200 rounded-lg px-2 py-2 bg-white focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
              >
                {COUNTRY_CODES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, "").slice(0, 10))}
                className="flex-1 border border-gray-200 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                placeholder="10-digit phone number"
                required
              />
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 border border-gray-200 rounded-lg font-medium text-gray-700 hover:bg-gray-50"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit || loading}
              className="px-5 py-2 bg-primary text-white rounded-lg font-semibold hover:bg-primary/90 disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              {loading ? "Saving..." : "Save & Continue"}
            </button>
          </div>
        </form>
      </div>
    </SmoothModal>
  );
};

export default CompleteProfileModal;
