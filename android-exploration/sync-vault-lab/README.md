# Hub encrypted sync lab — LOCAL EXPERIMENT ONLY

This prototype is not an account system, public sync service, backup, production security design, or a reason to use real personal data. Nothing here has been deployed. Do not deploy this Worker: it lacks a security audit, production abuse/cost controls, a retention policy, operational recovery, real-device tests, and an approved service ownership model. It must not be attached to production Hub or an unrelated Supabase project.

## What was built

The development-only `/sync-lab` page generates a random 256-bit recovery key in the browser. Domain-separated SHA-256 digests produce a routing ID and an authentication bearer verifier; the raw key is used locally by the existing AES-GCM/PBKDF2 encrypted library-transfer code and is not included in requests, URLs or persistent browser storage by this feature. Authentication here means possession of this random capability, not knowledge of an email address. Anyone possessing the recovery key has access; there is no key recovery or revocation workflow beyond deleting the lab copy. A human-invented weak key is unsafe even if it matches the encoding; only generate a random key.

The service stores encrypted envelopes, a hash of the verifier, and an opaque random revision; no saved-title/collection content is sent as plaintext by the client. This does not prove encryption of an arbitrary malicious client's input and is not an independent security audit or a full zero-knowledge guarantee. The server/hosting infrastructure can observe account routing IDs, IPs, timing and sizes; local Wrangler and Next access logs included routing IDs. A compromised browser or a malicious host serving modified JavaScript could obtain the recovery key.

Manual check, explicit upload/replace, unlock-and-preview, merge and revision-checked deletion are supported. Writes and deletes use compare-and-swap with random revisions, including after delete/recreate; stale writes fail rather than silently overwriting a newer snapshot. This is not automatic sync or automatic conflict merging. The snapshot includes supported TMDB saved titles, matching collection references, manual labels and manual episode selections. It excludes channels, other videos, viewed history, playback positions, accounts and settings. The local merge is four separate stages (episode selections are written individually) and may partially complete on storage failure; existing titles and labels are retained, and retry is merge-based.

The app route can use an ephemeral Node in-memory lab (up to one hour after the last write, lost on restart/reload) or proxy server-side to the separate **local** SQLite-backed Durable Object Worker. In persistent-worker mode, test data stays in the local `--persist-to` directory until deleted; it does not automatically expire. Both clients and server must be explicitly enabled in development mode. The production app route always returns 404 and the production page says the lab is unavailable. The Worker config is disabled unless an explicit runtime variable is passed and has workers.dev/preview URLs disabled. A direct deployment would still be unsafe and must not be attempted.

## Reproduce locally with synthetic data only

From the repository root, in two terminals:

```sh
npm exec --yes --package=node@22 -- node ./node_modules/wrangler/bin/wrangler.js dev --local --ip 127.0.0.1 --port 3116 --var LAB_ENABLED:local-only --persist-to /home/user/hub-sync-lab-state --config android-exploration/sync-vault-lab/wrangler.jsonc
HUB_SYNC_LAB=1 HUB_SYNC_LAB_BACKEND=worker NEXT_PUBLIC_HUB_SYNC_LAB=1 npm run dev -- --port 3114
```

The browser uses a relative same-origin `/api/sync-lab/...` endpoint; only the local Next server contacts `127.0.0.1:3116`. `HUB_SYNC_LAB_BACKEND` omitted uses the in-memory lab instead. Stop both processes after testing, and remove the lab's test storage directory. Use only synthetic data; no production/real device testing is implied.

```sh
node scripts/test-sync-lab-api.cjs
NODE_PATH=/home/user/browser-test/node_modules node scripts/test-sync-lab.cjs
```

Two independent browser contexts were used, not two physical devices. Automated tests covered local key handling, encrypted traffic, explicit merge, revision conflict, authentication rejection, origin restrictions, size bounds and deletion. A separate synthetic fixture survived a local Worker restart and was then deleted. Production-mode app GET/PUT endpoints returned 404 even with lab flags set. Cloudflare-hosted behavior, public deployment, operational quotas, full abuse resistance, restoration after a lost key, source code integrity, physical Android and production accessibility remain unverified.

## Additive reconciliation (local lab)

After checking an existing encrypted snapshot, **Compare for safe merge** decrypts it locally and previews an additive union with the current profile's supported saved titles, same-name collections, manual labels and manual episode selections. Duplicate titles keep local metadata; same-name collections merge by title ID; different names remain separate. Conflicting labels and episode selections are listed and the current device's value wins. Confirming uploads the resulting local values to the lab copy, replacing its conflicting values; other devices do not change until they act. No deletions, removals, renames, history, progress or unsupported types are propagated; a remotely retained title can therefore reappear after being removed locally. This is not three-way merge, automatic conflict resolution or two-way synchronization. User confirmation is required.

The preview stores the supported local snapshot in memory only. If the local supported library has changed before confirmation, no merge is attempted. Confirmation runs four non-atomic local merge stages, including per-selection writes, checks the resulting snapshot, encrypts it, checks local state again, and submits a compare-and-swap upload for the previously checked revision. A remote revision conflict rejects the upload. Local changes can already be applied if local staging, encryption or remote upload fails, and an interrupted network request can have an unknown server outcome. Cross-tab localStorage writes are not transactional; aborting an in-flight request does not guarantee that the server did not receive it. Users must check both copies before retrying. Over-limit unions are rejected during preview before writes.

Synthetic local-browser tests covered diverged libraries, same-name membership union, visible conflicting labels, preserved local labels/metadata, local-change detection, stale remote compare-and-swap, over-limit refusal and deletion. These tests do not validate real devices, production infrastructure or every concurrency race. The lab is still disabled in production and must not be deployed.

## Episode selections (local prototype only)

Version 2 snapshots include selections for supported saved TMDB series/anime. An older version 1 snapshot can be compared and upgraded; unknown future versions are rejected. A title removed from My List may retain a local orphan selection: preview reads it before bringing the title back, reports a conflict and preserves that local choice. A change to the supported library or relevant orphan selections before confirmation rejects the preview. Partially completed local episode writes remain after failure; no upload is attempted if local import fails. Subsequent compare/retry keeps existing choices. All localStorage guards are best effort, not transactional across tabs; network abort can have an unknown server outcome. Not viewing progress, not automatic sync, not a three-way merge; removals may reappear. Only use synthetic data.

Two independent browser contexts against both ephemeral mock and local SQLite-backed Durable Object passed conflicting selections, orphan preservation, stale orphan rejection, partial-stage failure and retry, legacy v1 migration, unknown version refusal and no plaintext selections/key in observed traffic. The local DO data directory was deleted after tests. Production mode remains disabled; this has not been deployed or independently security reviewed.
