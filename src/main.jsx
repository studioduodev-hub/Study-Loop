import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { PwaRegister } from "@/components/pwa-register";
import { initFetchAuth } from "@/lib/api/initFetchAuth";
import { StudentProvider } from "@/lib/student/StudentProvider";
import { applyTheme, getSavedTheme } from "@/lib/theme";
import "./index.css";

initFetchAuth();
applyTheme(getSavedTheme());

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <StudentProvider>
        <PwaRegister />
        <App />
      </StudentProvider>
    </BrowserRouter>
  </StrictMode>,
);
