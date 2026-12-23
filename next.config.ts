import type { NextConfig } from "next";

const supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://localhost:54321");
const dev = process.env.NODE_ENV === "development";

const csp = [
  "default-src 'self'",
  // Razorpay's payment window runs from its own addresses.
  `script-src 'self' 'unsafe-inline' https://checkout.razorpay.com${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabase.origin} https://*.razorpay.com`,
  `connect-src 'self' ${supabase.origin} https://*.razorpay.com${dev ? " ws:" : ""}`,
  "frame-src https://api.razorpay.com https://checkout.razorpay.com",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

// The public website is plain HTML in public/. Two of its pages need one more address each.
const addTo = (directive: string, sources: string) => [
  { key: "Content-Security-Policy", value: csp.replace(`${directive} 'self'`, `${directive} 'self' ${sources}`) },
];
const MARKETER_BACKEND = "https://jmreuppppukydnajtulx.supabase.co";

const nextConfig: NextConfig = {
  // The browser tests build with a different backend address, so they get their own folder.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  poweredByHeader: false,
  turbopack: {
    root: __dirname,
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ],
      },
      // The "Start free" form opens WhatsApp.
      { source: "/", headers: addTo("form-action", "https://wa.me https://api.whatsapp.com") },
      { source: "/marketer-dashboard.html", headers: addTo("connect-src", MARKETER_BACKEND) },
    ];
  },
  async rewrites() {
    return [
      { source: "/", destination: "/index.html" },
      { source: "/:page(privacy-policy|terms-and-conditions)", destination: "/:page/index.html" },
    ];
  },
  async redirects() {
    return [
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/:page(privacy-policy|terms-and-conditions).html", destination: "/:page", permanent: true },
    ];
  },
};

export default nextConfig;
