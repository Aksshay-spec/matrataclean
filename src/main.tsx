//src/main.tsx
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { ThemeProvider } from "./contexts/ThemeContext";
import { AuthProvider } from "./contexts/AuthContext";
import { SelectedBankProvider } from "./contexts/SelectedBankContext";
import { Toaster } from "@/components/ui/sonner";
import "./styles.css";
console.log("MAIN.TSX EXECUTED", new Date().toLocaleTimeString());
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <SelectedBankProvider>
            <App />
            <Toaster />
          </SelectedBankProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>,
);