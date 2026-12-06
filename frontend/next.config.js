/** @type {import('next').NextConfig} */
const apiOrigin = (process.env.API_ORIGIN || "http://127.0.0.1:8000").replace(
  /\/$/,
  ""
);

const nextConfig = {
  output: "standalone",
  agentRules: false,
  allowedDevOrigins: ["127.0.0.1"],
  turbopack: {
    root: process.cwd(),
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${apiOrigin}/:path*`,
      },
    ];
  },
};
export default nextConfig;
