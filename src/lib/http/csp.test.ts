import { expect, test } from "vitest";
import { ADMIN_CSP, ASSET_CSP } from "./headers";
import { ADMIN_SCRIPT, ADMIN_STYLE, PUBLIC_STYLE } from "../ui/styles";

/** CSP hash-source of an inline <style>/<script> block: base64(sha256(exact bytes)). */
async function cspHash(source: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(source));
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

// The pages ship their CSS as inline <style> blocks (and the copy button as one inline <script>)
// under a CSP with NO 'unsafe-inline' — each block is allowlisted by its sha256 in ADMIN_CSP. If
// this test fails, someone edited ui/styles.ts without updating the hardcoded hashes in
// headers.ts; the assertion message contains the correct value to paste in. A stale hash means
// the browser silently drops ALL page styles (or the copy button dies).
test("ADMIN_CSP allowlists the exact bytes of the inline style and script blocks", async () => {
  for (const [name, source] of [
    ["PUBLIC_STYLE", PUBLIC_STYLE],
    ["ADMIN_STYLE", ADMIN_STYLE],
    ["ADMIN_SCRIPT", ADMIN_SCRIPT],
  ] as const) {
    const hash = await cspHash(source);
    expect(ADMIN_CSP, `stale sha256 for ${name} — replace with 'sha256-${hash}' in headers.ts`)
      .toContain(`'sha256-${hash}'`);
  }
});

test("ADMIN_CSP never regresses to unsafe-inline styles", () => {
  expect(ADMIN_CSP).not.toContain("unsafe-inline");
});

// ASSET_CSP serves third-party-authored artifacts (spec §9): resource loading is open to any
// HTTPS origin so CDN scripts and web fonts render as-authored, while the document skeleton
// stays locked — no embedding elsewhere, no <base> hijack, no off-origin form POST, no plugins.
test("ASSET_CSP permits HTTPS subresources of every class but keeps structural protections", () => {
  for (const directive of [
    "default-src 'self' https: data: blob:",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https: data: blob:",
    "style-src 'self' 'unsafe-inline' https: data: blob:",
    "font-src 'self' https: data: blob:",
    "connect-src 'self' https: wss: data: blob:",
    "img-src 'self' https: data: blob:",
    "media-src 'self' https: data: blob:",
    "frame-src 'self' https: data: blob:",
  ]) expect(ASSET_CSP).toContain(directive);
  // Skeleton directives are matched to their terminator so a widening (e.g. "form-action 'self'
  // https:" or "worker-src 'self' …") fails — substring presence alone can't catch a retired
  // protection. worker-src/child-src are skeleton: blob:/data: workers run, but NO scheme that a
  // service worker script could use — navigator.serviceWorker.register() needs a same-origin
  // http(s) URL, so these exact values deny a hostile bundle SW persistence + Cache-API retention
  // that would survive revocation. child-src carries the same value so the denial holds on
  // worker-src-less browsers (worker-src→child-src→script-src fallback). Widening either to
  // 'self' or https: re-opens the hole.
  for (const directive of [
    "worker-src blob: data:",
    "child-src blob: data:",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "form-action 'self'",
  ]) expect(ASSET_CSP).toMatch(new RegExp(`${directive.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(;|$)`));
});

test("ASSET_CSP never allows plaintext-HTTP or wildcard sources", () => {
  // Every "http:" occurrence must be part of an "https:" scheme source; "ws:" of a "wss:".
  expect(ASSET_CSP.replaceAll("https:", "")).not.toContain("http:");
  expect(ASSET_CSP.replaceAll("wss:", "")).not.toContain("ws:");
  // A bare "*" source matches any HTTP(S) URL including plaintext http: — the scheme allowlist
  // must stay explicit. (Conservatively also rejects host wildcards like *.example.com.)
  expect(ASSET_CSP).not.toContain("*");
});
