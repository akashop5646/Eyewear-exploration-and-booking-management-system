import { useState, useEffect, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { useProfileCompletion } from "../context/ProfileCompletionContext";
import LoginModal from "../components/LoginModal";
import AuthPromptModal from "../components/AuthPromptModal";
import { resolveMediaUrl } from "../utils/mediaUrl";
import LensSelectionModal from "../components/LensSelectionModal";
import { useLensSelection } from "../context/LensSelectionContext";
import SmoothModal from "../components/SmoothModal";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";

const ProductDetails = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const { ensureProfileCompleted } = useProfileCompletion();
  const { addToCart, removeFromCart, isInCart, isCartFull } = useCart();
  const { setLensSelection, setPrescriptionFile } = useLensSelection();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState(0);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [authAction, setAuthAction] = useState("cart");
  const [showMoreSpecs, setShowMoreSpecs] = useState(false);
  const [showLensSelectionModal, setShowLensSelectionModal] = useState(false);
  const [lensModalSeed, setLensModalSeed] = useState(0);
  const [showImageViewer, setShowImageViewer] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const touchStartXRef = useRef(null);

  useEffect(() => {
    if (!showImageViewer) return undefined;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [showImageViewer]);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const { data } = await axios.get(`/api/products/${id}`);
        setProduct(data);
      } catch (error) {
        console.error("Error fetching product:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
    setSelectedImage(0); // Reset selected image when product changes
    // Scroll to top of page when product changes
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [id]);

  // Fetch related products separately
  useEffect(() => {
    const fetchRelated = async () => {
      try {
        const { data } = await axios.get(`/api/products/${id}/related`);
        setRelatedProducts(data);
      } catch (error) {
        console.error("Error fetching related products:", error);
        setRelatedProducts([]);
      }
    };
    if (id) fetchRelated();
  }, [id]);

  const getImageUrl = (path) => {
    return resolveMediaUrl(path, "https://placehold.co/400x400?text=No+Image");
  };

  const requireAuth = (action) => {
    setAuthAction(action);
    setShowAuthPrompt(true);
  };

  const handleToggleCart = () => {
    if (!user) {
      requireAuth("cart");
      return;
    }
    if (isInCart(product._id)) removeFromCart(product._id);
    else addToCart(product);
  };

  const handleReserve = (e) => {
    e.preventDefault();
    if (!user) {
      requireAuth("reserve");
      return;
    }

    const proceed = () => {
      setLensModalSeed((prev) => prev + 1);
      setShowLensSelectionModal(true);
    };

    if (!ensureProfileCompleted(proceed)) return;
    proceed();
  };

  const handleLensFlowConfirm = (selectionPayload) => {
    setLensSelection(selectionPayload);
    setPrescriptionFile(selectionPayload.prescriptionFile || null);

    if (
      !isInCart(product._id) &&
      product.inStock !== false &&
      product.stock !== 0 &&
      !isCartFull
    ) {
      addToCart(product);
    }

    setShowLensSelectionModal(false);
    navigate("/checkout");
  };

  if (loading) {
    return (
      <div className="min-h-screen pt-24 pb-12 bg-gray-50">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="grid md:grid-cols-2 gap-8 animate-pulse">
            <div className="aspect-square bg-gray-200 rounded-2xl"></div>
            <div className="space-y-4">
              <div className="h-8 bg-gray-200 rounded w-3/4"></div>
              <div className="h-6 bg-gray-200 rounded w-1/4"></div>
              <div className="h-24 bg-gray-200 rounded"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen pt-24 pb-12 bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <span className="material-symbols-outlined text-6xl text-gray-300 mb-4">
            error
          </span>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Product not found
          </h2>
          <Link to="/store" className="text-primary hover:underline">
            Back to Store
          </Link>
        </div>
      </div>
    );
  }

  const inCart = isInCart(product._id);
  const brandLabel =
    typeof product.brand === "object" ? product.brand?.name : product.brand;
  const titlePrimary = [brandLabel, product.frameShape].filter(Boolean).join(" ").trim();
  const titleSecondary = product.category || "";
  const hasStructuredTitle = Boolean(titlePrimary && titleSecondary);
  const displayTitle =
    (hasStructuredTitle ? `${titlePrimary} ${titleSecondary}` : "") ||
    product.name ||
    titlePrimary ||
    titleSecondary ||
    "Eyewear";
  const isAvailable = product.inStock !== false && product.stock !== 0;
  const hasMultipleImages = (product.images?.length || 0) > 1;
  const colors = Array.isArray(product.frameColour)
    ? product.frameColour
    : [product.frameColour];
  const frameColourDisplay = colors
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .join(", ");

  const openImageViewer = (index = selectedImage) => {
    setViewerIndex(index);
    setShowImageViewer(true);
  };

  const closeImageViewer = () => {
    setShowImageViewer(false);
  };

  const goToPreviousImage = () => {
    if (!hasMultipleImages) return;
    setSelectedImage((prev) =>
      prev === 0 ? product.images.length - 1 : prev - 1,
    );
  };

  const goToNextImage = () => {
    if (!hasMultipleImages) return;
    setSelectedImage((prev) =>
      prev === product.images.length - 1 ? 0 : prev + 1,
    );
  };

  const goToPreviousViewerImage = () => {
    if (!hasMultipleImages) return;
    setViewerIndex((prev) =>
      prev === 0 ? product.images.length - 1 : prev - 1,
    );
  };

  const goToNextViewerImage = () => {
    if (!hasMultipleImages) return;
    setViewerIndex((prev) =>
      prev === product.images.length - 1 ? 0 : prev + 1,
    );
  };

  const handleTouchStart = (event) => {
    if (!hasMultipleImages) return;
    touchStartXRef.current = event.touches[0].clientX;
  };

  const handleTouchEnd = (event) => {
    if (!hasMultipleImages || touchStartXRef.current === null) return;

    const endX = event.changedTouches[0].clientX;
    const deltaX = touchStartXRef.current - endX;

    if (Math.abs(deltaX) > 40) {
      if (deltaX > 0) goToNextImage();
      else goToPreviousImage();
    }

    touchStartXRef.current = null;
  };

  return (
    <div className="min-h-screen pt-14 sm:pt-16 pb-12 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumbs */}
        <div className="flex items-center gap-2 text-sm mb-4 py-2">
          <Link to="/" className="text-gray-500 hover:text-primary">
            Home
          </Link>
          <span className="text-gray-400">/</span>
          <Link to="/store" className="text-gray-500 hover:text-primary">
            Store
          </Link>
          <span className="text-gray-400">/</span>
          <span className="text-gray-900 font-medium truncate">
            {displayTitle}
          </span>
        </div>

        <div className="grid md:grid-cols-2 gap-8 lg:gap-12">
          {/* Image Gallery */}
          <div className="space-y-4">
            {/* Main Image */}
            <div
              className="aspect-square bg-white rounded-2xl overflow-hidden shadow-sm relative touch-pan-y"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              <button
                type="button"
                onClick={() => openImageViewer(selectedImage)}
                className="w-full h-full"
                aria-label="Open image viewer"
              >
                <img
                  src={getImageUrl(
                    product.images?.[selectedImage] || product.images?.[0],
                  )}
                  alt={displayTitle}
                  loading="lazy"
                  decoding="async"
                  width="800"
                  height="800"
                  className="w-full h-full object-contain p-4 select-none"
                />
              </button>

              {hasMultipleImages && (
                <>
                  <button
                    type="button"
                    onClick={goToPreviousImage}
                    className="hidden md:flex absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/60 transition-colors"
                    aria-label="Previous image"
                  >
                    <span className="material-symbols-outlined">chevron_left</span>
                  </button>
                  <button
                    type="button"
                    onClick={goToNextImage}
                    className="hidden md:flex absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/60 transition-colors"
                    aria-label="Next image"
                  >
                    <span className="material-symbols-outlined">chevron_right</span>
                  </button>
                </>
              )}
            </div>

            {/* Thumbnail Gallery */}
            {hasMultipleImages && (
              <div className="flex gap-3 overflow-x-auto pb-2">
                {product.images.map((img, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedImage(index)}
                    className={`shrink-0 w-20 h-20 rounded-xl overflow-hidden border-2 transition-all ${
                      selectedImage === index
                        ? "border-primary shadow-md"
                        : "border-transparent opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={getImageUrl(img)}
                      alt={`${product.name} ${index + 1}`}
                      loading="lazy"
                      decoding="async"
                      width="80"
                      height="80"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Details */}
          <div className="space-y-6">
            {/* Title & Price */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="px-2 py-1 bg-primary/10 text-primary text-xs font-medium rounded-full">
                  {product.category}
                </span>
                {product.brand && (
                  <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs font-medium rounded-full">
                    {brandLabel}
                  </span>
                )}
              </div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
                {hasStructuredTitle ? (
                  <>
                    <span className="block leading-tight">{titlePrimary}</span>
                    <span className="block leading-tight">{titleSecondary}</span>
                  </>
                ) : (
                  displayTitle
                )}
              </h1>
              <div className="flex flex-col gap-1">
                <div className="flex items-baseline gap-3">
                  <p className="text-3xl font-bold text-primary">
                    ₹{product.price}
                  </p>
                  {product.discountPercentage > 0 && (
                    <p className="text-xl text-gray-400 line-through">
                      ₹{Math.round(product.price / (1 - product.discountPercentage / 100))}
                    </p>
                  )}
                </div>
                {product.discountPercentage > 0 && (
                  <span className="inline-block bg-green-100 text-green-700 text-sm font-bold px-2 py-1 rounded w-fit">
                    {product.discountPercentage}% OFF
                  </span>
                )}
              </div>
            </div>

            {/* Stock Status / High Demand */}
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium ${
                  isAvailable
                    ? "text-green-700 bg-green-100"
                    : "text-red-700 bg-red-100"
                }`}
              >
                <span className="material-symbols-outlined text-base">
                  {isAvailable ? "check_circle" : "cancel"}
                </span>
                {isAvailable ? "In Stock" : "Out of Stock"}
              </span>
              {product.isHighDemand && (
                <span className="flex items-center gap-1 text-red-600 bg-red-50 px-3 py-1 rounded-full text-sm font-medium">
                  <span className="material-symbols-outlined text-base">
                    trending_up
                  </span>
                  High Demand
                </span>
              )}
            </div>

            {/* Description */}
            <div>
              <h3 className="font-semibold text-gray-900 mb-2">Description</h3>
              <p className="text-gray-600 leading-relaxed">
                {product.description}
              </p>
            </div>

            {/* Product Specifications */}
            <div className="bg-white rounded-xl p-4 space-y-3">
              <h3 className="font-semibold text-gray-900">Specifications</h3>
              <div className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm mt-2 transition-all duration-300">
                <div className="flex flex-col gap-1">
                  <span className="text-gray-500 text-xs uppercase tracking-wider">
                    Category
                  </span>
                  <span className="font-medium text-gray-900">
                    {product.category}
                  </span>
                </div>
                {product.brand && (
                  <div className="flex flex-col gap-1">
                    <span className="text-gray-500 text-xs uppercase tracking-wider">
                      Brand
                    </span>
                    <span className="font-medium text-gray-900">
                      {brandLabel}
                    </span>
                  </div>
                )}
                <div className="flex flex-col gap-1">
                  <span className="text-gray-500 text-xs uppercase tracking-wider">
                    Power Lens
                  </span>
                  <span className="font-medium text-gray-900">
                    {product.isPowerSupported ? "Supported" : "Not Supported"}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-gray-500 text-xs uppercase tracking-wider">
                    Frame Type
                  </span>
                  <span className="font-medium text-gray-900">
                    {product.frameType || "N/A"}
                  </span>
                </div>
                
                {/* Expanded Specifications */}
                {showMoreSpecs && (
                  <>
                    {frameColourDisplay && (
                      <div className="flex flex-col gap-1">
                        <span className="text-gray-500 text-xs uppercase tracking-wider">Frame Colour</span>
                        <span className="font-medium text-gray-900">{frameColourDisplay}</span>
                      </div>
                    )}
                    {product.weightGroup && (
                      <div className="flex flex-col gap-1">
                        <span className="text-gray-500 text-xs uppercase tracking-wider">Weight Group</span>
                        <span className="font-medium text-gray-900">{product.weightGroup}</span>
                      </div>
                    )}
                    {product.material && (
                      <div className="flex flex-col gap-1">
                        <span className="text-gray-500 text-xs uppercase tracking-wider">Material</span>
                        <span className="font-medium text-gray-900">{product.material}</span>
                      </div>
                    )}
                    {product.frameStyle && (
                      <div className="flex flex-col gap-1">
                        <span className="text-gray-500 text-xs uppercase tracking-wider">Frame Style</span>
                        <span className="font-medium text-gray-900">{product.frameStyle}</span>
                      </div>
                    )}
                    {product.frameShape && (
                      <div className="flex flex-col gap-1">
                        <span className="text-gray-500 text-xs uppercase tracking-wider">Frame Shape</span>
                        <span className="font-medium text-gray-900">{product.frameShape}</span>
                      </div>
                    )}
                    {product.condition && (
                      <div className="flex flex-col gap-1">
                        <span className="text-gray-500 text-xs uppercase tracking-wider">Condition</span>
                        <span className="font-medium text-gray-900">{product.condition}</span>
                      </div>
                    )}
                    {product.countryOfOrigin && (
                      <div className="flex flex-col gap-1">
                        <span className="text-gray-500 text-xs uppercase tracking-wider">Country of Origin</span>
                        <span className="font-medium text-gray-900">{product.countryOfOrigin}</span>
                      </div>
                    )}
                  </>
                )}
              </div>
              <button
                onClick={() => setShowMoreSpecs(!showMoreSpecs)}
                className="mt-3 text-primary text-sm font-medium hover:underline flex items-center justify-center w-full py-2 bg-primary/5 rounded-lg transition-colors hover:bg-primary/10"
              >
                {showMoreSpecs ? "View Less Details" : "View More Details"}
              </button>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 pt-4">
              {/* Add to Cart / Remove from Cart */}
              <button
                onClick={handleToggleCart}
                disabled={!isAvailable || (!inCart && isCartFull)}
                className={`flex-1 flex items-center justify-center gap-2 py-4 rounded-xl font-bold text-lg transition-[background-color,color,border-color,transform] duration-300 ${
                  inCart
                    ? "bg-red-50 text-red-600 hover:bg-red-100 border-2 border-red-200"
                    : !isAvailable || isCartFull
                      ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                      : "bg-primary/10 text-primary hover:bg-primary/20"
                }`}
              >
                <span className="material-symbols-outlined">
                  {inCart
                    ? "remove_shopping_cart"
                    : isCartFull
                      ? "shopping_cart_off"
                      : "add_shopping_cart"}
                </span>
                {inCart
                  ? "Remove from Cart"
                  : isCartFull
                    ? "Cart Full"
                    : "Add to Cart"}
              </button>

              {/* Reserve Now */}
              <button
                onClick={handleReserve}
                disabled={!isAvailable}
                className={`flex-1 flex items-center justify-center gap-2 py-4 rounded-xl font-bold text-lg transition-[background-color,color,transform] duration-300 ${
                  !isAvailable
                    ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                    : "bg-primary text-white hover:bg-primary/90"
                }`}
              >
                <span className="material-symbols-outlined">
                  bookmark_check
                </span>
                Reserve Now
              </button>
            </div>

          </div>
        </div>
        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <div className="mt-12">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">
              More Products Like This
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {relatedProducts.map((item) => (
                <Link
                  key={item._id}
                  to={`/product/${item._id}`}
                  className="group bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="aspect-square overflow-hidden bg-gray-50">
                    <img
                      src={getImageUrl(item.images?.[0])}
                      alt={item.name}
                      className="w-full h-full object-contain p-3 group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="p-3">
                    {item.brand && (
                      <p className="text-xs text-gray-500 mb-1">
                        {typeof item.brand === "object"
                          ? item.brand.name
                          : item.brand}
                      </p>
                    )}
                    <h3 className="font-medium text-gray-900 text-sm line-clamp-2 mb-1">
                      {item.name ||
                        [
                          typeof item.brand === "object" ? item.brand?.name : item.brand,
                          item.frameShape,
                          item.category,
                        ]
                          .filter(Boolean)
                          .join(" ")
                          .trim() ||
                        "Eyewear"}
                    </h3>
                    <p className="text-primary font-bold">₹{item.price}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Auth Prompt Modal */}
      <AuthPromptModal
        isOpen={showAuthPrompt}
        onClose={() => setShowAuthPrompt(false)}
        onLogin={() => setShowLoginModal(true)}
        action={authAction}
      />

      {/* Login Modal */}
      <LoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
      />

      <LensSelectionModal
        key={lensModalSeed}
        isOpen={showLensSelectionModal}
        onClose={() => setShowLensSelectionModal(false)}
        onConfirm={handleLensFlowConfirm}
      />

      <SmoothModal isOpen={showImageViewer} onClose={closeImageViewer}>
        <div
          className="bg-white rounded-2xl w-full max-w-6xl max-h-[92vh] p-3 sm:p-5 shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <p className="text-sm font-medium text-gray-600">
              {viewerIndex + 1} / {Math.max(product.images?.length || 1, 1)}
            </p>
            <button
              type="button"
              onClick={closeImageViewer}
              className="h-9 w-9 rounded-full bg-gray-100 text-gray-700 hover:bg-gray-200 flex items-center justify-center"
              aria-label="Close image viewer"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          <div
            className="relative h-[60vh] sm:h-[70vh] bg-gray-50 rounded-xl overflow-hidden"
          >
            <TransformWrapper
              key={`${product._id}-${viewerIndex}`}
              minScale={1}
              maxScale={4}
              centerOnInit
              limitToBounds
              smooth
              wheel={{
                step: 0.2,
                touchPadDisabled: false,
                wheelDisabled: false,
              }}
              pinch={{ disabled: false }}
              panning={{ disabled: false }}
              doubleClick={{ mode: "reset" }}
            >
              <TransformComponent
                wrapperClass="!w-full !h-full"
                contentClass="!w-full !h-full flex items-center justify-center touch-none"
              >
                <img
                  src={getImageUrl(product.images?.[viewerIndex] || product.images?.[0])}
                  alt={displayTitle}
                  draggable={false}
                  className="max-w-full max-h-full object-contain select-none"
                />
              </TransformComponent>
            </TransformWrapper>

            {hasMultipleImages && (
              <>
                <button
                  type="button"
                  onClick={goToPreviousViewerImage}
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-black/45 text-white hover:bg-black/60 flex items-center justify-center"
                  aria-label="Previous image"
                >
                  <span className="material-symbols-outlined">chevron_left</span>
                </button>
                <button
                  type="button"
                  onClick={goToNextViewerImage}
                  className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-black/45 text-white hover:bg-black/60 flex items-center justify-center"
                  aria-label="Next image"
                >
                  <span className="material-symbols-outlined">chevron_right</span>
                </button>
              </>
            )}
          </div>
        </div>
      </SmoothModal>
    </div>
  );
};

export default ProductDetails;
