// @ts-check
import { defineConfig, fontProviders } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://eminahbabovic.com",
  // Static by default: every page is prerendered, only src/pages/api/** opts out.
  output: "static",
  // Images are optimized at build time with Sharp, so production needs no IMAGES binding.
  adapter: cloudflare({ imageService: "compile" }),
  // No sessions: avoids an auto-provisioned SESSION KV namespace.
  session: false,
  // The whole stylesheet is ~5 KB gzipped: inlining it saves a render-blocking request.
  build: { inlineStylesheets: "always" },
  integrations: [react()],
  i18n: {
    locales: ["en", "bs"],
    defaultLocale: "en",
    routing: {
      prefixDefaultLocale: false,
    },
  },
  fonts: [
    {
      // Mona Sans cut down to what the site uses (scripts/subset-font.py, `npm run font`):
      // one file of about 60 KB instead of two of 131 KB.
      provider: fontProviders.local(),
      name: "Tempered Sans",
      cssVariable: "--font-mona",
      fallbacks: ["sans-serif"],
      display: "swap",
      options: {
        variants: [
          {
            src: ["./src/assets/fonts/tempered-sans.woff2"],
            weight: "400 800",
            style: "normal",
          },
        ],
      },
    },
    {
      // Terminal only. Not preloaded: the file downloads when the terminal first shows text.
      provider: fontProviders.fontsource(),
      name: "JetBrains Mono",
      cssVariable: "--font-jetbrains",
      weights: ["400"],
      styles: ["normal"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["monospace"],
      display: "swap",
    },
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
