import { createContext, useState, useContext, useEffect } from "react";
import axios from "axios";
import { googleLogout } from "@react-oauth/google";

const AuthContext = createContext();
const AUTH_STATUS_KEY = "authStatusNotice";

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedUser = localStorage.getItem("userInfo");
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
    setLoading(false);
  }, []);

  const login = async (email, password, name = null, isRegister = false) => {
    try {
      const config = {
        headers: {
          "Content-Type": "application/json",
        },
      };

      let data;

      if (isRegister) {
        // Register new user
        const response = await axios.post(
          "/api/auth/register",
          {
            name,
            email,
            password,
          },
          config,
        );
        data = response.data;
      } else {
        // Login existing user
        const response = await axios.post(
          "/api/auth/login",
          {
            email,
            password,
          },
          config,
        );
        data = response.data;
      }

      setUser(data);
      localStorage.setItem("userInfo", JSON.stringify(data));
      sessionStorage.setItem(AUTH_STATUS_KEY, "signin");
      return data;
    } catch (error) {
      console.error(error);
      const message = error.response?.data?.message || error.message;
      throw new Error(message);
    }
  };

  const logout = () => {
    try {
      googleLogout();
      if (window?.google?.accounts?.id?.disableAutoSelect) {
        window.google.accounts.id.disableAutoSelect();
      }
    } catch (err) {
      console.warn("Google logout cleanup failed:", err);
    }
    localStorage.removeItem("userInfo");
    localStorage.removeItem("luminar_cart");
    sessionStorage.setItem(AUTH_STATUS_KEY, "signout");
    window.dispatchEvent(new Event("auth:logout"));
    setUser(null);
  };

  const updateProfile = async (profileData) => {
    try {
      const config = {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
      };

      const { data } = await axios.put(
        "/api/auth/profile",
        {
          userId: user._id,
          ...profileData,
        },
        config,
      );

      const updatedUser = { ...user, ...data };
      setUser(updatedUser);
      localStorage.setItem("userInfo", JSON.stringify(updatedUser));
      return updatedUser;
    } catch (error) {
      console.error(error);
      throw error;
    }
  };

  // Direct user state update (for when profile is updated)
  const updateUser = (userData) => {
    const updatedUser = { ...user, ...userData };
    setUser(updatedUser);
    localStorage.setItem("userInfo", JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{ user, login, logout, updateProfile, updateUser, loading }}
    >
      {children}
    </AuthContext.Provider>
  );
};
