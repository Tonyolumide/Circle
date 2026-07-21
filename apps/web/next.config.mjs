import { fileURLToPath } from "node:url";

const workspaceDirectory = fileURLToPath(new URL("../../", import.meta.url));

const nextConfig = {
  poweredByHeader: false,
  turbopack: {
    root: workspaceDirectory,
  },
};

export default nextConfig;
