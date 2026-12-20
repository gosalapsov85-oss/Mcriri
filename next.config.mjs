/** @type {import('next').NextConfig} */
const nextConfig = {
  // Self-contained server build: needed for a plain Node/VPS deploy, harmless on Vercel.
  output: 'standalone',
};
export default nextConfig;
