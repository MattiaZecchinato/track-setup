import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // 5173 = app F1, 5174 = WEC tracker
    port: 5175,
    proxy: {
      "/api": "http://localhost:8020",
    },
  },
});
