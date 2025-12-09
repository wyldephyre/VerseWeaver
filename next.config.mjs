/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: '2mb',
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'robertsspaceindustries.com',
      },
      {
        protocol: 'https',
        hostname: 'media.robertsspaceindustries.com',
      },
    ],
  },
};

export default nextConfig;
