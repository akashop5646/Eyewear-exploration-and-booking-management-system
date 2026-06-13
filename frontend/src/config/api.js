const normalizeBaseUrl = (value) => {
	if (!value || typeof value !== "string") return "";
	return value.trim().replace(/\/+$/, "");
};

const envBaseUrl = normalizeBaseUrl(import.meta.env.VITE_API_URL);

// In production, prefer an explicit backend URL if env is missing.
const API_BASE_URL =
	envBaseUrl ||
	(import.meta.env.PROD
		? "https://prashant-opticals-backend.onrender.com"
		: "http://localhost:5000");

export const API_PREFIX = `${API_BASE_URL}/api`;

export default API_BASE_URL;
