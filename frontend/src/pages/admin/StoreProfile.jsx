import { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAdmin } from "../../context/AdminContext";
import AdminLayout from "../../components/admin/AdminLayout";
import { resolveMediaUrl } from "../../utils/mediaUrl";

const DEFAULT_SERVICES = [
  "Prescription Eyeglasses",
  "Sunglasses",
  "Contact Lenses",
  "Eye Examination",
  "Children's Eyewear",
  "Frame Adjustments & Repairs",
];

const MAX_GALLERY_IMAGES = 10;

const StoreProfile = () => {
  const navigate = useNavigate();
  const { admin, adminApi } = useAdmin();
  const ownerImgRef = useRef(null);
  const storeImgRef = useRef(null);
  const galleryInputRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [form, setForm] = useState({
    ownerName: "",
    establishmentYear: "",
    ownerContact: "",
    ownerEmail: "",
    punchline: "",
    description: "",
    location: "",
    services: [],
    ownerImage: null, // current path from DB
    storeImage: null,
    galleryImages: [],
  });

  const [ownerImgFile, setOwnerImgFile] = useState(null);
  const [ownerImgPreview, setOwnerImgPreview] = useState(null);
  const [storeImgFile, setStoreImgFile] = useState(null);
  const [storeImgPreview, setStoreImgPreview] = useState(null);
  const [newGalleryImages, setNewGalleryImages] = useState([]);
  const [newService, setNewService] = useState("");
  const [initialFormSnapshot, setInitialFormSnapshot] = useState("");
  const [initialOwnerImagePreview, setInitialOwnerImagePreview] = useState(null);
  const [initialStoreImagePreview, setInitialStoreImagePreview] = useState(null);

  const buildFormSnapshot = (data) =>
    JSON.stringify({
      ownerName: data?.ownerName || "",
      establishmentYear: data?.establishmentYear || "",
      ownerContact: data?.ownerContact || "",
      ownerEmail: data?.ownerEmail || "",
      punchline: data?.punchline || "",
      description: data?.description || "",
      location: data?.location || "",
      services: Array.isArray(data?.services) ? data.services : [],
      ownerImage: data?.ownerImage || null,
      storeImage: data?.storeImage || null,
      galleryImages: Array.isArray(data?.galleryImages) ? data.galleryImages : [],
    });

  useEffect(() => {
    if (!admin) {
      navigate("/admin");
      return;
    }
    const fetch = async () => {
      try {
        const { data } = await adminApi.get("/store-info");
        const normalizedData = {
          ...data,
          services: Array.isArray(data?.services) ? data.services : [],
          galleryImages: Array.isArray(data?.galleryImages)
            ? data.galleryImages
            : [],
        };
        setForm(normalizedData);
        const nextOwnerPreview = data.ownerImage
          ? resolveMediaUrl(data.ownerImage)
          : null;
        const nextStorePreview = data.storeImage
          ? resolveMediaUrl(data.storeImage)
          : null;
        setOwnerImgPreview(nextOwnerPreview);
        setStoreImgPreview(nextStorePreview);
        setNewGalleryImages([]);
        setInitialOwnerImagePreview(nextOwnerPreview);
        setInitialStoreImagePreview(nextStorePreview);
        setInitialFormSnapshot(buildFormSnapshot(normalizedData));
      } catch (e) {
        console.error("Failed to load store info", e);
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [admin, navigate]);

  const handleChange = (field, value) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const pickFile = (file, type) => {
    if (!file) return;
    const preview = URL.createObjectURL(file);
    if (type === "owner") {
      if (ownerImgPreview?.startsWith("blob:")) URL.revokeObjectURL(ownerImgPreview);
      setOwnerImgFile(file);
      setOwnerImgPreview(preview);
    } else {
      if (storeImgPreview?.startsWith("blob:")) URL.revokeObjectURL(storeImgPreview);
      setStoreImgFile(file);
      setStoreImgPreview(preview);
    }
  };

  const pickGalleryFiles = (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    const existingCount = (form.galleryImages || []).length;
    const remainingSlots =
      MAX_GALLERY_IMAGES - existingCount - newGalleryImages.length;
    if (remainingSlots <= 0) {
      if (galleryInputRef.current) galleryInputRef.current.value = "";
      return;
    }

    const filesToAdd = files.slice(0, remainingSlots);
    const entries = filesToAdd.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${file.name}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));

    setNewGalleryImages((prev) => [...prev, ...entries]);
    if (galleryInputRef.current) galleryInputRef.current.value = "";
  };

  const removeExistingGalleryImage = (urlToRemove) => {
    setForm((prev) => ({
      ...prev,
      galleryImages: (prev.galleryImages || []).filter((url) => url !== urlToRemove),
    }));
  };

  const removeNewGalleryImage = (imageId) => {
    setNewGalleryImages((prev) => {
      const target = prev.find((item) => item.id === imageId);
      if (target?.previewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.id !== imageId);
    });
  };

  const addService = () => {
    const s = newService.trim();
    if (!s || form.services.includes(s)) return;
    setForm((prev) => ({ ...prev, services: [...prev.services, s] }));
    setNewService("");
  };

  const removeService = (s) =>
    setForm((prev) => ({
      ...prev,
      services: prev.services.filter((x) => x !== s),
    }));

  const currentFormSnapshot = useMemo(() => buildFormSnapshot(form), [form]);
  const hasImageChanges =
    Boolean(ownerImgFile || storeImgFile) ||
    newGalleryImages.length > 0 ||
    ownerImgPreview !== initialOwnerImagePreview ||
    storeImgPreview !== initialStoreImagePreview;
  const isDirty =
    !loading &&
    (currentFormSnapshot !== initialFormSnapshot || hasImageChanges);

  const handleSave = async () => {
    if (!isDirty) return;
    setSaving(true);
    setSaved(false);
    try {
      const fd = new FormData();
      const textFields = [
        "ownerName",
        "establishmentYear",
        "ownerContact",
        "ownerEmail",
        "punchline",
        "description",
        "location",
      ];
      textFields.forEach((f) => fd.append(f, form[f] ?? ""));
      fd.append("services", JSON.stringify(form.services));
      fd.append("galleryImages", JSON.stringify(form.galleryImages || []));
      if (ownerImgFile) fd.append("ownerImage", ownerImgFile);
      if (storeImgFile) fd.append("storeImage", storeImgFile);
      newGalleryImages.forEach((img) => fd.append("galleryImages", img.file));

      const { data } = await adminApi.put("/store-info", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const normalizedData = {
        ...data,
        services: Array.isArray(data?.services) ? data.services : [],
        galleryImages: Array.isArray(data?.galleryImages)
          ? data.galleryImages
          : [],
      };
      setForm(normalizedData);
      const nextOwnerPreview = data.ownerImage
        ? resolveMediaUrl(data.ownerImage)
        : null;
      const nextStorePreview = data.storeImage
        ? resolveMediaUrl(data.storeImage)
        : null;
      setOwnerImgPreview(nextOwnerPreview);
      setStoreImgPreview(nextStorePreview);
      setInitialOwnerImagePreview(nextOwnerPreview);
      setInitialStoreImagePreview(nextStorePreview);
      setInitialFormSnapshot(buildFormSnapshot(normalizedData));
      setOwnerImgFile(null);
      setStoreImgFile(null);
      newGalleryImages.forEach((img) => {
        if (img.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(img.previewUrl);
      });
      setNewGalleryImages([]);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      alert("Failed to save store info");
    } finally {
      setSaving(false);
    }
  };

  const getImageUrl = (p) => resolveMediaUrl(p);

  if (!admin) return null;

  return (
    <AdminLayout>
      <div className="p-4 md:p-8 max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
              Store Profile
            </h1>
            <p className="text-gray-500 mt-1 text-sm">
              Manage the About Us section displayed on your home page
            </p>
          </div>
          <button
            onClick={handleSave}
            disabled={saving || !isDirty}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all
              ${saved && !isDirty ? "bg-green-600 text-white" : "bg-primary text-white hover:bg-primary/90"} disabled:opacity-60 disabled:cursor-not-allowed`}
          >
            <span className="material-symbols-outlined text-base">
              {saved && !isDirty ? "check_circle" : "save"}
            </span>
            {saving ? "Saving…" : saved && !isDirty ? "Saved!" : "Save Changes"}
          </button>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-xl p-6 animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-1/3 mb-4"></div>
                <div className="h-10 bg-gray-100 rounded"></div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-6">
            {/* ── Images ─────────────────────────────────────────────────── */}
            <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
              <h2 className="font-bold text-gray-900 mb-5 flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">
                  image
                </span>
                Images
              </h2>
              <div className="grid sm:grid-cols-2 gap-8">
                {/* Owner Image */}
                <div>
                  <p className="text-sm font-semibold text-gray-700 mb-3">
                    Owner Photo{" "}
                    <span className="text-gray-400 font-normal">
                      (displayed in circle)
                    </span>
                  </p>
                  <div className="flex items-center gap-5">
                    <div className="w-24 h-24 rounded-full overflow-hidden bg-gray-100 border-2 border-dashed border-gray-300 flex items-center justify-center flex-shrink-0">
                      {ownerImgPreview ? (
                        <img
                          src={ownerImgPreview}
                          alt="owner"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="material-symbols-outlined text-gray-300 text-4xl">
                          person
                        </span>
                      )}
                    </div>
                    <div>
                      <label
                        htmlFor="owner-img"
                        className="cursor-pointer flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors w-fit"
                      >
                        <span className="material-symbols-outlined text-base">
                          upload
                        </span>
                        {ownerImgPreview ? "Change" : "Upload"}
                      </label>
                      <input
                        id="owner-img"
                        ref={ownerImgRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => pickFile(e.target.files[0], "owner")}
                      />
                      <p className="text-xs text-gray-400 mt-1.5">
                        JPG, PNG, WebP · Max 8 MB
                      </p>
                      {ownerImgPreview && (
                        <button
                          type="button"
                          className="text-xs text-red-500 hover:underline mt-1"
                          onClick={() => {
                            setOwnerImgFile(null);
                            setOwnerImgPreview(null);
                          }}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Store Image */}
                <div>
                  <p className="text-sm font-semibold text-gray-700 mb-3">
                    Store Photo{" "}
                    <span className="text-gray-400 font-normal">
                      (square, shown on right)
                    </span>
                  </p>
                  <div className="flex items-start gap-5">
                    <div className="w-24 h-24 rounded-xl overflow-hidden bg-gray-100 border-2 border-dashed border-gray-300 flex items-center justify-center flex-shrink-0">
                      {storeImgPreview ? (
                        <img
                          src={storeImgPreview}
                          alt="store"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="material-symbols-outlined text-gray-300 text-4xl">
                          store
                        </span>
                      )}
                    </div>
                    <div>
                      <label
                        htmlFor="store-img"
                        className="cursor-pointer flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors w-fit"
                      >
                        <span className="material-symbols-outlined text-base">
                          upload
                        </span>
                        {storeImgPreview ? "Change" : "Upload"}
                      </label>
                      <input
                        id="store-img"
                        ref={storeImgRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => pickFile(e.target.files[0], "store")}
                      />
                      <p className="text-xs text-gray-400 mt-1.5">
                        JPG, PNG, WebP · Max 8 MB
                      </p>
                      {storeImgPreview && (
                        <button
                          type="button"
                          className="text-xs text-red-500 hover:underline mt-1"
                          onClick={() => {
                            setStoreImgFile(null);
                            setStoreImgPreview(null);
                          }}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Gallery Images */}
              <div className="mt-8 pt-6 border-t border-gray-100">
                <p className="text-sm font-semibold text-gray-700 mb-3">
                  Gallery Images{" "}
                  <span className="text-gray-400 font-normal">
                    (up to {MAX_GALLERY_IMAGES})
                  </span>
                </p>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                  <label
                    htmlFor="gallery-images"
                    className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors w-fit"
                  >
                    <span className="material-symbols-outlined text-base">
                      upload
                    </span>
                    Upload Gallery Images
                  </label>
                  <input
                    id="gallery-images"
                    ref={galleryInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => pickGalleryFiles(e.target.files)}
                  />
                  <p className="text-xs text-gray-400">
                    JPG, PNG, WebP · Max 8 MB each · {Math.min(
                      MAX_GALLERY_IMAGES,
                      (form.galleryImages || []).length + newGalleryImages.length
                    )}
                    /{MAX_GALLERY_IMAGES} selected
                  </p>
                </div>

                {(form.galleryImages || []).length + newGalleryImages.length > 0 ? (
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    {(form.galleryImages || []).map((imgUrl, idx) => (
                      <div
                        key={`${imgUrl}-${idx}`}
                        className="relative aspect-square rounded-xl overflow-hidden border border-gray-200 bg-gray-50 group"
                      >
                        <img
                          src={getImageUrl(imgUrl)}
                          alt={`gallery-${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removeExistingGalleryImage(imgUrl)}
                          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-red-600/90 text-white flex items-center justify-center opacity-100 hover:bg-red-700 transition-colors"
                          title="Remove image"
                        >
                          <span className="material-symbols-outlined !text-[16px]">
                            delete
                          </span>
                        </button>
                      </div>
                    ))}

                    {newGalleryImages.map((img) => (
                      <div
                        key={img.id}
                        className="relative aspect-square rounded-xl overflow-hidden border border-primary/30 bg-gray-50 group"
                      >
                        <img
                          src={img.previewUrl}
                          alt="new gallery"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute left-2 top-2 text-[10px] font-bold uppercase tracking-wide bg-primary text-white px-2 py-0.5 rounded-full">
                          New
                        </span>
                        <button
                          type="button"
                          onClick={() => removeNewGalleryImage(img.id)}
                          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-red-600/90 text-white flex items-center justify-center opacity-100 hover:bg-red-700 transition-colors"
                          title="Remove image"
                        >
                          <span className="material-symbols-outlined !text-[16px]">
                            delete
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-gray-400 italic">
                    No gallery images uploaded yet.
                  </p>
                )}
              </div>
            </div>

            {/* ── Owner Details ────────────────────────────────────────────── */}
            <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
              <h2 className="font-bold text-gray-900 mb-5 flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">
                  person
                </span>
                Owner Details
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={form.ownerName || ""}
                    onChange={(e) => handleChange("ownerName", e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-primary/40 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Establishment Year
                  </label>
                  <input
                    type="number"
                    value={form.establishmentYear || ""}
                    onChange={(e) =>
                      handleChange("establishmentYear", e.target.value)
                    }
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-primary/40 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Contact Number
                  </label>
                  <input
                    type="tel"
                    value={form.ownerContact || ""}
                    onChange={(e) =>
                      handleChange("ownerContact", e.target.value)
                    }
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-primary/40 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={form.ownerEmail || ""}
                    onChange={(e) => handleChange("ownerEmail", e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-primary/40 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* ── Store Details ─────────────────────────────────────────────── */}
            <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
              <h2 className="font-bold text-gray-900 mb-5 flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">
                  store
                </span>
                Store Details
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Punchline / Tagline
                  </label>
                  <input
                    type="text"
                    value={form.punchline || ""}
                    onChange={(e) => handleChange("punchline", e.target.value)}
                    placeholder="e.g. Seeing the world clearly — one pair at a time."
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-primary/40 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    About / Description
                  </label>
                  <textarea
                    rows={5}
                    value={form.description || ""}
                    onChange={(e) =>
                      handleChange("description", e.target.value)
                    }
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-primary/40 text-sm resize-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Store Location / Address
                  </label>
                  <input
                    type="text"
                    value={form.location || ""}
                    onChange={(e) => handleChange("location", e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-primary/40 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* ── Services ─────────────────────────────────────────────────── */}
            <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
              <h2 className="font-bold text-gray-900 mb-5 flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">
                  checklist
                </span>
                Services Offered
              </h2>
              <div className="flex flex-wrap gap-2 mb-4">
                {(form.services || []).map((s) => (
                  <span
                    key={s}
                    className="flex items-center gap-1.5 bg-primary/10 text-primary px-3 py-1.5 rounded-full text-sm font-medium"
                  >
                    {s}
                    <button
                      type="button"
                      onClick={() => removeService(s)}
                      className="hover:text-red-500 transition-colors"
                    >
                      <span className="material-symbols-outlined !text-[14px]">
                        close
                      </span>
                    </button>
                  </span>
                ))}
                {(form.services || []).length === 0 && (
                  <p className="text-gray-400 text-sm italic">
                    No services added yet.
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newService}
                  onChange={(e) => setNewService(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addService()}
                  placeholder="Add a service…"
                  className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-primary/40 text-sm"
                />
                <button
                  type="button"
                  onClick={addService}
                  className="px-4 py-2.5 bg-primary text-white rounded-xl text-sm font-medium hover:bg-primary/90 transition-colors"
                >
                  Add
                </button>
              </div>
              <p className="text-xs text-gray-400 mt-2">
                Press Enter or click Add. Click × on a chip to remove it.
              </p>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default StoreProfile;
