import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getAvatarUrl } from "../utils/avatar";
import axios from "axios";

const MyAccount = () => {
  const navigate = useNavigate();
  const { user, updateUser, logout } = useAuth();
  const [activeTab, setActiveTab] = useState("profile");
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isEditingPrescription, setIsEditingPrescription] = useState(false);
  const [savingPrescription, setSavingPrescription] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || "",
    phoneNumber: user?.phoneNumber || "",
  });
  const [prescriptionMethod, setPrescriptionMethod] = useState(
    user?.prescription?.savedMethod || "Manual Entry",
  );
  const [prescriptionFile, setPrescriptionFile] = useState(null);
  const [powerDetails, setPowerDetails] = useState({
    rightEyeOD: {
      sph: user?.prescription?.powerDetails?.rightEyeOD?.sph || "",
      cyl: user?.prescription?.powerDetails?.rightEyeOD?.cyl || "",
      axis: user?.prescription?.powerDetails?.rightEyeOD?.axis || "",
      add: user?.prescription?.powerDetails?.rightEyeOD?.add || "",
    },
    leftEyeOS: {
      sph: user?.prescription?.powerDetails?.leftEyeOS?.sph || "",
      cyl: user?.prescription?.powerDetails?.leftEyeOS?.cyl || "",
      axis: user?.prescription?.powerDetails?.leftEyeOS?.axis || "",
      add: user?.prescription?.powerDetails?.leftEyeOS?.add || "",
    },
  });

  if (!user) {
    navigate("/");
    return null;
  }

  const handleChange = (e) => {
    const { name, value } = e.target;

    // Phone number validation - only digits, max 10
    if (name === "phoneNumber") {
      const digitsOnly = value.replace(/\D/g, "").slice(0, 10);
      setFormData({ ...formData, phoneNumber: digitsOnly });
      return;
    }

    setFormData({ ...formData, [name]: value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validate phone number if provided
    if (formData.phoneNumber && formData.phoneNumber.length !== 10) {
      alert("Phone number must be exactly 10 digits");
      return;
    }

    setLoading(true);
    try {
      const { data } = await axios.put("/api/auth/profile", {
        userId: user._id,
        ...formData,
      });
      updateUser(data);
      setIsEditing(false);
    } catch (error) {
      alert(
        "Failed to update: " + (error.response?.data?.message || error.message),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSavePrescription = async () => {
    if (prescriptionMethod === "Uploaded File" && !prescriptionFile && !user?.prescription?.prescriptionFile) {
      alert("Please upload a prescription file");
      return;
    }

    setSavingPrescription(true);
    try {
      let uploadedFileUrl = user?.prescription?.prescriptionFile || "";

      if (prescriptionMethod === "Uploaded File" && prescriptionFile) {
        const uploadFormData = new FormData();
        uploadFormData.append("prescriptions", prescriptionFile);

        const uploadRes = await axios.post("/api/upload/prescriptions", uploadFormData, {
          headers: {
            "Content-Type": "multipart/form-data",
            Authorization: `Bearer ${user.token}`,
          },
        });

        uploadedFileUrl = uploadRes?.data?.prescriptions?.[0]?.url || "";
      }

      const prescriptionPayload = {
        savedMethod: prescriptionMethod,
        prescriptionFile: prescriptionMethod === "Uploaded File" ? uploadedFileUrl : "",
        powerDetails:
          prescriptionMethod === "Manual Entry"
            ? powerDetails
            : { rightEyeOD: {}, leftEyeOS: {} },
      };

      const { data } = await axios.put("/api/auth/profile", {
        userId: user._id,
        prescription: prescriptionPayload,
      });

      updateUser(data);
      setPrescriptionFile(null);
      setIsEditingPrescription(false);
      alert("Prescription saved successfully");
    } catch (error) {
      alert(
        "Failed to save prescription: " +
          (error.response?.data?.message || error.message),
      );
    } finally {
      setSavingPrescription(false);
    }
  };

  const handleDeletePrescription = async () => {
    if (!window.confirm("Delete your saved prescription?")) return;

    setSavingPrescription(true);
    try {
      const { data } = await axios.put("/api/auth/profile", {
        userId: user._id,
        prescription: null,
      });

      updateUser(data);
      setPrescriptionMethod("Manual Entry");
      setPrescriptionFile(null);
      setPowerDetails({
        rightEyeOD: { sph: "", cyl: "", axis: "", add: "" },
        leftEyeOS: { sph: "", cyl: "", axis: "", add: "" },
      });
      setIsEditingPrescription(false);
      alert("Prescription deleted successfully");
    } catch (error) {
      alert(
        "Failed to delete prescription: " +
          (error.response?.data?.message || error.message),
      );
    } finally {
      setSavingPrescription(false);
    }
  };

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
          <h1 className="text-3xl font-bold text-gray-900">My Account</h1>
          <p className="text-gray-500">Manage your profile information</p>
        </div>

        <div className="flex border-b border-gray-200 mb-6">
          <button
            className={`py-3 px-6 text-sm font-medium ${
              activeTab === "profile"
                ? "border-b-2 border-primary text-primary"
                : "text-gray-500 hover:text-gray-700"
            }`}
            onClick={() => setActiveTab("profile")}
          >
            My Profile
          </button>
          <button
            className={`py-3 px-6 text-sm font-medium ${
              activeTab === "prescription"
                ? "border-b-2 border-primary text-primary"
                : "text-gray-500 hover:text-gray-700"
            }`}
            onClick={() => setActiveTab("prescription")}
          >
            My Prescription
          </button>
        </div>

        {activeTab === "profile" && (
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          {/* Profile Header */}
          <div className="bg-gradient-to-r from-primary to-primary/80 p-6 text-white">
            <div className="flex items-center gap-4">
              <img
                src={getAvatarUrl(user.email, user.name, 64)}
                alt={user.name}
                loading="lazy"
                decoding="async"
                width="64"
                height="64"
                className="w-16 h-16 rounded-full object-cover border-2 border-white/30"
              />
              <div>
                <h2 className="text-xl font-bold">{user.name}</h2>
                <p className="text-white/80">{user.email}</p>
              </div>
            </div>
          </div>

          {/* Profile Details */}
          <div className="p-6">
            {isEditing ? (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    name="phoneNumber"
                    value={formData.phoneNumber}
                    onChange={handleChange}
                    placeholder="Enter your phone number"
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                  />
                </div>
                <div className="flex gap-3 pt-4">
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 disabled:opacity-50"
                  >
                    {loading ? "Saving..." : "Save Changes"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="flex-1 py-3 border border-gray-200 text-gray-700 rounded-xl font-semibold hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="flex justify-between items-center py-3 border-b border-gray-100">
                  <div>
                    <p className="text-xs text-gray-500">Full Name</p>
                    <p className="font-medium text-gray-900">{user.name}</p>
                  </div>
                </div>
                <div className="flex justify-between items-center py-3 border-b border-gray-100">
                  <div>
                    <p className="text-xs text-gray-500">Email</p>
                    <p className="font-medium text-gray-900">{user.email}</p>
                  </div>
                  <span className="text-xs text-gray-400">
                    Cannot be changed
                  </span>
                </div>
                <div className="flex justify-between items-center py-3 border-b border-gray-100">
                  <div>
                    <p className="text-xs text-gray-500">Phone Number</p>
                    <p className="font-medium text-gray-900">
                      {user.phoneNumber || "Not provided"}
                    </p>
                  </div>
                </div>
                <div className="flex justify-between items-center py-3">
                  <div>
                    <p className="text-xs text-gray-500">Member Since</p>
                    <p className="font-medium text-gray-900">
                      {new Date(user.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setIsEditing(true)}
                  className="w-full py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined">edit</span>
                  Edit Profile
                </button>
              </div>
            )}
          </div>
          </div>
        )}

        {activeTab === "prescription" && (
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden mb-8 p-6">
            <h2 className="text-xl font-bold mb-4">My Prescription</h2>

            {!isEditingPrescription && user?.prescription ? (
              <div className="space-y-4">
                <div className="p-4 bg-gray-50 border border-gray-200 rounded-xl">
                  <p className="font-semibold text-gray-700">Saved Method:</p>
                  <p className="text-gray-600 mb-4">{user.prescription.savedMethod}</p>

                  {user.prescription.savedMethod === "Uploaded File" &&
                    user.prescription.prescriptionFile && (
                      <a
                        href={user.prescription.prescriptionFile}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block text-primary font-medium hover:underline"
                      >
                        View Saved Prescription File
                      </a>
                    )}

                  {user.prescription.savedMethod === "Manual Entry" &&
                    user.prescription.powerDetails && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <p className="font-semibold text-sm mb-2">Right Eye (OD)</p>
                          <p className="text-sm">
                            SPH: {user.prescription.powerDetails.rightEyeOD?.sph || "-"}, CYL: {user.prescription.powerDetails.rightEyeOD?.cyl || "-"}
                          </p>
                          <p className="text-sm">
                            AXIS: {user.prescription.powerDetails.rightEyeOD?.axis || "-"}, ADD: {user.prescription.powerDetails.rightEyeOD?.add || "-"}
                          </p>
                        </div>
                        <div>
                          <p className="font-semibold text-sm mb-2">Left Eye (OS)</p>
                          <p className="text-sm">
                            SPH: {user.prescription.powerDetails.leftEyeOS?.sph || "-"}, CYL: {user.prescription.powerDetails.leftEyeOS?.cyl || "-"}
                          </p>
                          <p className="text-sm">
                            AXIS: {user.prescription.powerDetails.leftEyeOS?.axis || "-"}, ADD: {user.prescription.powerDetails.leftEyeOS?.add || "-"}
                          </p>
                        </div>
                      </div>
                    )}
                </div>

                <div className="flex gap-4">
                  <button
                    onClick={() => setIsEditingPrescription(true)}
                    className="flex-1 py-2 bg-primary text-white rounded-xl font-medium"
                  >
                    Edit / Update
                  </button>
                  <button
                    onClick={handleDeletePrescription}
                    disabled={savingPrescription}
                    className="flex-1 py-2 border border-red-200 text-red-600 rounded-xl font-medium"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Prescription Method
                  </label>
                  <select
                    className="w-full border border-gray-300 rounded-lg p-2.5 text-sm"
                    value={prescriptionMethod}
                    onChange={(e) => setPrescriptionMethod(e.target.value)}
                  >
                    <option value="Manual Entry">Enter power manually</option>
                    <option value="Uploaded File">Upload prescription file</option>
                  </select>
                </div>

                {prescriptionMethod === "Manual Entry" ? (
                  <div className="mb-4 space-y-3 bg-gray-50 p-4 rounded-xl border border-gray-200">
                    <h4 className="text-sm font-semibold text-gray-700">Right Eye (OD)</h4>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <input
                        type="text"
                        placeholder="SPH"
                        className="border p-2 rounded"
                        value={powerDetails.rightEyeOD.sph}
                        onChange={(e) =>
                          setPowerDetails({
                            ...powerDetails,
                            rightEyeOD: { ...powerDetails.rightEyeOD, sph: e.target.value },
                          })
                        }
                      />
                      <input
                        type="text"
                        placeholder="CYL"
                        className="border p-2 rounded"
                        value={powerDetails.rightEyeOD.cyl}
                        onChange={(e) =>
                          setPowerDetails({
                            ...powerDetails,
                            rightEyeOD: { ...powerDetails.rightEyeOD, cyl: e.target.value },
                          })
                        }
                      />
                      <input
                        type="text"
                        placeholder="AXIS"
                        className="border p-2 rounded"
                        value={powerDetails.rightEyeOD.axis}
                        onChange={(e) =>
                          setPowerDetails({
                            ...powerDetails,
                            rightEyeOD: { ...powerDetails.rightEyeOD, axis: e.target.value },
                          })
                        }
                      />
                      <input
                        type="text"
                        placeholder="ADD"
                        className="border p-2 rounded"
                        value={powerDetails.rightEyeOD.add}
                        onChange={(e) =>
                          setPowerDetails({
                            ...powerDetails,
                            rightEyeOD: { ...powerDetails.rightEyeOD, add: e.target.value },
                          })
                        }
                      />
                    </div>

                    <h4 className="text-sm font-semibold text-gray-700 mt-4">Left Eye (OS)</h4>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <input
                        type="text"
                        placeholder="SPH"
                        className="border p-2 rounded"
                        value={powerDetails.leftEyeOS.sph}
                        onChange={(e) =>
                          setPowerDetails({
                            ...powerDetails,
                            leftEyeOS: { ...powerDetails.leftEyeOS, sph: e.target.value },
                          })
                        }
                      />
                      <input
                        type="text"
                        placeholder="CYL"
                        className="border p-2 rounded"
                        value={powerDetails.leftEyeOS.cyl}
                        onChange={(e) =>
                          setPowerDetails({
                            ...powerDetails,
                            leftEyeOS: { ...powerDetails.leftEyeOS, cyl: e.target.value },
                          })
                        }
                      />
                      <input
                        type="text"
                        placeholder="AXIS"
                        className="border p-2 rounded"
                        value={powerDetails.leftEyeOS.axis}
                        onChange={(e) =>
                          setPowerDetails({
                            ...powerDetails,
                            leftEyeOS: { ...powerDetails.leftEyeOS, axis: e.target.value },
                          })
                        }
                      />
                      <input
                        type="text"
                        placeholder="ADD"
                        className="border p-2 rounded"
                        value={powerDetails.leftEyeOS.add}
                        onChange={(e) =>
                          setPowerDetails({
                            ...powerDetails,
                            leftEyeOS: { ...powerDetails.leftEyeOS, add: e.target.value },
                          })
                        }
                      />
                    </div>
                  </div>
                ) : (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Upload Prescription
                    </label>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      className="w-full border p-2 rounded-lg"
                      onChange={(e) => setPrescriptionFile(e.target.files?.[0] || null)}
                    />
                  </div>
                )}

                <div className="flex gap-4">
                  {user?.prescription && (
                    <button
                      onClick={() => setIsEditingPrescription(false)}
                      className="flex-1 py-2 border border-gray-300 text-gray-700 rounded-xl font-medium"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    onClick={handleSavePrescription}
                    disabled={savingPrescription}
                    className="flex-1 py-2 bg-primary text-white rounded-xl font-medium"
                  >
                    {savingPrescription ? "Saving..." : "Save Prescription"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Quick Links */}
        <div className="mt-6 bg-white rounded-2xl shadow-sm overflow-hidden">
          <Link
            to="/my-orders"
            className="flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary">
                shopping_bag
              </span>
              <span className="font-medium text-gray-900">My Orders</span>
            </div>
            <span className="material-symbols-outlined text-gray-400">
              chevron_right
            </span>
          </Link>
          <Link
            to="/book-appointment"
            className="flex items-center justify-between p-4 hover:bg-gray-50 transition-colors border-t border-gray-100"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-blue-600">
                calendar_month
              </span>
              <span className="font-medium text-gray-900">
                Book Appointment
              </span>
            </div>
            <span className="material-symbols-outlined text-gray-400">
              chevron_right
            </span>
          </Link>
        </div>

        {/* Logout Button */}
        <button
          onClick={() => {
            logout();
            navigate("/");
          }}
          className="mt-6 w-full py-3 border border-red-200 text-red-600 rounded-xl font-semibold hover:bg-red-50 flex items-center justify-center gap-2"
        >
          <span className="material-symbols-outlined">logout</span>
          Logout
        </button>
      </div>
    </div>
  );
};

export default MyAccount;
