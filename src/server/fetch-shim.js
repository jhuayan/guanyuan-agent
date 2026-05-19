import http from "node:http";
import https from "node:https";

export function resolveFetchImpl() {
  if (typeof globalThis.fetch === "function") {
    return globalThis.fetch.bind(globalThis);
  }

  return createNodeFetch();
}

export function createNodeFetch() {
  return async function nodeFetch(url, options = {}) {
    const target = typeof url === "string" ? new URL(url) : url instanceof URL ? url : new URL(String(url));
    const transport = target.protocol === "http:" ? http : https;
    const method = options.method || "GET";
    const headers = normalizeHeaders(options.headers);
    const body = options.body ?? null;

    return new Promise((resolve, reject) => {
      const request = transport.request(
        target,
        {
          method,
          headers,
        },
        (response) => {
          const chunks = [];
          response.on("data", (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
          response.on("end", () => {
            const buffer = Buffer.concat(chunks);
            const textBody = buffer.toString("utf8");
            resolve({
              ok: response.statusCode >= 200 && response.statusCode < 300,
              status: response.statusCode || 0,
              headers: response.headers,
              text: async () => textBody,
              json: async () => JSON.parse(textBody || "null"),
            });
          });
        }
      );

      request.on("error", reject);

      if (options.signal) {
        if (options.signal.aborted) {
          request.destroy(new Error("The operation was aborted."));
          return;
        }

        const abortHandler = () => request.destroy(new Error("The operation was aborted."));
        options.signal.addEventListener("abort", abortHandler, { once: true });
        request.on("close", () => options.signal.removeEventListener("abort", abortHandler));
      }

      if (body != null) {
        request.write(body);
      }

      request.end();
    });
  };
}

function normalizeHeaders(headers) {
  if (!headers) return {};
  if (typeof Headers !== "undefined" && headers instanceof Headers) {
    return Object.fromEntries(headers.entries());
  }
  return { ...headers };
}
