import React from "react";
import ReactDOM from "react-dom/client";
import { MotionConfig } from "framer-motion";
import AppRoutes from "./routes";
import AuthProvider from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MotionConfig>
    </ThemeProvider>
  </React.StrictMode>
);
