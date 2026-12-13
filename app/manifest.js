export default function manifest() {
  return {
    name: "PadhAI — Exam Prep, Studio & AI Buddy",
    short_name: "PadhAI",
    description:
      "AI-powered exam hub, handwritten answer evaluator, whiteboard explainer studio, and bilingual study buddy.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#F4F6F0",
    theme_color: "#2D5A4C",
    categories: ["education", "productivity"],
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any maskable",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any maskable",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
