/** @type {import('next').NextConfig} */
const nextConfig = {
  // Standalone output is only for the Docker/VPS build; Vercel serves the normal build.
  output: process.env.BUILD_STANDALONE === '1' ? 'standalone' : undefined,
  serverExternalPackages: ['sharp'],
  experimental: {
    // Ship styles inside the HTML so the page never waits for a separate CSS request.
    inlineCss: true,
  },
};
export default nextConfig;
