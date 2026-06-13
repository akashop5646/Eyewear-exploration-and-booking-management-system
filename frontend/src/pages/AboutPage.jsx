import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import StoreGallery from "../components/StoreGallery";
import { resolveMediaUrl } from "../utils/mediaUrl";

const AboutPage = () => {
  const [storeInfo, setStoreInfo] = useState(null);

  useEffect(() => {
    const fetchStoreInfo = async () => {
      try {
        const { data } = await axios.get("/api/admin/store-info");
        setStoreInfo(data || null);
      } catch (error) {
        setStoreInfo(null);
      }
    };

    fetchStoreInfo();
  }, []);

  return (
    <div className="bg-[#f4f8f8] min-h-screen">
      <section className="relative overflow-hidden border-b border-[#dfebeb] bg-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(31,122,122,0.12),_transparent_55%)]" />
        <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 lg:py-20">
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#101919] text-center lg:text-left"
          >
            Our Gallery & Story
          </motion.h1>
        </div>
      </section>

      <section className="py-10 sm:py-14 lg:py-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <StoreGallery />
        </div>
      </section>

      <section id="about-us" className="pb-16 sm:pb-20">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white border border-[#e5efef] rounded-3xl shadow-sm p-6 sm:p-8 lg:p-10">
            <div className="flex flex-col lg:flex-row gap-10 lg:gap-14 items-start">
              <div className="flex-1 w-full">
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border-4 border-[#1f7a7a]/20 bg-[#f1f7f7] flex items-center justify-center">
                    {storeInfo?.ownerImage ? (
                      <img
                        src={resolveMediaUrl(storeInfo.ownerImage)}
                        alt={storeInfo.ownerName || "Store owner"}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="material-symbols-outlined text-[#1f7a7a]/35 text-5xl">
                        person
                      </span>
                    )}
                  </div>
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-[#101919]">
                      {storeInfo?.ownerName || "Prashant Sharma"}
                    </h2>
                    <p className="mt-1 text-sm text-[#1f7a7a] font-semibold italic">
                      &ldquo;
                      {storeInfo?.punchline ||
                        "Seeing the world clearly — one pair at a time."}
                      &rdquo;
                    </p>
                  </div>
                </div>

                <p className="text-[#4d7777] leading-relaxed text-sm sm:text-base">
                  {storeInfo?.description ||
                    "Prashant Opticals has been a trusted name in eye care in Dibrugarh. We combine personalized guidance, quality eyewear, and dependable after-sales support to help every customer see and feel their best."}
                </p>

                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {storeInfo?.ownerContact && (
                    <a
                      href={`tel:${storeInfo.ownerContact}`}
                      className="flex items-center gap-3 text-sm text-[#2d4f4f] hover:text-[#1f7a7a] transition-colors"
                    >
                      <span className="w-9 h-9 rounded-full bg-[#1f7a7a]/10 flex items-center justify-center">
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
                      className="flex items-center gap-3 text-sm text-[#2d4f4f] hover:text-[#1f7a7a] transition-colors"
                    >
                      <span className="w-9 h-9 rounded-full bg-[#1f7a7a]/10 flex items-center justify-center">
                        <span className="material-symbols-outlined text-[#1f7a7a] !text-[18px]">
                          mail
                        </span>
                      </span>
                      {storeInfo.ownerEmail}
                    </a>
                  )}
                </div>

                {storeInfo?.services?.length > 0 && (
                  <div className="mt-6">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">
                      Services Offered
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {storeInfo.services.map((service) => (
                        <span
                          key={service}
                          className="flex items-center gap-1.5 text-xs font-semibold bg-[#1f7a7a]/10 text-[#1f7a7a] px-3 py-1.5 rounded-full"
                        >
                          <span className="material-symbols-outlined !text-[13px]">
                            check_circle
                          </span>
                          {service}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-6 rounded-2xl border border-[#dce9e9] bg-[#f6fbfb] p-4 sm:p-5">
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
              </div>

              <div className="w-full lg:w-[420px] xl:w-[460px] flex-shrink-0">
                <div className="relative w-full aspect-square rounded-3xl overflow-hidden border border-[#deebeb] bg-[#f2f7f7]">
                  {storeInfo?.storeImage ? (
                    <>
                      <img
                        src={resolveMediaUrl(storeInfo.storeImage)}
                        alt="Prashant Opticals Store"
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                      <div className="absolute bottom-4 left-4 right-4 text-white">
                        <p className="text-lg font-bold">Prashant Opticals</p>
                        <p className="text-xs text-white/85">
                          {storeInfo?.location?.split(",")?.[0] || "Dibrugarh"}
                        </p>
                      </div>
                    </>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-[#1f7a7a]/35">
                      <span className="material-symbols-outlined text-7xl">store</span>
                      <p className="text-sm font-semibold">Store photo coming soon</p>
                    </div>
                  )}
                </div>

                {storeInfo?.location && (
                  <div className="mt-4 flex items-start gap-2 text-sm text-[#578e8e]">
                    <span className="material-symbols-outlined !text-[18px] mt-0.5 text-[#1f7a7a]">
                      location_on
                    </span>
                    <span>{storeInfo.location}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default AboutPage;
