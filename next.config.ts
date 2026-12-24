import type { NextConfig } from "next";

// Construction du site statique publié sur GitHub Pages (voir
// .github/workflows/deploy.yml). Sans serveur : les données restent dans le
// navigateur et l'API de sauvegarde n'est pas incluse.
const staticSite = process.env.GITHUB_PAGES === "true";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
  // Pas encore compatibles avec l'export statique.
  cacheComponents: !staticSite,
  partialPrefetching: !staticSite,
  ...(staticSite
    ? {
        output: "export",
        basePath: process.env.PAGES_BASE_PATH ?? "",
      }
    : {
        // `route.local.ts` n'est une route que dans l'application locale.
        pageExtensions: ["local.ts", "tsx", "ts", "jsx", "js"],
      }),
  env: {
    NEXT_PUBLIC_STORAGE: staticSite ? "browser" : "file",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
