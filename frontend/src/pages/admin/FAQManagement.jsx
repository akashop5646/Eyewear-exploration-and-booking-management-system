import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAdmin } from "../../context/AdminContext";
import AdminLayout from "../../components/admin/AdminLayout";
import SmoothModal from "../../components/SmoothModal";

const EMPTY_FORM = { question: "", answer: "", order: "", isActive: true };

const FAQManagement = () => {
  const navigate = useNavigate();
  const { admin, adminApi } = useAdmin();

  const [faqs, setFaqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    if (!admin) {
      navigate("/admin");
      return;
    }
    fetchFAQs();
  }, [admin, navigate]);

  const fetchFAQs = async () => {
    try {
      setLoading(true);
      const { data } = await adminApi.get("/faqs");
      setFaqs(data);
    } catch (e) {
      console.error("Failed to load FAQs", e);
    } finally {
      setLoading(false);
    }
  };

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEdit = (faq) => {
    setEditing(faq);
    setForm({
      question: faq.question,
      answer: faq.answer,
      order: faq.order ?? "",
      isActive: faq.isActive,
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.question.trim() || !form.answer.trim()) {
      alert("Both question and answer are required.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        order: form.order !== "" ? Number(form.order) : 0,
      };
      if (editing) {
        const { data } = await adminApi.put(`/faqs/${editing._id}`, payload);
        setFaqs((prev) => prev.map((f) => (f._id === editing._id ? data : f)));
      } else {
        const { data } = await adminApi.post("/faqs", payload);
        setFaqs((prev) => [...prev, data]);
      }
      setShowModal(false);
    } catch (e) {
      alert("Failed to save FAQ");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this FAQ? This cannot be undone.")) return;
    setDeletingId(id);
    try {
      await adminApi.delete(`/faqs/${id}`);
      setFaqs((prev) => prev.filter((f) => f._id !== id));
    } catch (e) {
      alert("Failed to delete FAQ");
    } finally {
      setDeletingId(null);
    }
  };

  const toggleActive = async (faq) => {
    try {
      const { data } = await adminApi.put(`/faqs/${faq._id}`, {
        isActive: !faq.isActive,
      });
      setFaqs((prev) => prev.map((f) => (f._id === faq._id ? data : f)));
    } catch (e) {
      alert("Failed to toggle status");
    }
  };

  if (!admin) return null;

  return (
    <AdminLayout>
      <div className="p-4 md:p-8">
        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
              FAQ Management
            </h1>
            <p className="text-gray-500 mt-1 text-sm">
              Manage frequently asked questions shown on the home page
            </p>
          </div>
          <button
            onClick={openAdd}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors text-sm"
          >
            <span className="material-symbols-outlined text-base">add</span>
            Add FAQ
          </button>
        </div>

        {/* FAQ list */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-xl p-5 animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-2/3 mb-3"></div>
                <div className="h-3 bg-gray-100 rounded w-full"></div>
              </div>
            ))}
          </div>
        ) : faqs.length === 0 ? (
          <div className="bg-white rounded-2xl p-16 text-center border border-gray-100">
            <span className="material-symbols-outlined text-6xl text-gray-300 mb-4">
              quiz
            </span>
            <h2 className="text-xl font-bold text-gray-800 mb-2">
              No FAQs Yet
            </h2>
            <p className="text-gray-500 mb-6">
              Add your first FAQ to help visitors understand your store.
            </p>
            <button
              onClick={openAdd}
              className="px-6 py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors"
            >
              Add First FAQ
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {faqs.map((faq, idx) => (
              <div
                key={faq._id}
                className={`bg-white rounded-xl border transition-shadow hover:shadow-sm ${faq.isActive ? "border-gray-100" : "border-gray-200 opacity-60"}`}
              >
                {/* Question row */}
                <div className="flex items-start gap-4 p-4 sm:p-5">
                  <span className="w-7 h-7 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <button
                      className="flex items-center gap-2 w-full text-left"
                      onClick={() =>
                        setExpandedId(expandedId === faq._id ? null : faq._id)
                      }
                    >
                      <p className="font-semibold text-gray-900 text-sm flex-1">
                        {faq.question}
                      </p>
                      <span
                        className={`material-symbols-outlined text-gray-400 text-base flex-shrink-0 transition-transform duration-200
                        ${expandedId === faq._id ? "rotate-180" : ""}`}
                      >
                        expand_more
                      </span>
                    </button>
                    {expandedId === faq._id && (
                      <p className="mt-3 text-sm text-gray-600 leading-relaxed border-t border-gray-50 pt-3">
                        {faq.answer}
                      </p>
                    )}
                  </div>
                </div>

                {/* Actions row */}
                <div className="flex items-center gap-2 px-4 sm:px-5 py-3 border-t border-gray-50 bg-gray-50/50 rounded-b-xl">
                  {/* Active toggle */}
                  <button
                    onClick={() => toggleActive(faq)}
                    className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors
                      ${faq.isActive ? "bg-green-50 text-green-700 hover:bg-green-100" : "bg-gray-100 text-gray-500 hover:bg-gray-200"}`}
                  >
                    <span className="material-symbols-outlined !text-[14px]">
                      {faq.isActive ? "visibility" : "visibility_off"}
                    </span>
                    {faq.isActive ? "Active" : "Hidden"}
                  </button>
                  <div className="ml-auto flex items-center gap-2">
                    <span className="text-xs text-gray-400">
                      Order: {faq.order ?? 0}
                    </span>
                    <button
                      onClick={() => openEdit(faq)}
                      className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      <span className="material-symbols-outlined !text-[14px]">
                        edit
                      </span>
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(faq._id)}
                      disabled={deletingId === faq._id}
                      className="flex items-center gap-1 px-3 py-1.5 border border-red-100 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                    >
                      <span className="material-symbols-outlined !text-[14px]">
                        delete
                      </span>
                      {deletingId === faq._id ? "…" : "Delete"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      <SmoothModal isOpen={showModal} onClose={() => setShowModal(false)}>
        <div
          className="bg-white rounded-2xl w-full max-w-lg shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between p-5 border-b border-gray-100">
            <h2 className="text-lg font-bold text-gray-900">
              {editing ? "Edit FAQ" : "Add New FAQ"}
            </h2>
            <button
              onClick={() => setShowModal(false)}
              className="text-gray-400 hover:text-gray-600"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
          <div className="p-5 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Question <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={form.question}
                onChange={(e) =>
                  setForm((p) => ({ ...p, question: e.target.value }))
                }
                placeholder="e.g. What are your store hours?"
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-primary/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Answer <span className="text-red-400">*</span>
              </label>
              <textarea
                rows={5}
                value={form.answer}
                onChange={(e) =>
                  setForm((p) => ({ ...p, answer: e.target.value }))
                }
                placeholder="Type the answer here…"
                className="w-full px-4 py-2.5 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-primary/40 text-sm resize-none"
              />
            </div>
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Display Order
                </label>
                <input
                  type="number"
                  value={form.order}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, order: e.target.value }))
                  }
                  placeholder="1, 2, 3…"
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-primary/40 text-sm"
                />
              </div>
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl flex-1 mt-5">
                <span className="text-sm font-medium text-gray-700">
                  Active
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({ ...p, isActive: !p.isActive }))
                  }
                  className={`relative w-11 h-6 rounded-full transition-colors ${form.isActive ? "bg-primary" : "bg-gray-300"}`}
                >
                  <span
                    className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${form.isActive ? "translate-x-6" : "translate-x-1"}`}
                  />
                </button>
              </div>
            </div>
          </div>
          <div className="flex gap-3 p-5 border-t border-gray-100">
            <button
              onClick={() => setShowModal(false)}
              className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 py-2.5 bg-primary text-white rounded-xl text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-60"
            >
              {saving ? "Saving…" : editing ? "Save Changes" : "Add FAQ"}
            </button>
          </div>
        </div>
      </SmoothModal>
    </AdminLayout>
  );
};

export default FAQManagement;
