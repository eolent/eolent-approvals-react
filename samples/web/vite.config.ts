import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The purchase-request sample of eolent-approvals-dotnet listens here by default. The browser talks to this dev server only, which proxies to it: the sample needs no CORS.
const sample = process.env.APPROVALS_SAMPLE_URL ?? "http://127.0.0.1:5188";
const proxy = { "/api": sample, "/demo": sample };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5175, proxy },
  preview: { port: 5175, proxy },
});
