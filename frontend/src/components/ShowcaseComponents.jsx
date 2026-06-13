import { memo, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { resolveMediaUrl } from "../utils/mediaUrl";

const vp2 = { once: true, margin: "-40px" };

// Helper to resolve image URLs
function resolveImg(path) {
  return resolveMediaUrl(path, "https://placehold.co/400x400?text=No+Image");
}

/* ─────────────────────────────────────────────────────────────────────────
   ShowcaseSection
   Renders a titled row of horizontally scrollable product cards on ALL
   screen sizes. Shows ~3-4 cards at once; scroll to see up to 8 more.
   A "View All →" card appears after the last product.
───────────────────────────────────────────────────────────────────────── */
const ShowcaseSection = ({
  title,
  subtitle,
  icon,
  iconColor,
  products,
  loading,
  loadingMore = false,
  hasMore = false,
  onLoadMore,
  viewAllLink,
  getImageUrl = resolveImg,
}) => {
  const navigate = useNavigate();
  const isEmpty = !loading && products.length === 0;

  const stripRef = useRef(null);
  const loadLockRef = useRef(false);

  const goViewAll = () => navigate(viewAllLink);

  useEffect(() => {
    loadLockRef.current = false;
  }, [loadingMore]);

  const maybeLoadMore = () => {
    if (!hasMore || loading || loadingMore) return;
    if (typeof onLoadMore !== "function") return;
    if (loadLockRef.current) return;

    const el = stripRef.current;
    if (!el) return;

    const thresholdPx = 240;
    const remaining = el.scrollWidth - (el.scrollLeft + el.clientWidth);
    if (remaining <= thresholdPx) {
      loadLockRef.current = true;
      onLoadMore();
    }
  };

  return (
    <div className="mt-16">
      {/* ── Header ── */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={vp2}
        variants={{
          hidden: {},
          visible: { transition: { staggerChildren: 0.1 } },
        }}
        className="flex items-center justify-between mb-5"
      >
        <div>
          <motion.div
            variants={{
              hidden: { opacity: 0, y: 10 },
              visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
            }}
            className="flex items-center gap-2 mb-0.5"
          >
            <span className={`material-symbols-outlined text-xl ${iconColor}`}>
              {icon}
            </span>
            <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">
              {subtitle}
            </span>
          </motion.div>
          <motion.h3
            variants={{
              hidden: { opacity: 0, x: -12 },
              visible: { opacity: 1, x: 0, transition: { duration: 0.5 } },
            }}
            className="text-2xl sm:text-3xl font-extrabold text-[#101919]"
          >
            {title}
          </motion.h3>
        </div>

        {/* Desktop "View All" link in header */}
        <button
          onClick={goViewAll}
          className="hidden sm:flex items-center gap-1 text-[#1f7a7a] font-bold text-sm hover:underline flex-shrink-0 ml-4"
        >
          View All{" "}
          <span className="material-symbols-outlined !text-lg">
            arrow_right_alt
          </span>
        </button>
      </motion.div>

      {/* ── Empty state ── */}
      {isEmpty ? (
        <div className="flex items-center justify-center py-12 bg-white rounded-2xl border border-dashed border-gray-200">
          <div className="text-center">
            <span className="material-symbols-outlined text-4xl text-gray-300 block mb-2">
              inventory_2
            </span>
            <p className="text-gray-400 text-sm font-medium">
              Currently no product in stock.
            </p>
          </div>
        </div>
      ) : (
        /* ── Horizontal scroll strip ── */
        <div
          ref={stripRef}
          onScroll={maybeLoadMore}
          className="flex gap-4 overflow-x-auto pb-4 no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0"
        >
          {/* Skeleton loaders */}
          {loading &&
            [1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="flex-shrink-0 snap-start w-[155px] sm:w-[200px] h-[230px] sm:h-[270px] bg-gray-200 rounded-2xl animate-pulse"
              />
            ))}

          {/* Product cards */}
          {!loading &&
            products.map((product, index) => (
              <motion.div
                key={product._id}
                initial={{ opacity: 0, x: 24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={vp2}
                transition={{ delay: index * 0.05, duration: 0.4 }}
                className="flex-shrink-0 snap-start w-[155px] sm:w-[200px] group cursor-pointer"
                onClick={() => {
                  window.location.href = `/product/${product._id}`;
                }}
              >
                {/* Image box */}
                <div className="relative w-full aspect-square rounded-2xl overflow-hidden bg-white border border-gray-100 group-hover:border-[#1f7a7a]/30 group-hover:shadow-lg transition-[border-color,box-shadow] duration-300 p-3 flex items-center justify-center">
                  <img
                    src={getImageUrl(product.images?.[0])}
                    alt={product.name}
                    loading="lazy"
                    decoding="async"
                    width="400"
                    height="400"
                    className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                  />
                </div>

                {/* Info */}
                <div className="mt-2.5 px-0.5">
                  <p className="text-[10px] sm:text-xs text-gray-400 truncate">
                    {product.brand?.name || product.category}
                  </p>
                  <h4 className="text-xs sm:text-sm font-bold text-[#101919] group-hover:text-[#1f7a7a] transition-colors line-clamp-1 leading-snug mt-0.5">
                    {product.name}
                  </h4>
                  <p className="text-sm sm:text-base font-bold text-[#1f7a7a] mt-1">
                    &#8377;{product.price?.toLocaleString("en-IN")}
                  </p>
                </div>
              </motion.div>
            ))}

          {/* Loading more skeletons */}
          {!loading &&
            loadingMore &&
            [1, 2, 3].map((i) => (
              <div
                key={`more-${i}`}
                className="flex-shrink-0 snap-start w-[155px] sm:w-[200px] h-[230px] sm:h-[270px] bg-gray-200 rounded-2xl animate-pulse"
              />
            ))}

          {/* View All card — last item in scroll strip */}
          {!loading && (
            <motion.div
              initial={{ opacity: 0, x: 24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={vp2}
              transition={{ delay: 0.1, duration: 0.4 }}
              className="flex-shrink-0 snap-start w-[140px] sm:w-[180px] flex"
            >
              <button
                onClick={goViewAll}
                className="flex-1 flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[#1f7a7a]/30 bg-[#1f7a7a]/5 hover:bg-[#1f7a7a]/12 hover:border-[#1f7a7a]/60 transition-[background-color,border-color] duration-200 group/va"
              >
                <div className="w-12 h-12 rounded-full bg-[#1f7a7a]/10 flex items-center justify-center group-hover/va:bg-[#1f7a7a]/20 transition-colors">
                  <span className="material-symbols-outlined text-2xl text-[#1f7a7a] group-hover/va:scale-110 transition-transform">
                    arrow_forward
                  </span>
                </div>
                <div className="text-center px-2">
                  <p className="text-xs font-extrabold text-[#1f7a7a] leading-tight">
                    View All
                  </p>
                  <p className="text-[10px] text-[#1f7a7a]/60 mt-0.5">
                    {title}
                  </p>
                </div>
              </button>
            </motion.div>
          )}
        </div>
      )}
    </div>
  );
};

/* ─────────────────────────────────────────────────────────────────────────
   GenderBanner
   A tall gradient card that acts as a big CTA for Men's / Women's eyewear.
   Shows 3 product image previews from that gender category.
───────────────────────────────────────────────────────────────────────── */
const GenderBanner = ({
  label,
  subtitle,
  gender,
  gradient,
  thumbnailSrc,
  thumbnailPosition,
}) => {
  const navigate = useNavigate();

  return (
    <button
      onClick={() => navigate(`/store?gender=${gender}`)}
      className={`relative text-left w-full flex flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br ${gradient} p-6 sm:p-8 min-h-[280px] sm:min-h-[320px] group cursor-pointer`}
    >
      {/* Large thumbnail background */}
      {thumbnailSrc && (
        <img
          src={thumbnailSrc}
          alt={label}
          loading="lazy"
          decoding="async"
          width="1200"
          height="800"
          className="absolute inset-0 w-full h-full object-cover"
          style={
            thumbnailPosition
              ? { objectPosition: thumbnailPosition }
              : undefined
          }
        />
      )}

      {/* Readability overlay (keeps text legible over photo) */}
      <div
        className={`absolute inset-0 bg-gradient-to-br ${gradient} opacity-60`}
      />

      {/* Text */}
      <div className="relative z-10">
        <h3 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
          {label}
        </h3>
        <p className="text-white/70 text-sm mt-1">{subtitle}</p>
        <div className="mt-4 inline-flex items-center gap-1.5 bg-white text-gray-900 text-xs font-bold px-4 py-2 rounded-full group-hover:gap-3 transition-[gap] duration-300">
          Shop {gender === "Men" ? "for Men" : "for Women"}
          <span className="material-symbols-outlined text-sm">
            arrow_forward
          </span>
        </div>
      </div>
    </button>
  );
};

const MemoizedShowcaseSection = memo(ShowcaseSection);
const MemoizedGenderBanner = memo(GenderBanner);

export {
  MemoizedShowcaseSection as ShowcaseSection,
  MemoizedGenderBanner as GenderBanner,
};
