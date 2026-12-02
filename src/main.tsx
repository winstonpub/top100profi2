import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./fonts.css";
import "./index.css";
import "./dialog.css";
import App from "./App";
import faviconUrl from "./assets/favicon.svg";
import { ReportProvider } from "./report-context";

// Иконка вставляется из сборки, чтобы работать с любого адреса — включая GitHub Pages.
const icon = document.createElement("link");
icon.rel = "icon";
icon.type = "image/svg+xml";
icon.href = faviconUrl;
document.head.append(icon);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ReportProvider>
      <App />
    </ReportProvider>
  </StrictMode>
);
