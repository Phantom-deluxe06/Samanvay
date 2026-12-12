/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Self-contained server bundle for the Docker image.
  output: 'standalone',
  experimental: {
    // Native / heavy server-only packages stay outside the webpack bundle.
    serverComponentsExternalPackages: ['@huggingface/transformers', 'onnxruntime-node', 'sharp', 'pg', 'bcryptjs'],
  },
};

export default nextConfig;
