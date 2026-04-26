import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";

const api = axios.create({ baseURL: "http://localhost:5000" });

export default function Register() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    email: "", password: "", confirm_password: "",
    factory_name: "", industry: "", address: "", city: "", state: "", postal_code: "",
    latitude: "", longitude: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const geoLocate = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      set("latitude", pos.coords.latitude.toFixed(6));
      set("longitude", pos.coords.longitude.toFixed(6));
    });
  };

  const nextStep = () => {
    setError("");
    if (step === 1) {
      if (!form.email || !form.password || !form.confirm_password) return setError("All fields are required");
      if (form.password !== form.confirm_password) return setError("Passwords do not match");
      if (form.password.length < 4) return setError("Password must be at least 4 characters");
      setStep(2);
      return;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const payload = {
        email: form.email,
        password: form.password,
        factory_name: form.factory_name,
        industry: form.industry,
        address: form.address,
        city: form.city,
        state: form.state,
        postal_code: form.postal_code,
        latitude: form.latitude,
        longitude: form.longitude,
      };
      await api.post("/api/auth/register", payload);
      await login(form.email, form.password);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.error || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7F6] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 w-full max-w-lg">
        <div className="flex items-center gap-2 justify-center mb-6">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
            <path d="M12 2C8 2 4 6 4 10c0 5 8 12 8 12s8-7 8-12c0-4-4-8-8-8z" fill="#2D7A4F" opacity=".3"/>
            <path d="M12 4c0 0-4 4-4 8 0 2.2 1.8 4 4 4s4-1.8 4-4c0-4-4-8-4-8z" fill="#2D7A4F"/>
            <path d="M12 8 Q14 10 12 14 Q10 10 12 8Z" fill="white"/>
          </svg>
          <span className="text-xl font-bold" style={{ color: "#2D7A4F" }}>EcoLink</span>
        </div>

        {/* Step indicator */}
        <div className="flex items-center justify-center gap-1 mb-6">
          {[1, 2].map((s) => (
            <div key={s} className="flex items-center gap-1">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors
                ${s < step ? "bg-green-100 text-green-700" : s === step ? "bg-green-700 text-white" : "bg-gray-100 text-gray-400"}`}>
                {s < step ? "✓" : s}
              </div>
              {s < 2 && <div className={`w-10 h-0.5 ${s < step ? "bg-green-400" : "bg-gray-200"}`} />}
            </div>
          ))}
        </div>

        {error && <p className="text-xs text-red-500 bg-red-50 rounded-lg px-3 py-2 mb-4">{error}</p>}

        {/* Step 1 — Account */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-gray-800">Account Details</h2>
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Email</label>
              <input type="email" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-green-500"
                value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="factory@example.com" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Password</label>
              <input type="password" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-green-500"
                value={form.password} onChange={(e) => set("password", e.target.value)} placeholder="Min. 4 characters" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1">Confirm Password</label>
              <input type="password" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-green-500"
                value={form.confirm_password} onChange={(e) => set("confirm_password", e.target.value)} placeholder="••••••••" />
            </div>
            <button onClick={nextStep} className="w-full bg-green-700 text-white rounded-lg py-2.5 text-sm font-medium hover:bg-green-800 mt-2">
              Continue →
            </button>
          </div>
        )}

        {/* Step 2 — Factory Details */}
        {step === 2 && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-gray-800">Factory Details</h2>
            {[
              { label: "Factory Name", key: "factory_name", placeholder: "e.g. Ludhiana Steel Works" },
              { label: "Industry", key: "industry", placeholder: "e.g. Steel, Energy, Textile" },
              { label: "Address", key: "address", placeholder: "Street address" },
              { label: "City", key: "city", placeholder: "City" },
              { label: "State", key: "state", placeholder: "State" },
              { label: "Postal Code", key: "postal_code", placeholder: "Postal Code" },
            ].map(({ label, key, placeholder }) => (
              <div key={key}>
                <label className="text-xs font-medium text-gray-600 block mb-1">{label}</label>
                <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-green-500"
                  value={form[key]} onChange={(e) => set(key, e.target.value)} placeholder={placeholder} />
              </div>
            ))}
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="text-xs font-medium text-gray-600 block mb-1">Latitude</label>
                <input type="number" step="any" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-green-500"
                  value={form.latitude} onChange={(e) => set("latitude", e.target.value)} placeholder="30.9010" />
              </div>
              <div className="flex-1">
                <label className="text-xs font-medium text-gray-600 block mb-1">Longitude</label>
                <input type="number" step="any" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-green-500"
                  value={form.longitude} onChange={(e) => set("longitude", e.target.value)} placeholder="75.8573" />
              </div>
              <div className="flex items-end">
                <button type="button" onClick={geoLocate}
                  className="border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-600 hover:border-green-400 whitespace-nowrap">
                  📍 Auto
                </button>
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button onClick={() => setStep(1)} className="flex-1 border border-gray-300 rounded-lg py-2.5 text-sm hover:bg-gray-50">← Back</button>
              <button onClick={handleSubmit} disabled={loading}
                className="flex-1 bg-green-700 text-white rounded-lg py-2.5 text-sm font-medium hover:bg-green-800 disabled:opacity-60">
                {loading ? "Creating account…" : "Register Factory"}
              </button>
            </div>
          </div>
        )}

        <p className="text-xs text-center text-gray-500 mt-6">
          Already have an account?{" "}
          <Link to="/login" className="text-green-700 font-medium hover:underline">Login →</Link>
        </p>
      </div>
    </div>
  );
}
