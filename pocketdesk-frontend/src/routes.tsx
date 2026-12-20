import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";

const Landing = lazy(() => import("./pages/Landing"));
const About = lazy(() => import("./pages/About"));
const Features = lazy(() => import("./pages/Features"));
import Contact from "./pages/Contact";
const ComingSoon = lazy(() => import("./pages/ComingSoon"));
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";

import ImagesPage from "./pages/ImagesPage";
const VideosPage = lazy(() => import("./pages/VideosPage"));
import TodoPage from "./pages/TodoPage";

import AppLayout from "./layout/AppLayout";
const Home = lazy(() => import("./pages/Home"));
const Chat = lazy(() => import("./pages/Chat"));
import PdfPage from "./pages/PdfPage";
import AlbumPage from "./pages/AlbumPage";
import AdminRoute from "./components/AdminRoute";
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div role="status" className="p-6 text-neutral-400">Loading…</div>}>
      <Routes>

        {/* Public Routes */}
        <Route path="/" element={<Landing />} />
        <Route path="/about" element={<About />} />
        <Route path="/features" element={<Features />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/coming-soon" element={<ComingSoon />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* Protected Routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/home" element={<Home />} />
            <Route path="/chat/:sessionId" element={<Chat />} />
            <Route path="/pdfs" element={<PdfPage />} />
            <Route path="/images" element={<ImagesPage />} />
            <Route path="/videos" element={<VideosPage />} />
            <Route path="/todo" element={<TodoPage />} />
            <Route path="/images/:albumId" element={<AlbumPage />} />
          </Route>
        </Route>

        {/* Admin Routes */}
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<AdminDashboard />} />
        </Route>

      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}