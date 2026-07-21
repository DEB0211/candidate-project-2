#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const REPORTS = join(ROOT, 'reports');
mkdirSync(REPORTS, { recursive: true });

function loadJson(path) {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

const vitest = loadJson(join(REPORTS, 'vitest-results.json'));
const meta = loadJson(join(REPORTS, 'run-meta.json')) || {};

const lines = [];
lines.push('# Bond Issuance System — Test Report');
lines.push('');
lines.push(`Generated: ${new Date().toISOString()}`);
lines.push(`API: ${meta.apiBase || process.env.API_BASE_URL || 'http://localhost:8080'}`);
lines.push(`Business date at start: ${meta.businessDate || 'n/a'}`);
lines.push('');

if (vitest) {
  const results = vitest.testResults || vitest;
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  const failures = [];

  // vitest json reporter structure (vitest 2)
  if (vitest.numTotalTests !== undefined) {
    passed = vitest.numPassedTests;
    failed = vitest.numFailedTests;
    skipped = vitest.numPendingTests || 0;
    for (const suite of vitest.testResults || []) {
      for (const a of suite.assertionResults || []) {
        if (a.status === 'failed') {
          failures.push({
            name: a.fullName || a.title,
            message: (a.failureMessages || []).join('\n'),
          });
        }
      }
    }
  } else if (Array.isArray(vitest)) {
    // alternative shape
  }

  lines.push('## API / Lifecycle / SFTP (Vitest)');
  lines.push('');
  lines.push(`| Metric | Count |`);
  lines.push(`|--------|------:|`);
  lines.push(`| Total | ${vitest.numTotalTests ?? 'n/a'} |`);
  lines.push(`| Passed | ${passed} |`);
  lines.push(`| Failed | ${failed} |`);
  lines.push(`| Skipped | ${skipped} |`);
  lines.push(`| Duration (ms) | ${vitest.startTime ? Date.now() - vitest.startTime : vitest.duration ?? 'n/a'} |`);
  lines.push('');

  if (failures.length) {
    lines.push('### Failures (candidates for defects.md)');
    lines.push('');
    for (const f of failures) {
      lines.push(`#### ${f.name}`);
      lines.push('');
      lines.push('```');
      lines.push((f.message || '').slice(0, 2000));
      lines.push('```');
      lines.push('');
    }
  }
} else {
  lines.push('## API / Lifecycle / SFTP (Vitest)');
  lines.push('');
  lines.push('_No vitest-results.json found._');
  lines.push('');
}

const pwSummary = join(REPORTS, 'playwright-summary.json');
const pw = loadJson(pwSummary);
lines.push('## UI (Playwright)');
lines.push('');
if (pw) {
  lines.push(`| Metric | Count |`);
  lines.push(`|--------|------:|`);
  lines.push(`| Passed | ${pw.passed ?? 0} |`);
  lines.push(`| Failed | ${pw.failed ?? 0} |`);
  lines.push(`| Skipped | ${pw.skipped ?? 0} |`);
} else if (existsSync(join(REPORTS, 'playwright-html'))) {
  lines.push('HTML report generated at `reports/playwright-html/index.html`.');
} else {
  lines.push('_Playwright report not available (UI tests may have been skipped)._');
}
lines.push('');
lines.push('## Notes');
lines.push('');
lines.push('- Failed assertions that conflict with PRODUCT.md are recorded in `defects.md`.');
lines.push('- Re-run with `./run-tests.sh` while `docker compose` stack is up.');
lines.push('');

const out = join(REPORTS, 'test-report.md');
writeFileSync(out, lines.join('\n'));
console.log(`Wrote ${out}`);
