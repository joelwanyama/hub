# Deploy Hub to Cloudflare Workers

Hub is a full-stack Next.js app with server routes, not a static site. Use **Workers & Pages → Create application → GitHub** to create a **Worker** connected to the existing GitHub repository. Do not use a Pages static-export preset: a static export would omit the server APIs and OAuth callback.

## GitHub build settings

- Repository: `joelwanyama/hub`, production branch `main`.
- Root directory: repository root (`/` or blank).
- Build command: `npm run cf:build`
- Deploy command: `npx wrangler deploy --keep-vars`
- Node.js: version 22 (the repository contains `.nvmrc`; if needed set build variable `NODE_VERSION` to `22`).
- Framework preset: None/custom if offered. The included `wrangler.jsonc` and `open-next.config.ts` configure OpenNext.

The Worker is named `hub-cloudflare` in `wrangler.jsonc`. If you need a different Worker name, change that setting in Git before deployment. Use the generated `workers.dev` address for the first test. No DNS changes to the existing Vercel project are needed. Workers Builds variables are separate from runtime variables.

## Runtime secrets

After creation, under the Worker's **Settings → Variables and Secrets**, add the following as encrypted **runtime secrets**, using the same values as the existing Vercel project (or valid replacement credentials):

- `TMDB_API_KEY` — film/series metadata and season/episode details.
- `GOOGLE_CLIENT_ID` — Google OAuth web client ID.
- `GOOGLE_CLIENT_SECRET` — corresponding Google OAuth client secret.

Never put credentials in this repository, messages, screenshots, or build logs. Apply the Worker changes/redeploy as prompted. A first deployment without the secrets can start, but features that require them will not work. `--keep-vars` protects dashboard-managed ordinary variables across deployments; secrets are preserved by Wrangler. No external caching services are required by this initial configuration.

## Connect YouTube on the Cloudflare address

Google validates exact redirect addresses. After Cloudflare gives you the final HTTPS `workers.dev` URL, in the Google Cloud project that owns the OAuth client, open **Google Auth Platform → Clients**, select that web client and add:

- Authorized JavaScript origin: `https://YOUR-WORKER-ADDRESS` (origin only, no path).
- Authorized redirect URI: `https://YOUR-WORKER-ADDRESS/api/youtube/callback`.

Replace `YOUR-WORKER-ADDRESS` with the exact Cloudflare hostname, without a trailing slash in the origin. Keep existing Vercel entries. If the app remains in Testing, the Google account must be listed under **Audience → Test users**. Then connect YouTube again on the Cloudflare site. Real OAuth and playback must be verified after deployment.

Hub profiles, saved lists, downloads/settings, service-worker data and YouTube sessions are browser-local and origin-specific; they won't automatically move from the Vercel address. Profiles are not access controls.

## Validate

1. Visit the workers.dev URL without a VPN on MTN. Also test on another network if it fails.
2. Create/select a profile and test the home page, Music, Movies, Sports, Live TV, and Settings. Check browser console and Worker logs for failures.
3. Once secrets and OAuth redirect are configured, connect YouTube, open a playlist, and test real playback. Some providers block embeds or locations.
4. Existing service availability, upstream APIs and Cloudflare free-plan limits can affect behavior. Use Worker logs for errors. A passing local build is not a production or MTN test.

Locally: use Node 22, `npm ci`, `npm run cf:build`, and `npx wrangler dev` to run the already-built Worker. For local secrets, use a `.dev.vars` file (ignored by Git) and never commit it. A Cloudflare account is not required for a local test.
