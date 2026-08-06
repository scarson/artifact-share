// Gated/public HTML assets are THIRD-PARTY-AUTHORED (spec §9): recipients' artifacts arrive
// as-built (CDN scripts, web fonts, embedded players) and must render as-authored. Resource
// loading is therefore open to any HTTPS origin — the confidentiality mechanism for assets is
// the GATE (per-request D1 recheck, instant revocation, no-store), NOT network-egress confinement.
// What stays locked is the document skeleton: no framing of asset responses AT ALL (frame-ancestors
// 'none' closes the EMBEDDING vector on asset B — but NOT credentialed same-origin fetch: with
// connect-src 'self', artifact A that learns asset B's slug can fetch /a/<slugB>/ with the
// viewer's cookie attached, so cross-asset isolation actually rests on 128-bit slug unguessability
// plus revocation, not on this directive; it also means an artifact cannot iframe its own bundled
// sub-pages — srcdoc/data:/blob: iframes are the supported internal-frame patterns), no <base>
// hijack, no off-origin form POST, no plugins, and no plaintext-HTTP source anywhere. The 'self'
// in frame-src adds nothing (https: already matches every same-origin HTTPS URL, and Worker-served
// documents additionally carry frame-ancestors 'none'); kept only for directive-list consistency.
// worker-src AND child-src are both "blob: data:" on purpose — skeleton, not rendering: blob:/data:
// workers in artifacts run, but navigator.serviceWorker.register() needs a same-origin http(s)
// script URL, which neither value permits — a hostile bundle must not install a service worker (SW
// persistence + Cache-API retention would outlive revocation; Cache-Control: no-store does not
// govern script-controlled caches). child-src repeats the value so the denial also holds on
// worker-src-less browsers, where workers fall back worker-src→child-src→script-src; frames are
// unaffected (the more-specific frame-src wins over child-src). URL dedicated workers
// (new Worker('./w.js')) are blocked too; they'd be crippled regardless, since bundled .js serves
// under the strict middleware-default CSP. connect-src lists wss: explicitly: CSP3 scheme
// matching does NOT let https: cover wss:, so secure WebSockets need their own scheme source.
export const ASSET_CSP =
  "default-src 'self' https: data: blob:; " +
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https: data: blob:; " +
  "style-src 'self' 'unsafe-inline' https: data: blob:; " +
  "img-src 'self' https: data: blob:; " +
  "font-src 'self' https: data: blob:; " +
  "connect-src 'self' https: wss: data: blob:; " +
  "media-src 'self' https: data: blob:; " +
  "frame-src 'self' https: data: blob:; " +
  "worker-src blob: data:; " +
  "child-src blob: data:; " +
  "object-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";

// Admin + failure + everything-else CSP. Still NO 'unsafe-inline': the two first-party <style>
// blocks (ui/styles.ts PUBLIC_STYLE + ADMIN_STYLE) and the single <script> (ADMIN_SCRIPT, the
// copy button) are allowlisted by sha256 hash. An explicit script-src of ONLY that hash is
// STRICTER than the previous default-src 'self' fallback: no other script — inline or same-origin
// file — can run on these pages. csp.test.ts recomputes all three hashes from the exported
// constants — editing them without updating these fails that test with the correct values
// printed. img-src data: is for the inline SVG favicon.
export const ADMIN_CSP =
  "default-src 'self'; " +
  "style-src 'sha256-iCv4NMJxqObAjopNKFKrQZo5p/lUsP7y9vLvw4A064k=' 'sha256-cAoUbd1pPVFX8lb2CWgiTDSoX6DD8kgmz8LQnKz1/HA='; " +
  "script-src 'sha256-t8r2vfkBVAJuigX+lZ3X6kR5DE9oTstCy57ksIYKyJ8='; " +
  "img-src 'self' data:; " +
  "frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'";

/** The site-wide set applied to EVERY response class by the finalizing middleware (spec §9).
 *  no-store is global by design: nothing this Worker emits may be cached anywhere. */
export function baseHeaders(): Record<string, string> {
  return {
    "cache-control": "no-store",
    "pragma": "no-cache",
    "referrer-policy": "no-referrer",
    "x-robots-tag": "noindex, nofollow, noarchive",
    "x-content-type-options": "nosniff",
    // HSTS without includeSubDomains/preload until the whole domain is confirmed HTTPS-clean (spec §9).
    "strict-transport-security": "max-age=63072000",
  };
}
