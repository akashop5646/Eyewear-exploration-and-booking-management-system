import { createContext, useState, useContext, useEffect } from "react";
import axios from "axios";
import { API_PREFIX } from "../config/api";

const AdminContext = createContext();

export const useAdmin = () => useContext(AdminContext);

export const AdminProvider = ({ children }) => {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedAdmin = localStorage.getItem("adminInfo");
    if (storedAdmin) {
      try {
        setAdmin(JSON.parse(storedAdmin));
      } catch (error) {
        console.error("Invalid adminInfo in localStorage. Clearing it.", error);
        localStorage.removeItem("adminInfo");
      }
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    try {
      const { data } = await axios.post("/api/admin/login", {
        email,
        password,
      });
      setAdmin(data);
      localStorage.setItem("adminInfo", JSON.stringify(data));
      return data;
    } catch (error) {
      const message = error.response?.data?.message || "Login failed";
      throw new Error(message);
    }
  };

  const googleLogin = async (accessToken) => {
    try {
      const { data } = await axios.post("/api/admin/google", {
        accessToken,
      });
      setAdmin(data);
      localStorage.setItem("adminInfo", JSON.stringify(data));
      return data;
    } catch (error) {
      const message = error.response?.data?.message || "Google sign-in failed";
      throw new Error(message);
    }
  };

  const logout = () => {
    localStorage.removeItem("adminInfo");
    setAdmin(null);
  };

  const updateAdminProfile = (patch) => {
    setAdmin((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...patch };
      localStorage.setItem("adminInfo", JSON.stringify(updated));
      return updated;
    });
  };

  // API helper with auth header
  const adminApi = axios.create({
    baseURL: `${API_PREFIX}/admin`,
  });

  adminApi.interceptors.request.use((config) => {
    if (admin?.token) {
      config.headers.Authorization = `Bearer ${admin.token}`;
    }
    return config;
  });

  adminApi.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response?.status === 401) {
        logout();
      }
      return Promise.reject(error);
    }
  );

  return (
    <AdminContext.Provider
      value={{
        admin,
        login,
        googleLogin,
        logout,
        loading,
        adminApi,
        updateAdminProfile,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
};
