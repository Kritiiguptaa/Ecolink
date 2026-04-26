import { createContext, useContext, useState, useEffect } from "react";
import axios from "axios";

const AuthContext = createContext(null);
const api = axios.create({ baseURL: "http://localhost:5000" });

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [factory, setFactory] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem("ecolink_auth");
    if (stored) {
      try {
        const { token: t, user: u, factory: f } = JSON.parse(stored);
        setToken(t);
        setUser(u);
        setFactory(f);
        api
          .get("/api/auth/me", { headers: { Authorization: `Bearer ${t}` } })
          .then((res) => {
            setUser(res.data.data.user);
            setFactory(res.data.data.factory);
          })
          .catch(() => {
            localStorage.removeItem("ecolink_auth");
            setToken(null);
            setUser(null);
            setFactory(null);
          });
      } catch {
        localStorage.removeItem("ecolink_auth");
      }
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    const res = await api.post("/api/auth/login", { email, password });
    const { token: t, user: u, factory: f } = res.data.data;
    localStorage.setItem("ecolink_auth", JSON.stringify({ token: t, user: u, factory: f }));
    setToken(t);
    setUser(u);
    setFactory(f);
    return res.data.data;
  };

  const logout = () => {
    localStorage.removeItem("ecolink_auth");
    setToken(null);
    setUser(null);
    setFactory(null);
  };

  return (
    <AuthContext.Provider value={{ user, factory, token, login, logout, loading, isAuthenticated: !!token }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
