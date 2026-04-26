import { useEffect, useState, useCallback } from "react";
import { fetchNotifications, markNotificationRead, markAllNotificationsRead } from "../api";
import { useAuth } from "../context/AuthContext";

const TYPE_DOT = {
  match: "bg-green-500",
  match_request: "bg-green-500",
  match_counter: "bg-amber-500",
  match_approved: "bg-blue-500",
  match_confirmed: "bg-green-600",
  match_rejected: "bg-red-500",
  delivery: "bg-blue-500",
  expiry: "bg-amber-500",
  system: "bg-gray-500",
};

function timeAgo(date) {
  const diff = Date.now() - new Date(date).getTime();
  const h = Math.floor(diff / 3600000);
  if (h < 24) return `${h || 1}h ago`;
  return `${Math.floor(diff / 86400000)}d ago`;
}

export default function NotificationsPanel() {
  const [notifications, setNotifications] = useState([]);
  const [collapsed, setCollapsed] = useState(false);
  const { isAuthenticated } = useAuth();

  const load = useCallback(() => {
    if (!isAuthenticated) return;
    fetchNotifications().then(setNotifications).catch(() => {});
  }, [isAuthenticated]);

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, [load]);

  const handleRead = async (id) => {
    await markNotificationRead(id).catch(() => {});
    setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, read: true } : n)));
  };

  const handleClick = async (n) => {
    if (!n.read) await handleRead(n._id);
    if (n.match_id) {
      window.dispatchEvent(new CustomEvent("ecolink:focus-match", { detail: { matchId: n.match_id } }));
    }
  };

  const handleMarkAll = async () => {
    await markAllNotificationsRead().catch(() => {});
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div id="notifications-panel" className="bg-white rounded-xl shadow-sm border border-gray-100">
      <div
        className="flex items-center justify-between p-4 cursor-pointer"
        onClick={() => setCollapsed(!collapsed)}
      >
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-gray-700">Notifications</h2>
          {unreadCount > 0 && (
            <span className="bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">{unreadCount}</span>
          )}
        </div>
        <svg
          width="16" height="16" fill="none" stroke="#6B7B74" strokeWidth="2" viewBox="0 0 24 24"
          className={`transition-transform ${collapsed ? "" : "rotate-180"}`}
        >
          <polyline points="18 15 12 9 6 15"/>
        </svg>
      </div>

      {!collapsed && (
        <div className="px-4 pb-4">
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {notifications.map((n) => (
              <div
                key={n._id}
                onClick={() => handleClick(n)}
                className={`flex gap-3 p-3 rounded-lg cursor-pointer transition-colors ${
                  n.read ? "bg-[#F9FAFB]" : "bg-white border-l-4 border-green-500 shadow-sm"
                }`}
              >
                <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${TYPE_DOT[n.type] || "bg-gray-400"}`} />
                <div className="flex-1 min-w-0">
                  <p className={`text-xs ${n.read ? "text-gray-500" : "text-gray-800 font-medium"}`}>{n.message}</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">{timeAgo(n.created_at)}</p>
                </div>
              </div>
            ))}
            {notifications.length === 0 && (
              <p className="text-center text-gray-400 text-sm py-4">No notifications</p>
            )}
          </div>
          {unreadCount > 0 && (
            <button onClick={handleMarkAll} className="mt-3 text-xs text-green-700 hover:underline w-full text-center">
              Mark all as read
            </button>
          )}
        </div>
      )}
    </div>
  );
}
