#!/usr/bin/env node

/**
 * R2 Version Recovery Script
 * Manages Cloudflare R2 bucket versioning with bulk restore capabilities
 * Supports progress tracking, parallel processing, and JSON export
 */

import { Command } from "commander";
import {
  S3Client,
  ListObjectVersionsCommand,
  CopyObjectCommand,
} from "@aws-sdk/client-s3";
import pLimit from "p-limit";
import { createInterface } from "readline";
import { writeFile } from "fs/promises";

// Environment Configuration
const BUCKET_NAME = process.env.R2_BUCKET_NAME || "omega-dynasty-logs";
const AWS_REGION = process.env.AWS_REGION || "us-east-1";
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;

// S3 Client for R2
const s3 = new S3Client({
  region: AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
  },
  endpoint: process.env.R2_ENDPOINT,
});

// Helper: Interactive Question
function askQuestion(question) {
  return new Promise((resolve) => {
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

const program = new Command();
program
  .name("recover-r2-version")
  .description("Cloudflare R2 version recovery and management tool")
  .version("1.0.0");

// ==================== BULK RESTORE WITH PROGRESS BAR + JSON EXPORT ====================
program
  .command("bulk-restore")
  .description(
    "Bulk restore previous versions with progress bar, parallel processing, and JSON export"
  )
  .requiredOption("-p, --prefix <prefix>", "Prefix to search (e.g logs/trade/)")
  .option("--from <date>", "Start date (YYYY-MM-DD)")
  .option("--to <date>", "End date (YYYY-MM-DD)")
  .option("--dry-run", "Preview only")
  .option("--max <number>", "Maximum objects to process", "100")
  .option("--concurrency <number>", "Number of parallel operations", "8")
  .option(
    "--export <file>",
    "Export results to JSON file (e.g restore-report.json)"
  )
  .option("--yes", "Skip confirmation prompt")
  .action(async (options) => {
    const {
      prefix,
      from,
      to,
      dryRun,
      max,
      concurrency,
      export: exportFile,
      yes,
    } = options;
    const maxItems = parseInt(max);
    const concurrencyLimit = parseInt(concurrency);

    const limiter = pLimit(concurrencyLimit);

    console.log(`\n🔍 Searching versions under: ${prefix}`);
    if (from) console.log(`From: ${from}`);
    if (to) console.log(`To: ${to}`);
    console.log(`Max: ${maxItems} | Concurrency: ${concurrencyLimit}\n`);

    try {
      const listCommand = new ListObjectVersionsCommand({
        Bucket: BUCKET_NAME,
        Prefix: prefix,
      });

      const response = await s3.send(listCommand);
      let versions = response.Versions || [];

      const fromDate = from ? new Date(from) : null;
      const toDate = to ? new Date(to + "T23:59:59.999Z") : null;

      const toRestore = versions
        .filter((v) => !v.IsLatest)
        .filter((v) => {
          const mod = new Date(v.LastModified);
          if (fromDate && mod < fromDate) return false;
          if (toDate && mod > toDate) return false;
          return true;
        })
        .slice(0, maxItems);

      if (toRestore.length === 0) {
        console.log("✅ No previous versions found to restore.");
        return;
      }

      if (dryRun) {
        console.log(`[DRY RUN] Would restore ${toRestore.length} versions.`);
        return;
      }

      if (!yes) {
        const answer = await askQuestion(
          `\nRestore ${toRestore.length} versions? (yes/no): `
        );
        if (answer.toLowerCase() !== "yes") {
          console.log("Operation cancelled.");
          return;
        }
      }

      // Progress Bar
      const cliProgress = await import("cli-progress");
      const progressBar = new cliProgress.default.SingleBar(
        {
          format:
            "Progress |{bar}| {percentage}% | {value}/{total} | ETA: {eta}s",
          barCompleteChar: "█",
          barIncompleteChar: "░",
          hideCursor: true,
        },
        cliProgress.default.Presets.shades_classic
      );

      progressBar.start(toRestore.length, 0);

      const successful = [];
      const failed = [];

      await Promise.allSettled(
        toRestore.map((version) =>
          limiter(async () => {
            try {
              await s3.send(
                new CopyObjectCommand({
                  Bucket: BUCKET_NAME,
                  CopySource: `${BUCKET_NAME}/${version.Key}?versionId=${version.VersionId}`,
                  Key: version.Key,
                })
              );

              successful.push({
                key: version.Key,
                versionId: version.VersionId,
                restoredAt: new Date().toISOString(),
              });

              progressBar.increment();
            } catch (err) {
              failed.push({
                key: version.Key,
                versionId: version.VersionId,
                error: err.message,
                failedAt: new Date().toISOString(),
              });

              progressBar.increment();
            }
          })
        )
      );

      progressBar.stop();

      // Final Summary
      console.log(`\n📊 Bulk Restore Complete`);
      console.log(`   Total Processed : ${toRestore.length}`);
      console.log(`   ✅ Successful   : ${successful.length}`);
      console.log(`   ❌ Failed       : ${failed.length}`);

      // === JSON EXPORT ===
      if (exportFile) {
        const report = {
          timestamp: new Date().toISOString(),
          prefix,
          fromDate: from || null,
          toDate: to || null,
          totalProcessed: toRestore.length,
          successfulCount: successful.length,
          failedCount: failed.length,
          successful,
          failed,
        };

        try {
          await writeFile(exportFile, JSON.stringify(report, null, 2));
          console.log(`\n📁 Results exported to: ${exportFile}`);
        } catch (err) {
          console.error(`\n❌ Failed to write export file: ${err.message}`);
        }
      }
    } catch (err) {
      console.error("Bulk restore failed:", err.message);
    }
  });

// ==================== LIST VERSIONS ====================
program
  .command("list-versions")
  .description("List previous object versions in a prefix")
  .requiredOption("-p, --prefix <prefix>", "Prefix to search")
  .option("--max <number>", "Maximum versions to list", "20")
  .action(async (options) => {
    const { prefix, max } = options;
    const maxItems = parseInt(max);

    console.log(`\n📋 Versions under: ${prefix}\n`);

    try {
      const command = new ListObjectVersionsCommand({
        Bucket: BUCKET_NAME,
        Prefix: prefix,
      });

      const response = await s3.send(command);
      const versions = (response.Versions || []).slice(0, maxItems);

      if (versions.length === 0) {
        console.log("No versions found.");
        return;
      }

      versions.forEach((v, idx) => {
        const latest = v.IsLatest ? "📌 LATEST" : "📦 OLD";
        console.log(
          `${idx + 1}. ${v.Key} (${v.VersionId})\n   ${latest} | Modified: ${v.LastModified}\n`
        );
      });

      console.log(`📊 Total: ${versions.length} versions shown\n`);
    } catch (err) {
      console.error("List versions failed:", err.message);
    }
  });

// ==================== RESTORE SINGLE VERSION ====================
program
  .command("restore-version")
  .description("Restore a specific version of an object")
  .requiredOption("-k, --key <key>", "Object key")
  .requiredOption("-v, --version <versionId>", "Version ID to restore")
  .option("--yes", "Skip confirmation")
  .action(async (options) => {
    const { key, version, yes } = options;

    console.log(`\n🔄 Restoring: ${key}`);
    console.log(`   Version: ${version}\n`);

    if (!yes) {
      const answer = await askQuestion(`Restore this version? (yes/no): `);
      if (answer.toLowerCase() !== "yes") {
        console.log("Operation cancelled.");
        return;
      }
    }

    try {
      await s3.send(
        new CopyObjectCommand({
          Bucket: BUCKET_NAME,
          CopySource: `${BUCKET_NAME}/${key}?versionId=${version}`,
          Key: key,
        })
      );

      console.log(`✅ Version restored successfully!\n`);
    } catch (err) {
      console.error(`❌ Restore failed: ${err.message}`);
    }
  });

// ==================== MAIN ====================
program.parse(process.argv);

if (!process.argv.slice(2).length) {
  program.outputHelp();
}
