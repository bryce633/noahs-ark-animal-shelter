import type { NextConfig } from 'next';

const backendUrl = process.env.BACKEND_URL ?? 'http://localhost:3000';

const nextConfig: NextConfig = {
  // Uploaded animal photos are stored by the backend; the website serves them
  // at its own /uploads/... address so visitors never talk to the backend.
  async rewrites() {
    return [{ source: '/uploads/:file', destination: `${backendUrl}/uploads/:file` }];
  },
  experimental: {
    serverActions: {
      // Photos up to 8MB, plus room for the rest of the animal form.
      bodySizeLimit: '9mb',
    },
  },
};

export default nextConfig;
