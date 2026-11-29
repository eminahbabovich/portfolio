// @ts-check
import { defineConfig } from "astro/config";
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
  integrations: [react()],
  i18n: {
    locales: ["en", "bs"],
    defaultLocale: "en",
    routing: {
      prefixDefaultLocale: false,
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
