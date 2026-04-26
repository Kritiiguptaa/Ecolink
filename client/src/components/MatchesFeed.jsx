import { useEffect, useState, useCallback } from "react";
import { fetchMatches, approveMatch, rejectMatch, counterMatch } from "../api";
import { useAuth } from "../context/AuthContext";

const STATUS_STYLES = {
  active: "bg-green-100 text-green-700",
  pending: "bg-amber-100 text-amber-700",
  completed: "bg-gray-100 text-gray-600",
  confirmed: "bg-green-100 text-green-700",
  matched: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-600",
  seller_approved: "bg-blue-100 text-blue-700",
  buyer_approved: "bg-blue-100 text-blue-700",
};

function timeAgo(date) {
  if (!date) return "just now";
  const diff = Date.now() - new Date(date).getTime();
  if (diff <= 60000) return "just now";
  const h = Math.floor(diff / 3600000);
  if (h < 24) return `${h || 1} hour${h !== 1 ? "s" : ""} ago`;
  const d = Math.floor(diff / 86400000);
  return `${d} day${d !== 1 ? "s" : ""} ago`;
}

export default function MatchesFeed() {
  const [matches, setMatches] = useState([]);
  const [counterData, setCounterData] = useState({});
  const [highlightId, setHighlightId] = useState(null);
  const { isAuthenticated, factory } = useAuth();

  const load = useCallback(() => {
    fetchMatches({ limit: 5 }).then(setMatches).catch(() => {});
  }, [isAuthenticated]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const onFocus = (e) => {
      const matchId = e.detail?.matchId;
      if (!matchId) return;
      const el = document.getElementById(`match-card-${matchId}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        setHighlightId(matchId);
        setTimeout(() => setHighlightId(null), 2000);
      }
    };
    window.addEventListener("ecolink:focus-match", onFocus);
    return () => window.removeEventListener("ecolink:focus-match", onFocus);
  }, []);

  const handleApprove = async (id) => {
    await approveMatch(id).catch(() => {});
    load();
  };

  const handleReject = async (id) => {
    await rejectMatch(id).catch(() => {});
    load();
  };

  const handleCounter = async (id) => {
    const data = counterData[id] || {};
    await counterMatch(id, {
      quantity: data.quantity,
      price_per_tonne: data.price_per_tonne,
      message: data.message,
      currency: "INR",
    }).catch(() => {});
    setCounterData((d) => ({ ...d, [id]: { quantity: "", price_per_tonne: "", message: "" } }));
    load();
  };

  const isPending = (m) => {
    if (!isAuthenticated || !factory?._id) return false;
    const fid = factory._id;
    const involved = m.seller_id?._id === fid || m.buyer_id?._id === fid;
    return involved && ["pending", "seller_approved", "buyer_approved"].includes(m.status);
  };

  const getLastOffer = (m) => (m.offers && m.offers.length > 0 ? m.offers[m.offers.length - 1] : null);
  const lastOfferTime = (m) => getLastOffer(m)?.created_at || m.matched_at;
  const isUserSeller = (m) => factory?._id && m.seller_id?._id === factory._id;
  const userApproved = (m) => (isUserSeller(m) ? m.seller_approved : m.buyer_approved);

  const approved = matches.filter((m) => ["matched", "confirmed", "active", "completed"].includes(m.status));
  const pending = matches.filter((m) => !["matched", "confirmed", "active", "completed"].includes(m.status));

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 h-full">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-gray-700">Recent Matches</h2>
        <span className="bg-green-700 text-white text-xs px-2 py-0.5 rounded-full">{matches.length}</span>
      </div>

      {matches.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-gray-400">
          <svg width="40" height="40" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24" className="mb-2">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
          </svg>
          <p className="text-sm">No matches yet</p>
        </div>
      ) : (
        <div className="space-y-4">
          {approved.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-gray-500 mb-2">Approved Deals</h3>
              <div className="space-y-3">
                {approved.map((m) => (
                  <div
                    id={`match-card-${m._id}`}
                    key={m._id}
                    className={`border rounded-lg p-3 transition-colors ${highlightId === m._id ? "border-green-400 bg-green-50" : "border-gray-100"}`}
                  >
                    <div className="flex items-center gap-1 text-sm font-semibold text-gray-800 mb-1">
                      <span>{m.seller_id?.name}</span>
                      <svg width="14" height="14" fill="none" stroke="#2D7A4F" strokeWidth="2" viewBox="0 0 24 24">
                        <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                      </svg>
                      <span>{m.buyer_id?.name}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs mb-1">
                      <span className="bg-green-100 text-green-800 px-2 py-0.5 rounded-full">{m.material}</span>
                      <span className="text-gray-600">{m.requested_quantity || m.quantity} tonnes</span>
                      {m.offered_price_per_tonne != null && (
                        <span className="text-gray-500">₹{m.offered_price_per_tonne}/tonne</span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500">
                      Approved with {m.seller_id?.name} ↔ {m.buyer_id?.name}
                    </div>
                    <div className="flex items-center justify-between text-xs text-gray-400">
                      <span>{timeAgo(lastOfferTime(m))}</span>
                      <span className={`px-2 py-0.5 rounded-full font-medium ${STATUS_STYLES[m.status] || ""}`}>{m.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {pending.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-gray-500 mb-2">Pending Negotiations</h3>
              <div className="space-y-3">
                {pending.map((m) => (
                  <div
                    id={`match-card-${m._id}`}
                    key={m._id}
                    className={`border rounded-lg p-3 transition-colors ${highlightId === m._id ? "border-green-400 bg-green-50" : "border-gray-100"}`}
                  >
                    <div className="flex items-center gap-1 text-sm font-semibold text-gray-800 mb-1">
                      <span>{m.seller_id?.name}</span>
                      <svg width="14" height="14" fill="none" stroke="#2D7A4F" strokeWidth="2" viewBox="0 0 24 24">
                        <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                      </svg>
                      <span>{m.buyer_id?.name}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs mb-2">
                      <span className="bg-green-100 text-green-800 px-2 py-0.5 rounded-full">{m.material}</span>
                      <span className="text-gray-600">{m.requested_quantity || m.quantity} tonnes</span>
                      {m.offered_price_per_tonne != null && (
                        <span className="text-gray-500">₹{m.offered_price_per_tonne}/tonne</span>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-xs text-gray-400 mb-2">
                      <span>{timeAgo(lastOfferTime(m))}</span>
                      <span className={`px-2 py-0.5 rounded-full font-medium ${STATUS_STYLES[m.status] || ""}`}>{m.status}</span>
                    </div>
                    {isPending(m) && (
                      <div className="space-y-2">
                        {userApproved(m) ? (
                          <div className="text-xs text-gray-600 bg-gray-50 border border-gray-100 rounded-md px-2 py-2">
                            You approved {m.requested_quantity || m.quantity} tonnes
                            {m.offered_price_per_tonne != null && (
                              <> · ₹{m.offered_price_per_tonne}/tonne</>
                            )}
                          </div>
                        ) : getLastOffer(m)?.by === (factory?._id === m.seller_id?._id ? "seller" : "buyer") ? (
                          <div className="text-xs text-gray-600 bg-gray-50 border border-gray-100 rounded-md px-2 py-2">
                            Last offer sent: {getLastOffer(m)?.quantity || m.requested_quantity || m.quantity} tonnes
                            {getLastOffer(m)?.price_per_tonne != null && (
                              <> · ₹{getLastOffer(m)?.price_per_tonne}/tonne</>
                            )}
                          </div>
                        ) : (
                          <>
                            <div className="flex gap-2">
                              <input
                                type="number"
                                className="flex-1 border rounded px-2 py-1 text-xs"
                                placeholder="Quantity"
                                value={counterData[m._id]?.quantity || ""}
                                onChange={(e) => setCounterData((d) => ({ ...d, [m._id]: { ...d[m._id], quantity: e.target.value } }))}
                              />
                              <input
                                type="number"
                                className="flex-1 border rounded px-2 py-1 text-xs"
                                placeholder="Price/tonne"
                                value={counterData[m._id]?.price_per_tonne || ""}
                                onChange={(e) => setCounterData((d) => ({ ...d, [m._id]: { ...d[m._id], price_per_tonne: e.target.value } }))}
                              />
                            </div>
                            <input
                              className="w-full border rounded px-2 py-1 text-xs"
                              placeholder="Message (optional)"
                              value={counterData[m._id]?.message || ""}
                              onChange={(e) => setCounterData((d) => ({ ...d, [m._id]: { ...d[m._id], message: e.target.value } }))}
                            />
                            <div className="flex gap-2">
                              <button onClick={() => handleCounter(m._id)} className="flex-1 border border-green-600 text-green-700 text-xs py-1 rounded-md hover:bg-green-50">Counter Offer</button>
                              <button onClick={() => handleApprove(m._id)} className="flex-1 bg-green-600 text-white text-xs py-1 rounded-md hover:bg-green-700">Approve</button>
                              <button onClick={() => handleReject(m._id)} className="flex-1 bg-red-500 text-white text-xs py-1 rounded-md hover:bg-red-600">Decline</button>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
