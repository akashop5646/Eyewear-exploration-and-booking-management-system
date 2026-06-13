import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { GoogleOAuthProvider } from "@react-oauth/google";
import "./index.css";
import axios from 'axios';
import API_BASE_URL from "./config/api";
axios.defaults.baseURL = API_BASE_URL;
axios.defaults.withCredentials = true;
import App from "./App.jsx";

const MIN_LOADER_MS = 500;

const rootEl = document.getElementById("root");
const loaderStart =
  typeof window !== "undefined" && window.__LOADER_START
    ? window.__LOADER_START
    : performance.now();

if (document?.fonts?.load) {
  document.fonts
    .load('24px "Material Symbols Outlined"')
    .then(() => {
      document.documentElement.classList.add("material-icons-ready");
    })
    .catch(() => {
      // Keep ligature placeholders hidden if the font never loads.
    });
} else {
  document.documentElement.classList.add("material-icons-ready");
}

const mountApp = () => {
  createRoot(rootEl).render(
    <StrictMode>
      <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
        <App />
      </GoogleOAuthProvider>
    </StrictMode>,
  );
};

const elapsed = performance.now() - loaderStart;
const waitMs = Math.max(0, MIN_LOADER_MS - elapsed);

if (waitMs > 0) setTimeout(mountApp, waitMs);
else mountApp();
