import axios from "axios";

const api = axios.create({ baseURL: "http://localhost:5000" });

api.interceptors.request.use((config) => {
  const stored = localStorage.getItem("ecolink_auth");
  if (stored) {
    try {
      const { token } = JSON.parse(stored);
      if (token) config.headers.Authorization = `Bearer ${token}`;
    } catch {}
  }
  return config;
});

export const fetchStats = () => api.get("/api/stats").then((r) => r.data.data);
export const fetchMatches = (params) => api.get("/api/matches", { params }).then((r) => r.data.data);
export const fetchListings = (params) => api.get("/api/listings", { params }).then((r) => r.data.data);
export const fetchFactories = (params) => api.get("/api/factories", { params }).then((r) => r.data.data);
export const fetchNotifications = (params) => api.get("/api/notifications", { params }).then((r) => r.data.data);
export const createListing = (data) => api.post("/api/listings", data).then((r) => r.data.data);
export const updateListing = (id, data) => api.patch(`/api/listings/${id}`, data).then((r) => r.data.data);
export const deleteListing = (id) => api.delete(`/api/listings/${id}`).then((r) => r.data);
export const markNotificationRead = (id) => api.patch(`/api/notifications/${id}/read`).then((r) => r.data.data);
export const markAllNotificationsRead = () => api.patch("/api/notifications/read-all").then((r) => r.data);

export const findMatches = (params) => api.get("/api/matches/find", { params }).then((r) => r.data.data);
export const requestMatch = (data) => api.post("/api/matches/request", data).then((r) => r.data.data);
export const counterMatch = (id, data) => api.post(`/api/matches/${id}/counter`, data).then((r) => r.data.data);
export const approveMatch = (id) => api.post(`/api/matches/${id}/approve`).then((r) => r.data.data);
export const rejectMatch = (id) => api.post(`/api/matches/${id}/reject`).then((r) => r.data.data);

export const downloadComplianceReport = () => {
  api.get("/api/reports/compliance", { responseType: "blob" })
    .then((res) => {
      const url = URL.createObjectURL(new Blob([res.data], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "ecolink_compliance_report.json";
      a.click();
      URL.revokeObjectURL(url);
    })
    .catch(() => window.open("http://localhost:5000/api/reports/compliance", "_blank"));
};
