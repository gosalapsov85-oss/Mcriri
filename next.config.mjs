/** @type {import('next').NextConfig} */
const nextConfig = {
  // Self-contained server build: needed for a plain Node/VPS deploy, harmless on Vercel.
  output: 'standalone',
  images: {
    // Uploaded portfolio photos live in Supabase Storage; send them through the optimiser.
    remotePatterns: [{ protocol: 'https', hostname: '**.supabase.co' }],
    formats: ['image/avif', 'image/webp'],
  },
};
export default nextConfig;
