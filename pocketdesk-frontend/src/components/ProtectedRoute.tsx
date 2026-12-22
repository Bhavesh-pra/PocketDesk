import { Navigate, Outlet } from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "../context/auth";

export default function ProtectedRoute() {
  const context = useContext(AuthContext);

  if (!context) return null;

  if (context.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-desk-grid">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-[#E4E1D8] border-t-[#2347D9]" />
      </div>
    );
  }

  if (!context.token) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
