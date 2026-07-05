# R2 Version Recovery Scripts

This directory contains Cloudflare R2 bucket management and recovery tools.

## recover-r2-version.js

A complete CLI tool for managing object versioning in Cloudflare R2 buckets with support for bulk restore operations, progress tracking, parallel processing, and JSON reporting.

### Prerequisites

Ensure the following environment variables are set:

```bash
export CLOUDFLARE_ACCOUNT_ID="your-account-id"
export AWS_ACCESS_KEY_ID="your-r2-api-token"
export AWS_SECRET_ACCESS_KEY="your-r2-api-secret"
export R2_ENDPOINT="https://your-account-id.r2.cloudflarestorage.com"
export R2_BUCKET_NAME="omega-dynasty-logs"  # Optional, defaults to omega-dynasty-logs
```

### Commands

#### `bulk-restore`

Bulk restore previous versions with progress bar, parallel processing, and JSON export.

**Usage:**

```bash
node scripts/recover-r2-version.js bulk-restore \
  --prefix <prefix> \
  [--from <date>] \
  [--to <date>] \
  [--max <number>] \
  [--concurrency <number>] \
  [--export <file>] \
  [--dry-run] \
  [--yes]
```

**Options:**

| Option | Description | Default |
|--------|-------------|---------|
| `-p, --prefix <prefix>` | **Required.** Prefix to search (e.g., `logs/trade/`) | - |
| `--from <date>` | Start date for filtering (YYYY-MM-DD format) | - |
| `--to <date>` | End date for filtering (YYYY-MM-DD format) | - |
| `--max <number>` | Maximum objects to process | 100 |
| `--concurrency <number>` | Number of parallel operations | 8 |
| `--export <file>` | Export results to JSON file (e.g., `restore-report.json`) | - |
| `--dry-run` | Preview only, don't actually restore | false |
| `--yes` | Skip confirmation prompt | false |

**Examples:**

```bash
# Basic bulk restore with JSON export
node scripts/recover-r2-version.js bulk-restore \
  --prefix logs/trade/ \
  --from 2026-07-01 \
  --to 2026-07-05 \
  --export restore-report-2026-07-05.json \
  --yes

# Preview only (dry-run)
node scripts/recover-r2-version.js bulk-restore \
  --prefix logs/error/ \
  --dry-run

# High concurrency for large restore operations
node scripts/recover-r2-version.js bulk-restore \
  --prefix logs/ \
  --max 200 \
  --concurrency 12 \
  --export bulk-restore-results.json
```

**JSON Export Output:**

The `--export` flag generates a detailed JSON report:

```json
{
  "timestamp": "2026-07-05T20:15:42.123Z",
  "prefix": "logs/trade/",
  "fromDate": "2026-07-01",
  "toDate": "2026-07-05",
  "totalProcessed": 87,
  "successfulCount": 84,
  "failedCount": 3,
  "successful": [
    {
      "key": "logs/trade/2026-07-03/2026-07-03T09-12-45.json",
      "versionId": "abc123def456...",
      "restoredAt": "2026-07-05T20:15:12.456Z"
    }
  ],
  "failed": [
    {
      "key": "logs/trade/2026-07-04/2026-07-04T14-33-22.json",
      "versionId": "xyz789...",
      "error": "NoSuchKey",
      "failedAt": "2026-07-05T20:15:19.789Z"
    }
  ]
}
```

#### `list-versions`

List previous object versions in a prefix.

**Usage:**

```bash
node scripts/recover-r2-version.js list-versions \
  --prefix <prefix> \
  [--max <number>]
```

**Options:**

| Option | Description | Default |
|--------|-------------|---------|
| `-p, --prefix <prefix>` | **Required.** Prefix to search | - |
| `--max <number>` | Maximum versions to list | 20 |

**Example:**

```bash
node scripts/recover-r2-version.js list-versions --prefix logs/trade/ --max 50
```

#### `restore-version`

Restore a specific version of an object.

**Usage:**

```bash
node scripts/recover-r2-version.js restore-version \
  --key <key> \
  --version <versionId> \
  [--yes]
```

**Options:**

| Option | Description | Default |
|--------|-------------|---------|
| `-k, --key <key>` | **Required.** Object key | - |
| `-v, --version <versionId>` | **Required.** Version ID to restore | - |
| `--yes` | Skip confirmation prompt | false |

**Example:**

```bash
node scripts/recover-r2-version.js restore-version \
  --key logs/trade/2026-07-03/data.json \
  --version abc123def456... \
  --yes
```

### Features

- **Progress Bar**: Real-time visual progress during bulk operations
- **Parallel Processing**: Configurable concurrency for faster restores
- **JSON Export**: Detailed reporting with success/failure information
- **Date Filtering**: Restore only versions within a specific date range
- **Dry-Run Mode**: Preview operations without making changes
- **Confirmation Prompts**: Interactive confirmation before destructive operations
- **Detailed Reporting**: Timestamp-based tracking of restore operations

### Best Practices

1. **Always test with `--dry-run` first:**
   ```bash
   node scripts/recover-r2-version.js bulk-restore \
     --prefix logs/trade/ \
     --dry-run
   ```

2. **Start with a small subset to verify:**
   ```bash
   node scripts/recover-r2-version.js bulk-restore \
     --prefix logs/trade/ \
     --max 10 \
     --export test-restore.json
   ```

3. **Use appropriate concurrency based on API limits:**
   - Start with 8 (default)
   - Increase to 12-16 if your R2 API limits allow
   - Do not exceed 20 concurrent operations

4. **Always export results for audit trails:**
   ```bash
   --export restore-report-$(date +%Y-%m-%dT%H-%M).json
   ```

5. **Keep exported reports for compliance:**
   - Store in a separate audit directory
   - Include in disaster recovery documentation

### Troubleshooting

**"Failed to write export file" error:**
- Ensure the directory path exists
- Check file permissions
- Verify disk space is available

**"NoSuchKey" errors in failed list:**
- Object may have been deleted after the version list was retrieved
- Common in high-traffic buckets
- Safe to retry with a smaller max limit

**Slow performance:**
- Increase concurrency (up to 20)
- Check network connectivity to R2
- Monitor AWS API rate limits

**Authentication errors:**
- Verify R2 API token is valid and not expired
- Check endpoint URL is correct for your region
- Ensure account ID matches in environment variables

### Integration with wrangler.toml

This script is designed to work with the R2 bucket configuration defined in `wrangler.toml`:

```toml
[[r2_buckets]]
binding = "R2_LOGS"
bucket_name = "omega-dynasty-logs"
preview_bucket_name = "omega-dynasty-logs-preview"

[versioning]
enabled = true

[[r2_buckets.lifecycle_rules]]
id = "expire-noncurrent-versions"
enabled = true
expiration = { days = 90 }
noncurrent_expiration = { days = 30 }
```

### Performance Metrics

Expected performance with default settings:

- **Initial scan:** ~1-2s per 1000 objects in prefix
- **Restore rate:** ~5-10 objects/second with concurrency=8
- **JSON export:** <100ms for reports up to 10,000 items
- **Memory usage:** ~50-100MB for 1000 concurrent operations

### Support

For issues or questions:
1. Check the troubleshooting section above
2. Review R2 API documentation
3. Verify environment variables are set correctly
4. Check network connectivity and firewall rules
