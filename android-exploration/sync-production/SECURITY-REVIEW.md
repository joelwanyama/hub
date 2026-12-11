# Internal security assessment: account sync experiment

**Status: NOT approved for production.** This is an internal code-and-test review, not an independent audit or penetration test. It covers the isolated code as of this document; it does not establish that Google login, browser isolation, platform configuration, the existing Hub application or Cloudflare operations are secure in production. The user subsequently reported a real Google sign-in and a two-device synthetic-data test in isolated staging; no real user-data test or production account deployment was performed.

## Trust and security goals

- A Google subject identifies an account; a separate randomly generated recovery key protects encrypted user data. Google identity does not restore the key.
- A caller cannot choose another Google subject: the gateway must receive it only from a validated identity session. A server-held HMAC key scopes the client routing ID to that subject.
- The backend receives ciphertext and derived routing/verifier values, not the recovery key or plaintext snapshot. A compromised browser origin/XSS can still read key and plaintext in the browser.
- Use one-use OAuth state, nonce and PKCE with an independent browser binding. Protect bearer sessions with Secure, HttpOnly host-only cookies and server-side expiry/revocation. Writes require the expected Origin and vault CAS.

## Positive evidence

- Automated tests cover RS256 signature and JWK selection, Google issuer/audience/nonce/time checks, exact callback, PKCE, bad and replayed OAuth binding, simulated end-to-end signed provider response, session expiry/revocation, verified-subject vault isolation, concurrent CAS, ciphertext history pruning, deletion, and limiter failures/concurrency.
- Global and per-account application-layer budgets fail closed. Internal bindings are not public routes in the repository configuration, and gateway mode is restricted to isolated testing.
- `npm audit --omit=dev` reported zero known production-dependency vulnerabilities at the time run. This is not a source audit, dependency provenance review, malware scan or future guarantee.

## Release-blocking findings

1. **Critical — incomplete deployment and real authentication.** A dedicated Google OAuth client and isolated staging UI exist, and the user reported a successful real-account synthetic sync test; production integration and operational deployment have not been verified. OAuth state and session protections require real-browser tests, including Google cross-site redirects and SameSite cookie behavior. OAuth codes and state in callback URLs can appear in platform access logs; configure and verify redaction/retention before use. Do not log cookies, bearer values, ID tokens, provider response bodies or recovery keys.
2. **Critical — no independent disaster recovery.** Version history shares the same Durable Object/failure domain as the primary vault and is not an independently restorable backup. There is no tested provider/region-loss restore, retention policy, or export/restore UX. Logical deletion of stored rows is not proof of immediate physical erasure from backups, logs or provider media.
3. **High — browser-origin compromise.** Client encryption does not defend against injected scripts, malicious dependencies, compromised builds, hostile extensions or a compromised origin. A production CSP, dependency/supply-chain review, deployment protections and separate security assessment of existing Hub are required.
4. **High — edge abuse and cost.** The shared fixed-window login budget can be exhausted to deny service to legitimate users and admits boundary bursts. It is not per-client or a WAF and does not protect all edge requests. Establish tested edge/bot controls, fair limits, alerting, spend caps and response playbooks.
5. **High — local crash/concurrency and backup integrity.** Local sync writes remain multi-key/non-atomic; other tabs or ordinary edits can race. Versions/receipts are provided by the server and cannot alone detect whole-server rollback. User-reviewed restore, durable independent exports, key custody and failure-injection across quota, tab, crash and network boundaries remain required.
6. **High — secrets and operations.** Losing or changing the account-scoping HMAC secret without a migration makes vaults inaccessible. Define secure creation, private provisioning, backed-up custody, rotation/migration, IAM, incident response and restore drills. Session device inventory/revocation, privacy/data deletion and audit logging remain incomplete.
7. **High — independent assessment not done.** An independent reviewer must examine OAuth/OIDC validation, key derivation/encryption, isolation, data lifetime, code and platform settings; remediate findings and retest before handling real user data. Physical-device tests and a rollback plan also remain.

## Disposition

Keep `ACCOUNT_GATEWAY_MODE` limited to isolated test operation; do not bind this service to production routes or migrate users. Complete the blockers and obtain a separate security sign-off. Existing synthetic-preview credentials, data, URLs and limitations are separate from this proposed account service.

## Hosted diagnostic follow-up

A credential-only hosted diagnostic exposed a Cloudflare compatibility failure in redirect handling. Token and JWKS fetches now use manual redirects and reject 3xx responses, with unit coverage. Google returned `invalid_client` for a deliberately wrong secret and `invalid_grant` with the provisioned client, consistent with the client credentials being recognized. This does not test an actual user login, configured callback, consent screen or authorization scope. The diagnostic probes and temporary credentials were removed; subsequent isolated staging uses a gated public test gateway and a nonpublic web service, not a production route.

## Identity-test IP budget follow-up

The isolated human test gate now applies a per-IP sign-in budget in addition to the global budget, using a keyed pseudonymous Durable Object identifier and failing closed without the Cloudflare client-IP header. Its trust model is direct Cloudflare entry; a Worker-to-Worker proxy or other ingress cannot safely pass a client-chosen header. This is not deployed to the production account gateway and does not close the edge-WAF, distributed abuse or cost-control findings above.

## Account-wide revocation follow-up

The synthetic account gateway now binds sessions to an internal per-subject revocation generation and can revoke all sessions for that subject with a same-origin authenticated request. Tests covered multiple sessions, different subjects and cross-origin rejection. This does not provide a device inventory, Google-initiated revocation, deletion of all associated data, or retroactive cancellation of requests already authorized. The underlying scoping-secret custody and migration findings remain open.
