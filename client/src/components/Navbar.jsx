import { useEffect, useState } from "react";
import { fetchNotifications } from "../api";
import { useAuth } from "../context/AuthContext";

const NAV_LINKS = ["Dashboard"];

export default function Navbar() {
  const [active, setActive] = useState("Dashboard");
  const [unread, setUnread] = useState(0);
  const { user, factory, logout, isAuthenticated } = useAuth();

  useEffect(() => {
    if (!isAuthenticated) return;
    const load = () =>
      fetchNotifications()
        .then((data) => setUnread(data.filter((n) => !n.read).length))
        .catch(() => {});
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, [isAuthenticated]);

  const initials = factory?.name
    ? factory.name.split(" ").map((w) => w[0]).join("").slice(0, 3).toUpperCase()
    : "??";

  return (
    <nav className="w-full bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
          <path d="M12 2C8 2 4 6 4 10c0 5 8 12 8 12s8-7 8-12c0-4-4-8-8-8z" fill="#2D7A4F" opacity=".3"/>
          <path d="M12 4c0 0-4 4-4 8 0 2.2 1.8 4 4 4s4-1.8 4-4c0-4-4-8-4-8z" fill="#2D7A4F"/>
          <path d="M12 8 Q14 10 12 14 Q10 10 12 8Z" fill="white"/>
        </svg>
        <span className="text-xl font-bold" style={{ color: "#2D7A4F" }}>EcoLink</span>
      </div>

      <div className="hidden md:flex items-center gap-6">
        {NAV_LINKS.map((link) => (
          <button
            key={link}
            onClick={() => setActive(link)}
            className={`text-sm font-medium pb-1 transition-colors ${
              active === link
                ? "text-green-700 border-b-2 border-green-700"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            {link}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-4">
        {isAuthenticated ? (
          <>
            <button
              className="relative p-1"
              onClick={() => {
                const el = document.getElementById("notifications-panel");
                if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              <svg width="22" height="22" fill="none" stroke="#6B7B74" strokeWidth="2" viewBox="0 0 24 24">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
              </svg>
              {unread > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] rounded-full w-4 h-4 flex items-center justify-center">
                  {unread}
                </span>
              )}
            </button>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-green-700 flex items-center justify-center text-white text-xs font-bold">
                {initials}
              </div>
              <div className="hidden sm:block">
                <span className="text-sm font-medium text-gray-700">{factory?.name || user?.email}</span>
              </div>
            </div>
            <button onClick={logout} className="text-xs text-gray-500 hover:text-red-500 transition-colors">
              Logout
            </button>
          </>
        ) : (
          <div className="flex gap-2">
            <a href="/login" className="text-sm text-green-700 font-medium hover:underline">Login</a>
            <a href="/register" className="text-sm bg-green-700 text-white px-3 py-1 rounded-lg hover:bg-green-800">Register</a>
          </div>
        )}
      </div>
    </nav>
  );
}
