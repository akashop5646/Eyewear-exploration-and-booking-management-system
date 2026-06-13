import { useEffect, useRef, useState } from "react";

const Footer = () => {
  const [isDevPopoverOpen, setIsDevPopoverOpen] = useState(false);
  const devPopoverRef = useRef(null);

  const timings = [
    { day: "Mon – Sat", slots: ["9:00 AM – 8:00 PM"] },
    { day: "Sunday", slots: ["Closed"] },
  ];

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        devPopoverRef.current &&
        !devPopoverRef.current.contains(event.target)
      ) {
        setIsDevPopoverOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
    };
  }, []);

  return (
    <footer className="bg-[#101919] text-white">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 relative">
        <div
          ref={devPopoverRef}
          className="absolute top-4 left-4 sm:left-6 lg:left-8 z-30"
        >
          <button
            type="button"
            onClick={() => setIsDevPopoverOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 text-xs sm:text-sm text-white/60 hover:text-[#5ecece] transition-colors"
            aria-expanded={isDevPopoverOpen}
            aria-controls="developer-credit-popover"
          >
            <span>Designed and developed by</span>
            <span
              className="inline-flex items-center gap-0.5 text-[13px] text-white/65"
              aria-hidden="true"
            >
              <span>&lt;</span>
              <span className="w-4 h-4 rounded-full border border-white/40 inline-flex items-center justify-center text-[10px] font-semibold leading-none">
                i
              </span>
              <span>&gt;</span>
            </span>
          </button>

          {isDevPopoverOpen && (
            <div
              id="developer-credit-popover"
              className="absolute bottom-full left-0 mb-2 w-[260px] max-w-[80vw] rounded-lg border border-white/15 bg-[#0f1717]/95 backdrop-blur-sm shadow-xl p-3"
            >
              <p className="text-[11px] uppercase tracking-wider text-white/40 mb-2">
                Developer Credits
              </p>
              <div className="space-y-1.5 text-sm text-white/85">
                <a
                  href="https://saustav.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#5ecece] hover:text-[#83e5e5] transition-colors"
                >
                  Saustav Chakraborty
                  <span className="material-symbols-outlined text-[14px]">
                    open_in_new
                  </span>
                </a>
                <p>Nandita Kalita</p>
                <p>Nupur Sonowal</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main footer grid */}
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Brand column */}
        <div className="lg:col-span-1 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#1f7a7a] text-3xl">
              visibility
            </span>
            <span className="text-xl font-bold tracking-tight">
              Prashant Opticals
            </span>
          </div>
          <p className="text-white/60 text-sm leading-relaxed">
            Your trusted destination for premium eyewear — crafted for your
            unique vision since 1997.
          </p>
          <div className="flex gap-3 mt-1">
            {/* Social placeholders */}
            {["facebook", "language", "phone_in_talk"].map((icon) => (
              <span
                key={icon}
                className="w-9 h-9 rounded-full border border-white/20 flex items-center justify-center hover:border-[#1f7a7a] hover:bg-[#1f7a7a]/10 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-white/60 text-[18px]">
                  {icon}
                </span>
              </span>
            ))}
          </div>
        </div>

        {/* Visit Us column */}
        <div className="flex flex-col gap-3">
          <h4 className="text-base font-bold text-white mb-1 uppercase tracking-wider">
            Visit Us
          </h4>

          <div className="flex items-start gap-2 text-white/70 text-sm">
            <span className="material-symbols-outlined text-[#1f7a7a] text-[18px] mt-0.5 flex-shrink-0">
              location_on
            </span>
            <span>
              Near Srishti Hospital, Paltan Bazaar,
              <br />
              Dibrugarh, Assam – 786005, India
            </span>
          </div>

          <div className="mt-1">
            <p className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">
              Opening Hours
            </p>
            <div className="flex flex-col gap-1.5">
              {timings.map(({ day, slots }) => (
                <div
                  key={day}
                  className="flex items-start justify-between gap-4"
                >
                  <span className="text-sm text-white/60 flex-shrink-0 min-w-[80px]">
                    {day}
                  </span>
                  <div className="text-right">
                    {slots.map((s, i) => (
                      <p
                        key={i}
                        className={`text-sm ${s === "Closed" ? "text-red-400 font-medium" : "text-white/80"}`}
                      >
                        {s}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Contact column */}
        <div className="flex flex-col gap-3">
          <h4 className="text-base font-bold text-white mb-1 uppercase tracking-wider">
            Contact
          </h4>
          <a
            href="tel:+917002497670"
            className="flex items-center gap-2 text-white/70 hover:text-[#1f7a7a] transition-colors text-sm group"
          >
            <span className="material-symbols-outlined text-[#1f7a7a] text-[18px]">
              call
            </span>
            +91 70024 97670
          </a>
          <a
            href="mailto:Paulpriyankamamon@gmail.com"
            className="flex items-center gap-2 text-white/70 hover:text-[#1f7a7a] transition-colors text-sm break-all group"
          >
            <span className="material-symbols-outlined text-[#1f7a7a] text-[18px] flex-shrink-0">
              mail
            </span>
            paulpriyankamamon@gmail.com
          </a>
          <a
            href="https://maps.app.goo.gl/mvGZb5YrjJGaNTrz5"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 mt-2 text-xs font-semibold text-[#1f7a7a] hover:text-[#5ecece] transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">
              open_in_new
            </span>
            Get Directions
          </a>
        </div>

        {/* Map column */}
        <div className="flex flex-col gap-3">
          <h4 className="text-base font-bold text-white mb-1 uppercase tracking-wider">
            Find Us
          </h4>
          <div className="w-full h-44 rounded-xl overflow-hidden border border-white/10">
            <iframe
              title="Prashant Opticals Location"
              src="https://www.google.com/maps?q=Paltan+Bazaar,+Dibrugarh,+Assam&output=embed&z=16"
              width="100%"
              height="100%"
              style={{ border: 0 }}
              allowFullScreen=""
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            ></iframe>
          </div>
          <a
            href="https://maps.app.goo.gl/mvGZb5YrjJGaNTrz5"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-white/40 hover:text-white/70 transition-colors text-center"
          >
            View larger map ↗
          </a>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-white/10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex items-center justify-center">
          <p className="text-white/40 text-xs">
            © {new Date().getFullYear()} Prashant Opticals. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
