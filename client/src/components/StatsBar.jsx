import { useEffect, useState } from "react";
import { fetchStats } from "../api";

const cards = [
  {
    key: "total_factories",
    label: "Total Factories",
    icon: (
      <svg width="20" height="20" fill="none" stroke="#2D7A4F" strokeWidth="2" viewBox="0 0 24 24">
        <rect x="2" y="7" width="20" height="14" rx="2"/>
        <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>
        <line x1="12" y1="12" x2="12" y2="16"/><line x1="8" y1="12" x2="8" y2="16"/>
        <line x1="16" y1="12" x2="16" y2="16"/>
      </svg>
    ),
    suffix: "",
  },
  {
    key: "active_listings",
    label: "Active Listings",
    icon: (
      <svg width="20" height="20" fill="none" stroke="#1D9E75" strokeWidth="2" viewBox="0 0 24 24">
        <line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/>
        <line x1="8" y1="18" x2="21" y2="18"/>
        <line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/>
        <line x1="3" y1="18" x2="3.01" y2="18"/>
      </svg>
    ),
    suffix: "",
  },
  {
    key: "tonnes_diverted_month",
    label: "Tonnes Diverted",
    icon: (
      <svg width="20" height="20" fill="none" stroke="#2D7A4F" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M12 2a9 9 0 0 1 0 18A9 9 0 0 1 12 2z" fill="#2D7A4F" opacity=".15"/>
        <path d="M12 6c0 0-4 3-4 6 0 2.2 1.8 4 4 4s4-1.8 4-4c0-3-4-6-4-6z" fill="#2D7A4F"/>
      </svg>
    ),
    suffix: "T",
  },
  {
    key: "matches_this_week",
    label: "Matches This Week",
    icon: (
      <svg width="20" height="20" fill="none" stroke="#D97706" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
      </svg>
    ),
    suffix: "",
  },
];

export default function StatsBar() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    fetchStats().then(setStats).catch(() => {});
  }, []);

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((c) => (
        <div key={c.key} className="bg-[#F5F7F6] rounded-xl p-5 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium" style={{ color: "#6B7B74" }}>{c.label}</span>
            {c.icon}
          </div>
          <span className="text-3xl font-bold" style={{ color: "#1A2E25" }}>
            {stats ? `${stats[c.key]}${c.suffix}` : "—"}
          </span>
        </div>
      ))}
    </div>
  );
}
