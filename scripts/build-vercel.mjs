// Builds the Vercel deployment with the Build Output API (https://vercel.com/docs/build-output-api):
//   .vercel/output/static            the Vite site (dist/)
//   .vercel/output/functions/api.func the API as one bundled Node function, plus the native modules it needs
//   .vercel/output/config.json       routes (/api/* → function, everything else → the SPA) and the daily cron
// The function runs in Singapore (sin1, closest to Indonesia and to a Singapore database) unless
// VERCEL_FUNCTION_REGION says otherwise.
// Run by `npm run build:vercel` (Vercel's build command, set in vercel.json). Run `vite build` first.
import { build } from "esbuild";
import { nodeFileTrace } from "@vercel/nft";
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const OUT = ".vercel/output";
const FN = `${OUT}/functions/api.func`;

await rm(OUT, { recursive: true, force: true });
await cp("dist", `${OUT}/static`, { recursive: true });
await mkdir(FN, { recursive: true });

// Native addons cannot be bundled; they are copied next to the bundle below.
const external = ["@node-rs/argon2", "pg-native"];
await build({
  entryPoints: ["server/vercel.ts"],
  outfile: `${FN}/index.mjs`,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  tsconfig: "tsconfig.server.json",
  external,
  // CommonJS packages inside an ES module bundle still call require().
  banner: { js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);" },
  logLevel: "warning",
});

// Copy the files the bundle loads at run time (argon2 and the platform binary installed on the build machine).
const { fileList } = await nodeFileTrace([`${FN}/index.mjs`], { base: process.cwd() });
let copied = 0;
for (const file of fileList) {
  if (!file.startsWith("node_modules")) continue;
  await mkdir(dirname(join(FN, file)), { recursive: true });
  await cp(file, join(FN, file), { dereference: true });
  copied++;
}

await writeFile(`${FN}/package.json`, JSON.stringify({ type: "module" }));
await writeFile(
  `${FN}/.vc-config.json`,
  JSON.stringify({ runtime: "nodejs22.x", handler: "index.mjs", launcherType: "Nodejs", shouldAddHelpers: false, supportsResponseStreaming: true, maxDuration: 60, regions: [process.env.VERCEL_FUNCTION_REGION || "sin1"] }, null, 2),
);
await writeFile(
  `${OUT}/config.json`,
  JSON.stringify(
    {
      version: 3,
      routes: [
        { src: "^/api(?:/.*)?$", dest: "/api" },
        { src: "^/assets/(.*)$", headers: { "cache-control": "public, max-age=31536000, immutable" }, continue: true },
        { handle: "filesystem" },
        { src: "^/(.*)$", dest: "/index.html" },
      ],
      // 03:00 WIB: clears expired sessions.
      crons: [{ path: "/api/cron/daily", schedule: "0 20 * * *" }],
    },
    null,
    2,
  ),
);
console.log(`Vercel output ready: static site, API function (${copied} runtime files), routes and cron.`);
