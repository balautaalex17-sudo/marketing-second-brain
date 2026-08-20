import { access, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const requiredDocuments = [
  "AGENTS.md",
  "README.md",
  "OBJECTIVES.md",
  "STATE.md",
  "BACKLOG.md",
  "CHANGELOG.md",
  "docs/INDEX.md",
  "docs/00_PRODUCT_VISION.md",
  "docs/01_SECOND_BRAIN_ARCHITECTURE.md",
  "docs/02_PROFESSIONAL_MARKETING_CORE.md",
  "docs/03_MEMORY_ARCHITECTURE.md",
  "docs/04_EXPERIMENTATION_AND_CAUSAL_LEARNING.md",
  "docs/05_PRIVATE_PRODUCT_BRAIN.md",
  "docs/06_MARKETING_EXECUTION_ENGINE.md",
  "docs/07_PRODUCT_AND_GROWTH_DIAGNOSIS.md",
  "docs/08_TECHNICAL_ARCHITECTURE.md",
  "docs/09_DATA_MODEL.md",
  "docs/10_DEVELOPMENT_ROADMAP.md",
  "docs/11_EVALUATION_AND_VALIDATION.md",
  "docs/12_PRIVACY_LEGAL_AND_GOVERNANCE.md",
  "docs/13_BUSINESS_MODEL_AND_PROFITABILITY.md",
  "docs/14_COMPETITIVE_POSITIONING_OKARA.md",
  "docs/15_KNOWLEDGE_SOURCES_AND_INGESTION.md",
  "docs/16_RISKS_OPEN_QUESTIONS_AND_ASSUMPTIONS.md",
  "docs/18_PHASE_2_MEMORY_FOUNDATION.md",
  "docs/19_CONTEXT_BUILDER.md",
  "experience/DECISIONS.md",
  "experience/LESSONS.md",
  "experience/FAILURES.md",
  "experience/EXPERIMENTS.md",
  "schemas/BUSINESS_BRAIN_SCHEMA.md",
  "schemas/EXPERIMENT_SCHEMA.md",
  "schemas/LESSON_SCHEMA.md",
  "schemas/MEMORY_STATES.md",
  "prompts/GROWTH_ORCHESTRATOR.md",
  "prompts/KNOWLEDGE_CURATOR.md",
  "prompts/RESEARCH_AGENT.md",
  "prompts/EXPERIMENT_DESIGNER.md",
  "prompts/CAUSAL_ANALYST.md",
  "prompts/MEMORY_CURATOR.md",
];

const markdownLink = /!?(?:\[[^\]]*\])\(([^\s)]+)(?:\s+[^)]*)?\)/g;
const ignoredLinkPrefixes = ["#", "http://", "https://", "mailto:", "tel:", "data:"];

async function findMarkdownFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries
      .filter((entry) => !entry.name.startsWith(".") && entry.name !== "node_modules")
      .map(async (entry) => {
        const entryPath = path.join(directory, entry.name);
        if (entry.isDirectory()) return findMarkdownFiles(entryPath);
        return entry.isFile() && entry.name.endsWith(".md") ? [entryPath] : [];
      }),
  );
  return nested.flat();
}

async function validateRequiredDocuments(errors) {
  for (const relativePath of requiredDocuments) {
    const absolutePath = path.join(projectRoot, relativePath);
    try {
      const fileStat = await stat(absolutePath);
      if (!fileStat.isFile() || fileStat.size === 0) {
        errors.push(`${relativePath} must be a non-empty file.`);
      }
    } catch {
      errors.push(`${relativePath} is missing.`);
    }
  }
}

async function validateLocalLinks(errors) {
  const markdownFiles = await findMarkdownFiles(projectRoot);
  for (const markdownFile of markdownFiles) {
    const content = await (await import("node:fs/promises")).readFile(markdownFile, "utf8");
    for (const match of content.matchAll(markdownLink)) {
      const rawTarget = match[1];
      if (ignoredLinkPrefixes.some((prefix) => rawTarget.startsWith(prefix))) continue;

      const targetWithoutAnchor = decodeURIComponent(rawTarget.split("#", 1)[0]);
      if (!targetWithoutAnchor) continue;
      const targetPath = path.resolve(path.dirname(markdownFile), targetWithoutAnchor);
      try {
        await access(targetPath);
      } catch {
        errors.push(`${path.relative(projectRoot, markdownFile)} links to missing ${rawTarget}.`);
      }
    }
  }
}

const errors = [];
await validateRequiredDocuments(errors);
await validateLocalLinks(errors);

if (errors.length > 0) {
  console.error("Documentation validation failed:");
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(`Documentation validation passed for ${requiredDocuments.length} required files.`);
}
