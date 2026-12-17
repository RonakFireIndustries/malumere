/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  trailingSlash: true,
  // API routes are called both with and without a trailing slash. Without
  // this, Next.js answers the no-slash form with a 308 before the route runs.
  skipTrailingSlashRedirect: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
