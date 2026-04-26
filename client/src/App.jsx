import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Navbar from "./components/Navbar";
import StatsBar from "./components/StatsBar";
import SymbiosisMap from "./components/SymbiosisMap";
import MatchesFeed from "./components/MatchesFeed";
import ListingsTable from "./components/ListingsTable";
import NotificationsPanel from "./components/NotificationsPanel";
import QuickActions from "./components/QuickActions";

function Dashboard() {
  return (
    <div className="min-h-screen bg-[#F5F7F6]">
      <Navbar />
      <main className="max-w-screen-2xl mx-auto px-6 py-6 space-y-6">
        <StatsBar />
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 lg:col-span-8">
            <SymbiosisMap />
          </div>
          <div className="col-span-12 lg:col-span-4">
            <MatchesFeed />
          </div>
          <div className="col-span-12 lg:col-span-8">
            <ListingsTable />
          </div>
          <div className="col-span-12 lg:col-span-4">
            <NotificationsPanel />
          </div>
        </div>
        <QuickActions />
      </main>
    </div>
  );
}

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F7F6] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
