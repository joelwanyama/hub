# Google sign-in setup for Hub sync

**Status: preparation only.** Hub sync production login is not enabled. Do not enter your client secret into a chat, commit it to Git, or put it in a browser-visible `NEXT_PUBLIC_` variable. Google sign-in and the separate encryption recovery key do different jobs: signing into Google will not restore a lost encryption key.

## Create a dedicated OAuth client

1. Sign into [Google Cloud Console](https://console.cloud.google.com/) using the Google account that will own Hub. Create a project for Hub sync, or select the correct existing Hub project. Avoid unrelated projects.
2. In **Google Auth Platform**, configure the branding / consent screen. Use a recognizable app name and support contact. Select the appropriate audience. If the app remains in testing, add the Google accounts that will participate as test users. Production publication / verification requirements may depend on Google's current policies and the scopes requested.
3. Under **Clients**, create an **OAuth client ID**, application type **Web application**. Give it a name such as `Hub sync web`.
4. Add the proposed production redirect URI exactly:

   `https://hub-cloudflare.hub-2d4.workers.dev/auth/google/callback`

   The URL is case-sensitive and must have no trailing slash. This is a proposed route on the existing Hub origin, **not an active endpoint yet**. The implementation must be securely routed on that same origin and reviewed before it is enabled. If Hub's final public domain changes, update the URI and deployment configuration together. Do not add wildcard callbacks.
5. Save the client ID and client secret securely. The application uses only the OpenID identity scope for sync; it does not request YouTube access. Do not replace the existing YouTube client.
6. Tell the developer when the client and test audience are ready. Provide credentials only via an agreed private secret-injection mechanism; never paste them into chat or a shared document. We must still establish that secure mechanism before a real sign-in test.

Google changes its console layout and requirements. If an option differs, use the equivalent under Google Auth Platform. Do not publish the app or add sensitive scopes merely to test this flow.
