import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { EventEmitter } from "node:events";

import { createNodeFetch, resolveFetchImpl } from "../src/server/fetch-shim.js";

test("resolveFetchImpl returns a callable fetch implementation", () => {
  const fetchImpl = resolveFetchImpl();
  assert.equal(typeof fetchImpl, "function");
});

test("createNodeFetch posts json and reads response", async () => {
  const originalRequest = http.request;
  const requestCalls = [];

  http.request = (target, options, callback) => {
    requestCalls.push({ target, options });

    const request = new EventEmitter();
    let requestBody = "";

    request.write = (chunk) => {
      requestBody += chunk;
    };
    request.end = () => {
      const response = new EventEmitter();
      response.statusCode = 200;
      response.headers = { "content-type": "application/json" };
      callback(response);
      response.emit(
        "data",
        Buffer.from(
          JSON.stringify({
            method: options.method,
            path: target.pathname,
            body: requestBody,
          })
        )
      );
      response.emit("end");
      request.emit("close");
    };
    request.destroy = (error) => {
      if (error) request.emit("error", error);
    };

    return request;
  };

  try {
    const fetchImpl = createNodeFetch();
    const response = await fetchImpl("http://127.0.0.1:4321/ping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ok: true }),
    });

    assert.equal(requestCalls.length, 1);
    assert.equal(response.ok, true);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      method: "POST",
      path: "/ping",
      body: JSON.stringify({ ok: true }),
    });
  } finally {
    http.request = originalRequest;
  }
});
