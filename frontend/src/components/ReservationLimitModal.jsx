import SmoothModal from "./SmoothModal";

const ReservationLimitModal = ({
  isOpen,
  onClose,
  whatsappUrl = "https://wa.me/917002497670",
  phoneNumber = "+917002497670",
  title = "Reservation Limit Reached",
  message = "You have reached the maximum reservation limit. If you believe this has been done by mistake, please contact us for immediate assistance.",
}) => {
  return (
    <SmoothModal isOpen={isOpen} onClose={onClose}>
      <div
        className="bg-white p-6 sm:p-8 rounded-2xl max-w-lg w-full text-center shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <span className="material-symbols-outlined text-3xl text-red-600">
            error
          </span>
        </div>

        <h3 className="text-2xl font-bold text-gray-900 mb-3">{title}</h3>
        <p className="text-gray-600 mb-6 leading-relaxed">{message}</p>

        <div className="grid gap-3 sm:grid-cols-2 mb-4">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 bg-green-500 text-white px-4 py-3 rounded-xl font-semibold hover:bg-green-600 transition-colors"
          >
            <span className="material-symbols-outlined">chat</span>
            Contact on WhatsApp
          </a>
          <a
            href={`tel:${phoneNumber}`}
            className="inline-flex items-center justify-center gap-2 bg-primary text-white px-4 py-3 rounded-xl font-semibold hover:bg-primary/90 transition-colors"
          >
            <span className="material-symbols-outlined">call</span>
            Make a Quick Call
          </a>
        </div>

        <button
          onClick={onClose}
          className="w-full border border-gray-200 text-gray-700 px-4 py-3 rounded-xl font-semibold hover:bg-gray-50 transition-colors"
        >
          Close
        </button>
      </div>
    </SmoothModal>
  );
};

export default ReservationLimitModal;
