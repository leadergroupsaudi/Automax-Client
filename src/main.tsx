import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./styles/toast.css";
import "./i18n";
import App from "./App.tsx";
import { ConfirmProvider } from "./components/common/ConfirmProvider";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConfirmProvider>
      <App />
    </ConfirmProvider>
  </StrictMode>,
);
