import { useEffect, useMemo, useState } from "react";
import { fetchMatches, fetchFactories, fetchListings, findMatches, requestMatch } from "../api";
import { useAuth } from "../context/AuthContext";

const SELLER_POSITIONS = [60, 140, 220, 300, 380];
const BUYER_POSITIONS = [60, 140, 220, 300, 380];
const SELLER_X = 40;
const BUYER_X = 700;

export default function SymbiosisMap() {
  const [matches, setMatches] = useState([]);
  const [sellers, setSellers] = useState([]);
  const [buyers, setBuyers] = useState([]);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [popup, setPopup] = useState(null);

  // Find Matches panel state
  const [showFinder, setShowFinder] = useState(false);
  const [searchMaterial, setSearchMaterial] = useState("");
  const [finding, setFinding] = useState(false);
  const [matchResult, setMatchResult] = useState(null);
  const [findError, setFindError] = useState("");
  const [page, setPage] = useState(1);
  const [requesting, setRequesting] = useState(false);
  const [requestMsg, setRequestMsg] = useState("");

  const { isAuthenticated, user, factory } = useAuth();

  useEffect(() => {
    Promise.all([
      fetchMatches(),
      fetchFactories({ type: "seller" }),
      fetchFactories({ type: "buyer" }),
      fetchListings({ status: "active" }),
    ])
      .then(([m, s, b, l]) => {
        setMatches(m);
        setListings(l);

        if (factory?._id) {
          const related = m.filter(
            (x) => x.seller_id?._id === factory._id || x.buyer_id?._id === factory._id
          );
          const sellerMap = new Map();
          const buyerMap = new Map();
          related.forEach((x) => {
            if (x.seller_id?._id) sellerMap.set(x.seller_id._id, x.seller_id);
            if (x.buyer_id?._id) buyerMap.set(x.buyer_id._id, x.buyer_id);
          });
          setSellers(Array.from(sellerMap.values()));
          setBuyers(Array.from(buyerMap.values()));
          return;
        }

        setSellers(s.slice(0, 5));
        setBuyers(b.slice(0, 5));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [factory?._id]);

  const searchMatchesFn = async (p = 1) => {
    setFinding(true);
    setFindError("");
    setRequestMsg("");
    try {
      const result = await findMatches({ material: searchMaterial || undefined, page: p });
      setMatchResult(result);
      setPage(p);
    } catch {
      setFindError("Could not find matches. Make sure you are logged in.");
    } finally {
      setFinding(false);
    }
  };

  const handleRequest = async () => {
    if (!matchResult?.match) return;
    setRequesting(true);
    setRequestMsg("");
    try {
      const m = matchResult.match;
      await requestMatch({
        listing_id: m.listing?._id,
        buyer_factory_id: user?.role === "buyer" ? factory?._id : undefined,
        seller_factory_id: user?.role === "seller" ? factory?._id : undefined,
      });
      setRequestMsg("Match request sent successfully!");
    } catch (err) {
      setRequestMsg(err.response?.data?.error || "Failed to send request");
    } finally {
      setRequesting(false);
    }
  };

  const getSellerIndex = (id) => sellers.findIndex((s) => s._id === id);
  const getBuyerIndex = (id) => buyers.findIndex((b) => b._id === id);

  const isHighlighted = (match) => {
    if (!selected) return true;
    return match.seller_id?._id === selected || match.buyer_id?._id === selected;
  };

  const suggestedMatches = useMemo(() => {
    if (factory?._id) return [];
    if (matches.length > 0) return [];
    if (sellers.length === 0 || buyers.length === 0 || listings.length === 0) return [];

    const listingBySeller = new Map();
    listings.forEach((l) => {
      const sid = l.factory_id?._id || l.factory_id;
      if (sid && !listingBySeller.has(sid)) listingBySeller.set(sid, l);
    });

    const pickBuyer = (seller) => {
      const withCoords = buyers.filter((b) =>
        Number.isFinite(b.latitude) && Number.isFinite(b.longitude) &&
        Number.isFinite(seller.latitude) && Number.isFinite(seller.longitude)
      );
      if (withCoords.length === 0) return buyers[0];

      let nearest = withCoords[0];
      let best = Infinity;
      withCoords.forEach((b) => {
        const dlat = (seller.latitude - b.latitude) * (Math.PI / 180);
        const dlon = (seller.longitude - b.longitude) * (Math.PI / 180);
        const a = Math.sin(dlat / 2) ** 2 + Math.cos(seller.latitude * Math.PI / 180) * Math.cos(b.latitude * Math.PI / 180) * Math.sin(dlon / 2) ** 2;
        const dist = 2 * 6371 * Math.asin(Math.sqrt(a));
        if (dist < best) { best = dist; nearest = b; }
      });
      return nearest;
    };

    return sellers
      .map((seller, index) => {
        const listing = listingBySeller.get(seller._id);
        const buyer = pickBuyer(seller);
        if (!listing || !buyer) return null;
        return {
          _id: `suggested-${seller._id}-${buyer._id}`,
          seller_id: seller,
          buyer_id: buyer,
          material: listing.material,
          status: index % 2 === 0 ? "active" : "pending",
        };
      })
      .filter(Boolean);
  }, [matches.length, sellers, buyers, listings]);

  const displayMatches = factory?._id
    ? matches.filter((m) => m.seller_id?._id === factory._id || m.buyer_id?._id === factory._id)
    : (matches.length > 0 ? matches : suggestedMatches);

  const isMyIndustry = (f) => factory?.industry && f?.industry === factory.industry;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-gray-700">Industrial Symbiosis Map</h2>
        {isAuthenticated && (
          <button
            onClick={() => { setShowFinder(!showFinder); setMatchResult(null); setFindError(""); setRequestMsg(""); }}
            className="text-xs border border-green-600 text-green-700 px-3 py-1 rounded-lg hover:bg-green-50 transition-colors"
          >
            {showFinder ? "Hide Finder" : "Find Matches"}
          </button>
        )}
      </div>
      <div className="relative">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <svg viewBox="0 0 900 500" className="w-full" style={{ background: "#F0F4F2", borderRadius: 12 }}>
            <style>{`
              @keyframes flow { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -24; } }
              .flow-line { animation: flow 1.2s linear infinite; }
            `}</style>

            {/* Cluster labels */}
            <text x="120" y="32" textAnchor="middle" fontSize="13" fontWeight="600" fill="#2D7A4F">Sellers / Producers</text>
            <text x="780" y="32" textAnchor="middle" fontSize="13" fontWeight="600" fill="#1D9E75">Buyers / Consumers</text>

            {/* Connection lines */}
            {displayMatches.map((match) => {
              const si = getSellerIndex(match.seller_id?._id);
              const bi = getBuyerIndex(match.buyer_id?._id);
              if (si < 0 || bi < 0) return null;
              const sy = SELLER_POSITIONS[si] + 32;
              const by = BUYER_POSITIONS[bi] + 32;
              const midX = 450;
              const highlighted = isHighlighted(match);
              const isActive = ["active", "confirmed", "matched", "seller_approved", "buyer_approved"].includes(match.status);
              return (
                <g key={match._id} opacity={selected && !highlighted ? 0.15 : 1}>
                  <path
                    className="flow-line"
                    d={`M ${SELLER_X + 160} ${sy} C ${midX - 60} ${sy}, ${midX + 60} ${by}, ${BUYER_X} ${by}`}
                    fill="none"
                    stroke={isActive ? "#2D7A4F" : "#D97706"}
                    strokeWidth={selected && highlighted ? 3 : isActive ? 2 : 1.5}
                    strokeDasharray={isActive ? "8 4" : "4 4"}
                  />
                  {/* Material label */}
                  <rect x={midX - 32} y={(sy + by) / 2 - 10} width="64" height="18" rx="9" fill="white" stroke="#ccc" strokeWidth="0.5"/>
                  <text x={midX} y={(sy + by) / 2 + 4} textAnchor="middle" fontSize="9" fill="#444">{match.material}</text>
                </g>
              );
            })}

            {/* Seller nodes */}
            {sellers.map((f, i) => (
              <g key={f._id} style={{ cursor: "pointer" }} onClick={() => {
                setSelected(selected === f._id ? null : f._id);
                setPopup(selected === f._id ? null : { ...f, side: "seller", x: SELLER_X + 170, y: SELLER_POSITIONS[i] });
              }}>
                <rect x={SELLER_X} y={SELLER_POSITIONS[i]} width="160" height="64" rx="12" fill="white" stroke={isMyIndustry(f) ? "#22c55e" : "#e5e7eb"} strokeWidth={isMyIndustry(f) ? "2" : "1"}/>
                <rect x={SELLER_X} y={SELLER_POSITIONS[i]} width="4" height="64" rx="2" fill="#2D7A4F"/>
                <text x={SELLER_X + 14} y={SELLER_POSITIONS[i] + 22} fontSize="12" fontWeight="700" fill="#1A2E25">{f.name.length > 18 ? f.name.slice(0, 17) + "…" : f.name}</text>
                <text x={SELLER_X + 14} y={SELLER_POSITIONS[i] + 36} fontSize="10" fill="#6B7B74">{f.industry}</text>
                <rect x={SELLER_X + 14} y={SELLER_POSITIONS[i] + 43} width="50" height="13" rx="6" fill="#D1FAE5"/>
                <text x={SELLER_X + 39} y={SELLER_POSITIONS[i] + 53} textAnchor="middle" fontSize="9" fill="#065F46">Seller</text>
              </g>
            ))}

            {/* Buyer nodes */}
            {buyers.map((f, i) => (
              <g key={f._id} style={{ cursor: "pointer" }} onClick={() => {
                setSelected(selected === f._id ? null : f._id);
                setPopup(selected === f._id ? null : { ...f, side: "buyer", x: BUYER_X - 10, y: BUYER_POSITIONS[i] });
              }}>
                <rect x={BUYER_X} y={BUYER_POSITIONS[i]} width="160" height="64" rx="12" fill="white" stroke={isMyIndustry(f) ? "#22c55e" : "#e5e7eb"} strokeWidth={isMyIndustry(f) ? "2" : "1"}/>
                <rect x={BUYER_X} y={BUYER_POSITIONS[i]} width="4" height="64" rx="2" fill="#1D9E75"/>
                <text x={BUYER_X + 14} y={BUYER_POSITIONS[i] + 22} fontSize="12" fontWeight="700" fill="#1A2E25">{f.name.length > 18 ? f.name.slice(0, 17) + "…" : f.name}</text>
                <text x={BUYER_X + 14} y={BUYER_POSITIONS[i] + 36} fontSize="10" fill="#6B7B74">{f.industry}</text>
                <rect x={BUYER_X + 14} y={BUYER_POSITIONS[i] + 43} width="50" height="13" rx="6" fill="#FEF3C7"/>
                <text x={BUYER_X + 39} y={BUYER_POSITIONS[i] + 53} textAnchor="middle" fontSize="9" fill="#92400E">Buyer</text>
              </g>
            ))}

            {displayMatches.length === 0 && !loading && (
              <text x="450" y="250" textAnchor="middle" fontSize="14" fill="#6B7B74">
                No matches yet — listings are being paired
              </text>
            )}

            {/* Legend */}
            <circle cx="20" cy="478" r="5" fill="#2D7A4F"/>
            <text x="30" y="482" fontSize="11" fill="#6B7B74">Active match</text>
            <circle cx="110" cy="478" r="5" fill="#D97706"/>
            <text x="120" y="482" fontSize="11" fill="#6B7B74">Pending match</text>
          </svg>
        )}

        {/* Popup */}
        {popup && (
          <div
            className="absolute bg-white border border-gray-200 rounded-xl shadow-lg p-3 w-52 z-10"
            style={{ left: popup.side === "seller" ? 220 : "auto", right: popup.side === "buyer" ? 210 : "auto", top: `${(popup.y / 500) * 100}%` }}
          >
            <div className="flex justify-between items-start mb-1">
              <span className="text-sm font-bold text-gray-800">{popup.name}</span>
              <button onClick={() => { setPopup(null); setSelected(null); }} className="text-gray-400 hover:text-gray-600 text-xs">✕</button>
            </div>
            <p className="text-xs text-gray-500">{popup.location || [popup.city, popup.state].filter(Boolean).join(", ")}</p>
            <p className="text-xs text-gray-500">{popup.industry}</p>
            <span className={`inline-block mt-1 text-xs px-2 py-0.5 rounded-full ${popup.type === "seller" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}>
              {popup.type}
            </span>
          </div>
        )}
      </div>

      {/* Find Matches Panel */}
      {showFinder && isAuthenticated && (
        <div className="mt-4 border border-gray-100 rounded-xl p-4 bg-[#F8FAF9]">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">
            {user?.role === "buyer" ? "Find Nearest Sellers" : "Find Nearest Buyers"}
          </h3>
          <div className="flex gap-2 mb-3">
            {user?.role === "buyer" && (
              <input
                className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-green-500"
                placeholder="Search by material (e.g. Fly Ash)"
                value={searchMaterial}
                onChange={(e) => setSearchMaterial(e.target.value)}
              />
            )}
            <button
              onClick={() => searchMatchesFn(1)}
              disabled={finding}
              className="bg-green-700 text-white text-sm px-4 py-2 rounded-lg hover:bg-green-800 disabled:opacity-60 whitespace-nowrap"
            >
              {finding ? "Searching…" : user?.role === "buyer" ? "Find Nearest Seller" : "Find Nearest Buyers"}
            </button>
          </div>

          {findError && <p className="text-xs text-red-500 mb-3">{findError}</p>}

          {matchResult && matchResult.match && (
            <div className="bg-white rounded-xl border border-gray-100 p-4">
              {user?.role === "buyer" ? (
                <>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold text-gray-800">{matchResult.match.seller_factory?.name}</span>
                    <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                      {matchResult.match.distance_km != null ? `${matchResult.match.distance_km} km` : "— km"}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mb-2">
                    {matchResult.match.seller_factory?.industry} · {matchResult.match.seller_factory?.city || matchResult.match.seller_factory?.location}
                  </p>
                  <div className="flex gap-2 text-xs mb-3">
                    <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full">{matchResult.match.listing?.material}</span>
                    <span className="text-gray-500">{matchResult.match.listing?.quantity} {matchResult.match.listing?.unit}</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold text-gray-800">{matchResult.match.buyer_factory?.name}</span>
                    <span className="text-xs bg-teal-100 text-teal-700 px-2 py-0.5 rounded-full">
                      {matchResult.match.distance_km != null ? `${matchResult.match.distance_km} km` : "— km"}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mb-3">
                    {matchResult.match.buyer_factory?.industry} · {matchResult.match.buyer_factory?.city || matchResult.match.buyer_factory?.location}
                  </p>
                </>
              )}

              {requestMsg && (
                <p className={`text-xs mb-2 ${requestMsg.includes("success") ? "text-green-600" : "text-red-500"}`}>{requestMsg}</p>
              )}

              <div className="flex gap-2">
                <button
                  onClick={handleRequest}
                  disabled={requesting}
                  className="flex-1 bg-green-700 text-white text-xs py-1.5 rounded-lg hover:bg-green-800 disabled:opacity-60"
                >
                  {requesting ? "Sending…" : "Send Match Request"}
                </button>
                {matchResult.has_prev && (
                  <button onClick={() => searchMatchesFn(page - 1)} className="border border-gray-200 text-gray-600 text-xs px-3 py-1.5 rounded-lg hover:bg-gray-50">← Prev</button>
                )}
                {matchResult.has_next && (
                  <button onClick={() => searchMatchesFn(page + 1)} className="border border-gray-200 text-gray-600 text-xs px-3 py-1.5 rounded-lg hover:bg-gray-50">Next →</button>
                )}
              </div>
              <p className="text-xs text-gray-400 mt-2 text-center">Result {page} of {matchResult.total_matches}</p>
            </div>
          )}

          {matchResult && !matchResult.match && (
            <p className="text-sm text-gray-400 text-center py-4">No matches found</p>
          )}
        </div>
      )}
    </div>
  );
}
