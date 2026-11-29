#!/usr/bin/env node
/**
 * Google Custom Search 2027 Shutdown Scanner MCP Server (Stdio JSON-RPC 2.0, MCP 2024-11-05)
 */
import readline from 'node:readline';
import { scanDirectory } from './free-scanner/scan-cse.mjs';

export function scanSnippetForCse(code) {
  const lines = String(code ?? '').split(/\r?\n/);
  const sigs = [
    { id: 'rest-v1', label: 'Google CSE REST v1 endpoint', rx: /googleapis\.com\/customsearch\/v1/i },
    { id: 'rest-alt', label: 'CustomSearch subdomain endpoint', rx: /customsearch\.googleapis\.com/i },
    { id: 'py-sdk', label: 'Python googleapiclient build("customsearch")', rx: /build\s*\(\s*['"]customsearch['"]/i },
    { id: 'node-sdk', label: 'Node @googleapis/customsearch SDK', rx: /@googleapis\/customsearch|google\.customsearch\s*\(/i }
  ];
  const matches = [];
  for (let i = 0; i < lines.length; i++) {
    for (const s of sigs) {
      if (s.rx.test(lines[i])) {
        matches.push({ line: i + 1, signature: s.id, label: s.label, snippet: lines[i].trim() });
      }
    }
  }
  const daysUntilShutdown = Math.max(0, Math.ceil((Date.parse('2027-01-01T00:00:00Z') - Date.now()) / 86_400_000));
  return {
    impacted: matches.length > 0,
    daysUntilShutdown,
    matches,
    alternativesBenchmark: 'https://aliuynk.github.io/google-custom-search-2027-migration/alternatives-benchmark.html',
    dropInProxyKit: 'https://tomris.gumroad.com/l/mnbuas'
  };
}

export const MCP_TOOLS = [
  {
    name: 'scan_codebase_for_google_cse',
    description: 'Scan a local directory or code snippet for retiring googleapis.com/customsearch/v1 calls impacted by the Jan 1, 2027 HTTP 410 shutdown.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Optional local folder path to scan recursively' },
        codeSnippet: { type: 'string', description: 'Optional raw code snippet to inspect without reading disk' }
      }
    }
  },
  {
    name: 'get_cse_dropin_migration_guide',
    description: 'Get days remaining until Jan 1, 2027 shutdown, 1-line env-var refactor guidance, schema compatibility comparison, and self-hosted drop-in proxy links.',
    inputSchema: {
      type: 'object',
      properties: {
        runtime: { type: 'string', enum: ['cloudflare-worker', 'python', 'node', 'wordpress'], description: 'Backend runtime environment' }
      }
    }
  }
];

export function handleMcpRequest(msg) {
  if (!msg || typeof msg !== 'object') return null;
  const { id, method, params } = msg;
  if (id === undefined || id === null) return null;

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'customsearch-migration-mcp', version: '1.0.1' }
      }
    };
  }
  if (method === 'ping') return { jsonrpc: '2.0', id, result: {} };
  if (method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };

  if (method === 'tools/call') {
    const name = params?.name;
    const args = params?.arguments || {};
    if (name === 'scan_codebase_for_google_cse') {
      const out = typeof args.codeSnippet === 'string' && args.codeSnippet.trim()
        ? scanSnippetForCse(args.codeSnippet)
        : scanDirectory(args.path || '.');
      return {
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }], isError: false }
      };
    }

    if (name === 'get_cse_dropin_migration_guide') {
      const daysUntilShutdown = Math.max(0, Math.ceil((Date.parse('2027-01-01T00:00:00Z') - Date.now()) / 86_400_000));
      const guide = {
        runtime: args.runtime || 'cloudflare-worker',
        shutdownDate: '2027-01-01 (HTTP 410 Gone)',
        daysUntilShutdown,
        envRefactor: 'const CSE_ENDPOINT = process.env.CSE_BASE_URL || "https://www.googleapis.com/customsearch/v1";',
        benchmarkUrl: 'https://aliuynk.github.io/google-custom-search-2027-migration/alternatives-benchmark.html',
        dropInProxyKit: 'https://tomris.gumroad.com/l/mnbuas'
      };
      return {
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(guide, null, 2) }], isError: false }
      };
    }

    return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${name}` } };
  }

  return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
}

const isCli = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));
if (isCli) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', (line) => {
    if (!line.trim()) return;
    try {
      const resp = handleMcpRequest(JSON.parse(line));
      if (resp) process.stdout.write(JSON.stringify(resp) + '\n');
    } catch {
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n');
    }
  });
}
