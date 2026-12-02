import React from "react";
import ReactDOM from "react-dom/client";
// Fonts are bundled so the app looks right offline.
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/caveat/600.css";
import "@fontsource/caveat/700.css";
import "./styles/global.css";
import App from "./App";
import { AppThemeProvider } from "./app/theme";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AppThemeProvider>
      <App />
    </AppThemeProvider>
  </React.StrictMode>,
);
