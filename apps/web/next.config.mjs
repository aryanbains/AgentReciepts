import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";

const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
config({ path: path.join(workspaceRoot, ".env") });

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@agent-receipts/sdk"],
  output: "standalone",
  outputFileTracingRoot: workspaceRoot
};

export default nextConfig;
