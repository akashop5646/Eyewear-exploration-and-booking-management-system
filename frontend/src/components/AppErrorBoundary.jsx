import { ErrorBoundary } from "react-error-boundary";

const ErrorFallback = ({ error }) => {
  const message = error?.message || "Unknown error";

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-red-50 p-6">
      <div className="max-w-2xl w-full rounded-xl border border-red-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-red-700 mb-3">Something went wrong</h1>
        <p className="text-red-800 break-words">Something went wrong: {message}</p>
      </div>
    </div>
  );
};

const AppErrorBoundary = ({ children }) => {
  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      {children}
    </ErrorBoundary>
  );
};

export default AppErrorBoundary;
