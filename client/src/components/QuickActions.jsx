import { useState, useEffect, useRef, useMemo } from "react";
import { fetchListings, fetchMatches, createListing, requestMatch, downloadComplianceReport } from "../api";
import { useAuth } from "../context/AuthContext";

const haversineKm = (lat1, lon1, lat2, lon2) => {
  if ([lat1, lon1, lat2, lon2].some((v) => v === null || v === undefined || Number.isNaN(v))) return null;
  const R = 6371;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dphi = ((lat2 - lat1) * Math.PI) / 180;
  const dlambda = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dphi / 2) ** 2 + Math.cos(phi1) * Math.cos(phi2) * Math.sin(dlambda / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};

export default function QuickActions() {
  const [showSearch, setShowSearch] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [autoMatch, setAutoMatch] = useState(false);
  const [loading, setLoading] = useState(false);
  const [requestingId, setRequestingId] = useState(null);
  const [requestMsg, setRequestMsg] = useState("");
  const [showListingModal, setShowListingModal] = useState(false);
  const [listingForm, setListingForm] = useState({ material: "", quantity: "", unit: "tonnes", price_per_tonne: "", description: "" });
  const [listingError, setListingError] = useState("");
  const [listingLoading, setListingLoading] = useState(false);
  const [requestModal, setRequestModal] = useState(null);
  const [requestForm, setRequestForm] = useState({ quantity: "", price_per_tonne: "", message: "" });
  const [matchHistory, setMatchHistory] = useState([]);
  const [detailModal, setDetailModal] = useState(null);
  const debounceRef = useRef(null);
  const { factory } = useAuth();
  const hasCoords = Number.isFinite(Number(factory?.latitude)) && Number.isFinite(Number(factory?.longitude));

  useEffect(() => {
    if (!showSearch) return;
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setRequestMsg("");
      if (!query) { setResults([]); return; }
      setLoading(true);
      const params = { material: query };
      const data = await fetchListings(params).catch(() => []);
      setResults(data);
      setLoading(false);
    }, 350);
  }, [query, showSearch]);

  useEffect(() => {
    if (!showSearch || matchHistory.length > 0) return;
    fetchMatches().then(setMatchHistory).catch(() => {});
  }, [showSearch, matchHistory.length]);
  const openDetails = (group) => {
    if (!group?.nearest) return;
    const otherFactory = group.nearest.factory_id;
    const otherId = otherFactory?._id;
    const myId = factory?._id;
    const history = matchHistory.filter((m) => {
      const sellerId = m.seller_id?._id || m.seller_id;
      const buyerId = m.buyer_id?._id || m.buyer_id;
      return (sellerId === myId && buyerId === otherId) || (buyerId === myId && sellerId === otherId);
    });

    setDetailModal({
      industry: group.industry,
      listing: group.nearest,
      factory: otherFactory,
      listings: group.listings,
      history,
    });
  };

  const grouped = useMemo(() => {
    const groups = {};
    results.forEach((l) => {
      if (!l.factory_id || l.factory_id?._id === factory?._id) return;
      const industry = l.factory_id?.industry || "Unknown";
      const dist = haversineKm(
        Number(factory?.latitude),
        Number(factory?.longitude),
        Number(l.factory_id?.latitude),
        Number(l.factory_id?.longitude)
      );

      if (!groups[industry]) {
        groups[industry] = { industry, count: 0, nearest: null, distance: null, factories: new Set(), listings: [] };
      }
      const group = groups[industry];
      group.count += 1;
      group.listings.push(l);
      if (l.factory_id?.name) group.factories.add(l.factory_id.name);
      if (!group.nearest || (dist != null && (group.distance == null || dist < group.distance))) {
        group.nearest = l;
        group.distance = dist != null ? Number(dist.toFixed(2)) : null;
      }
    });

    const list = Object.values(groups).map((g) => ({
      ...g,
      factories: Array.from(g.factories).slice(0, 3),
    }));

    if (autoMatch) {
      list.sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity));
    } else {
      list.sort((a, b) => a.industry.localeCompare(b.industry));
    }
    return list;
  }, [results, autoMatch, factory?._id, factory?.latitude, factory?.longitude]);

  const visibleListings = useMemo(
    () => results.filter((l) => l.factory_id && l.factory_id?._id !== factory?._id),
    [results, factory?._id]
  );

  const openDetailsForListing = (listing) => {
    const industry = listing.factory_id?.industry || "Unknown";
    const group = grouped.find((g) => g.industry === industry);
    const listings = group?.listings?.length
      ? [listing, ...group.listings.filter((l) => l._id !== listing._id)]
      : [listing];

    const otherFactory = listing.factory_id;
    const otherId = otherFactory?._id;
    const myId = factory?._id;
    const history = matchHistory.filter((m) => {
      const sellerId = m.seller_id?._id || m.seller_id;
      const buyerId = m.buyer_id?._id || m.buyer_id;
      return (sellerId === myId && buyerId === otherId) || (buyerId === myId && sellerId === otherId);
    });

    setDetailModal({
      industry,
      listing,
      factory: otherFactory,
      listings,
      history,
    });
  };

  const handleRequest = async () => {
    if (!requestModal?._id) return;
    setRequestingId(requestModal._id);
    setRequestMsg("");
    try {
      await requestMatch({
        listing_id: requestModal._id,
        buyer_factory_id: factory?._id,
        requested_quantity: requestForm.quantity || undefined,
        offered_price_per_tonne: requestForm.price_per_tonne || undefined,
        currency: "INR",
        message: requestForm.message || undefined,
      });
      setRequestMsg("Request sent for approval.");
      setRequestModal(null);
      setRequestForm({ quantity: "", price_per_tonne: "", message: "" });
    } catch (err) {
      setRequestMsg(err.response?.data?.error || "Failed to send request");
    } finally {
      setRequestingId(null);
    }
  };

  const handleCreateListing = async () => {
    setListingError("");
    if (!listingForm.material || !listingForm.quantity) {
      setListingError("Material and quantity are required");
      return;
    }
    setListingLoading(true);
    try {
      await createListing({
        material: listingForm.material,
        quantity: Number(listingForm.quantity),
        unit: listingForm.unit,
        price_per_tonne: listingForm.price_per_tonne ? Number(listingForm.price_per_tonne) : undefined,
        description: listingForm.description,
      });
      window.dispatchEvent(new CustomEvent("ecolink:listing-created"));
      setShowListingModal(false);
      setListingForm({ material: "", quantity: "", unit: "tonnes", price_per_tonne: "", description: "" });
    } catch (err) {
      setListingError(err.response?.data?.error || "Failed to create listing");
    } finally {
      setListingLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => setShowListingModal(true)}
          className="bg-green-700 text-white text-sm px-4 py-2 rounded-lg hover:bg-green-800 transition-colors"
        >
          + List a By-product
        </button>
        <button
          onClick={() => setShowSearch(!showSearch)}
          className="border border-green-700 text-green-700 text-sm px-4 py-2 rounded-lg hover:bg-green-50 transition-colors"
        >
          Search Raw Materials
        </button>
        <button
          onClick={downloadComplianceReport}
          className="border border-gray-300 text-gray-700 text-sm px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors ml-auto"
        >
          Download Compliance Report
        </button>
      </div>

      {showSearch && (
        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <input
              className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-green-500"
              placeholder="Search material..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <label className="flex items-center gap-2 text-xs text-gray-600">
              <input
                type="checkbox"
                className="accent-green-700"
                checked={autoMatch}
                onChange={(e) => setAutoMatch(e.target.checked)}
              />
              Auto match by distance
            </label>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {loading && <p className="text-center text-gray-400 text-sm py-3">Searching…</p>}
            {!loading && query && visibleListings.map((l) => (
              <div key={l._id} className="flex items-center justify-between p-2 rounded-lg border border-gray-100 hover:bg-gray-50 text-sm">
                <div>
                  <div className="font-medium text-gray-800">{l.material}</div>
                  <div className="text-gray-400 text-xs">
                    {l.factory_id?.name} · {l.factory_id?.industry} · {l.quantity} {l.unit}
                    {l.price_per_tonne != null ? ` · ₹${l.price_per_tonne}/tonne` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openDetailsForListing(l)}
                    className="text-xs border border-gray-200 text-gray-600 px-2 py-1 rounded-md hover:bg-gray-50"
                  >
                    Details
                  </button>
                  <button
                    onClick={() => {
                      setRequestModal(l);
                      setRequestForm({ quantity: "", price_per_tonne: "", message: "" });
                    }}
                    className="text-xs bg-green-700 text-white px-2 py-1 rounded-md hover:bg-green-800"
                  >
                    Request
                  </button>
                </div>
              </div>
            ))}
            {!loading && query && visibleListings.length === 0 && (
              <p className="text-center text-gray-400 text-sm py-3">No listings found</p>
            )}
            {!query && <p className="text-center text-gray-400 text-sm py-3">Enter a material to see industries</p>}
          </div>
          {autoMatch && !hasCoords && (
            <p className="text-xs text-amber-600 mt-2">Add latitude/longitude in your profile to enable distance sorting.</p>
          )}
          {requestMsg && <p className="text-xs text-gray-600 mt-2">{requestMsg}</p>}
        </div>
      )}

      {showListingModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-96 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-semibold text-gray-800">New Listing</h3>
              <button onClick={() => setShowListingModal(false)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            {listingError && <p className="text-xs text-red-500 bg-red-50 rounded-lg px-3 py-2 mb-3">{listingError}</p>}
            <div className="space-y-3">
              <div>
                <label className="text-xs text-gray-600 block mb-1">Material</label>
                <input
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                  value={listingForm.material}
                  onChange={(e) => setListingForm({ ...listingForm, material: e.target.value })}
                  placeholder="e.g. Fly Ash"
                />
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-xs text-gray-600 block mb-1">Quantity</label>
                  <input
                    type="number"
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                    value={listingForm.quantity}
                    onChange={(e) => setListingForm({ ...listingForm, quantity: e.target.value })}
                    placeholder="e.g. 100"
                  />
                </div>
                <div className="flex-1">
                  <label className="text-xs text-gray-600 block mb-1">Unit</label>
                  <select
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                    value={listingForm.unit}
                    onChange={(e) => setListingForm({ ...listingForm, unit: e.target.value })}
                  >
                    <option>tonnes</option><option>kg</option><option>litres</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs text-gray-600 block mb-1">Price per tonne (INR)</label>
                <input
                  type="number"
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                  value={listingForm.price_per_tonne}
                  onChange={(e) => setListingForm({ ...listingForm, price_per_tonne: e.target.value })}
                  placeholder="e.g. 1200"
                />
              </div>
              <div>
                <label className="text-xs text-gray-600 block mb-1">Description</label>
                <textarea
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                  rows={3}
                  value={listingForm.description}
                  onChange={(e) => setListingForm({ ...listingForm, description: e.target.value })}
                  placeholder="Optional description"
                />
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button
                onClick={handleCreateListing}
                disabled={listingLoading}
                className="flex-1 bg-green-700 text-white rounded-lg py-2 text-sm hover:bg-green-800 disabled:opacity-60"
              >
                {listingLoading ? "Creating…" : "Create"}
              </button>
              <button
                onClick={() => setShowListingModal(false)}
                className="flex-1 border border-gray-300 rounded-lg py-2 text-sm hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {requestModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-[28rem] shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-semibold text-gray-800">Send Match Request</h3>
              <button onClick={() => setRequestModal(null)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            <div className="bg-gray-50 rounded-lg p-3 mb-4 text-sm">
              <div className="font-medium text-gray-800">{requestModal.material}</div>
              <div className="text-xs text-gray-500">
                {requestModal.factory_id?.name} · {requestModal.factory_id?.industry}
              </div>
              {requestModal.description && (
                <p className="text-xs text-gray-600 mt-2">{requestModal.description}</p>
              )}
            </div>
            <div className="space-y-3">
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-xs text-gray-600 block mb-1">Required Quantity (tonnes)</label>
                  <input
                    type="number"
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                    value={requestForm.quantity}
                    onChange={(e) => setRequestForm({ ...requestForm, quantity: e.target.value })}
                    placeholder="e.g. 120"
                  />
                </div>
                <div className="flex-1">
                  <label className="text-xs text-gray-600 block mb-1">Offer Price / tonne (INR)</label>
                  <input
                    type="number"
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                    value={requestForm.price_per_tonne}
                    onChange={(e) => setRequestForm({ ...requestForm, price_per_tonne: e.target.value })}
                    placeholder="e.g. 1100"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-gray-600 block mb-1">Message (optional)</label>
                <textarea
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                  rows={3}
                  value={requestForm.message}
                  onChange={(e) => setRequestForm({ ...requestForm, message: e.target.value })}
                  placeholder="Share any requirements or terms"
                />
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button
                onClick={handleRequest}
                disabled={requestingId === requestModal._id}
                className="flex-1 bg-green-700 text-white rounded-lg py-2 text-sm hover:bg-green-800 disabled:opacity-60"
              >
                {requestingId === requestModal._id ? "Sending…" : "Send Request"}
              </button>
              <button
                onClick={() => setRequestModal(null)}
                className="flex-1 border border-gray-300 rounded-lg py-2 text-sm hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {detailModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-[30rem] shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-semibold text-gray-800">{detailModal.industry} Details</h3>
              <button onClick={() => setDetailModal(null)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            <div className="bg-gray-50 rounded-lg p-3 mb-4 text-sm">
              <div className="font-medium text-gray-800">{detailModal.factory?.name}</div>
              <div className="text-xs text-gray-500">
                {detailModal.factory?.city || detailModal.factory?.location}{detailModal.factory?.state ? `, ${detailModal.factory?.state}` : ""}
              </div>
              {detailModal.listing?.description && (
                <p className="text-xs text-gray-600 mt-2">{detailModal.listing.description}</p>
              )}
            </div>

            <div className="text-xs text-gray-600 mb-2">History with this industry</div>
            {detailModal.history.length === 0 ? (
              <p className="text-xs text-gray-400">No past transactions found.</p>
            ) : (
              <div className="space-y-2">
                {detailModal.history.slice(0, 3).map((m) => (
                  <div key={m._id} className="border border-gray-100 rounded-md px-2 py-2 text-xs">
                    <div className="font-medium text-gray-700">{m.material}</div>
                    <div className="text-gray-500">
                      {m.requested_quantity || m.quantity} tonnes
                      {m.offered_price_per_tonne != null ? ` · ₹${m.offered_price_per_tonne}/tonne` : ""}
                      {m.status ? ` · ${m.status}` : ""}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2 mt-4">
              <button
                onClick={() => setDetailModal(null)}
                className="flex-1 border border-gray-300 rounded-lg py-2 text-sm hover:bg-gray-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
