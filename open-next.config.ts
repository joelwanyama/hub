import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// No remote cache required for the initial deployment.
export default defineCloudflareConfig();
