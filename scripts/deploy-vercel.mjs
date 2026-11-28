import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const TOKEN = process.env.VERCEL_TOKEN;
const ORG_ID = process.env.VERCEL_ORG_ID;
const PROJECT_ID = process.env.VERCEL_PROJECT_ID;

if (!TOKEN || !ORG_ID || !PROJECT_ID) {
  console.error("Missing VERCEL_TOKEN, VERCEL_ORG_ID, or VERCEL_PROJECT_ID.");
  process.exit(1);
}

const ROOT = process.cwd();

function loadIgnoreRules() {
  const ignorePath = path.join(ROOT, ".vercelignore");
  const lines = fs.existsSync(ignorePath)
    ? fs.readFileSync(ignorePath, "utf8").split(/\r?\n/)
    : [];
  const rules = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    rules.push(line);
  }
  return rules;
}

const IGNORE_RULES = loadIgnoreRules();

function isIgnored(relPosix, isDir) {
  const base = path.posix.basename(relPosix);
  if (
    base === ".git" ||
    base === "node_modules" ||
    base === ".next" ||
    base === ".vercel" ||
    base === "tsconfig.tsbuildinfo" ||
    base.startsWith(".env")
  ) {
    return true;
  }
  for (const rule of IGNORE_RULES) {
    if (rule.endsWith("/")) {
      const prefix = rule.slice(0, -1);
      if (relPosix === prefix || relPosix.startsWith(prefix + "/")) return true;
    } else if (rule.startsWith("*.")) {
      const ext = rule.slice(1);
      if (!isDir && base.endsWith(ext)) return true;
    } else if (rule.endsWith("*")) {
      const prefix = rule.slice(0, -1);
      if (base.startsWith(prefix) || relPosix.startsWith(prefix)) return true;
    } else if (relPosix === rule || base === rule) {
      return true;
    }
  }
  return false;
}

function collectFiles(dir, prefix = "") {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (isIgnored(rel, entry.isDirectory())) continue;
    if (entry.isDirectory()) {
      out.push(...collectFiles(full, rel));
    } else if (entry.isFile()) {
      out.push({ file: rel, full });
    }
  }
  return out;
}

async function uploadFile(entry) {
  const buf = fs.readFileSync(entry.full);
  const sha = crypto.createHash("sha1").update(buf).digest("hex");
  const size = buf.length;

  const res = await fetch(
    `https://api.vercel.com/v2/files?teamId=${encodeURIComponent(ORG_ID)}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/octet-stream",
        "x-vercel-digest": sha,
        "Content-Length": String(size),
      },
      body: buf,
    }
  );
  if (!res.ok && res.status !== 409) {
    const errText = await res.text();
    throw new Error(`Upload failed for ${entry.file} (${res.status}): ${errText}`);
  }
  return { file: entry.file, sha, size };
}

async function main() {
  const files = collectFiles(ROOT);
  console.log(`Collected ${files.length} runtime files (enforcing .vercelignore).`);
  const nonMedia = files.filter((f) => !f.file.startsWith("public/")).map((f) => f.file);
  console.log("App & config files:", nonMedia.join(", "));

  const uploaded = [];
  const CONCURRENCY = 6;
  for (let i = 0; i < files.length; i += CONCURRENCY) {
    const batch = files.slice(i, i + CONCURRENCY);
    const done = await Promise.all(batch.map(uploadFile));
    uploaded.push(...done);
  }
  console.log(`Uploaded/verified ${uploaded.length} file blobs to Vercel.`);

  const body = {
    name: "hub",
    project: PROJECT_ID,
    target: "production",
    files: uploaded,
    projectSettings: {
      framework: "nextjs",
    },
  };

  if (process.env.GITHUB_SHA) {
    body.gitMetadata = {
      remoteUrl: "https://github.com/joelwanyama/hub",
      commitSha: process.env.GITHUB_SHA,
      commitRef: process.env.GITHUB_REF_NAME || "main",
      commitAuthorName: process.env.GITHUB_ACTOR || "joelwanyama",
      commitMessage: "Deploy Hub production build",
    };
  }

  const depRes = await fetch(
    `https://api.vercel.com/v13/deployments?teamId=${encodeURIComponent(ORG_ID)}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );

  const depJson = await depRes.json();
  if (!depRes.ok) {
    console.error("Create deployment failed:", JSON.stringify(depJson));
    process.exit(1);
  }

  const depId = depJson.id;
  console.log(`Deployment triggered: ${depId} (state: ${depJson.readyState})`);

  const deadline = Date.now() + 300_000;
  let finalDep = depJson;
  while (Date.now() < deadline) {
    if (["READY", "ERROR", "CANCELED"].includes(finalDep.readyState)) break;
    await new Promise((r) => setTimeout(r, 4000));
    const check = await fetch(
      `https://api.vercel.com/v13/deployments/${encodeURIComponent(depId)}?teamId=${encodeURIComponent(ORG_ID)}`,
      { headers: { Authorization: `Bearer ${TOKEN}` } }
    );
    finalDep = await check.json();
    console.log(`Status: ${finalDep.readyState}`);
  }

  if (finalDep.readyState !== "READY") {
    console.error("Deployment did not succeed:", JSON.stringify(finalDep));
    process.exit(1);
  }

  const aliases = finalDep.alias || [];
  console.log("READY URL:", `https://${finalDep.url}`);
  console.log("ALIASES:", aliases.map((a) => `https://${a}`).join(", "));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
