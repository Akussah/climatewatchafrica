import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const verification = /^[A-Za-z0-9_-]+$/.test(env.VITE_GSC_VERIFICATION || "") ? env.VITE_GSC_VERIFICATION : "";
  return {
    plugins: [
      react(),
      {
        name: "search-console-verification",
        transformIndexHtml(html) {
          return verification
            ? html.replace("</head>", `  <meta name="google-site-verification" content="${verification}">\n  </head>`)
            : html;
        }
      }
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            const modulePath = id.replace(/\\/g, "/");
            if (!modulePath.includes("/node_modules/")) return;
            if (modulePath.includes("/lucide-react/")) return "icons";
            if (modulePath.includes("/react-router")) return "router";
            if (
              modulePath.includes("/react/")
              || modulePath.includes("/react-dom/")
              || modulePath.includes("/scheduler/")
            ) return "react";
          }
        }
      }
    },
    server: {
      proxy: {
        "/api": "http://127.0.0.1:3001",
        "/uploads": "http://127.0.0.1:3001",
        "/robots.txt": "http://127.0.0.1:3001",
        "/sitemap.xml": "http://127.0.0.1:3001"
      }
    }
  };
});
