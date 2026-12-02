# Security Policy

## Architecture & Attack Surface

This is a static, 100% client-side web application hosted on GitHub Pages. There is no backend server, database, authentication, API key, or third-party runtime JavaScript.

| Control | Implementation |
|---|---|
| **Runtime dependencies** | Zero — pure vanilla HTML, CSS, and JavaScript |
| **Content Security Policy** | Strict `<meta http-equiv="Content-Security-Policy">` in `index.html` (`script-src 'self'`, locked image/font origins) |
| **XSS Protection** | All dynamic card/label text escaped via `escapeHtml()` before DOM insertion; zero `eval` or inline JS handlers |
| **Storage** | Optional Solo mode stats stored locally in `localStorage` under `cr_guess_who_solo_stats_v1` |
| **CI/CD Permissions** | SHA-pinned GitHub Actions; `tests.yml` uses `contents: read`; `deploy.yml` uses least-privilege `pages: write` + `id-token: write` |

---

## Reporting a Vulnerability

If you discover a security issue, please report it privately via a [GitHub Security Advisory](../../security/advisories/new) with reproduction steps and impact details rather than opening a public issue.
