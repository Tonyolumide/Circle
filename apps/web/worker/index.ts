import {
  DEFAULT_DEVICE_SIZES,
  DEFAULT_IMAGE_SIZES,
  handleImageOptimization,
} from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";
import {
  hydrateDurableSandbox,
  persistDurableSandbox,
  type CircleD1Database,
} from "../src/lib/durable-sandbox";

interface Fetcher {
  fetch(request: Request): Promise<Response>;
}

interface Env {
  ASSETS: Fetcher;
  DB?: CircleD1Database;
  DATABASE_URL?: string;
  POSTGRES_CUTOVER_MODE?: "off" | "shadow" | "authoritative";
  HYPERDRIVE?: { connectionString: string };
  IMAGES: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

const mutatingMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/_vinext/image") {
      const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
      return handleImageOptimization(request, {
        fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
        transformImage: async (body, { width, format, quality }) => {
          const result = await env.IMAGES
            .input(body)
            .transform(width > 0 ? { width } : {})
            .output({ format, quality });
          return result.response();
        },
      }, allowedWidths);
    }

    const persistence = {
      db: env.DB,
      postgresConnectionString: env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL,
      postgresMode: env.POSTGRES_CUTOVER_MODE,
    };
    await hydrateDurableSandbox(persistence);
    const response = await handler.fetch(request, env, ctx);
    if (mutatingMethods.has(request.method)) await persistDurableSandbox(persistence);
    return response;
  },
};

export default worker;
