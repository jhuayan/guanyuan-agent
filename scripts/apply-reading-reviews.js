import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  applyReadingReviews,
  renderReadingReviewSummaryMarkdown,
  renderReadingScorecardMarkdown,
} from "../src/lib/reading-scorecard.js";

const DEFAULT_SCORECARD_PATH = path.resolve("data/processed/evals/2026-04-30-real-cases-scorecard.json");
const DEFAULT_REVIEW_PATH = path.resolve("data/processed/evals/2026-04-30-real-cases-reviews.template.json");
const DEFAULT_SCORECARD_MD_PATH = path.resolve("data/processed/evals/2026-04-30-real-cases-scorecard.md");
const DEFAULT_SUMMARY_MD_PATH = path.resolve("data/processed/evals/2026-04-30-real-cases-review-summary.md");

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const scorecardPath = path.resolve(args.scorecard || DEFAULT_SCORECARD_PATH);
  const reviewPath = path.resolve(args.reviews || DEFAULT_REVIEW_PATH);
  const scorecardMdPath = path.resolve(args.scorecardMd || DEFAULT_SCORECARD_MD_PATH);
  const summaryMdPath = path.resolve(args.summaryMd || DEFAULT_SUMMARY_MD_PATH);

  const scorecard = JSON.parse(await readFile(scorecardPath, "utf8"));
  const reviewTemplate = JSON.parse(await readFile(reviewPath, "utf8"));
  const reviewedScorecard = applyReadingReviews(scorecard, reviewTemplate);

  await writeFile(scorecardPath, `${JSON.stringify(reviewedScorecard, null, 2)}\n`, "utf8");
  await writeFile(scorecardMdPath, renderReadingScorecardMarkdown(reviewedScorecard), "utf8");
  await writeFile(summaryMdPath, renderReadingReviewSummaryMarkdown(reviewedScorecard), "utf8");

  console.log(`Updated ${path.relative(process.cwd(), scorecardPath)}`);
  console.log(`Updated ${path.relative(process.cwd(), scorecardMdPath)}`);
  console.log(`Updated ${path.relative(process.cwd(), summaryMdPath)}`);
}

function parseArgs(args) {
  const parsed = {};
  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if (value === "--scorecard") {
      parsed.scorecard = args[index + 1] || "";
      index += 1;
      continue;
    }
    if (value === "--reviews") {
      parsed.reviews = args[index + 1] || "";
      index += 1;
      continue;
    }
    if (value === "--scorecard-md") {
      parsed.scorecardMd = args[index + 1] || "";
      index += 1;
      continue;
    }
    if (value === "--summary-md") {
      parsed.summaryMd = args[index + 1] || "";
      index += 1;
    }
  }
  return parsed;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
