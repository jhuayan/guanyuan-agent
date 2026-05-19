import assert from "node:assert/strict";
import test from "node:test";
import { parseBooleanQuery, parseCookies, serializeCookie, shouldSetSessionCookie } from "../src/server/http-helpers.js";

test("parses cookie header into key-value object", () => {
  assert.deepEqual(
    parseCookies("gw_session=sess-123; theme=light; encoded=%E4%B8%AD%E6%96%87"),
    {
      gw_session: "sess-123",
      theme: "light",
      encoded: "中文",
    }
  );
});

test("parses empty and malformed cookies safely", () => {
  assert.deepEqual(parseCookies(""), {});
  assert.deepEqual(parseCookies("token; answer=42"), {
    token: "",
    answer: "42",
  });
});

test("serializes secure session cookie defaults", () => {
  assert.equal(
    serializeCookie("gw_session", "sess-123"),
    "gw_session=sess-123; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000"
  );
});

test("parses boolean query values from request strings", () => {
  assert.equal(parseBooleanQuery("1"), true);
  assert.equal(parseBooleanQuery("true"), true);
  assert.equal(parseBooleanQuery("0"), false);
  assert.equal(parseBooleanQuery("false"), false);
  assert.equal(parseBooleanQuery("else"), undefined);
});

test("decides whether session cookie header should be refreshed", () => {
  assert.equal(shouldSetSessionCookie({ gw_session: "sess-1" }, "sess-1"), false);
  assert.equal(shouldSetSessionCookie({ gw_session: "sess-1" }, "sess-2"), true);
  assert.equal(shouldSetSessionCookie({}, "sess-2"), true);
});
