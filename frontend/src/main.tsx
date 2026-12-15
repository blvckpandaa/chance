import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./lib/i18n";
import "./styles/index.css";
import App from "./App";
import { tokens } from "./lib/api";
import { AuthProvider } from "./lib/auth";

// A Telegram webview may be reused by another account on this device.
if (location.pathname === "/telegram") tokens.clear();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
