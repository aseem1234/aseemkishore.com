# aseemkishore.com

Aseem Kishore’s personal site runs on Next.js on Vercel (project `aseemkishore.com`).

## Test, ship, check

- Work on a branch and open a PR. Never push to `main` because it deploys immediately.
- Run `npm run build && npm run lint && npm test` locally. Merge after it passes and another model reviews the change.
- Merging to `main` deploys to production. Keep the existing Vercel project because it holds the stores and secrets.
- Have another model verify the revision and changed page on https://aseemkishore.com. Report the result. Signed-out visits to `/admin` redirect to `/admin/sign-in`.

## Rules

Leave changes to `/admin`, `src/proxy.ts`, `/api/gateway-canary`, Gateway OIDC and routing, and Thoughts auth and Blob storage to the lead agent. They guard data and spending.

- Keep `/admin` locked and out of `src/app/sitemap.ts` and `src/components/Nav.tsx`. Anyone can sign up at the shared Clerk application. Only `ADMIN_USER_IDS` keeps strangers out.
- This repo is public. Never put real figures, user IDs or the revenue system’s address in code, tests, docs or PR text.
- Guard all of `/admin` in `src/proxy.ts` except the sign-in flow. Check the account again on the page before reading revenue. Accept only sessions made for this site in production. Keep strict CSP, `noindex` and `no-store` to protect the figures.
- Without `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` or `ADMIN_USER_IDS`, deny access (“Not set up yet”).
- Missing `GROWTH_DASHBOARD_URL` or `GROWTH_DASHBOARD_KEY` means “Not connected yet”. Match the key on both sides. Redeploy after changes because existing deployments keep old settings.
- Read one response per visit from `GROWTH_DASHBOARD_URL`. Reject the whole response if any field fails validation.
- Keep amounts in `bigint` micros until display and never show missing figures as zero. Partial or rounded data misstates revenue.

### Thoughts

- Require `x-api-key` matching `THOUGHTS_API_KEY` on every [publishing endpoint](docs/THOUGHTS-API.md). Keep it and both Blob tokens server-only. Use separate Production and Preview keys and stores so tests cannot change live posts.
- Keep posts private (`THOUGHTS_POSTS_READ_WRITE_TOKEN`) and media public (`BLOB_READ_WRITE_TOKEN`). Unpublishing leaves media online.
- `npm run thoughts:media -- <file>` uploads for real to production unless `THOUGHTS_SITE_URL` points elsewhere.
- Cap multipart requests at 4 MiB. For larger uploads up to 50 MiB, issue only short-lived tokens restricted by path and type to prevent arbitrary writes.
- Sanitize HTML before saving. Strip styles and event handlers because pages render the HTML directly.
- Keep “Not investment advice, just my opinion.” so readers know markets posts are personal views.
- Reject duplicate creates and require `update: true` for replacements. Read the origin uncached and condition writes on ETags so concurrent edits cannot overwrite each other.
- Keep deletion tombstones so `src/data/published-thoughts.ts` cannot restore unpublished posts.
- Keep verification reads uncached. Public reads cache for 60 seconds, so invalidate the data tag, index, post and sitemap after writes. A `202` means saved with a warning. Verify before retrying.

### Paid tools

- To cap costs, keep these hourly in-memory limits per IP. Allow 20 requests to `/api/tools/tweet-score` (Together) and 10 to `/api/tools/share-card` (OpenAI).
- Keep `TOGETHER_API_KEY` and `OPENAI_API_KEY` server-only. Missing Together credentials return 503.
- `WRITER_MODEL` defaults to `Qwen/Qwen4-Max`, then `WRITER_FALLBACK_MODEL` to `zai-org/GLM-5.2`. `TOGETHER_TIMEOUT_MS` defaults to 75000.
- Use `medium` or `low` for `IMAGE_QUALITY` to limit cost.
- Only the server sets `gatewayTrustedServerContext`, routing, models and authentication. Client fields must not redirect drafts or spend. Use runtime Vercel OIDC, never a static Gateway key.
- For Gateway fallback use only Alibaba `alibaba/qwen4-max` after both direct attempts fail for eligible reasons. Require zero retention and no training. Log only hashes for content, never drafts, outputs or credentials. Use `VERCEL_DEPLOYMENT_ID` to identify the run.
- Leave `TWEET_SCORE_GATEWAY_FALLBACK_MODE=off` unless approved. With `TWEET_SCORE_GATEWAY_TEXT_QUALIFIED=true`, even `shadow` can incur charges. Get separate approval for `shadow` and then `live` as described in [AI continuity](README.md#ai-continuity).
- Run `npm run gateway:canary` only when asked and attended. It invokes `vercel crons run /api/gateway-canary` even with `--dry-run` or `--self-test`.
- The cron runs daily (`17 11 * * *` UTC). Require `CRON_SECRET`, qualification and temporary `TWEET_SCORE_GATEWAY_CANARY_ARMED=true`. Follow the [one-shot procedure](README.md#synthetic-qualification-canary) and disarm immediately even on failure to avoid repeat charges.

### Public pages

- Keep portfolio data static in `src/data/` and Thoughts pagination server-rendered (12 posts per page) using links readers can bookmark.
- Limit client fetching and application state to `src/app/tools/**` except Clerk sign-in and sign-out in `/admin`. Local menu state is fine. Public content should work without scripts.
- Add new public pages and every published Thought to `src/app/sitemap.ts`. Add top-level links to `src/components/Nav.tsx`. New routes need manual links.
- Leave career and reach claims in `src/data/` alone during infrastructure work. They are public résumé claims.
- Keep `hello@aseemkishore.com` in `src/data/profile.ts` so inquiries reach Aseem.
- Print `scripts/resume.html` to `public/resume/Aseem-Kishore-Resume.pdf`. The stale `scripts/generate-resume-pdf.mjs` overwrites it with separate copy.
- Match `/tools/flip*`, `/flip-privacy` and `/c` to StoreKit so buyers see the actual terms. Pro costs $0.99/year with a free 1-month introductory offer or $4.99 lifetime. No separate trial.
- Pro iCloud Backup can sync settings and custom/AI faces. Bump `lastUpdated` when the policy changes so readers know which terms apply.
- Keep `src/lib/flip-link.ts` in sync with `CoinShareLink.swift` in `iphone-app-pipeline` so shared coins open correctly. Preserve `/c?p=*` and `/c/*` for `6SV2AL44X4.com.akinternetconsulting.flip` and its `.Clip` registration in `public/.well-known/apple-app-site-association`.

## Review guidelines

Report only what would break normal use, lose money or data, or open a security hole, each with file and line. Skip rare cases that you can't show in real data or logs, and anything that `npm run build && npm run lint && npm test` already catches. At most five small notes. The worst that can happen here: strangers see private revenue or a write destroys a published post. Review at `high` when a change touches `src/proxy.ts`, `src/app/admin/`, `src/components/admin/`, `src/lib/admin/`, `src/app/api/`, `src/lib/thoughts*.ts`, `src/lib/together.ts` or `src/lib/gateway-canary.ts`.
