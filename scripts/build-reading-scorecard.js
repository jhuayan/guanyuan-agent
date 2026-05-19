import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { REAL_READING_EVAL_CASES } from "../src/data/real-reading-eval-cases.js";
import {
  applyReadingReviews,
  buildReadingReviewTemplate,
  buildReadingScorecard,
  renderReadingReviewSummaryMarkdown,
  renderReadingScorecardMarkdown,
} from "../src/lib/reading-scorecard.js";

const OUTPUT_DIR = path.resolve("data/processed/evals");
const OUTPUT_STEM = "2026-04-30-real-cases-scorecard";
const REVIEW_TEMPLATE_STEM = "2026-04-30-real-cases-reviews.template";
const REVIEW_SUMMARY_STEM = "2026-04-30-real-cases-review-summary";

async function main() {
  const reports = [];
  for (const item of REAL_READING_EVAL_CASES) {
    const text = await readFile(path.resolve(item.reportJsonPath), "utf8");
    reports.push(JSON.parse(text));
  }

  const scorecard = buildReadingScorecard({
    cases: REAL_READING_EVAL_CASES,
    reports,
  });
  const reviewTemplate = buildReadingReviewTemplate(scorecard);
  const reviewedScorecard = applyReadingReviews(scorecard, reviewTemplate);

  await mkdir(OUTPUT_DIR, { recursive: true });
  const jsonPath = path.join(OUTPUT_DIR, `${OUTPUT_STEM}.json`);
  const mdPath = path.join(OUTPUT_DIR, `${OUTPUT_STEM}.md`);
  const reviewTemplatePath = path.join(OUTPUT_DIR, `${REVIEW_TEMPLATE_STEM}.json`);
  const reviewSummaryPath = path.join(OUTPUT_DIR, `${REVIEW_SUMMARY_STEM}.md`);
  await writeFile(jsonPath, `${JSON.stringify(reviewedScorecard, null, 2)}\n`, "utf8");
  await writeFile(mdPath, renderReadingScorecardMarkdown(reviewedScorecard), "utf8");
  await writeFile(reviewTemplatePath, `${JSON.stringify(reviewTemplate, null, 2)}\n`, "utf8");
  await writeFile(reviewSummaryPath, renderReadingReviewSummaryMarkdown(reviewedScorecard), "utf8");

  console.log(`Wrote ${path.relative(process.cwd(), jsonPath)}`);
  console.log(`Wrote ${path.relative(process.cwd(), mdPath)}`);
  console.log(`Wrote ${path.relative(process.cwd(), reviewTemplatePath)}`);
  console.log(`Wrote ${path.relative(process.cwd(), reviewSummaryPath)}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
