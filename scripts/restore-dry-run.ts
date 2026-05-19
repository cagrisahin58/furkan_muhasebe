import { restoreDryRun } from "../apps/api/src/backup.js";

const manifestPath = process.argv[2];
if (!manifestPath) {
  console.error("Kullanim: npm run backup:dry-run -- <manifest-path>");
  process.exit(1);
}

const result = await restoreDryRun(manifestPath);
console.log(JSON.stringify(result, null, 2));
process.exit(result.ok ? 0 : 1);
