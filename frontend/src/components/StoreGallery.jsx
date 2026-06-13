import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { resolveMediaUrl } from "../utils/mediaUrl";

const AUTOPLAY_INTERVAL_MS = 3800;
const SWIPE_THRESHOLD_PX = 50;

const StoreGallery = () => {
  const [galleryImages, setGalleryImages] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [touchStartX, setTouchStartX] = useState(null);
  const [touchEndX, setTouchEndX] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const fetchGallery = async () => {
      try {
        const { data } = await axios.get("/api/admin/store-info");
        if (!isMounted) return;
        setGalleryImages(Array.isArray(data?.galleryImages) ? data.galleryImages : []);
      } catch (error) {
        if (!isMounted) return;
        setGalleryImages([]);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchGallery();

    return () => {
      isMounted = false;
    };
  }, []);

  const resolvedImages = useMemo(
    () => galleryImages.map((img) => resolveMediaUrl(img)).filter(Boolean),
    [galleryImages],
  );

  useEffect(() => {
    if (resolvedImages.length < 2) return undefined;

    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % resolvedImages.length);
    }, AUTOPLAY_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [resolvedImages.length]);

  useEffect(() => {
    if (activeIndex >= resolvedImages.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, resolvedImages.length]);

  const goToSlide = (index) => {
    if (!resolvedImages.length) return;
    const normalizedIndex = (index + resolvedImages.length) % resolvedImages.length;
    setActiveIndex(normalizedIndex);
  };

  const handleTouchStart = (event) => {
    setTouchStartX(event.touches[0].clientX);
    setTouchEndX(null);
  };

  const handleTouchMove = (event) => {
    setTouchEndX(event.touches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (touchStartX === null || touchEndX === null) return;

    const swipeDistance = touchStartX - touchEndX;
    if (Math.abs(swipeDistance) >= SWIPE_THRESHOLD_PX) {
      if (swipeDistance > 0) goToSlide(activeIndex + 1);
      else goToSlide(activeIndex - 1);
    }

    setTouchStartX(null);
    setTouchEndX(null);
  };

  if (loading) {
    return (
      <section className="w-full rounded-3xl overflow-hidden border border-[#e3ecec] bg-white shadow-sm">
        <div className="w-full h-[260px] sm:h-[380px] lg:h-[520px] bg-gray-100 animate-pulse" />
      </section>
    );
  }

  if (!resolvedImages.length) {
    return (
      <section className="w-full rounded-3xl border border-dashed border-[#bdd7d7] bg-[#f6fbfb] p-10 text-center">
        <span className="material-symbols-outlined text-5xl text-[#1f7a7a]/45">
          photo_library
        </span>
        <h3 className="mt-3 text-xl font-bold text-[#101919]">Gallery Coming Soon</h3>
        <p className="mt-2 text-sm text-[#578e8e]">
          Our latest store moments and frame collections will appear here.
        </p>
      </section>
    );
  }

  return (
    <section className="w-full">
      <div
        className="relative w-full rounded-3xl overflow-hidden border border-[#dce8e8] bg-[#0f1717] shadow-[0_20px_50px_-30px_rgba(16,25,25,0.75)]"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div
          className="flex transition-transform duration-700 ease-out"
          style={{ transform: `translateX(-${activeIndex * 100}%)` }}
        >
          {resolvedImages.map((image, index) => (
            <div
              key={`${image}-${index}`}
              className="w-full h-[260px] sm:h-[380px] lg:h-[520px] flex-shrink-0"
            >
              <img
                src={image}
                alt={`Store gallery ${index + 1}`}
                loading={index === 0 ? "eager" : "lazy"}
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>
          ))}
        </div>

        {resolvedImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => goToSlide(activeIndex - 1)}
              className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/35 backdrop-blur-sm text-white hover:bg-black/50 transition-colors flex items-center justify-center"
              aria-label="Previous image"
            >
              <span className="material-symbols-outlined">chevron_left</span>
            </button>

            <button
              type="button"
              onClick={() => goToSlide(activeIndex + 1)}
              className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/35 backdrop-blur-sm text-white hover:bg-black/50 transition-colors flex items-center justify-center"
              aria-label="Next image"
            >
              <span className="material-symbols-outlined">chevron_right</span>
            </button>

            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/30 backdrop-blur-sm">
              {resolvedImages.map((_, index) => (
                <button
                  key={index}
                  type="button"
                  aria-label={`Go to image ${index + 1}`}
                  onClick={() => goToSlide(index)}
                  className={`h-2.5 rounded-full transition-all ${
                    index === activeIndex ? "w-6 bg-white" : "w-2.5 bg-white/55"
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
};

export default StoreGallery;
