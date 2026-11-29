# Google Custom Search JSON API Shutdown Scanner (Jan 1, 2027)

[![google-custom-search-2027-migration MCP server](https://glama.ai/mcp/servers/aliuynk/google-custom-search-2027-migration/badges/score.svg)](https://glama.ai/mcp/servers/aliuynk/google-custom-search-2027-migration)

**Official MCP Registry:** `io.github.aliuynk/customsearch-migration-mcp`

Zero-dependency CLI & GitHub Action to find every hardcoded `googleapis.com/customsearch/v1` call before Google retires the endpoint with `HTTP 410` on January 1, 2027.

- **2027 Alternatives Pricing & Schema Benchmark:** https://aliuynk.github.io/google-custom-search-2027-migration/alternatives-benchmark.html
- **Interactive Migration Scanner:** https://aliuynk.github.io/google-custom-search-2027-migration/
- **CSE-Rescue 2027 Drop-In Proxy Kit ($29 Once):** https://tomris.gumroad.com/l/mnbuas

## Run Without Installing

```bash
npx -y github:aliuynk/google-custom-search-2027-migration .
```

## Run as a GitHub Action in CI

```yaml
- uses: aliuynk/google-custom-search-2027-migration@v1.0.0
  with:
    path: .
```
