import { memo, useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { useProfileCompletion } from "../context/ProfileCompletionContext";
import LoginModal from "../components/LoginModal";
import AuthPromptModal from "../components/AuthPromptModal";
import { resolveMediaUrl } from "../utils/mediaUrl";
import LensSelectionModal from "../components/LensSelectionModal";
import { useLensSelection } from "../context/LensSelectionContext";

const ITEMS_PER_PAGE = 12;

const StoreProductCard = memo(function StoreProductCard({
  product,
  inCart,
  isCartFull,
  onToggleCart,
  onReserve,
  getImageUrl,
}) {
  const isAvailable = product.inStock !== false && product.stock !== 0;

  return (
    <div className="group relative flex flex-col bg-white rounded-xl sm:rounded-2xl shadow-sm hover:shadow-lg transition-shadow overflow-hidden">
      <Link
        to={`/product/${product._id}`}
        className="relative aspect-square w-full overflow-hidden bg-gradient-to-br from-gray-50 to-gray-100"
      >
        <img
          className="h-full w-full object-contain object-center p-3 sm:p-6 transition-transform duration-300 group-hover:scale-105"
          src={getImageUrl(product.images?.[0])}
          alt={product.name}
          loading="lazy"
          decoding="async"
          width="400"
          height="400"
        />
        {product.isHighDemand ? (
          <span className="absolute top-2 left-2 flex items-center gap-0.5 px-1.5 py-0.5 bg-red-100 text-red-700 text-[10px] sm:text-xs font-medium rounded-full">
            <span className="material-symbols-outlined text-[12px] sm:text-[14px]">
              trending_up
            </span>
            High Demand
          </span>
        ) : (
          !isAvailable && (
            <span className="absolute top-2 left-2 px-1.5 py-0.5 bg-red-100 text-red-700 text-[10px] sm:text-xs font-medium rounded-full">
              Out of Stock
            </span>
          )
        )}
        {product.isPowerSupported && (
          <span className="absolute top-2 right-2 flex items-center gap-0.5 px-1.5 py-0.5 bg-blue-100 text-blue-700 text-[10px] sm:text-xs font-semibold rounded-full">
            <span className="material-symbols-outlined text-[12px] sm:text-[14px]">
              visibility
            </span>
            <span className="hidden sm:inline">Power</span>
          </span>
        )}
      </Link>
      <div className="flex flex-col flex-1 p-2 sm:p-3">
        <Link to={`/product/${product._id}`}>
          <h3 className="text-xs sm:text-sm font-bold text-gray-900 line-clamp-1 mb-0.5">
            {product.name}
          </h3>
          <p className="text-[10px] sm:text-xs text-gray-500 mb-1">
            {product.brand?.name || product.category}
          </p>
        </Link>
        <div className="flex items-center justify-between mb-2">
          <div className="flex flex-col">
            <div className="flex items-baseline gap-1.5">
              <span className="text-sm sm:text-base font-bold text-primary">
                ₹{product.price.toLocaleString("en-IN")}
              </span>
              {product.discountPercentage > 0 && (
                <span className="text-[10px] sm:text-xs text-gray-400 line-through">
                  ₹{Math.round(product.price / (1 - product.discountPercentage / 100)).toLocaleString("en-IN")}
                </span>
              )}
            </div>
            {product.discountPercentage > 0 && (
              <span className="text-[10px] font-medium text-green-600">
                {product.discountPercentage}% OFF
              </span>
            )}
          </div>
          {product.gender && product.gender !== "Unisex" && (
            <span className="text-[10px] text-gray-400 font-medium">
              {product.gender}
            </span>
          )}
        </div>
        <div className="flex gap-1.5 sm:gap-2 mt-auto">
          <button
            onClick={() => onToggleCart(product)}
            disabled={!isAvailable || (!inCart && isCartFull)}
            className={`flex-1 flex items-center justify-center gap-1 py-1.5 sm:py-2 rounded-lg text-[10px] sm:text-xs font-semibold transition-[background-color,color,transform] duration-200 ${
              inCart
                ? "bg-red-100 text-red-600 hover:bg-red-200"
                : !isAvailable || isCartFull
                  ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                  : "bg-primary/10 text-primary hover:bg-primary/20"
            }`}
          >
            <span className="material-symbols-outlined text-sm sm:text-base flex-shrink-0">
              {inCart
                ? "remove_shopping_cart"
                : isCartFull
                  ? "shopping_cart_off"
                  : "add_shopping_cart"}
            </span>
            <span className="hidden sm:inline truncate text-[10px] sm:text-xs">
              {inCart
                ? "Remove from Cart"
                : isCartFull
                  ? "Cart Full"
                  : "Add to Cart"}
            </span>
            <span className="sm:hidden text-[10px]">
              {inCart ? "Remove" : isCartFull ? "Full" : "Cart"}
            </span>
          </button>
          <button
            onClick={() => onReserve(product)}
            disabled={!isAvailable}
            className={`flex-1 flex items-center justify-center gap-1 py-1.5 sm:py-2 rounded-lg text-[10px] sm:text-xs font-semibold transition-colors ${
              !isAvailable
                ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                : "bg-primary text-white hover:bg-primary/90"
            }`}
          >
            <span className="material-symbols-outlined text-sm sm:text-base flex-shrink-0">
              shopping_cart_checkout
            </span>
            <span className="hidden xs:inline text-[10px] sm:text-xs">
              Reserve
            </span>
          </button>
        </div>
      </div>
    </div>
  );
});

const Store = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const { addToCart, removeFromCart, isInCart, isCartFull } = useCart();
  const { user } = useAuth();
  const { ensureProfileCompleted } = useProfileCompletion();
  const { setLensSelection, setPrescriptionFile } = useLensSelection();

  const [allProducts, setAllProducts] = useState([]);
  const [displayedProducts, setDisplayedProducts] = useState([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const observerRef = useRef(null);
  const triggerRef = useRef(null);
  const loadingMoreRef = useRef(false);

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [authAction, setAuthAction] = useState("cart");
  const [showLensSelectionModal, setShowLensSelectionModal] = useState(false);
  const [lensModalSeed, setLensModalSeed] = useState(0);
  const [pendingReserveProduct, setPendingReserveProduct] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [availableBrands, setAvailableBrands] = useState([]);
  const [sortBy, setSortBy] = useState("recommended");
  const [searchQuery, setSearchQuery] = useState("");

  // Read initial filters from URL params
  const [filters, setFilters] = useState({
    category: searchParams.get("category")
      ? [searchParams.get("category")]
      : [],
    gender: searchParams.get("gender") || "",
    brand: searchParams.get("brand") || "",
  });

  // Sync URL params back to filters on navigation
  useEffect(() => {
    const cat = searchParams.get("category");
    const gender = searchParams.get("gender") || "";
    const brand = searchParams.get("brand") || "";
    setFilters({
      category: cat ? [cat] : [],
      gender,
      brand,
    });
  }, [searchParams.toString()]);

  useEffect(() => {
    loadingMoreRef.current = loadingMore;
  }, [loadingMore]);

  const sortProductsList = useCallback((list, currentSort) => {
    const sorted = [...list];
    switch (currentSort) {
      case "price-low":
        sorted.sort((a, b) => a.price - b.price);
        break;
      case "price-high":
        sorted.sort((a, b) => b.price - a.price);
        break;
      case "newest":
        sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        break;
      default:
        break;
    }
    return sorted;
  }, []);

  // Fetch brands for sidebar
  useEffect(() => {
    axios
      .get("/api/brands")
      .then((res) => setAvailableBrands(res.data))
      .catch(() => {});
  }, []);

  const fetchProducts = useCallback(
    async () => {
      setLoading(true);
      setLoadingMore(false);
      loadingMoreRef.current = false;

      try {
        const params = new URLSearchParams();

        // Category
        const categories = filters.category.filter(
          (c) => c !== "Special Power",
        );
        const isPowerSupported = filters.category.includes("Special Power");
        if (categories.length > 0)
          params.append("category", categories.join(","));
        if (isPowerSupported) params.append("isPowerSupported", "true");

        // Gender
        if (filters.gender) params.append("gender", filters.gender);

        // Brand
        if (filters.brand) params.append("brand", filters.brand);

        // Search
        if (searchQuery.trim()) params.append("search", searchQuery.trim());

        const { data } = await axios.get(`/api/products?${params.toString()}`);

        const list = data.products || data;

        setAllProducts(list);
        setDisplayedProducts(list.slice(0, ITEMS_PER_PAGE));
        setPage(1);
        setTotalCount(data.total || list.length);
      } catch (error) {
        console.error("Error fetching products:", error);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [filters, searchQuery],
  );

  // Refetch on filter/search change
  useEffect(() => {
    fetchProducts();
  }, [filters, searchQuery, fetchProducts]);

  useEffect(() => {
    const sorted = sortProductsList(allProducts, sortBy);
    setDisplayedProducts(sorted.slice(0, ITEMS_PER_PAGE));
    setPage(1);
  }, [allProducts, sortBy, sortProductsList]);

  const loadMoreProducts = useCallback(() => {
    if (loadingMoreRef.current) return;

    const sortedProducts = sortProductsList(allProducts, sortBy);
    if (displayedProducts.length >= sortedProducts.length) return;

    loadingMoreRef.current = true;
    setLoadingMore(true);

    const nextIndex = page * ITEMS_PER_PAGE;

    setTimeout(() => {
      setDisplayedProducts((prev) => ([
        ...prev,
        ...sortedProducts.slice(nextIndex, nextIndex + ITEMS_PER_PAGE),
      ]));
      setPage((prev) => prev + 1);
      setLoadingMore(false);
      loadingMoreRef.current = false;
    }, 120);
  }, [allProducts, displayedProducts.length, page, sortBy, sortProductsList]);

  useEffect(() => {
    if (observerRef.current) {
      observerRef.current.disconnect();
    }

    const hasMoreProducts = displayedProducts.length < allProducts.length;
    if (!hasMoreProducts || !triggerRef.current || loading) return;

    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMoreProducts();
        }
      },
      {
        root: null,
        rootMargin: "220px 0px",
        threshold: 0.1,
      },
    );

    observerRef.current.observe(triggerRef.current);

    return () => {
      if (observerRef.current) observerRef.current.disconnect();
    };
  }, [allProducts.length, displayedProducts.length, loading, loadMoreProducts]);

  const handleCategoryToggle = useCallback((cat) => {
    setFilters((prev) => ({
      ...prev,
      category: prev.category.includes(cat)
        ? prev.category.filter((c) => c !== cat)
        : [...prev.category, cat],
    }));
  }, []);

  const resetAll = useCallback(() => {
    setFilters({ category: [], gender: "", brand: "" });
    setSearchQuery("");
    setSortBy("newest");
    setSearchParams({});
  }, [setSearchParams]);

  const getImageUrl = useCallback((path) => {
    return resolveMediaUrl(path, "https://placehold.co/400x400?text=No+Image");
  }, []);

  const requireAuth = useCallback((action) => {
    setAuthAction(action);
    setShowAuthPrompt(true);
  }, []);

  const handleToggleCart = useCallback((product) => {
    if (!user) {
      requireAuth("cart");
      return;
    }
    if (isInCart(product._id)) removeFromCart(product._id);
    else addToCart(product);
  }, [user, requireAuth, isInCart, removeFromCart, addToCart]);

  const handleReserve = useCallback((product) => {
    if (!user) {
      requireAuth("reserve");
      return;
    }

    const proceed = () => {
      setPendingReserveProduct(product);
      setLensModalSeed((prev) => prev + 1);
      setShowLensSelectionModal(true);
    };

    if (!ensureProfileCompleted(proceed)) return;
    proceed();
  }, [user, requireAuth, ensureProfileCompleted]);

  const handleLensFlowConfirm = useCallback((selectionPayload) => {
    setLensSelection(selectionPayload);
    setPrescriptionFile(selectionPayload.prescriptionFile || null);

    if (pendingReserveProduct && !isInCart(pendingReserveProduct._id)) {
      addToCart(pendingReserveProduct);
    }

    setShowLensSelectionModal(false);
    setPendingReserveProduct(null);
    navigate("/checkout");
  }, [setLensSelection, setPrescriptionFile, pendingReserveProduct, isInCart, addToCart, navigate]);

  const hasActiveFilters =
    filters.category.length > 0 ||
    !!filters.gender ||
    !!filters.brand ||
    !!searchQuery.trim();

  const pageTitle = useMemo(() => {
    if (filters.gender === "Men") return "Men's Eyewear";
    if (filters.gender === "Women") return "Women's Eyewear";
    if (filters.category.length === 1) return filters.category[0];
    if (filters.brand) {
      const b = availableBrands.find((br) => br._id === filters.brand);
      return b ? `${b.name} Collection` : "Brand Collection";
    }
    return "Shop Eyewear";
  }, [filters.gender, filters.category, filters.brand, availableBrands]);

  return (
    <div className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Breadcrumbs & Header */}
      <div className="mb-5 sm:mb-8">
        <div className="hidden sm:flex flex-wrap gap-2 mb-4 text-sm">
          <Link to="/" className="text-primary hover:underline font-medium">
            Home
          </Link>
          <span className="text-gray-400">/</span>
          <Link
            to="/store"
            className="text-primary hover:underline font-medium"
            onClick={resetAll}
          >
            Shop
          </Link>
          {hasActiveFilters && (
            <>
              <span className="text-gray-400">/</span>
              <span className="text-gray-600 font-medium">
                {pageTitle}
              </span>
            </>
          )}
        </div>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl sm:text-4xl md:text-5xl font-bold text-text-dark tracking-tight mb-1 sm:mb-2">
              {pageTitle}
            </h1>
            <p className="text-primary text-sm sm:text-lg font-medium max-w-lg">
              {filters.gender === "Men"
                ? "Frames as unique as you are."
                : filters.gender === "Women"
                  ? "Frames that never go out of style."
                  : "Discover our curated collection of premium frames."}
            </p>
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="lg:hidden flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg shadow-sm font-bold text-sm self-start"
          >
            <span className="material-symbols-outlined text-lg">tune</span>
            {showFilters ? "Hide Filters" : "Filters"}
            {hasActiveFilters && (
              <span className="w-2 h-2 rounded-full bg-primary ml-1" />
            )}
          </button>
        </div>

        {/* Active filter chips */}
        {hasActiveFilters && (
          <div className="flex flex-wrap gap-2 mt-4">
            {filters.gender && (
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-primary/10 text-primary text-xs font-bold rounded-full">
                {filters.gender === "Men" ? "Men's" : "Women's"}
                <button
                  onClick={() => setFilters((p) => ({ ...p, gender: "" }))}
                  className="material-symbols-outlined text-xs"
                >
                  close
                </button>
              </span>
            )}
            {filters.category.map((cat) => (
              <span
                key={cat}
                className="inline-flex items-center gap-1 px-3 py-1 bg-primary/10 text-primary text-xs font-bold rounded-full"
              >
                {cat}
                <button
                  onClick={() => handleCategoryToggle(cat)}
                  className="material-symbols-outlined text-xs"
                >
                  close
                </button>
              </span>
            ))}
            {filters.brand && (
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-primary/10 text-primary text-xs font-bold rounded-full">
                {availableBrands.find((b) => b._id === filters.brand)?.name ||
                  "Brand"}
                <button
                  onClick={() => setFilters((p) => ({ ...p, brand: "" }))}
                  className="material-symbols-outlined text-xs"
                >
                  close
                </button>
              </span>
            )}
            {searchQuery && (
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-primary/10 text-primary text-xs font-bold rounded-full">
                "{searchQuery}"
                <button
                  onClick={() => setSearchQuery("")}
                  className="material-symbols-outlined text-xs"
                >
                  close
                </button>
              </span>
            )}
            <button
              onClick={resetAll}
              className="text-xs text-red-500 font-semibold hover:underline"
            >
              Clear all
            </button>
          </div>
        )}

        {/* Search */}
        <div className="relative mt-3 sm:mt-5 max-w-xl">
          <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xl pointer-events-none">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search frames by name, category, brand..."
            className="w-full pl-11 pr-10 py-3 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary shadow-sm placeholder-gray-400"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-10 relative">
        {/* Sidebar */}
        <aside
          className={`${showFilters ? "block" : "hidden"} lg:block w-full lg:w-60 flex-shrink-0`}
        >
          <div className="lg:sticky lg:top-24 space-y-6 max-h-[calc(100vh-8rem)] overflow-y-auto no-scrollbar pb-10">
            {/* Gender Filter */}
            <details className="group" open>
              <summary className="flex cursor-pointer items-center justify-between py-2 list-none text-text-dark font-bold select-none border-b border-gray-100 pb-3">
                <span>Gender</span>
                <span className="material-symbols-outlined transition-transform group-open:rotate-180 text-gray-400">
                  expand_more
                </span>
              </summary>
              <div className="pt-3 pb-2 flex flex-wrap gap-2">
                {["", "Men", "Women"].map((g) => (
                  <button
                    key={g || "all"}
                    onClick={() => setFilters((p) => ({ ...p, gender: g }))}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                      filters.gender === g
                        ? "bg-primary text-white border-primary"
                        : "bg-white text-gray-600 border-gray-200 hover:border-primary/40"
                    }`}
                  >
                    {g || "All"}
                  </button>
                ))}
              </div>
            </details>

            {/* Category Filter */}
            <details className="group" open>
              <summary className="flex cursor-pointer items-center justify-between py-2 list-none text-text-dark font-bold select-none border-b border-gray-100 pb-3">
                <span>Categories</span>
                <span className="material-symbols-outlined transition-transform group-open:rotate-180 text-gray-400">
                  expand_more
                </span>
              </summary>
              <div className="pt-3 pb-2 space-y-2.5">
                {[
                  "Eyeglasses",
                  "Sunglasses",
                  "Kids Glasses",
                  "Special Power",
                ].map((cat) => (
                  <label
                    key={cat}
                    className="flex items-center gap-3 cursor-pointer group/item"
                  >
                    <input
                      checked={filters.category.includes(cat)}
                      onChange={() => handleCategoryToggle(cat)}
                      className="size-4 rounded border-gray-300 text-primary focus:ring-primary accent-primary"
                      type="checkbox"
                    />
                    <span className="text-sm text-gray-600 group-hover/item:text-primary transition-colors">
                      {cat}
                    </span>
                  </label>
                ))}
              </div>
            </details>

            {/* Brand Filter */}
            {availableBrands.length > 0 && (
              <details className="group" open>
                <summary className="flex cursor-pointer items-center justify-between py-2 list-none text-text-dark font-bold select-none border-b border-gray-100 pb-3">
                  <span>Brands</span>
                  <span className="material-symbols-outlined transition-transform group-open:rotate-180 text-gray-400">
                    expand_more
                  </span>
                </summary>
                <div className="pt-3 pb-2 space-y-2.5">
                  {availableBrands.map((brand) => (
                    <label
                      key={brand._id}
                      className="flex items-center gap-3 cursor-pointer group/item"
                    >
                      <input
                        type="radio"
                        name="brand"
                        checked={filters.brand === brand._id}
                        onChange={() =>
                          setFilters((p) => ({
                            ...p,
                            brand: p.brand === brand._id ? "" : brand._id,
                          }))
                        }
                        className="size-4 border-gray-300 text-primary focus:ring-primary accent-primary"
                      />
                      <span className="text-sm text-gray-600 group-hover/item:text-primary transition-colors">
                        {brand.name}
                      </span>
                    </label>
                  ))}
                </div>
              </details>
            )}
          </div>
        </aside>

        {/* Product Grid */}
        <main className="flex-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
            <p className="text-sm text-gray-500 font-medium">
              Showing{" "}
              <span className="text-text-dark font-bold">
                {displayedProducts.length}
              </span>
              {totalCount > displayedProducts.length && (
                <>
                  {" "}
                  of{" "}
                  <span className="text-text-dark font-bold">{totalCount}</span>
                </>
              )}{" "}
              frames
            </p>
            <div className="flex items-center gap-3">
              <label
                className="text-sm font-medium text-gray-600 whitespace-nowrap"
                htmlFor="sort"
              >
                Sort by:
              </label>
              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="appearance-none bg-white border border-gray-200 text-text-dark text-sm rounded-lg focus:ring-primary focus:border-primary block w-48 p-2.5 pr-8 cursor-pointer font-medium"
                  id="sort"
                >
                  <option value="recommended">Recommended</option>
                  <option value="newest">Newest Arrivals</option>
                  <option value="price-low">Price: Low to High</option>
                  <option value="price-high">Price: High to Low</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-500">
                  <span className="material-symbols-outlined text-sm">
                    expand_more
                  </span>
                </div>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div
                  key={i}
                  className="aspect-[4/5] bg-gray-200 rounded-xl animate-pulse"
                />
              ))}
            </div>
          ) : displayedProducts.length > 0 ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
                {displayedProducts.map((product) => (
                  <StoreProductCard
                    key={product._id}
                    product={product}
                    inCart={isInCart(product._id)}
                    isCartFull={isCartFull}
                    onToggleCart={handleToggleCart}
                    onReserve={handleReserve}
                    getImageUrl={getImageUrl}
                  />
                ))}
              </div>

              {displayedProducts.length < allProducts.length && (
                <div
                  ref={triggerRef}
                  className="mt-10 h-14 flex items-center justify-center"
                  aria-hidden="true"
                >
                  {loadingMore && (
                    <span className="inline-flex items-center gap-2 text-sm text-gray-500">
                      <span className="material-symbols-outlined animate-spin text-lg">
                        progress_activity
                      </span>
                      Loading more frames...
                    </span>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-20 bg-gray-50 rounded-xl">
              <span className="material-symbols-outlined text-5xl text-gray-300 mb-3 block">
                search_off
              </span>
              <h3 className="text-xl font-bold text-gray-400 mb-2">
                {searchQuery
                  ? `No results for "${searchQuery}"`
                  : "Currently no product in stock."}
              </h3>
              <p className="text-gray-400 text-sm mb-4">
                Try adjusting your filters or check back soon
              </p>
              <button
                onClick={resetAll}
                className="mt-2 px-5 py-2 bg-primary text-white rounded-lg text-sm font-semibold hover:bg-primary/90 transition-colors"
              >
                Reset All Filters
              </button>
            </div>
          )}
        </main>
      </div>

      <AuthPromptModal
        isOpen={showAuthPrompt}
        onClose={() => setShowAuthPrompt(false)}
        onLogin={() => setShowLoginModal(true)}
        action={authAction}
      />
      <LoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
      />

      <LensSelectionModal
        key={lensModalSeed}
        isOpen={showLensSelectionModal}
        onClose={() => {
          setShowLensSelectionModal(false);
          setPendingReserveProduct(null);
        }}
        onConfirm={handleLensFlowConfirm}
      />
    </div>
  );
};

export default Store;
