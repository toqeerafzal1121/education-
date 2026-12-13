import "./globals.css";

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F6F0" },
    { media: "(prefers-color-scheme: dark)", color: "#020617" },
  ],
};

export const metadata = {
  title: "PadhAI Exam Prep — Exam Hub, AI Evaluation, Studio & Buddy",
  description:
    "Standalone Exam Prep module for PadhAI: verified exam hub, handwritten answer evaluation, code-animated explainer studio, and Indian-language study buddy.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "PadhAI",
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="min-h-dvh bg-[#F4F6F3] text-[#1F2933] font-sans selection:bg-[#E8F0EC] selection:text-[#2D5A4C]"
      >
        {children}
      </body>
    </html>
  );
}
