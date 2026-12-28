import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// On your laptop the API runs on port 8000. On Vercel, vercel.json does this job.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { "/api": "http://127.0.0.1:8000" } },
});
