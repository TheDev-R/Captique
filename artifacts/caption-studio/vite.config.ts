import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

// PORT is provided by Replit in development.
// Outside Replit (Vercel, Render, local) we default to 5173.
const port = process.env.PORT ? Number(process.env.PORT) : 5173;

// BASE_PATH is "/" everywhere except inside the Replit proxy which mounts
// each artifact at a sub-path. Default to "/" for all other environments.
const basePath = process.env.BASE_PATH ?? "/";

// Load Replit-only dev plugins when running inside Replit.
// These are no-ops / absent outside Replit so production builds are unaffected.
const replitPlugins =
  process.env.NODE_ENV !== "production" && process.env.REPL_ID !== undefined
    ? await Promise.all([
        import("@replit/vite-plugin-runtime-error-modal").then((m) => m.default()),
        import("@replit/vite-plugin-cartographer").then((m) =>
          m.cartographer({ root: path.resolve(import.meta.dirname, "..") }),
        ),
        import("@replit/vite-plugin-dev-banner").then((m) => m.devBanner()),
      ])
    : [];

export default defineConfig({
  base: basePath,
  plugins: [react(), tailwindcss(), ...replitPlugins],
  resolve: {
    alias: {
      // @/ → src/ (shadcn components, hooks)
      "@": path.resolve(import.meta.dirname, "src"),
      // @assets/ → src/assets/ (logo, images — bundled by Vite)
      "@assets": path.resolve(import.meta.dirname, "src", "assets"),
    },
    dedupe: ["react", "react-dom"],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    // Output to dist/ — set Vercel output directory to "dist"
    outDir: path.resolve(import.meta.dirname, "dist"),
    emptyOutDir: true,
  },
  server: {
    port,
    strictPort: true,
    host: "0.0.0.0",
    allowedHosts: true,
    fs: {
      strict: true,
    },
  },
  preview: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
  },
});
