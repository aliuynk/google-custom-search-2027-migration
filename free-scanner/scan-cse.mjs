#!/usr/bin/env node
/**
 * CSE-Rescue 2027 — Free Google Custom Search JSON API Shutdown Scanner
 * Recursively scans a codebase for endpoints & SDKs impacted by the Jan 1, 2027 HTTP 410 sunset.
 */
import fs from 'node:fs';
import path from 'node:path';

const IGNORE_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  '.nuxt',
  'vendor',
  '__pycache__',
  '.venv',
  'venv',
  'coverage'
]);

const TEXT_EXTS = new Set([
  '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.py', '.php', '.go', '.rb',
  '.java', '.kt', '.cs', '.rs', '.sh', '.env', '.yaml', '.yml', '.json', '.toml', '.md', '.txt'
]);

const SIGNATURES = [
  { id: 'rest-v1', label: 'Google CSE REST v1 endpoint', rx: /googleapis\.com\/customsearch\/v1/gi },
  { id: 'rest-alt', label: 'CustomSearch subdomain endpoint', rx: /customsearch\.googleapis\.com/gi },
  { id: 'py-sdk', label: 'Python googleapiclient build("customsearch")', rx: /build\s*\(\s*['"]customsearch['"]/gi },
  { id: 'node-sdk', label: 'Node @googleapis/customsearch SDK', rx: /@googleapis\/customsearch|google\.customsearch\s*\(/gi }
];

const PARAM_NAMES = [
  'cx', 'searchType', 'siteSearch', 'siteSearchFilter', 'dateRestrict',
  'fileType', 'exactTerms', 'excludeTerms', 'orTerms', 'start', 'pagemap', 'lr', 'gl'
];

function walk(dir, out = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const ent of entries) {
    if (ent.isDirectory()) {
      if (!IGNORE_DIRS.has(ent.name)) walk(path.join(dir, ent.name), out);
    } else if (ent.isFile()) {
      const ext = path.extname(ent.name).toLowerCase();
      if (TEXT_EXTS.has(ext) || ent.name.startsWith('.env')) {
        out.push(path.join(dir, ent.name));
      }
    }
  }
  return out;
}

export function scanDirectory(targetDir) {
  const absTarget = path.resolve(targetDir || '.');
  const files = walk(absTarget);
  const findings = [];
  const detectedParams = new Set();

  for (const filePath of files) {
    let content;
    try {
      const st = fs.statSync(filePath);
      if (st.size > 1_500_000) continue;
      content = fs.readFileSync(filePath, 'utf8');
    } catch {
      continue;
    }

    const lines = content.split(/\r?\n/);
    let fileHasMatch = false;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const sig of SIGNATURES) {
        sig.rx.lastIndex = 0;
        if (sig.rx.test(line)) {
          fileHasMatch = true;
          findings.push({
            file: path.relative(absTarget, filePath),
            line: i + 1,
            signature: sig.id,
            label: sig.label,
            snippet: line.trim().slice(0, 140)
          });
        }
      }
    }

    if (fileHasMatch) {
      for (const p of PARAM_NAMES) {
        if (new RegExp(`\\b${p}\\b`).test(content)) {
          detectedParams.add(p);
        }
      }
    }
  }

  const cutoffMs = Date.parse('2027-01-01T00:00:00Z');
  const daysLeft = Math.max(0, Math.ceil((cutoffMs - Date.now()) / 86_400_000));

  return {
    scannedDir: absTarget,
    filesScanned: files.length,
    daysUntilShutdown: daysLeft,
    findings,
    detectedParams: Array.from(detectedParams)
  };
}

function main() {
  const target = process.argv[2] || '.';
  const jsonFlag = process.argv.includes('--json');
  const report = scanDirectory(target);

  if (jsonFlag) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log('\n=== CSE-Rescue 2027: Google Custom Search JSON API Sunset Audit ===');
  console.log(`Target: ${report.scannedDir} (${report.filesScanned} files scanned)`);
  console.log(`Hard Shutdown (HTTP 410 Gone): 2027-01-01 (${report.daysUntilShutdown} days remaining)\n`);

  if (report.findings.length === 0) {
    console.log('✓ Clean! No hardcoded customsearch/v1 endpoints or SDK calls found.');
    return;
  }

  console.log(`⚠ Found ${report.findings.length} breaking Custom Search reference(s):`);
  for (const f of report.findings) {
    console.log(`  - ${f.file}:${f.line} [${f.label}]`);
    console.log(`    ${f.snippet}`);
  }
  if (report.detectedParams.length > 0) {
    console.log(`\nDetected query parameters requiring translation: ${report.detectedParams.join(', ')}`);
  }
  console.log('\nNext Step (Zero-Refactor Fix):');
  console.log('  Drop in CSE-Rescue 2027 (Cloudflare Worker, WordPress MU-Plugin, Python SDK shim, or Node proxy)');
  console.log('  to keep exact customsearch#search JSON responses while cutting API cost up to 90% ($0.30/1k via Serper).');
  console.log('  Guide & Analyzer: https://aliuynk.github.io/google-custom-search-2027-migration/\n');
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isCli) {
  main();
}
