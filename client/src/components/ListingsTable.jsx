import { useEffect, useState } from "react";
import { fetchListings, fetchMatches, createListing, updateListing, deleteListing } from "../api";
import { useAuth } from "../context/AuthContext";

const STATUS_STYLES = {
  active: "bg-green-100 text-green-700",
  matched: "bg-blue-100 text-blue-700",
  expired: "bg-gray-100 text-gray-500",
};

export default function ListingsTable() {
  const [listings, setListings] = useState([]);
  const [lockedIds, setLockedIds] = useState(new Set());
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [editData, setEditData] = useState({});
  const [actionError, setActionError] = useState("");
  const [form, setForm] = useState({ material: "", quantity: "", unit: "tonnes", price_per_tonne: "", description: "" });
  const { factory } = useAuth();

  const refresh = () => {
    if (!factory?._id) return;
    Promise.all([
      fetchListings({ factory_id: factory._id }),
      fetchMatches(),
    ])
      .then(([listingData, matchData]) => {
        const listingIds = new Set(listingData.map((l) => l._id));
        const locked = new Set(
          matchData
            .map((m) => (m.listing_id?._id || m.listing_id))
            .filter((id) => id && listingIds.has(id))
        );
        setLockedIds(locked);
        setListings(listingData.filter((l) => l.status !== "expired"));
      })
      .catch(() => {});
  };

  useEffect(() => { refresh(); }, [factory?._id]);

  useEffect(() => {
    const onCreated = () => refresh();
    window.addEventListener("ecolink:listing-created", onCreated);
    return () => window.removeEventListener("ecolink:listing-created", onCreated);
  }, [factory?._id]);

  const handleCreate = async () => {
    setActionError("");
    await createListing({
      ...form,
      quantity: Number(form.quantity),
      price_per_tonne: form.price_per_tonne ? Number(form.price_per_tonne) : undefined,
    });
    setShowModal(false);
    setForm({ material: "", quantity: "", unit: "tonnes", price_per_tonne: "", description: "" });
    refresh();
  };

  const handleDelete = async (id) => {
    setActionError("");
    try {
      await deleteListing(id);
      refresh();
    } catch (err) {
      setActionError(err.response?.data?.error || "Failed to delete listing");
    }
  };

  const handleEdit = (listing) => {
    setEditId(listing._id);
    setEditData({
      material: listing.material,
      quantity: listing.quantity,
      status: listing.status,
      price_per_tonne: listing.price_per_tonne,
    });
  };

  const handleSaveEdit = async () => {
    setActionError("");
    try {
      await updateListing(editId, editData);
      setEditId(null);
      refresh();
    } catch (err) {
      setActionError(err.response?.data?.error || "Failed to update listing");
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-gray-700">My Listings</h2>
        <button onClick={() => setShowModal(true)} className="bg-green-700 text-white text-xs px-3 py-1.5 rounded-lg hover:bg-green-800 transition-colors">
          + New Listing
        </button>
      </div>
      {actionError && <p className="text-xs text-red-500 mb-3">{actionError}</p>}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 text-xs text-gray-500">
              {["Material", "Quantity", "Unit", "Price/tonne", "Status", "Listed Date", "Actions"].map((h) => (
                <th key={h} className="text-left pb-2 pr-4 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {listings.map((l) => (
              <tr key={l._id} className="border-b border-gray-50 hover:bg-gray-50">
                <td className="py-2 pr-4">
                  {editId === l._id
                    ? <input className="border rounded px-1 py-0.5 text-xs w-24" value={editData.material} onChange={(e) => setEditData({ ...editData, material: e.target.value })} />
                    : l.material}
                </td>
                <td className="py-2 pr-4">
                  {editId === l._id
                    ? <input type="number" className="border rounded px-1 py-0.5 text-xs w-16" value={editData.quantity} onChange={(e) => setEditData({ ...editData, quantity: e.target.value })} />
                    : l.quantity}
                </td>
                <td className="py-2 pr-4">{l.unit}</td>
                <td className="py-2 pr-4 text-gray-600">
                  {editId === l._id
                    ? <input type="number" className="border rounded px-1 py-0.5 text-xs w-20" value={editData.price_per_tonne || ""} onChange={(e) => setEditData({ ...editData, price_per_tonne: e.target.value })} />
                    : l.price_per_tonne != null ? `₹${l.price_per_tonne}` : "—"}
                </td>
                <td className="py-2 pr-4">
                  {editId === l._id
                    ? <select className="border rounded px-1 py-0.5 text-xs" value={editData.status} onChange={(e) => setEditData({ ...editData, status: e.target.value })}>
                        <option>active</option><option>matched</option><option>expired</option>
                      </select>
                    : <span className={`px-2 py-0.5 rounded-full text-xs ${STATUS_STYLES[l.status] || ""}`}>{l.status}</span>}
                </td>
                <td className="py-2 pr-4 text-gray-400 text-xs">{new Date(l.created_at).toLocaleDateString()}</td>
                <td className="py-2 flex gap-1">
                  {editId === l._id ? (
                    <>
                      <button onClick={handleSaveEdit} className="text-xs bg-green-600 text-white px-2 py-0.5 rounded">Save</button>
                      <button onClick={() => setEditId(null)} className="text-xs bg-gray-200 text-gray-700 px-2 py-0.5 rounded">Cancel</button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => handleEdit(l)}
                        disabled={lockedIds.has(l._id)}
                        className={`text-xs ${lockedIds.has(l._id) ? "text-gray-300" : "text-blue-600 hover:underline"}`}
                        title={lockedIds.has(l._id) ? "Cannot edit while in negotiations or matched" : "Edit"}
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(l._id)}
                        disabled={lockedIds.has(l._id)}
                        className={`text-xs ${lockedIds.has(l._id) ? "text-gray-300" : "text-red-500 hover:underline"}`}
                        title={lockedIds.has(l._id) ? "Cannot delete while in negotiations or matched" : "Delete"}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {listings.length === 0 && <p className="text-center text-gray-400 text-sm py-6">No listings found</p>}
      </div>

      {/* New Listing Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-96 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-semibold text-gray-800">New Listing</h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-gray-600 block mb-1">Material</label>
                <input className="w-full border rounded-lg px-3 py-2 text-sm" value={form.material} onChange={(e) => setForm({ ...form, material: e.target.value })} placeholder="e.g. Fly Ash"/>
              </div>
              <div>
                <label className="text-xs text-gray-600 block mb-1">Quantity</label>
                <input type="number" className="w-full border rounded-lg px-3 py-2 text-sm" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} placeholder="e.g. 100"/>
              </div>
              <div>
                <label className="text-xs text-gray-600 block mb-1">Unit</label>
                <select className="w-full border rounded-lg px-3 py-2 text-sm" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
                  <option>tonnes</option><option>kg</option><option>litres</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-600 block mb-1">Price per tonne (INR)</label>
                <input type="number" className="w-full border rounded-lg px-3 py-2 text-sm" value={form.price_per_tonne} onChange={(e) => setForm({ ...form, price_per_tonne: e.target.value })} placeholder="e.g. 1200"/>
              </div>
              <div>
                <label className="text-xs text-gray-600 block mb-1">Description</label>
                <textarea className="w-full border rounded-lg px-3 py-2 text-sm" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional description"/>
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button onClick={handleCreate} className="flex-1 bg-green-700 text-white rounded-lg py-2 text-sm hover:bg-green-800">Create</button>
              <button onClick={() => setShowModal(false)} className="flex-1 border border-gray-300 rounded-lg py-2 text-sm hover:bg-gray-50">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
