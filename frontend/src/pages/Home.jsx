import { Link, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useProfileCompletion } from "../context/ProfileCompletionContext";
import axios from "axios";
import LoginModal from "../components/LoginModal";
import AuthPromptModal from "../components/AuthPromptModal";
import SmoothModal from "../components/SmoothModal";
import {
  ShowcaseSection,
  GenderBanner,
} from "../components/ShowcaseComponents";
import { motion, useInView } from "framer-motion";
import { resolveMediaUrl } from "../utils/mediaUrl";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } },
};
const fadeIn = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.5, ease: "easeOut" } },
};
const stagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.12 } },
};
const slideLeft = {
  hidden: { opacity: 0, x: -30 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.55, ease: "easeOut" },
  },
};
const slideRight = {
  hidden: { opacity: 0, x: 30 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.55, ease: "easeOut" },
  },
};
const vp = { once: true, margin: "-60px" };

const Home = () => {
  const [showcase, setShowcase] = useState({
    bestSellers: [],
    menEyewear: [],
    womenEyewear: [],
    eyeglasses: [],
    sunglasses: [],
    brands: [],
  });
  const [showcaseMeta, setShowcaseMeta] = useState({
    bestSellers: { page: 1, pages: 1, total: 0 },
    menEyewear: { page: 1, pages: 1, total: 0 },
    womenEyewear: { page: 1, pages: 1, total: 0 },
    eyeglasses: { page: 1, pages: 1, total: 0 },
    sunglasses: { page: 1, pages: 1, total: 0 },
  });
  const [showcasePageSize, setShowcasePageSize] = useState(5);
  const [showcaseLoadingMore, setShowcaseLoadingMore] = useState({
    bestSellers: false,
    eyeglasses: false,
    sunglasses: false,
  });
  const [showcaseLoading, setShowcaseLoading] = useState(true);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showApptAuthPrompt, setShowApptAuthPrompt] = useState(false);
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [publicStats, setPublicStats] = useState({
    users: 0,
    reservations: 0,
    appointments: 0,
  });
  const [storeInfo, setStoreInfo] = useState(null);
  const [faqs, setFaqs] = useState([]);
  const [openFaq, setOpenFaq] = useState(null);
  const { user } = useAuth();
  const { ensureProfileCompleted } = useProfileCompletion();
  const navigate = useNavigate();

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [showcaseRes, docRes, statsRes, storeRes, faqRes] =
          await Promise.allSettled([
            axios.get(`/api/products/showcase?limit=${showcasePageSize}`),
            axios.get("/api/admin/doctors/public"),
            axios.get("/api/admin/stats/public"),
            axios.get("/api/admin/store-info"),
            axios.get("/api/admin/faqs/public"),
          ]);
        if (showcaseRes.status === "fulfilled") {
          const data = showcaseRes.value.data || {};
          const { meta, pageSize, ...sections } = data;
          setShowcase((prev) => ({ ...prev, ...sections }));
          if (typeof pageSize === "number" && pageSize > 0)
            setShowcasePageSize(pageSize);
          if (meta) setShowcaseMeta((prev) => ({ ...prev, ...meta }));
        }
        if (docRes.status === "fulfilled")
          setDoctors(docRes.value.data.filter((d) => d.isActive));
        if (statsRes.status === "fulfilled")
          setPublicStats(statsRes.value.data);
        if (storeRes.status === "fulfilled") setStoreInfo(storeRes.value.data);
        if (faqRes.status === "fulfilled") setFaqs(faqRes.value.data);
      } catch (e) {
        console.error("Home fetch error:", e);
      } finally {
        setShowcaseLoading(false);
      }
    };
    fetchAll();
  }, []);

  const loadMoreShowcaseSection = async (section) => {
    const meta = showcaseMeta?.[section];
    if (!meta) return;
    if (meta.page >= meta.pages) return;

    if (showcaseLoadingMore[section]) return;
    setShowcaseLoadingMore((prev) => ({ ...prev, [section]: true }));

    try {
      const nextPage = (meta.page || 1) + 1;
      const { data } = await axios.get(
        `/api/products/showcase/section?section=${encodeURIComponent(section)}&page=${nextPage}&limit=${showcasePageSize}`,
      );

      const nextProducts = data?.products || [];

      setShowcase((prev) => ({
        ...prev,
        [section]: [...(prev[section] || []), ...nextProducts],
      }));

      setShowcaseMeta((prev) => ({
        ...prev,
        [section]: {
          page: data?.page || nextPage,
          pages: data?.pages || prev?.[section]?.pages || nextPage,
          total: data?.total ?? prev?.[section]?.total ?? 0,
        },
      }));
    } catch (e) {
      console.error(`Error loading more ${section}:`, e);
    } finally {
      setShowcaseLoadingMore((prev) => ({ ...prev, [section]: false }));
    }
  };

  const getImageUrl = (path) => {
    return resolveMediaUrl(path);
  };

  const handleBookAppointment = () => {
    if (user) {
      const proceed = () => navigate("/book-appointment");
      if (!ensureProfileCompleted(proceed)) return;
      proceed();
    } else {
      setShowApptAuthPrompt(true);
    }
  };

  const featuredDoctor = doctors[0] || null;

  return (
    <div className="flex flex-col min-h-screen bg-[#f6f8f8] font-['Manrope'] overflow-x-hidden">
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <header
        className="relative w-full overflow-hidden"
        style={{ height: "100svh", minHeight: "580px" }}
      >
        <video
          autoPlay
          muted
          loop
          playsInline
          className="absolute inset-0 w-full h-full object-cover"
          src="https://cdn.create.vista.com/api/media/small/445465512/stock-video-rear-view-young-beautiful-woman-blond-hair-trying-eyeglasses-optician?token="
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/40 to-black/75" />

        <div className="relative z-10 flex flex-col items-center justify-center h-full px-4 sm:px-6 lg:px-8 text-center pt-16 pb-20">
          <motion.div
            initial="hidden"
            animate="visible"
            variants={stagger}
            className="flex flex-col items-center gap-5 sm:gap-7 max-w-3xl w-full"
          >
            <motion.span
              variants={fadeUp}
              className="inline-block bg-white/15 backdrop-blur-sm border border-white/30 text-white text-xs sm:text-sm font-semibold tracking-widest uppercase px-4 py-2 rounded-full"
            >
              Trusted Eyecare Since 1997
            </motion.span>
            <motion.h1
              variants={fadeUp}
              className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-extrabold tracking-tight leading-tight text-white drop-shadow-xl"
            >
              Prashant Opticals:
              <br />
              <span className="text-[#5ecece]">Trusted Care For</span>
              <br />
              <span className="text-[#5ecece]">Better Vision.</span>
            </motion.h1>
            <motion.p
              variants={fadeUp}
              className="text-sm sm:text-base md:text-lg text-white/85 max-w-xl leading-relaxed px-2"
            >
              Discover premium frames crafted for your unique style. Reserve
              online, try in-store — no upfront payment.
            </motion.p>
            <motion.div
              variants={fadeUp}
              className="flex flex-col sm:flex-row gap-3 sm:gap-4 w-full sm:w-auto justify-center pt-2"
            >
              <Link to="/store" className="w-full sm:w-auto">
                <motion.button
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.95 }}
                  className="w-full sm:w-auto h-12 sm:h-14 px-8 rounded-xl bg-[#1f7a7a] text-white text-sm sm:text-base font-bold hover:bg-[#1f7a7a]/90 transition-all shadow-2xl shadow-[#1f7a7a]/40 flex items-center justify-center gap-2 gpu-accelerated"
                >
                  Shop Collection{" "}
                  <span className="material-symbols-outlined !text-[18px]">
                    arrow_forward
                  </span>
                </motion.button>
              </Link>
              <motion.button
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.95 }}
                onClick={handleBookAppointment}
                className="w-full sm:w-auto h-12 sm:h-14 px-8 rounded-xl bg-white/15 backdrop-blur-sm border border-white/40 text-white text-sm sm:text-base font-bold hover:bg-white/25 transition-all flex items-center justify-center gpu-accelerated"
              >
                Book Eye Appointment
              </motion.button>
            </motion.div>
            <motion.div
              variants={fadeUp}
              className="w-full flex justify-center"
            >
              <Link
                to="/about"
                className="inline-flex items-center gap-2 rounded-full border border-white/60 bg-white/10 backdrop-blur-sm px-5 py-2 text-base font-semibold text-white hover:bg-white/20 transition-colors"
              >
                <span className="material-symbols-outlined !text-[18px]">
                  photo_library
                </span>
                Watch our gallery
              </Link>
            </motion.div>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.6, duration: 0.8 }}
          className="absolute bottom-5 left-0 right-0 z-10 flex flex-col items-center pointer-events-none"
        >
          <motion.div
            animate={{ y: [0, 9, 0] }}
            transition={{ repeat: Infinity, duration: 1.8 }}
          >
            <span className="material-symbols-outlined text-white/40 !text-[36px]">
              keyboard_arrow_down
            </span>
          </motion.div>
        </motion.div>
      </header>

      {/* ── SHOWCASE ─────────────────────────────────────────────────────── */}
      <section className="py-20 bg-[#f6f8f8]" id="showcase">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          {/* ── Marquee ticker (reverse direction) ───────────────────────── */}
          <div className="marquee-wrap relative overflow-hidden bg-[#155c5c] py-4 border-y border-[#1f7a7a]/30 select-none mb-12 -mx-4 sm:-mx-6 lg:-mx-8">
            <div className="marquee-track marquee-track-reverse flex flex-nowrap">
              {[
                { icon: "✦", text: "Prashant Opticals" },
                { icon: "◈", text: "Best Optical Store in Dibrugarh" },
                { icon: "✦", text: "5K + Happy Customers" },
                { icon: "◈", text: "Top Rated Store" },
              ].map((item, i) => (
                <span
                  key={`c-${i}`}
                  className={`inline-flex items-center gap-3 whitespace-nowrap flex-shrink-0 ${i === 0 ? "pl-0 pr-7" : "px-7"}`}
                >
                  <span className="text-[#5ecece] text-sm font-bold leading-none">
                    {item.icon}
                  </span>
                  <span className="text-white text-sm sm:text-base font-semibold tracking-wide">
                    {item.text}
                  </span>
                </span>
              ))}
              {[
                { icon: "✦", text: "Prashant Opticals" },
                { icon: "◈", text: "Best Optical Store in Dibrugarh" },
                { icon: "✦", text: "5K + Happy Customers" },
                { icon: "◈", text: "Top Rated Store Across NorthEast" },
              ].map((item, i) => (
                <span
                  key={`d-${i}`}
                  className={`inline-flex items-center gap-3 whitespace-nowrap flex-shrink-0 ${i === 0 ? "pl-0 pr-7" : "px-7"}`}
                >
                  <span className="text-[#5ecece] text-sm font-bold leading-none">
                    {item.icon}
                  </span>
                  <span className="text-white text-sm sm:text-base font-semibold tracking-wide">
                    {item.text}
                  </span>
                </span>
              ))}
            </div>
          </div>

          {/* ── 1. BEST SELLERS ── */}
          <ShowcaseSection
            title="Best Sellers"
            subtitle="Our most-loved frames right now"
            icon="local_fire_department"
            iconColor="text-orange-500"
            products={showcase.bestSellers}
            loading={showcaseLoading}
            loadingMore={showcaseLoadingMore.bestSellers}
            hasMore={
              (showcaseMeta.bestSellers?.page || 1) <
              (showcaseMeta.bestSellers?.pages || 1)
            }
            onLoadMore={() => loadMoreShowcaseSection("bestSellers")}
            viewAllLink="/store"
            getImageUrl={getImageUrl}
          />

          {/* ── 2. GENDER BANNERS ── side-by-side ── */}
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={vp}
            variants={stagger}
            className="grid sm:grid-cols-2 gap-4 sm:gap-6 mt-14"
          >
            <motion.div variants={slideLeft}>
              <GenderBanner
                label="Men's Eyewear"
                subtitle="Frames as unique as you are"
                gender="Men"
                products={showcase.menEyewear}
                gradient="from-[#101919] to-[#1f7a7a]"
                thumbnailSrc="/men_sec.jpg"
                getImageUrl={getImageUrl}
              />
            </motion.div>
            <motion.div variants={slideRight}>
              <GenderBanner
                label="Women's Eyewear"
                subtitle="Frames that never go out of style"
                gender="Women"
                products={showcase.womenEyewear}
                gradient="from-[#4a1f5e] to-[#c06ba8]"
                thumbnailSrc="/women_sec.jpg"
                thumbnailPosition="center 20%"
                getImageUrl={getImageUrl}
              />
            </motion.div>
          </motion.div>

          {/* ── 3. EYEGLASSES ── */}
          <ShowcaseSection
            title="Eyeglasses"
            subtitle="Prescription-ready frames for everyday style"
            icon="eyeglasses"
            iconColor="text-blue-600"
            products={showcase.eyeglasses}
            loading={showcaseLoading}
            loadingMore={showcaseLoadingMore.eyeglasses}
            hasMore={
              (showcaseMeta.eyeglasses?.page || 1) <
              (showcaseMeta.eyeglasses?.pages || 1)
            }
            onLoadMore={() => loadMoreShowcaseSection("eyeglasses")}
            viewAllLink="/store?category=Eyeglasses"
            getImageUrl={getImageUrl}
          />

          {/* ── 4. SUNGLASSES ── */}
          <ShowcaseSection
            title="Sunglasses"
            subtitle="UV protection meets premium style"
            icon="wb_sunny"
            iconColor="text-yellow-500"
            products={showcase.sunglasses}
            loading={showcaseLoading}
            loadingMore={showcaseLoadingMore.sunglasses}
            hasMore={
              (showcaseMeta.sunglasses?.page || 1) <
              (showcaseMeta.sunglasses?.pages || 1)
            }
            onLoadMore={() => loadMoreShowcaseSection("sunglasses")}
            viewAllLink="/store?category=Sunglasses"
            getImageUrl={getImageUrl}
          />

        </div>
      </section>

      {/* ── Marquee ticker ────────────────────────────────────────────────── */}
      <div className="marquee-wrap relative overflow-hidden bg-[#155c5c] py-4 border-y border-[#1f7a7a]/30 select-none">
        <div className="marquee-track flex flex-nowrap">
          {[
            { icon: "✦", text: "Enjoy up to 20% Off" },
            { icon: "◈", text: "100% Authentic Products" },
            { icon: "✦", text: "Dedicated In-Store Service" },
            { icon: "◈", text: "Free Frame Adjustments" },
          ].map((item, i) => (
            <span
              key={`a-${i}`}
              className={`inline-flex items-center gap-3 whitespace-nowrap flex-shrink-0 ${i === 0 ? "pl-0 pr-7" : "px-7"}`}
            >
              <span className="text-[#5ecece] text-sm font-bold leading-none">
                {item.icon}
              </span>
              <span className="text-white text-sm sm:text-base font-semibold tracking-wide">
                {item.text}
              </span>
            </span>
          ))}
          {[
            { icon: "✦", text: "Enjoy up to 20% Off" },
            { icon: "◈", text: "100% Authentic Products" },
            { icon: "✦", text: "Dedicated In-Store Service" },
            { icon: "◈", text: "Free Frame Adjustments" },
          ].map((item, i) => (
            <span
              key={`b-${i}`}
              className={`inline-flex items-center gap-3 whitespace-nowrap flex-shrink-0 ${i === 0 ? "pl-0 pr-7" : "px-7"}`}
            >
              <span className="text-[#5ecece] text-sm font-bold leading-none">
                {item.icon}
              </span>
              <span className="text-white text-sm sm:text-base font-semibold tracking-wide">
                {item.text}
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* ── Book Appointment / Eye Specialist ── */}
      <section className="py-20 relative overflow-hidden bg-[#f6f8f8]">
        <div className="absolute inset-0 bg-[#1f7a7a]/5" />
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={vp}
            variants={stagger}
            className="rounded-3xl bg-white shadow-xl overflow-hidden"
          >
            {/* 2-column grid: left content, right feature panel */}
            <div className="grid md:grid-cols-2 gap-0">
              {/* LEFT: Text + Doctor card + Buttons */}
              <motion.div
                variants={slideLeft}
                className="p-8 md:p-12 flex flex-col justify-center gap-6"
              >
                <div>
                  <span className="inline-block py-1 px-3 rounded-full bg-[#1f7a7a]/10 text-[#1f7a7a] text-xs font-bold uppercase tracking-wider mb-4">
                    Certified Care
                  </span>
                  <h2 className="text-3xl md:text-4xl font-bold text-[#101919] mb-3">
                    Book Your Appointment Now
                  </h2>
                  <p className="text-[#578e8e] text-base leading-relaxed">
                    Your vision deserves expert attention. Schedule your
                    comprehensive eye exam with our certified optometrists
                    today.
                  </p>
                </div>

                {/* Doctor card */}
                {featuredDoctor ? (
                  <div className="flex items-center gap-4 bg-[#f6f8f8] rounded-2xl px-5 py-4 border border-[#e9f1f1]">
                    <div className="w-14 h-14 rounded-full bg-[#1f7a7a]/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                      {featuredDoctor.photo ? (
                        <img
                          src={getImageUrl(featuredDoctor.photo)}
                          alt={featuredDoctor.name}
                          loading="lazy"
                          decoding="async"
                          width="112"
                          height="112"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="material-symbols-outlined text-[#1f7a7a] text-3xl">
                          person
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-[#101919] text-sm truncate">
                        {featuredDoctor.name}
                      </p>
                      <span className="inline-block mt-0.5 text-xs font-semibold bg-[#1f7a7a]/10 text-[#1f7a7a] px-2 py-0.5 rounded-full">
                        {featuredDoctor.specialization}
                      </span>
                      {featuredDoctor.qualifications && (
                        <p className="text-xs text-[#578e8e] mt-1 truncate">
                          {featuredDoctor.qualifications}
                        </p>
                      )}
                    </div>
                    <div
                      className="flex-shrink-0 w-2.5 h-2.5 rounded-full bg-green-400"
                      title="Available"
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-3 bg-gray-50 rounded-2xl px-5 py-4 border border-gray-100 text-gray-400 text-sm">
                    <span className="material-symbols-outlined">
                      person_search
                    </span>
                    No specialist registered yet. Check back soon!
                  </div>
                )}

                {/* Action buttons */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <motion.button
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={handleBookAppointment}
                    className="w-full sm:flex-1 h-12 px-6 rounded-xl bg-[#1f7a7a] text-white text-sm font-bold hover:bg-[#1f7a7a]/90 transition-all shadow-lg shadow-[#1f7a7a]/20 flex items-center justify-center gap-2"
                  >
                    <span className="material-symbols-outlined text-lg">
                      calendar_month
                    </span>
                    Book Appointment
                  </motion.button>
                  {featuredDoctor && (
                    <motion.button
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setSelectedDoctor(featuredDoctor)}
                      className="w-full sm:flex-1 h-12 px-6 rounded-xl border-2 border-[#1f7a7a]/20 text-[#1f7a7a] text-sm font-bold hover:bg-[#1f7a7a]/5 transition-all flex items-center justify-center gap-2"
                    >
                      <span className="material-symbols-outlined text-lg">
                        info
                      </span>
                      Learn More
                    </motion.button>
                  )}
                </div>
              </motion.div>

              {/* RIGHT: Feature highlights panel */}
              <motion.div
                variants={slideRight}
                className="bg-gradient-to-br from-[#1f7a7a] to-[#0e5e5e] p-8 md:p-12 flex flex-col justify-center gap-6"
              >
                <div>
                  <h3 className="text-xl font-extrabold text-white mb-2">
                    Why Choose Us?
                  </h3>
                  <p className="text-white/70 text-sm">
                    We combine modern technology with compassionate care for
                    your perfect vision.
                  </p>
                </div>

                <ul className="space-y-4">
                  {[
                    {
                      icon: "verified",
                      title: "Certified Optometrists",
                      desc: "All our doctors are licensed and experienced professionals.",
                    },
                    {
                      icon: "schedule",
                      title: "Flexible Appointments",
                      desc: "Book for today or any of the next 6 days at your convenience.",
                    },
                    {
                      icon: "eyeglasses",
                      title: "Try Before You Buy",
                      desc: "Reserve frames in-store and pay only when you collect them.",
                    },
                    {
                      icon: "health_and_safety",
                      title: "Complete Eye Care",
                      desc: "From eye exams to prescription lenses — all under one roof.",
                    },
                  ].map((f, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
                        <span className="material-symbols-outlined text-white text-base">
                          {f.icon}
                        </span>
                      </div>
                      <div>
                        <p className="text-white font-semibold text-sm">
                          {f.title}
                        </p>
                        <p className="text-white/60 text-xs mt-0.5 leading-relaxed">
                          {f.desc}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>

                {/* Small stat row */}
                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/20">
                  {[
                    {
                      value: publicStats.appointments || "50+",
                      label: "Appointments",
                    },
                    {
                      value: publicStats.users || "200+",
                      label: "Happy Clients",
                    },
                    { value: "6", label: "Days a Week" },
                  ].map((s, i) => (
                    <div key={i} className="text-center">
                      <p className="text-white text-lg font-extrabold">
                        {s.value}
                      </p>
                      <p className="text-white/60 text-[10px] font-semibold">
                        {s.label}
                      </p>
                    </div>
                  ))}
                </div>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── About Us ── */}
      <section
        id="about-us"
        className="py-20 bg-white border-t border-[#e9f1f1]"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={vp}
            variants={fadeUp}
            className="text-center mb-14"
          >
            <span className="inline-block bg-[#1f7a7a]/10 text-[#1f7a7a] text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-4">
              Our Story
            </span>
            <h2 className="text-3xl md:text-4xl font-extrabold text-[#101919]">
              About Us
            </h2>
          </motion.div>

          <div className="flex flex-col lg:flex-row gap-10 lg:gap-16 items-center lg:items-start">
            {/* ── LEFT: Owner card ── */}
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={vp}
              variants={slideLeft}
              className="flex-1 w-full flex flex-col items-center lg:items-start gap-6"
            >
              {/* Owner circle photo */}
              <div className="relative flex flex-col items-center lg:items-start">
                <div className="w-40 h-40 rounded-full overflow-hidden border-4 border-[#1f7a7a]/20 shadow-xl bg-[#f6f8f8] flex items-center justify-center">
                  {storeInfo?.ownerImage ? (
                    <img
                      src={getImageUrl(storeInfo.ownerImage)}
                      alt={storeInfo.ownerName}
                      loading="lazy"
                      decoding="async"
                      width="320"
                      height="320"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="material-symbols-outlined text-[#1f7a7a]/30 text-[80px]">
                      person
                    </span>
                  )}
                </div>
              </div>

              {/* Name + punchline */}
              <div className="text-center lg:text-left mt-4 text-sm max-w-xs lg:max-w-sm mx-auto lg:mx-0">
                <h3 className="text-2xl font-extrabold text-[#101919]">
                  {storeInfo?.ownerName || "Prashant Sharma"}
                </h3>
                <p className="text-[#1f7a7a] font-semibold italic mt-1">
                  &ldquo;
                  {storeInfo?.punchline ||
                    "Seeing the world clearly — one pair at a time."}
                  &rdquo;
                </p>
              </div>

              {/* Contact chips */}
              <div className="flex flex-col gap-2 w-full">
                {storeInfo?.ownerContact && (
                  <a
                    href={`tel:${storeInfo.ownerContact}`}
                    className="flex items-center gap-3 text-sm text-gray-700 hover:text-[#1f7a7a] transition-colors group"
                  >
                    <span className="w-9 h-9 rounded-full bg-[#1f7a7a]/10 flex items-center justify-center group-hover:bg-[#1f7a7a]/20 transition-colors flex-shrink-0">
                      <span className="material-symbols-outlined text-[#1f7a7a] !text-[18px]">
                        call
                      </span>
                    </span>
                    {storeInfo.ownerContact}
                  </a>
                )}
                {storeInfo?.ownerEmail && (
                  <a
                    href={`mailto:${storeInfo.ownerEmail}`}
                    className="flex items-center gap-3 text-sm text-gray-700 hover:text-[#1f7a7a] transition-colors group"
                  >
                    <span className="w-9 h-9 rounded-full bg-[#1f7a7a]/10 flex items-center justify-center group-hover:bg-[#1f7a7a]/20 transition-colors flex-shrink-0">
                      <span className="material-symbols-outlined text-[#1f7a7a] !text-[18px]">
                        mail
                      </span>
                    </span>
                    {storeInfo.ownerEmail}
                  </a>
                )}
                {storeInfo?.location && (
                  <div className="flex items-start gap-3 text-sm text-gray-700">
                    <span className="w-9 h-9 rounded-full bg-[#1f7a7a]/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="material-symbols-outlined text-[#1f7a7a] !text-[18px]">
                        location_on
                      </span>
                    </span>
                    <span className="leading-snug">{storeInfo.location}</span>
                  </div>
                )}
              </div>

              {/* Description */}
              {storeInfo?.description && (
                <p className="text-[#578e8e] leading-relaxed text-sm text-center lg:text-left">
                  {storeInfo.description}
                </p>
              )}

              {/* Services */}
              {storeInfo?.services?.length > 0 && (
                <div className="w-full">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">
                    What We Offer
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {storeInfo.services.map((s) => (
                      <span
                        key={s}
                        className="flex items-center gap-1.5 text-xs font-semibold bg-[#1f7a7a]/10 text-[#1f7a7a] px-3 py-1.5 rounded-full"
                      >
                        <span className="material-symbols-outlined !text-[13px]">
                          check_circle
                        </span>
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Hours & Information */}
              <div className="w-full rounded-2xl border border-[#dce9e9] bg-[#f6fbfb] p-4 sm:p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#1f7a7a] mb-3">
                  Hours & Information
                </p>
                <div className="space-y-2.5 text-sm">
                  <div className="flex items-start gap-2 text-gray-700">
                    <span className="material-symbols-outlined text-[#1f7a7a] !text-[17px] mt-0.5">
                      storefront
                    </span>
                    <p className="leading-relaxed">
                      <span className="font-semibold block">Physical Store</span>
                      <span className="block">9:00 AM - 2:00 PM</span>
                      <span className="block">4:00 PM - 8:00 PM</span>
                    </p>
                  </div>
                  <div className="flex items-start gap-2 text-amber-700">
                    <span className="material-symbols-outlined !text-[17px] mt-0.5">
                      lunch_dining
                    </span>
                    <p className="leading-relaxed">
                      <span className="font-semibold block">Lunch Break</span>
                      <span className="block">2:00 PM - 3:30 PM daily</span>
                    </p>
                  </div>
                  <div className="flex items-start gap-2 text-gray-700">
                    <span className="material-symbols-outlined text-[#1f7a7a] !text-[17px] mt-0.5">
                      stethoscope
                    </span>
                    <p className="leading-relaxed">
                      <span className="font-semibold block">Doctor Checkup</span>
                      <span className="block">
                        Morning 10:00 AM - 11:30 AM (Mon-Sat)
                      </span>
                      <span className="block">Evening 5:00 PM - 7:00 PM (Mon-Fri)</span>
                      <span className="block">Sunday unavailable</span>
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* ── RIGHT: Store image ── */}
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={vp}
              variants={slideRight}
              className="lg:w-[420px] xl:w-[480px] w-full flex-shrink-0"
            >
              <div className="relative w-full aspect-square rounded-3xl overflow-hidden shadow-2xl bg-[#f6f8f8] border border-[#e9f1f1]">
                {storeInfo?.storeImage ? (
                  <>
                    <img
                      src={getImageUrl(storeInfo.storeImage)}
                      alt="Prashant Opticals Store"
                      loading="lazy"
                      decoding="async"
                      width="800"
                      height="800"
                      className="w-full h-full object-cover"
                    />
                    {/* Gradient overlay bottom */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
                    <div className="absolute bottom-5 left-5 right-5">
                      <p className="text-white font-bold text-lg drop-shadow">
                        Prashant Opticals
                      </p>
                      <p className="text-white/80 text-sm">
                        {storeInfo?.location?.split(",")[0]}
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-4 text-[#1f7a7a]/25">
                    <span className="material-symbols-outlined text-[100px]">
                      store
                    </span>
                    <p className="text-sm font-semibold">
                      Store photo coming soon
                    </p>
                  </div>
                )}
              </div>
              {/* Below-image caption */}
              <div className="mt-4 flex items-center gap-2 text-xs text-gray-400">
                <span className="material-symbols-outlined !text-[14px]">
                  location_on
                </span>
                {storeInfo?.location || "Dibrugarh, Assam"}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section
        id="faq"
        className="py-20 bg-[#f6f8f8] border-t border-[#e9f1f1]"
      >
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={vp}
            variants={fadeUp}
            className="text-center mb-12"
          >
            <span className="inline-block bg-[#1f7a7a]/10 text-[#1f7a7a] text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-4">
              Support
            </span>
            <h2 className="text-3xl md:text-4xl font-extrabold text-[#101919] mb-3">
              Frequently Asked Questions
            </h2>
            <p className="text-[#578e8e] text-base max-w-md mx-auto">
              Answers to the questions we hear most often. Can't find yours?
              Call or WhatsApp us!
            </p>
          </motion.div>

          <div className="space-y-3">
            {faqs.map((faq, i) => {
              const isOpen = openFaq === faq._id;
              return (
                <motion.div
                  key={faq._id}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{
                    duration: 0.4,
                    delay: Math.min(i * 0.06, 0.3),
                    ease: "easeOut",
                  }}
                  className={`bg-white rounded-2xl border overflow-hidden transition-shadow duration-300
                    ${isOpen ? "border-[#1f7a7a]/30 shadow-md" : "border-[#e9f1f1] shadow-sm hover:shadow-md"}`}
                >
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : faq._id)}
                    className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left"
                  >
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center flex-shrink-0 transition-colors
                        ${isOpen ? "bg-[#1f7a7a] text-white" : "bg-[#1f7a7a]/10 text-[#1f7a7a]"}`}
                      >
                        {i + 1}
                      </span>
                      <span
                        className={`font-semibold text-sm sm:text-base transition-colors ${isOpen ? "text-[#1f7a7a]" : "text-[#101919]"}`}
                      >
                        {faq.question}
                      </span>
                    </div>
                    <span
                      className={`material-symbols-outlined text-[#1f7a7a] flex-shrink-0 transition-transform duration-300 ${isOpen ? "rotate-180" : "rotate-0"}`}
                    >
                      expand_more
                    </span>
                  </button>
                  <div
                    className={`overflow-hidden transition-[max-height,opacity] duration-300 ease-in-out
                    ${isOpen ? "max-h-[300px] opacity-100" : "max-h-0 opacity-0"}`}
                  >
                    <div className="px-6 pb-6 pt-0">
                      <div className="pl-11">
                        <p className="text-[#578e8e] text-sm leading-relaxed">
                          {faq.answer}
                        </p>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}

            {faqs.length === 0 && (
              <div className="text-center py-12 text-[#578e8e]">
                <span className="material-symbols-outlined text-5xl block mb-3 opacity-30">
                  quiz
                </span>
                FAQs loading…
              </div>
            )}
          </div>

          {/* CTA below FAQs */}
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={vp}
            variants={fadeUp}
            className="mt-10 text-center"
          >
            <p className="text-[#578e8e] text-sm mb-4">Still have questions?</p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <a
                href="tel:+917002497670"
                className="flex items-center justify-center gap-2 px-6 py-3 bg-[#1f7a7a] text-white rounded-xl text-sm font-bold hover:bg-[#1f7a7a]/90 transition-colors"
              >
                <span className="material-symbols-outlined text-base">
                  call
                </span>
                Call Us
              </a>
              <a
                href="https://wa.me/917002497670"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-6 py-3 border-2 border-[#25D366] text-[#1a8a40] rounded-xl text-sm font-bold hover:bg-[#25D366]/10 transition-colors"
              >
                <span className="material-symbols-outlined text-base">
                  chat
                </span>
                WhatsApp
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Auth Prompt Modal (shown before login for Book Appointment) */}
      <AuthPromptModal
        isOpen={showApptAuthPrompt}
        onClose={() => setShowApptAuthPrompt(false)}
        onLogin={() => setShowLoginModal(true)}
        action="appointment"
      />

      {/* Login Modal */}
      <LoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
      />

      {/* Doctor Details Modal */}
      <SmoothModal
        isOpen={!!selectedDoctor}
        onClose={() => setSelectedDoctor(null)}
      >
        {selectedDoctor && (
          <div
            className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#1f7a7a] px-6 py-5 flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center overflow-hidden flex-shrink-0">
                {selectedDoctor.photo ? (
                  <img
                    src={getImageUrl(selectedDoctor.photo)}
                    alt={selectedDoctor.name}
                    loading="lazy"
                    decoding="async"
                    width="128"
                    height="128"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="material-symbols-outlined text-white text-4xl">
                    person
                  </span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-xl font-bold text-white">
                  {selectedDoctor.name}
                </h2>
                <span className="inline-block mt-1 text-xs font-semibold bg-white/20 text-white px-2 py-0.5 rounded-full">
                  {selectedDoctor.specialization}
                </span>
              </div>
              <button
                onClick={() => setSelectedDoctor(null)}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center flex-shrink-0 transition-colors"
              >
                <span className="material-symbols-outlined text-white text-lg">
                  close
                </span>
              </button>
            </div>
            <div className="p-6 space-y-4">
              {selectedDoctor.qualifications && (
                <div className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-[#1f7a7a] mt-0.5">
                    school
                  </span>
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">
                      Qualifications
                    </p>
                    <p className="text-sm font-medium text-gray-800">
                      {selectedDoctor.qualifications}
                    </p>
                  </div>
                </div>
              )}
              {selectedDoctor.email && (
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-[#1f7a7a]">
                    mail
                  </span>
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Email</p>
                    <a
                      href={`mailto:${selectedDoctor.email}`}
                      className="text-sm font-medium text-[#1f7a7a] hover:underline break-all"
                    >
                      {selectedDoctor.email}
                    </a>
                  </div>
                </div>
              )}
              {selectedDoctor.workingDays?.length > 0 && (
                <div className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-[#1f7a7a] mt-0.5">
                    calendar_month
                  </span>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Available Days</p>
                    <div className="flex flex-wrap gap-1">
                      {selectedDoctor.workingDays.map((day) => (
                        <span
                          key={day}
                          className="text-xs bg-[#1f7a7a]/10 text-[#1f7a7a] px-2 py-0.5 rounded-full font-medium"
                        >
                          {day.slice(0, 3)}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  setSelectedDoctor(null);
                  handleBookAppointment();
                }}
                className="w-full mt-2 h-12 bg-[#1f7a7a] text-white font-bold rounded-xl hover:bg-[#1f7a7a]/90 transition-colors flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined">
                  calendar_month
                </span>
                Book Appointment
              </motion.button>
            </div>
          </div>
        )}
      </SmoothModal>
    </div>
  );
};

export default Home;
