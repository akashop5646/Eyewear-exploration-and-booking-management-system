import { useState, useEffect } from "react";
import { useAdmin } from "../../context/AdminContext";
import SmoothModal from "../SmoothModal";

const BrandManagement = ({ isOpen, onClose }) => {
  const { adminApi } = useAdmin();
  const [brands, setBrands] = useState([]);
  const [newBrandName, setNewBrandName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) {
      fetchBrands();
    }
  }, [isOpen]);

  const fetchBrands = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await adminApi.get("/brands");
      setBrands(data);
    } catch (err) {
      setError("Failed to fetch brands");
    } finally {
      setLoading(false);
    }
  };

  const handleEditClick = (brand) => {
    setEditingId(brand._id);
    setEditValue(brand.name || "");
    setError("");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditValue("");
  };

  const saveEdit = async (id) => {
    const trimmedValue = editValue.trim();
    if (!trimmedValue) return;

    try {
      const { data } = await adminApi.put(`/brands/${id}`, { name: trimmedValue });
      setBrands((prev) => prev.map((brand) => (
        brand._id === id ? { ...brand, name: data.name } : brand
      )));
      cancelEdit();
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update brand");
    }
  };

  const handleAddBrand = async (e) => {
    e.preventDefault();
    if (!newBrandName.trim()) return;

    try {
      const { data } = await adminApi.post("/brands", { name: newBrandName });
      setBrands([...brands, data]);
      setNewBrandName("");
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to add brand");
    }
  };

  const handleDeleteBrand = async (id) => {
    if (!window.confirm("Delete this brand?")) return;
    try {
      await adminApi.delete(`/brands/${id}`);
      setBrands(brands.filter((b) => b._id !== id));
    } catch (err) {
      setError("Failed to delete brand");
    }
  };

  return (
    <SmoothModal isOpen={isOpen} onClose={onClose}>
      <div
        className="bg-white rounded-2xl p-6 w-full max-w-md mx-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">Manage Brands</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Add Brand Form */}
        <form onSubmit={handleAddBrand} className="flex gap-2 mb-6">
          <input
            type="text"
            value={newBrandName}
            onChange={(e) => setNewBrandName(e.target.value)}
            placeholder="Enter brand name"
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary outline-none"
          />
          <button
            type="submit"
            disabled={!newBrandName.trim()}
            className="bg-primary text-white px-4 py-2 rounded-lg font-bold hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Add
          </button>
        </form>

        {error && <p className="text-red-500 text-sm mb-4">{error}</p>}

        {/* Brands List */}
        <div className="max-h-60 overflow-y-auto space-y-2">
          {loading ? (
            <p className="text-center text-gray-500">Loading...</p>
          ) : brands.length === 0 ? (
            <p className="text-center text-gray-500">No brands added yet.</p>
          ) : (
            brands.map((brand) => (
              <div
                key={brand._id}
                className="flex items-center justify-between gap-2 p-3 bg-gray-50 rounded-lg border border-gray-100"
              >
                {brand._id !== editingId ? (
                  <>
                    <span className="font-medium text-gray-800 truncate pr-2">{brand.name}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleEditClick(brand)}
                        className="p-1 rounded-full hover:bg-blue-50"
                        aria-label="Edit brand"
                      >
                        <span className="material-symbols-outlined cursor-pointer text-blue-500 hover:text-blue-700">
                          edit
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBrand(brand._id)}
                        className="text-red-500 hover:text-red-700 p-1 rounded-full hover:bg-red-50"
                        aria-label="Delete brand"
                      >
                        <span className="material-symbols-outlined text-lg">
                          delete
                        </span>
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <input
                      type="text"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          saveEdit(brand._id);
                        }
                        if (e.key === "Escape") {
                          e.preventDefault();
                          cancelEdit();
                        }
                      }}
                      autoFocus
                      className="flex-1 min-w-0 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => saveEdit(brand._id)}
                        className="p-1 rounded-full hover:bg-green-50"
                        aria-label="Save brand"
                      >
                        <span className="material-symbols-outlined text-green-500 cursor-pointer">
                          check
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={cancelEdit}
                        className="p-1 rounded-full hover:bg-gray-100"
                        aria-label="Cancel edit"
                      >
                        <span className="material-symbols-outlined text-gray-500 cursor-pointer">
                          close
                        </span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </SmoothModal>
  );
};

export default BrandManagement;
