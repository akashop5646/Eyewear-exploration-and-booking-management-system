const RouteLoader = () => {
  return (
    <div className="w-full min-h-[40vh] flex items-center justify-center px-4 py-16 bg-[#f6f8f8]">
      <div className="flex flex-col items-center gap-4">
        <div className="relative h-11 w-11">
          <span className="absolute inset-0 rounded-full border-2 border-[#1f7a7a]/20"></span>
          <span className="absolute inset-0 rounded-full border-2 border-transparent border-t-[#1f7a7a] animate-spin"></span>
        </div>
        <p className="text-sm font-semibold tracking-wide text-[#578e8e]">
          Loading
        </p>
      </div>
    </div>
  );
};

export default RouteLoader;
