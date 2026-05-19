import assert from "node:assert/strict";
import test from "node:test";
import { buildCaseDetailURL, buildCaseListURL, fetchCaseDetail, fetchCaseSummaries } from "../src/lib/cases-provider.js";

test("builds case list url with normalized filters", () => {
  globalThis.window = { location: { origin: "http://localhost:4173" } };

  const url = buildCaseListURL({
    status: " 待复盘 ",
    type: "事业",
    interpretRoute: "remote",
    hasReview: false,
    hasAction: true,
    reviewAlignment: "recheck",
    limit: 500,
  });

  assert.equal(
    url,
    "/api/cases?status=%E5%BE%85%E5%A4%8D%E7%9B%98&type=%E4%BA%8B%E4%B8%9A&interpret_route=remote&has_review=0&has_action=1&review_alignment=recheck&limit=200"
  );
});

test("fetches case summaries from backend endpoint", async () => {
  globalThis.window = { location: { origin: "http://localhost:4173" } };
  const items = await fetchCaseSummaries({
    type: "事业",
    interpretRoute: "remote",
    hasReview: true,
    reviewAlignment: "supports",
    fetchImpl: async (url) => {
      assert.equal(url, "/api/cases?type=%E4%BA%8B%E4%B8%9A&interpret_route=remote&has_review=1&review_alignment=supports&limit=50");
      return {
        ok: true,
        async json() {
          return {
            items: [{ id: "case-1", question: "测试", type: "事业" }],
          };
        },
      };
    },
  });

  assert.equal(items.length, 1);
  assert.equal(items[0].id, "case-1");
});

test("builds case detail url and fetches case detail", async () => {
  assert.equal(buildCaseDetailURL("case 1"), "/api/cases/case%201");

  const item = await fetchCaseDetail("case 1", {
    fetchImpl: async (url) => {
      assert.equal(url, "/api/cases/case%201");
      return {
        ok: true,
        async json() {
          return {
            item: {
              id: "case 1",
              question: "测试问题",
              lines: [7, 8, 7, 8, 7, 8],
            },
          };
        },
      };
    },
  });

  assert.equal(item.id, "case 1");
  assert.equal(item.lines.length, 6);
});
