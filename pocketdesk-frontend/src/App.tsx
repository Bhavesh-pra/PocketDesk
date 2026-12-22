import { MotionConfig } from "framer-motion";
import { ThemeProvider } from "./context/ThemeContext";
import AppRoutes from "./routes";

export default function App() {
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen bg-[#F7F6F2] text-[#141824] dark:bg-[#0D1321] dark:text-[#EEF2F8]">
          <AppRoutes />
        </div>
      </MotionConfig>
    </ThemeProvider>
  );
}
