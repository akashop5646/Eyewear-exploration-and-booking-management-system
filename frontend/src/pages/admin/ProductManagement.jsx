import { useState, useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import CreatableSelect from "react-select/creatable";
import { useAdmin } from "../../context/AdminContext";
import AdminLayout from "../../components/admin/AdminLayout";
import ImageUpload from "../../components/admin/ImageUpload";
import BrandManagement from "../../components/admin/BrandManagement";
import SmoothModal from "../../components/SmoothModal";
import AdminViewProductModal from "../../components/admin/AdminViewProductModal";
import { resolveMediaUrl } from "../../utils/mediaUrl";

const FRAME_COLOUR_CHOICES = [
  "Black",
  "Silver",
  "Gold",
  "Blue",
  "Red",
  "Transparent",
  "Tortoiseshell",
  "Brown",
  "Gunmetal",
  "Other",
].map((value) => ({ value, label: value }));

const normalizeFrameColourArray = (value) => {
  const asArray = Array.isArray(value) ? value : [value];

  return asArray
    .map((item) => String(item || "").trim())
    .filter(Boolean);
};

const DEFAULT_FORM_DATA = {
  description: "",
  price: "",
  category: "Eyeglasses",
  gender: "Unisex",
  brand: "",
  images: [],
  inStock: true,
  isPowerSupported: true,
  isHighDemand: false,
  discountPercentage: 10,
  frameColour: ["Black"],
  weightGroup: "Average",
  material: "Stainless Steel",
  frameStyle: "Premium",
  condition: "New",
  frameShape: "",
  frameType: "Full Rim",
  countryOfOrigin: "India",
};

const normalizeFormDataForComparison = (data) => ({
  description: String(data.description ?? ""),
  price: String(data.price ?? ""),
  category: String(data.category ?? ""),
  gender: String(data.gender ?? ""),
  brand: String(data.brand ?? ""),
  images: Array.isArray(data.images) ? data.images.map((img) => String(img || "")) : [],
  inStock: Boolean(data.inStock),
  isPowerSupported: Boolean(data.isPowerSupported),
  isHighDemand: Boolean(data.isHighDemand),
  discountPercentage: String(data.discountPercentage ?? ""),
  frameColour: normalizeFrameColourArray(data.frameColour),
  weightGroup: String(data.weightGroup ?? ""),
  material: String(data.material ?? ""),
  frameStyle: String(data.frameStyle ?? ""),
  condition: String(data.condition ?? ""),
  frameShape: String(data.frameShape ?? ""),
  frameType: String(data.frameType ?? ""),
  countryOfOrigin: String(data.countryOfOrigin ?? ""),
});

const getFormDataSnapshot = (data) =>
  JSON.stringify(normalizeFormDataForComparison(data));

const mapProductToFormData = (product) => {
  const coloursFromProduct = normalizeFrameColourArray(product.frameColour);

  return {
    ...DEFAULT_FORM_DATA,
    description: product.description || "",
    price: product.price,
    category: product.category,
    gender: product.gender || "Unisex",
    brand: product.brand?._id || product.brand || "",
    images: product.images || [],
    inStock: product.inStock !== undefined ? product.inStock : product.stock > 0,
    isPowerSupported: product.isPowerSupported !== undefined ? product.isPowerSupported : true,
    isHighDemand: product.isHighDemand || false,
    discountPercentage: product.discountPercentage ?? 10,
    frameColour: coloursFromProduct.length > 0 ? coloursFromProduct : ["Black"],
    weightGroup: product.weightGroup || "Average",
    material: product.material || "Stainless Steel",
    frameStyle: product.frameStyle || "Premium",
    condition: product.condition || "New",
    frameShape: product.frameShape || "",
    frameType: product.frameType || "Full Rim",
    countryOfOrigin: product.countryOfOrigin || "India",
  };
};

const ProductManagement = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { admin, adminApi } = useAdmin();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [autoDescriptionError, setAutoDescriptionError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [initialEditSnapshot, setInitialEditSnapshot] = useState("");
  const [formData, setFormData] = useState({ ...DEFAULT_FORM_DATA });
  const [showBrandModal, setShowBrandModal] = useState(false);
  const [brands, setBrands] = useState([]);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedProductView, setSelectedProductView] = useState(null);

  // Search and filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterBrand, setFilterBrand] = useState("all");
  const [filterStock, setFilterStock] = useState("all");

  const normalizedFrameColours = normalizeFrameColourArray(formData.frameColour);

  const frameColourOptions = useMemo(() => {
    const defaultValueSet = new Set(
      FRAME_COLOUR_CHOICES.map((option) => option.value.toLowerCase()),
    );
    const customOptions = normalizedFrameColours
      .filter((value) => !defaultValueSet.has(value.toLowerCase()))
      .map((value) => ({ value, label: value }));

    return [...FRAME_COLOUR_CHOICES, ...customOptions];
  }, [normalizedFrameColours]);

  const selectedFrameColourOptions = useMemo(
    () => normalizedFrameColours.map((value) => ({ value, label: value })),
    [normalizedFrameColours],
  );

  const hasEditChanges = useMemo(() => {
    if (!editingProduct) return true;
    if (!initialEditSnapshot) return false;
    return getFormDataSnapshot(formData) !== initialEditSnapshot;
  }, [editingProduct, formData, initialEditSnapshot]);

  const frameColourSelectStyles = useMemo(
    () => ({
      control: (base, state) => ({
        ...base,
        minHeight: "44px",
        borderRadius: "0.5rem",
        backgroundColor: state.isFocused ? "#ffffff" : "#ffffff",
        borderColor: state.isFocused ? "#14b8a6" : "#d1d5db",
        boxShadow: state.isFocused
          ? "0 0 0 2px rgba(20, 184, 166, 0.2)"
          : "none",
        transition: "all 0.2s ease",
        "&:hover": {
          borderColor: state.isFocused ? "#14b8a6" : "#9ca3af",
          backgroundColor: "#f9fafb",
        },
      }),
      valueContainer: (base) => ({
        ...base,
        padding: "2px 8px",
      }),
      placeholder: (base) => ({
        ...base,
        color: "#6b7280",
        fontSize: "0.875rem",
      }),
      input: (base) => ({
        ...base,
        color: "#111827",
        fontSize: "0.875rem",
      }),
      multiValue: (base) => ({
        ...base,
        backgroundColor: "rgba(20, 184, 166, 0.12)",
        borderRadius: "9999px",
      }),
      multiValueLabel: (base) => ({
        ...base,
        color: "#0f766e",
        fontSize: "0.75rem",
        fontWeight: 500,
      }),
      multiValueRemove: (base) => ({
        ...base,
        color: "#0f766e",
        ":hover": {
          backgroundColor: "rgba(13, 148, 136, 0.2)",
          color: "#115e59",
        },
      }),
      menu: (base) => ({
        ...base,
        borderRadius: "0.75rem",
        overflow: "hidden",
        zIndex: 220,
      }),
      menuPortal: (base) => ({
        ...base,
        zIndex: 220,
      }),
      option: (base, state) => ({
        ...base,
        fontSize: "0.875rem",
        color: "#111827",
        backgroundColor: state.isSelected
          ? "rgba(20, 184, 166, 0.18)"
          : state.isFocused
            ? "rgba(20, 184, 166, 0.12)"
            : "#ffffff",
      }),
    }),
    [],
  );

  const fieldLabelClass = "mb-1.5 block text-xs sm:text-sm font-medium text-gray-700";
  const fieldControlClass =
    "w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 hover:bg-gray-50/80 focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/20";
  const selectControlClass = `${fieldControlClass} appearance-none pr-10`;
  const sectionCardClass = "rounded-xl border border-gray-200 bg-white p-4 sm:p-5 shadow-sm";
  const SelectChevron = () => (
    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
      <span className="material-symbols-outlined text-[18px]">expand_more</span>
    </span>
  );

  useEffect(() => {
    if (!admin) {
      navigate("/admin");
      return;
    }
    fetchProducts();
  }, [admin, navigate]);

  const fetchProducts = async () => {
    try {
      const { data } = await adminApi.get("/products");
      setProducts(data);
    } catch (error) {
      console.error("Failed to fetch products:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchBrands = async () => {
    try {
      const { data } = await adminApi.get("/brands");
      setBrands(data);
    } catch (error) {
      console.error("Failed to fetch brands:", error);
    }
  };

  useEffect(() => {
    if (showBrandModal === false) {
      // Refresh brands when modal closes in case new ones were added
      fetchBrands();
    }
  }, [showBrandModal]);

  useEffect(() => {
    fetchBrands();
    
    // Check if we need to open the modal from navigation state
    if (location.state?.openAddModal) {
      openModal();
      // Clear the state so it doesn't reopen on refresh
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  // Filtered products based on search and filters
  const filteredProducts = products.filter((product) => {
    // Search filter
    const matchesSearch =
      searchQuery === "" ||
      (product.name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (product.description &&
        product.description.toLowerCase().includes(searchQuery.toLowerCase()));

    // Category filter
    const matchesCategory =
      filterCategory === "all" || product.category === filterCategory;

    // Brand filter
    const productBrandId = product.brand?._id || product.brand;
    const matchesBrand =
      filterBrand === "all" || String(productBrandId) === filterBrand;

    // Availability filter
    const matchesStock =
      filterStock === "all" ||
      (filterStock === "in-stock" && product.inStock !== false) ||
      (filterStock === "out-of-stock" && product.inStock === false);

    return matchesSearch && matchesCategory && matchesBrand && matchesStock;
  });

  const getImageUrl = (path) => {
    return resolveMediaUrl(path);
  };

  const getBrandName = (product) => {
    const productBrandId = product.brand?._id || product.brand;
    const fromList = brands.find((item) => item._id === String(productBrandId));
    if (fromList) return fromList.name;
    if (typeof product.brand === "object" && product.brand?.name) return product.brand.name;
    return "";
  };

  const getProductTitle = (product) => {
    if (product.name) return product.name;
    return [getBrandName(product), product.frameShape, product.category]
      .filter(Boolean)
      .join(" ")
      .trim();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!formData.images || formData.images.length === 0) {
      setFormError("Product Images are required. Please upload at least one image.");
      return;
    }

    setSaving(true);

    try {
      const coloursToSave = normalizeFrameColourArray(formData.frameColour);
      const brandName = brands.find((item) => item._id === formData.brand)?.name;
      const generatedName = [brandName, formData.frameShape, formData.category]
        .filter(Boolean)
        .join(" ")
        .trim();

      const productData = {
        name: generatedName || formData.category,
        description: formData.description,
        price: Number(formData.price),
        category: formData.category,
        gender: formData.gender,
        brand: formData.brand,
        images: formData.images,
        inStock: Boolean(formData.inStock),
        isPowerSupported: Boolean(formData.isPowerSupported),
        isHighDemand: Boolean(formData.isHighDemand),
        discountPercentage: Number(formData.discountPercentage) || 0,
        frameColour: coloursToSave.length > 0 ? coloursToSave : ["Black"],
        weightGroup: formData.weightGroup,
        material: formData.material,
        frameStyle: formData.frameStyle,
        condition: formData.condition,
        frameShape: formData.frameShape,
        frameType: formData.frameType,
        countryOfOrigin: formData.countryOfOrigin,
      };

      if (editingProduct) {
        await adminApi.put(`/products/${editingProduct._id}`, productData);
      } else {
        await adminApi.post("/products", productData);
      }

      fetchProducts();
      closeModal();
    } catch (error) {
      console.error("Failed to save product:", error);
      setFormError(
        error.response?.data?.message ||
          error.message ||
          "Failed to save product",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?"))
      return;
    try {
      await adminApi.delete(`/products/${id}`);
      setProducts(products.filter((p) => p._id !== id));
    } catch (error) {
      console.error("Failed to delete product:", error);
    }
  };

  const openModal = (product = null) => {
    if (product) {
      const mappedFormData = mapProductToFormData(product);
      setEditingProduct(product);
      setFormData(mappedFormData);
      setInitialEditSnapshot(getFormDataSnapshot(mappedFormData));
    } else {
      setEditingProduct(null);
      setFormData({ ...DEFAULT_FORM_DATA });
      setInitialEditSnapshot("");
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingProduct(null);
    setInitialEditSnapshot("");
    setAutoDescriptionError("");
  };

  const openViewModal = (product) => {
    setSelectedProductView(product);
    setIsViewModalOpen(true);
  };

  const closeViewModal = () => {
    setIsViewModalOpen(false);
    setSelectedProductView(null);
  };

  const handleAutoGenerateDescription = () => {
    const selectedBrand = brands.find((item) => item._id === formData.brand);
    const brand = selectedBrand?.name || "";
    const category = (formData.category || "").trim();
    const gender = (formData.gender || "").trim();
    const frameColours = normalizeFrameColourArray(formData.frameColour);

    if (!brand || !category || !gender || !frameColours || frameColours.length === 0) {
      setAutoDescriptionError(
        "Please select the Brand, Category, Gender, and Frame Colour first to auto-generate a description.",
      );
      return;
    }

    const formattedColour =
      frameColours.length === 1
        ? frameColours[0]
        : frameColours.length === 2
          ? `${frameColours[0]} and ${frameColours[1]}`
          : `${frameColours.slice(0, -1).join(", ")}, and ${frameColours[frameColours.length - 1]}`;

    const genderTranslator = {
      Unisex: "both men and women",
      Men: "men",
      Women: "women",
      Kids: "kids",
    };

    const mappedGender = genderTranslator[gender] || "both men and women";

    const templates = [
      `These ${formattedColour} ${category} from ${brand} look very smart. They are very comfortable for ${mappedGender} to wear every day.`,
      `Get a nice clear view with these ${brand} ${category}. The ${formattedColour} frame is strong and fits ${mappedGender} perfectly.`,
      `Looking for new glasses? These ${formattedColour} ${category} by ${brand} are lightweight and great for ${mappedGender}.`,
      `These ${brand} ${category} are simple and look good on any face. The ${formattedColour} color is a classic choice for ${mappedGender}.`,
      `Protect your eyes with these nice ${formattedColour} ${category}. ${brand} made these super easy for ${mappedGender} to use daily.`,
      `Try these ${formattedColour} ${brand} ${category} for a fresh new look. They sit nicely on the nose and are best for ${mappedGender}.`,
      `These ${brand} frames are built tough for daily rough use. The ${formattedColour} ${category} is highly popular among ${mappedGender}.`,
      `You will love the fit of these ${formattedColour} ${brand} ${category}. They give a very neat and clean look to ${mappedGender}.`,
      `Need something simple for work or study? These ${formattedColour} ${category} by ${brand} are exactly what ${mappedGender} need.`,
      `These ${brand} ${category} are very light on the ears. The beautiful ${formattedColour} finish makes it a top pick for ${mappedGender}.`,
      `Step out with confidence wearing these ${formattedColour} ${category}. ${brand} designed this frame nicely for ${mappedGender}.`,
      `A very basic but stylish design from ${brand}. These ${formattedColour} ${category} will easily last a long time for ${mappedGender}.`,
      `If you want good quality, choose these ${brand} ${category}. The ${formattedColour} frame feels very premium for ${mappedGender}.`,
      `These ${formattedColour} ${brand} ${category} fit perfectly without being tight. They are highly recommended for ${mappedGender}.`,
      `Enjoy clear vision and good style with these ${brand} ${category}. The ${formattedColour} body is safe and soft for ${mappedGender}.`,
      `These ${brand} ${category} look very decent for office or college. The ${formattedColour} shade is an all-time favorite for ${mappedGender}.`,
      `A very smart choice for your eyes. These ${formattedColour} ${category} by ${brand} offer great comfort for ${mappedGender}.`,
      `Keep your eyes safe and look sharp. These ${formattedColour} ${brand} ${category} are the best value for ${mappedGender}.`,
      `These ${brand} ${category} are very easy to clean and maintain. The strong ${formattedColour} frame is ideal for ${mappedGender}.`,
      `You can wear these ${formattedColour} ${category} from morning to night. ${brand} has made them extra comfortable for ${mappedGender}.`,
      `Get a fresh and smart look with these ${brand} ${category}. The ${formattedColour} frame is very strong and perfect for ${mappedGender}.`,
      `These ${formattedColour} ${category} are great for everyday use. ${brand} has designed them to fit nicely on ${mappedGender}.`,
      `If you use screens all day, these ${brand} ${category} are a must. The ${formattedColour} design looks very nice on ${mappedGender}.`,
      `Looking for a simple style? These ${formattedColour} ${category} by ${brand} are lightweight and look great on ${mappedGender}.`,
      `These ${brand} ${category} are a top seller in our store. The ${formattedColour} frame gives a very clean look to ${mappedGender}.`,
      `You can easily wear these ${formattedColour} ${category} for long hours. ${brand} made them very soft and flexible for ${mappedGender}.`,
      `Give your face a new style with these ${brand} ${category}. The ${formattedColour} finish is very much in trend for ${mappedGender}.`,
      `These ${formattedColour} ${brand} ${category} are perfect for reading or computer work. They give zero pressure on the nose for ${mappedGender}.`,
      `A very solid frame from ${brand} that will not break easily. These ${formattedColour} ${category} are a safe choice for ${mappedGender}.`,
      `These ${formattedColour} ${category} by ${brand} have a very premium feel. We highly suggest this model for ${mappedGender}.`,
      `Match these ${formattedColour} ${category} with any dress you wear. ${brand} has crafted a beautiful frame for ${mappedGender}.`,
      `Looking for budget-friendly quality? These ${brand} ${category} in ${formattedColour} offer the best value for ${mappedGender}.`,
      `These ${brand} ${category} are both stylish and very useful. The ${formattedColour} shade is highly preferred by ${mappedGender}.`,
      `Protect your vision in style with these ${formattedColour} ${category}. ${brand} guarantees a comfortable fit for ${mappedGender}.`,
      `A very neat and professional design from ${brand}. These ${formattedColour} ${category} are best for office-going ${mappedGender}.`,
      `These ${formattedColour} ${brand} ${category} sit perfectly on the face. They will not slip down and are great for ${mappedGender}.`,
      `Want to look different? Try these beautiful ${formattedColour} ${category}. ${brand} made this special design for ${mappedGender}.`,
      `These ${brand} ${category} are very simple to maintain. The ${formattedColour} frame is tough and ready for daily use by ${mappedGender}.`,
      `Enjoy maximum comfort with these lightweight ${formattedColour} ${category}. ${brand} brings this cool style for ${mappedGender}.`,
      `These ${formattedColour} ${category} by ${brand} are selling very fast. It is a highly demanded frame style for ${mappedGender}.`,
    ];

    const randomIndex = Math.floor(Math.random() * templates.length);
    const generatedDescription = templates[randomIndex];

    setAutoDescriptionError("");
    setFormData((prev) => ({ ...prev, description: generatedDescription }));
  };

  if (!admin) return null;

  return (
    <AdminLayout>
      <div className="p-4 sm:p-6 lg:p-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
              Spectacles
            </h1>
            <p className="text-gray-500 mt-1 text-sm sm:text-base">
              Manage your product catalog
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => setShowBrandModal(true)}
              className="flex items-center gap-2 bg-white border border-gray-300 text-gray-700 px-3 sm:px-4 py-2 rounded-lg font-medium hover:bg-gray-50 transition-colors text-sm"
            >
              <span className="material-symbols-outlined text-lg">
                branding_watermark
              </span>
              <span className="hidden xs:inline">Manage Brands</span>
              <span className="xs:hidden">Brands</span>
            </button>
            <button
              onClick={() => openModal()}
              className="flex items-center gap-2 bg-primary text-white px-3 sm:px-4 py-2 rounded-lg font-medium hover:bg-primary/90 transition-colors text-sm"
            >
              <span className="material-symbols-outlined">add</span>
              <span className="hidden xs:inline">Add Product</span>
              <span className="xs:hidden">Add</span>
            </button>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="mb-6 space-y-4">
          {/* Search Bar */}
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-gray-400">
              search
            </span>
            <input
              type="text"
              placeholder="Search products by name or description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            )}
          </div>

          {/* Filters Row */}
          <div className="flex flex-wrap gap-3">
            {/* Category Filter */}
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none text-sm"
            >
              <option value="all">All Categories</option>
              <option value="Eyeglasses">Eyeglasses</option>
              <option value="Sunglasses">Sunglasses</option>
              <option value="Kids Glasses">Kids Glasses</option>
            </select>

            {/* Brand Filter */}
            <select
              value={filterBrand}
              onChange={(e) => setFilterBrand(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none text-sm"
            >
              <option value="all">All Brands</option>
              {brands.map((brand) => (
                <option key={brand._id} value={brand._id}>
                  {brand.name}
                </option>
              ))}
            </select>

            {/* Availability Filter */}
            <select
              value={filterStock}
              onChange={(e) => setFilterStock(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none text-sm"
            >
              <option value="all">All Availability</option>
              <option value="in-stock">In Stock</option>
              <option value="out-of-stock">Out of Stock</option>
            </select>

            {/* Clear Filters Button */}
            {(searchQuery ||
              filterCategory !== "all" ||
              filterBrand !== "all" ||
              filterStock !== "all") && (
              <button
                onClick={() => {
                  setSearchQuery("");
                  setFilterCategory("all");
                  setFilterBrand("all");
                  setFilterStock("all");
                }}
                className="px-4 py-2 text-primary hover:bg-primary/10 rounded-lg transition-colors text-sm font-medium flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-base">
                  filter_alt_off
                </span>
                Clear All
              </button>
            )}
          </div>

          {/* Results Count */}
          <p className="text-sm text-gray-500">
            Showing{" "}
            <span className="font-semibold text-gray-900">
              {filteredProducts.length}
            </span>{" "}
            of <span className="font-semibold">{products.length}</span> products
          </p>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <span className="animate-spin material-symbols-outlined text-4xl text-primary">
              progress_activity
            </span>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center">
            <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="material-symbols-outlined text-4xl text-gray-400">
                inventory_2
              </span>
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">
              {products.length === 0
                ? "No Products Yet"
                : "No Matching Products"}
            </h3>
            <p className="text-gray-500 mb-6">
              {products.length === 0
                ? "Add your first product to get started"
                : "Try adjusting your search or filters"}
            </p>
            {products.length === 0 && (
              <button
                onClick={() => openModal()}
                className="inline-flex items-center gap-2 bg-primary text-white px-6 py-3 rounded-lg font-medium hover:bg-primary/90"
              >
                <span className="material-symbols-outlined">add</span>
                Add Product
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 md:gap-6">
            {filteredProducts.map((product) => (
              <div
                key={product._id}
                onClick={() => openViewModal(product)}
                className="bg-white rounded-xl sm:rounded-2xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md hover:border-primary/30 transition-all cursor-pointer group"
              >
                <div className="aspect-square bg-gray-100 relative">
                  {product.images?.[0] ? (
                    <img
                      src={getImageUrl(product.images[0])}
                      alt={product.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <span className="material-symbols-outlined text-6xl text-gray-300">
                        image
                      </span>
                    </div>
                  )}
                  <span
                    className={`absolute top-3 right-3 px-2 py-1 text-xs font-medium rounded-full ${
                      product.inStock !== false
                        ? "bg-green-100 text-green-700"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {product.inStock !== false ? "In Stock" : "Out of Stock"}
                  </span>
                  {/* Hover hint */}
                  <div className="absolute inset-0 bg-primary/5 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="material-symbols-outlined text-3xl text-primary/70">visibility</span>
                  </div>
                </div>
                <div className="p-2 sm:p-3 md:p-4">
                  <h3 className="font-bold text-gray-900 mb-0.5 sm:mb-1 text-sm sm:text-base line-clamp-1">
                    {getProductTitle(product) || "Untitled Product"}
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-500 mb-2 sm:mb-3">
                    {getBrandName(product) || product.category}
                  </p>
                  <div className="flex items-center justify-between mb-2 sm:mb-3 md:mb-4">
                    <span className="text-base sm:text-lg md:text-xl font-bold text-primary">
                      ₹{product.price}
                    </span>
                    <span className="text-xs sm:text-sm text-gray-500">
                      {product.inStock !== false ? "Available" : "Unavailable"}
                    </span>
                  </div>
                  <div className="flex gap-1.5 sm:gap-2">
                    <button
                      onClick={(e) => { e.stopPropagation(); openModal(product); }}
                      className="flex-1 flex items-center justify-center gap-0.5 sm:gap-1 bg-gray-100 text-gray-700 py-1.5 sm:py-2 rounded-lg hover:bg-gray-200 text-xs sm:text-sm font-medium transition-colors"
                    >
                      <span className="material-symbols-outlined text-base sm:text-lg">
                        edit
                      </span>
                      <span className="hidden xs:inline">Edit</span>
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(product._id); }}
                      className="flex-1 flex items-center justify-center gap-0.5 sm:gap-1 bg-red-50 text-red-600 py-1.5 sm:py-2 rounded-lg hover:bg-red-100 text-xs sm:text-sm font-medium transition-colors"
                    >
                      <span className="material-symbols-outlined text-base sm:text-lg">
                        delete
                      </span>
                      <span className="hidden xs:inline">Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal */}
      <SmoothModal isOpen={showModal} onClose={closeModal}>
        <div
          className="w-full max-w-4xl max-h-[92vh] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-gray-200 bg-linear-to-r from-primary/10 via-white to-primary/5 px-4 py-4 sm:px-6">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-gray-900">
                {editingProduct ? "Edit Product" : "Add New Product"}
              </h2>
              <p className="text-xs sm:text-sm text-gray-500">
                Manage catalog details in a structured dashboard flow
              </p>
            </div>
            <button
              onClick={closeModal}
              className="rounded-full p-1.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex max-h-[calc(92vh-88px)] flex-col">
            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:space-y-5 sm:p-6">
              <section className={sectionCardClass}>
                <h3 className="text-base sm:text-lg font-semibold text-gray-900">Basic Details</h3>
                <p className="mt-1 text-xs sm:text-sm text-gray-500">Core product identity and visual color selection.</p>
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className={fieldLabelClass}>Brand *</label>
                    <div className="relative">
                      <select
                        value={formData.brand}
                        onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                        required
                        className={selectControlClass}
                      >
                        <option value="">Select Brand</option>
                        {brands.map((brand) => (
                          <option key={brand._id} value={brand._id}>
                            {brand.name}
                          </option>
                        ))}
                      </select>
                      <SelectChevron />
                    </div>
                  </div>

                  <div>
                    <label className={fieldLabelClass}>Category *</label>
                    <div className="relative">
                      <select
                        value={formData.category}
                        onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                        required
                        className={selectControlClass}
                      >
                        <option value="Eyeglasses">Eyeglasses</option>
                        <option value="Sunglasses">Sunglasses</option>
                        <option value="Kids Glasses">Kids Glasses</option>
                      </select>
                      <SelectChevron />
                    </div>
                  </div>

                  <div>
                    <label className={fieldLabelClass}>Gender *</label>
                    <div className="relative">
                      <select
                        value={formData.gender}
                        onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                        required
                        className={selectControlClass}
                      >
                        <option value="Unisex">Unisex</option>
                        <option value="Men">Men</option>
                        <option value="Women">Women</option>
                        <option value="Kids">Kids</option>
                      </select>
                      <SelectChevron />
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className={fieldLabelClass}>Frame Colour</label>
                    <CreatableSelect
                      isMulti
                      options={frameColourOptions}
                      value={selectedFrameColourOptions}
                      closeMenuOnSelect={false}
                      hideSelectedOptions={false}
                      menuPosition="fixed"
                      menuPlacement="auto"
                      onChange={(selectedOptions) =>
                        setFormData({
                          ...formData,
                          frameColour: (selectedOptions || []).map((option) => option.value),
                        })
                      }
                      placeholder="Select or type colours..."
                      styles={frameColourSelectStyles}
                      menuPortalTarget={typeof window !== "undefined" ? document.body : null}
                      noOptionsMessage={() => "Type to add a custom colour"}
                      formatCreateLabel={(inputValue) => `Add "${inputValue}"`}
                    />
                  </div>
                </div>
              </section>

              <section className={sectionCardClass}>
                <h3 className="text-base sm:text-lg font-semibold text-gray-900">Pricing &amp; Availability</h3>
                <p className="mt-1 text-xs sm:text-sm text-gray-500">Set commercial details and stock visibility.</p>
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className={fieldLabelClass}>Price (₹) *</label>
                    <input
                      type="number"
                      value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                      required
                      min="0"
                      className={fieldControlClass}
                      placeholder="2999"
                    />
                  </div>
                  <div>
                    <label className={fieldLabelClass}>Discount Percentage (%) *</label>
                    <input
                      type="number"
                      value={formData.discountPercentage}
                      onChange={(e) => setFormData({ ...formData, discountPercentage: e.target.value })}
                      required
                      min="0"
                      max="100"
                      className={fieldControlClass}
                      placeholder="10"
                    />
                  </div>

                  <div>
                    <label className={fieldLabelClass}>In Stock</label>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, inStock: !formData.inStock })}
                      className="flex w-full items-center justify-between rounded-xl border border-gray-300 bg-white px-3.5 py-3 transition-all hover:bg-gray-50/80 hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20"
                    >
                      <div className="text-left">
                        <p className="text-sm font-medium text-gray-800">Availability</p>
                        <p className="text-xs text-gray-500">Visible when enabled</p>
                      </div>
                      <span
                        className={`relative inline-flex h-7 w-12 items-center rounded-full p-1 transition-colors ${
                          formData.inStock ? "bg-primary" : "bg-gray-300"
                        }`}
                      >
                        <span
                          className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                            formData.inStock ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </span>
                    </button>
                  </div>

                  <div>
                    <label className={fieldLabelClass}>High Demand Product</label>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, isHighDemand: !formData.isHighDemand })}
                      className="flex w-full items-center justify-between rounded-xl border border-gray-300 bg-white px-3.5 py-3 transition-all hover:bg-gray-50/80 hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20"
                    >
                      <span className="text-sm font-medium text-gray-700">
                        {formData.isHighDemand ? "Highlighted in catalog" : "Normal catalog priority"}
                      </span>
                      <span
                        className={`relative inline-flex h-7 w-12 items-center rounded-full p-1 transition-colors ${
                          formData.isHighDemand ? "bg-primary" : "bg-gray-300"
                        }`}
                      >
                        <span
                          className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                            formData.isHighDemand ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </span>
                    </button>
                  </div>
                </div>
              </section>

              <section className={sectionCardClass}>
                <h3 className="text-base sm:text-lg font-semibold text-gray-900">Specifications</h3>
                <p className="mt-1 text-xs sm:text-sm text-gray-500">Technical and style details displayed on product pages.</p>
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className={fieldLabelClass}>Weight Group</label>
                    <div className="relative">
                      <select value={formData.weightGroup} onChange={(e) => setFormData({ ...formData, weightGroup: e.target.value })} className={selectControlClass}>
                        {["Light", "Average", "Heavy"].map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                      </select>
                      <SelectChevron />
                    </div>
                  </div>

                  <div>
                    <label className={fieldLabelClass}>Material</label>
                    <div className="relative">
                      <select value={formData.material} onChange={(e) => setFormData({ ...formData, material: e.target.value })} className={selectControlClass}>
                        {["Stainless Steel", "Plastic", "Titanium", "Acetate", "TR90", "Polycarbonate", "Metal", "Mixed"].map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                      </select>
                      <SelectChevron />
                    </div>
                  </div>

                  <div>
                    <label className={fieldLabelClass}>Frame Shape *</label>
                    <div className="relative">
                      <select value={formData.frameShape} onChange={(e) => setFormData({ ...formData, frameShape: e.target.value })} required className={selectControlClass}>
                        <option value="" disabled>Select Shape</option>
                        {["Rectangle", "Round", "Oval", "Aviator", "Wayfarer", "Geometric", "Cat Eye", "Square", "Hexagon"].map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                      </select>
                      <SelectChevron />
                    </div>
                  </div>

                  <div>
                    <label className={fieldLabelClass}>Frame Style</label>
                    <div className="relative">
                      <select value={formData.frameStyle} onChange={(e) => setFormData({ ...formData, frameStyle: e.target.value })} className={selectControlClass}>
                        {["Premium", "Youth", "Classic", "Vintage", "Sport", "Minimalist", "Professional"].map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                      </select>
                      <SelectChevron />
                    </div>
                  </div>

                  <div>
                    <label className={fieldLabelClass}>Frame Type</label>
                    <div className="relative">
                      <select value={formData.frameType} onChange={(e) => setFormData({ ...formData, frameType: e.target.value })} className={selectControlClass}>
                        {["Full Rim", "Half Rim", "Rimless"].map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                      </select>
                      <SelectChevron />
                    </div>
                  </div>

                  <div>
                    <label className={fieldLabelClass}>Condition</label>
                    <div className="relative">
                      <select value={formData.condition} onChange={(e) => setFormData({ ...formData, condition: e.target.value })} className={selectControlClass}>
                        {["New", "Refurbished", "Display Model"].map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                      </select>
                      <SelectChevron />
                    </div>
                  </div>

                  <div>
                    <label className={fieldLabelClass}>Country of Origin</label>
                    <div className="relative">
                      <select value={formData.countryOfOrigin} onChange={(e) => setFormData({ ...formData, countryOfOrigin: e.target.value })} className={selectControlClass}>
                        {["India", "Italy", "China", "Japan", "USA", "Germany", "France"].map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                      </select>
                      <SelectChevron />
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className={fieldLabelClass}>Supports Power / Prescription *</label>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, isPowerSupported: !formData.isPowerSupported })}
                      className="flex w-full items-center justify-between rounded-xl border border-gray-300 bg-white px-3.5 py-3 transition-all hover:bg-gray-50/80 hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20"
                    >
                      <span className="text-sm font-medium text-gray-700">
                        {formData.isPowerSupported ? "Prescription supported" : "No prescription support"}
                      </span>
                      <span
                        className={`relative inline-flex h-7 w-12 items-center rounded-full p-1 transition-colors ${
                          formData.isPowerSupported ? "bg-primary" : "bg-gray-300"
                        }`}
                      >
                        <span
                          className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                            formData.isPowerSupported ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </span>
                    </button>
                  </div>
                </div>
              </section>

              <section className={sectionCardClass}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base sm:text-lg font-semibold text-gray-900">Product Description</h3>
                    <p className="text-xs sm:text-sm text-gray-500">Craft a compelling description manually or generate one instantly.</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAutoGenerateDescription}
                    className="inline-flex items-center gap-1 rounded-full border border-primary/35 bg-linear-to-r from-primary/15 via-primary/5 to-primary/15 px-4 py-2 text-xs sm:text-sm font-semibold text-primary shadow-sm transition-all duration-200 hover:scale-[1.03] hover:from-primary/20 hover:to-primary/20"
                  >
                    ✨ Auto-Generate Description
                  </button>
                </div>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  required
                  rows={4}
                  className={`${fieldControlClass} min-h-28 resize-y`}
                  placeholder="Product description..."
                />
                {autoDescriptionError && (
                  <p className="mt-2 text-xs sm:text-sm text-red-600">{autoDescriptionError}</p>
                )}
              </section>

              <section className={sectionCardClass}>
                <h3 className="text-base sm:text-lg font-semibold text-gray-900">Media</h3>
                <p className="mt-1 text-xs sm:text-sm text-gray-500">Upload high quality product images for better conversions.</p>
                <div className="mt-3">
                  <label className={fieldLabelClass}>Product Images *</label>
                  <ImageUpload
                    images={formData.images}
                    onImagesChange={(images) => setFormData({ ...formData, images })}
                    maxImages={5}
                  />
                </div>
              </section>

              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
                  {formError}
                </div>
              )}
            </div>

            <div className="sticky bottom-0 border-t border-gray-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="submit"
                  disabled={saving || (editingProduct && !hasEditChanges)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-2.5 font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <span className="animate-spin material-symbols-outlined text-lg">progress_activity</span>
                      Saving...
                    </>
                  ) : editingProduct ? (
                    "Update Product"
                  ) : (
                    "Add Product"
                  )}
                </button>
                <button
                  type="button"
                  onClick={closeModal}
                  className="w-full rounded-lg border border-gray-300 py-2.5 font-medium text-gray-700 transition-colors hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </form>
        </div>
      </SmoothModal>

      {/* Brand Management Modal */}
      <BrandManagement
        isOpen={showBrandModal}
        onClose={() => setShowBrandModal(false)}
      />

      {/* Live View Modal */}
      {isViewModalOpen && selectedProductView && (
        <AdminViewProductModal
          product={selectedProductView}
          brandName={getBrandName(selectedProductView)}
          onClose={closeViewModal}
        />
      )}
    </AdminLayout>
  );
};

export default ProductManagement;
