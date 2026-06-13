const ReadyConfirmationModal = ({
  isOpen,
  order,
  processingAction,
  onClose,
  onSendEmail,
}) => {
  if (!isOpen || !order) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 bg-gray-50">
          <h3 className="text-lg font-bold text-gray-900">Confirm Ready Status</h3>
          <p className="text-sm text-gray-500 mt-0.5">
            Order #{order?._id?.slice(-8)?.toUpperCase()}
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-sm text-gray-700 leading-6">
            Mark this order as Ready for Pickup and notify the customer?
          </p>

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={onSendEmail}
              disabled={Boolean(processingAction)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {processingAction === "email" ? (
                <span className="material-symbols-outlined animate-spin text-base">
                  progress_activity
                </span>
              ) : (
                <span className="material-symbols-outlined text-base">mail</span>
              )}
              Send Email & Mark Ready
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={Boolean(processingAction)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 text-sm font-medium hover:bg-gray-50 disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReadyConfirmationModal;
