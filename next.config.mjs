/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export: `next build` writes plain HTML/CSS/JS to ./out — host it anywhere
  // (Cloudflare Pages, Netlify, nginx...). No server needed.
  output: "export",
  images: { unoptimized: true }, // product photos are pre-sized (Shopify CDN / public/products)
  reactStrictMode: true,
  poweredByHeader: false,
};
export default nextConfig;
