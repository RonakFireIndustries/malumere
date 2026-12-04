/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  // Rewrite API calls to the Render backend
  rewrites: [
    {
      source: '/api/:path*',
      destination: 'https://malumere.onrender.com/api/:path',
    },
  ],
};

export default nextConfig;
