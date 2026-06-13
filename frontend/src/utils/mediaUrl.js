import API_BASE_URL from "../config/api";

export const resolveMediaUrl = (path, fallback = null) => {
  if (!path) return fallback;

  if (
    typeof path === "string" &&
    (path.startsWith("http") ||
      path.startsWith("blob:") ||
      path.startsWith("data:"))
  ) {
    return path;
  }

  const normalizedPath = String(path).replace(/\\/g, "/");
  return `${API_BASE_URL}${normalizedPath.startsWith("/") ? "" : "/"}${normalizedPath}`;
};
