import { runProductBrainExtractionBenchmark } from "./benchmark.mjs";

const { report } = await runProductBrainExtractionBenchmark({ writeReports: true });
process.stdout.write(
  `${JSON.stringify(
    {
      status: report.status,
      metrics: report.metrics,
      reproduced_weaknesses: report.reproduced_weaknesses.map((weakness) => weakness.code),
      report: "reports/evaluation/product-brain-extraction/aggregate-report.json",
    },
    null,
    2,
  )}\n`,
);
