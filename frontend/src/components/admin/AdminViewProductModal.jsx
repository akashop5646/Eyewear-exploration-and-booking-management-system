import { useState, useRef } from "react";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import SmoothModal from "../SmoothModal";
import { resolveMediaUrl } from "../../utils/mediaUrl";

const DESCRIPTION_PREVIEW_LENGTH = 130;

const AdminViewProductModal = ({ product, brandName, onClose }) => {
  const [selectedImage, setSelectedImage] = useState(0);
  const [showMoreDesc, setShowMoreDesc] = useState(false);
  const [showImageViewer, setShowImageViewer] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const touchStartXRef = useRef(null);

  if (!product) return null;

  const getImageUrl = (path) =>
    resolveMediaUrl(path, "https://placehold.co/400x400?text=No+Image");

  const brandLabel =
    brandName || (typeof product.brand === "object" ? product.brand?.name : product.brand);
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
    .map((v) => String(v || "").trim())
    .filter(Boolean)
    .join(", ");

  const originalPrice =
    product.discountPercentage > 0
      ? Math.round(product.price / (1 - product.discountPercentage / 100))
      : null;

  const description = product.description || "";
  const isLongDesc = description.length > DESCRIPTION_PREVIEW_LENGTH;
  const descriptionPreview = isLongDesc
    ? description.slice(0, DESCRIPTION_PREVIEW_LENGTH).trimEnd() + "…"
    : description;

  // ── Carousel helpers ────────────────────────────────────────────────────────
  const goToPrev = () => {
    if (!hasMultipleImages) return;
    setSelectedImage((prev) =>
      prev === 0 ? product.images.length - 1 : prev - 1,
    );
  };
  const goToNext = () => {
    if (!hasMultipleImages) return;
    setSelectedImage((prev) =>
      prev === product.images.length - 1 ? 0 : prev + 1,
    );
  };
  const goToPrevViewer = () => {
    if (!hasMultipleImages) return;
    setViewerIndex((prev) =>
      prev === 0 ? product.images.length - 1 : prev - 1,
    );
  };
  const goToNextViewer = () => {
    if (!hasMultipleImages) return;
    setViewerIndex((prev) =>
      prev === product.images.length - 1 ? 0 : prev + 1,
    );
  };

  // ── Touch‑swipe on carousel ─────────────────────────────────────────────────
  const handleTouchStart = (e) => {
    if (!hasMultipleImages) return;
    touchStartXRef.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e) => {
    if (!hasMultipleImages || touchStartXRef.current === null) return;
    const delta = touchStartXRef.current - e.changedTouches[0].clientX;
    if (Math.abs(delta) > 40) delta > 0 ? goToNext() : goToPrev();
    touchStartXRef.current = null;
  };

  const openViewer = (idx = selectedImage) => {
    setViewerIndex(idx);
    setShowImageViewer(true);
  };

  // ── Spec helper ─────────────────────────────────────────────────────────────
  const SpecItem = ({ label, value }) =>
    value ? (
      <div className="flex flex-col gap-0.5 min-w-0">
        <span className="text-gray-500 text-xs uppercase tracking-wider">{label}</span>
        <span className="font-medium text-gray-900 text-sm break-words whitespace-normal">{value}</span>
      </div>
    ) : null;

  // ── Tag chip ─────────────────────────────────────────────────────────────────
  const Chip = ({ children, className = "" }) => (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${className}`}
    >
      {children}
    </span>
  );

  return (
    <>
      {/* ── Main view modal ── */}
      <SmoothModal isOpen={true} onClose={onClose}>
        <div
          className="bg-white rounded-2xl w-full max-w-4xl max-h-[92vh] overflow-hidden shadow-2xl flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-gray-100 bg-gradient-to-r from-primary/10 via-white to-primary/5 shrink-0">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900 leading-tight">
                Product Details
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">Read-only live view</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="h-8 w-8 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 flex items-center justify-center transition-colors"
              aria-label="Close modal"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>

          {/* Scrollable body */}
          <div className="overflow-y-auto overscroll-contain flex-1">
            <div className="grid md:grid-cols-2 gap-0 md:gap-6 lg:gap-10 p-4 sm:p-6">

              {/* ── LEFT: Image gallery ─────────────────────────────────────── */}
              <div className="space-y-3 mb-4 md:mb-0">
                {/* Main image */}
                <div
                  className="aspect-square bg-gray-50 rounded-2xl overflow-hidden shadow-sm relative touch-pan-y"
                  onTouchStart={handleTouchStart}
                  onTouchEnd={handleTouchEnd}
                >
                  <button
                    type="button"
                    onClick={() => openViewer(selectedImage)}
                    className="w-full h-full"
                    aria-label="Open full-size viewer"
                  >
                    <img
                      src={getImageUrl(
                        product.images?.[selectedImage] || product.images?.[0],
                      )}
                      alt={displayTitle}
                      loading="lazy"
                      className="w-full h-full object-contain p-4 select-none"
                    />
                  </button>

                  {/* Desktop nav arrows */}
                  {hasMultipleImages && (
                    <>
                      <button
                        type="button"
                        onClick={goToPrev}
                        className="hidden md:flex absolute left-3 top-1/2 -translate-y-1/2 h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white hover:bg-black/60 transition-colors"
                        aria-label="Previous image"
                      >
                        <span className="material-symbols-outlined">chevron_left</span>
                      </button>
                      <button
                        type="button"
                        onClick={goToNext}
                        className="hidden md:flex absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white hover:bg-black/60 transition-colors"
                        aria-label="Next image"
                      >
                        <span className="material-symbols-outlined">chevron_right</span>
                      </button>
                    </>
                  )}

                  {/* Dot indicators (mobile) */}
                  {hasMultipleImages && (
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 md:hidden">
                      {product.images.map((_, i) => (
                        <button
                          key={i}
                          onClick={() => setSelectedImage(i)}
                          className={`h-1.5 rounded-full transition-all ${
                            selectedImage === i
                              ? "w-4 bg-primary"
                              : "w-1.5 bg-gray-300"
                          }`}
                          aria-label={`Go to image ${i + 1}`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Thumbnail row (desktop) */}
                {hasMultipleImages && (
                  <div className="hidden md:flex gap-2 overflow-x-auto pb-1">
                    {product.images.map((img, idx) => (
                      <button
                        key={idx}
                        onClick={() => setSelectedImage(idx)}
                        className={`shrink-0 w-16 h-16 rounded-xl overflow-hidden border-2 transition-all ${
                          selectedImage === idx
                            ? "border-primary shadow-md"
                            : "border-transparent opacity-60 hover:opacity-100"
                        }`}
                        aria-label={`Image ${idx + 1}`}
                      >
                        <img
                          src={getImageUrl(img)}
                          alt={`${displayTitle} ${idx + 1}`}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* ── RIGHT: Product info ─────────────────────────────────────── */}
              <div className="space-y-4 sm:space-y-5">
                {/* Category / brand chips */}
                <div className="flex flex-wrap gap-2">
                  {product.category && (
                    <Chip className="bg-primary/10 text-primary">
                      {product.category}
                    </Chip>
                  )}
                  {brandLabel && (
                    <Chip className="bg-gray-100 text-gray-600">{brandLabel}</Chip>
                  )}
                  {product.gender && product.gender !== "Unisex" && (
                    <Chip className="bg-indigo-50 text-indigo-600">
                      {product.gender}
                    </Chip>
                  )}
                </div>

                {/* Title */}
                <h1 className="text-xl sm:text-2xl font-bold text-gray-900 leading-tight">
                  {hasStructuredTitle ? (
                    <>
                      <span className="block">{titlePrimary}</span>
                      <span className="block">{titleSecondary}</span>
                    </>
                  ) : (
                    displayTitle
                  )}
                </h1>

                {/* Price */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-baseline gap-3">
                    <p className="text-2xl sm:text-3xl font-bold text-primary">
                      ₹{product.price}
                    </p>
                    {originalPrice && (
                      <p className="text-lg text-gray-400 line-through">
                        ₹{originalPrice}
                      </p>
                    )}
                  </div>
                  {product.discountPercentage > 0 && (
                    <span className="inline-block bg-green-100 text-green-700 text-xs font-bold px-2 py-0.5 rounded w-fit">
                      {product.discountPercentage}% OFF
                    </span>
                  )}
                </div>

                {/* Stock + demand badges */}
                <div className="flex flex-wrap gap-2">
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
                {description && (
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-1.5 text-sm sm:text-base">
                      Description
                    </h3>
                    <p className="text-gray-600 leading-relaxed text-sm sm:text-base">
                      {showMoreDesc || !isLongDesc ? description : descriptionPreview}
                    </p>
                    {isLongDesc && (
                      <button
                        type="button"
                        onClick={() => setShowMoreDesc((v) => !v)}
                        className="mt-1.5 text-primary text-sm font-semibold hover:underline focus:outline-none"
                      >
                        {showMoreDesc ? "Show Less" : "Show More"}
                      </button>
                    )}
                  </div>
                )}

                {/* Specs grid */}
                <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                  <h3 className="font-semibold text-gray-900 text-sm sm:text-base">
                    Specifications
                  </h3>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                    <SpecItem label="Category" value={product.category} />
                    <SpecItem label="Brand" value={brandLabel} />
                    <SpecItem label="Gender" value={product.gender} />
                    <SpecItem label="Frame Shape" value={product.frameShape} />
                    <SpecItem label="Frame Type" value={product.frameType} />
                    <SpecItem label="Frame Style" value={product.frameStyle} />
                    <SpecItem label="Material" value={product.material} />
                    <SpecItem label="Frame Colour" value={frameColourDisplay} />
                    <SpecItem label="Weight Group" value={product.weightGroup} />
                    <SpecItem label="Condition" value={product.condition} />
                    <SpecItem label="Country of Origin" value={product.countryOfOrigin} />
                    <SpecItem
                      label="Power Lens"
                      value={
                        product.isPowerSupported !== undefined
                          ? product.isPowerSupported
                            ? "Supported"
                            : "Not Supported"
                          : undefined
                      }
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </SmoothModal>

      {/* ── Full-size image viewer modal ── */}
      <SmoothModal isOpen={showImageViewer} onClose={() => setShowImageViewer(false)}>
        <div
          className="bg-white rounded-2xl w-full max-w-5xl max-h-[92vh] p-3 sm:p-5 shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Viewer header */}
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <p className="text-sm font-medium text-gray-600">
              {viewerIndex + 1} / {product.images?.length || 1}
            </p>
            <button
              type="button"
              onClick={() => setShowImageViewer(false)}
              className="h-9 w-9 rounded-full bg-gray-100 text-gray-700 hover:bg-gray-200 flex items-center justify-center"
              aria-label="Close viewer"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          {/* Zoomable image */}
          <div className="relative h-[60vh] sm:h-[70vh] bg-gray-50 rounded-xl overflow-hidden">
            <TransformWrapper
              key={`${product._id}-${viewerIndex}`}
              minScale={1}
              maxScale={4}
              centerOnInit
              limitToBounds
              smooth
              wheel={{ step: 0.2, touchPadDisabled: false, wheelDisabled: false }}
              pinch={{ disabled: false }}
              panning={{ disabled: false }}
              doubleClick={{ mode: "reset" }}
            >
              <TransformComponent
                wrapperClass="!w-full !h-full"
                contentClass="!w-full !h-full flex items-center justify-center touch-none"
              >
                <img
                  src={getImageUrl(
                    product.images?.[viewerIndex] || product.images?.[0],
                  )}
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
                  onClick={goToPrevViewer}
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-black/45 text-white hover:bg-black/60 flex items-center justify-center"
                  aria-label="Previous image"
                >
                  <span className="material-symbols-outlined">chevron_left</span>
                </button>
                <button
                  type="button"
                  onClick={goToNextViewer}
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
    </>
  );
};

export default AdminViewProductModal;
