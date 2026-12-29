import type { NextConfig } from "next";

const supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://localhost:54321");
const dev = process.env.NODE_ENV === "development";
// Where gym websites live, without a port, ready for a pattern. See src/lib/website/site.ts.
const sitesHost = process.env.NEXT_PUBLIC_GYM_SITES_HOST?.replace(/:\d+$/, "").replace(/\./g, "\\.");

const csp = [
  "default-src 'self'",
  // Razorpay's payment window runs from its own addresses.
  `script-src 'self' 'unsafe-inline' https://checkout.razorpay.com${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabase.origin} https://*.razorpay.com`,
  `connect-src 'self' ${supabase.origin} https://*.razorpay.com${dev ? " ws:" : ""}`,
  // The map and the video on a gym's website are Google's.
  "frame-src https://www.google.com https://www.youtube-nocookie.com https://api.razorpay.com https://checkout.razorpay.com",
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
    // irontemple.gymscribe.in shows that gym's website, whatever the path. Files the page needs are left alone.
    const gym = { has: [{ type: "host" as const, value: `(?!www\\.)(?<gym>[a-z0-9-]+)\\.${sitesHost}` }], destination: "/site/:gym" };
    const beforeFiles = sitesHost
      ? [{ source: "/", ...gym }, { source: "/:path((?!_next/|assets/|build-your-website/|robots\\.txt).*)", ...gym }]
      : [];
    const afterFiles = [
      { source: "/", destination: "/index.html" },
      { source: "/:page(privacy-policy|terms-and-conditions)", destination: "/:page/index.html" },
      { source: "/build-your-website", destination: "/build-your-website/index.html" },
    ];
    return { beforeFiles, afterFiles, fallback: [] };
  },
  async redirects() {
    return [
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/:page(privacy-policy|terms-and-conditions).html", destination: "/:page", permanent: true },
    ];
  },
};

export default nextConfig;
