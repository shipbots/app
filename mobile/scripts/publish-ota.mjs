#!/usr/bin/env node
/**
 * Publish an over-the-air (JS-only) update to every installed build.
 *
 *   npm run ota -- "what changed"
 *
 * Installed builds check the "preview" channel for updates matching their
 * runtime version, so one update is published per runtime still in use:
 *   - "1.0.0" (app.json): iOS/TestFlight builds and APKs built since Sep 15, 2026.
 *   - LEGACY_ANDROID_RUNTIMES: older Android APKs built with the fingerprint
 *     policy. Drop an entry once everyone has installed a newer APK.
 *
 * Only JS/asset changes can ship this way. A new native module or app.json
 * plugin/permission change needs a new build (and a runtimeVersion bump).
 */
import { spawnSync } from 'node:child_process';

const LEGACY_ANDROID_RUNTIMES = [
  // Aug 21, 2026 APK — what the team's Android phones run today.
  '731dd72250d2f212118a687f5af3e632a08fe61f',
];

const message = process.argv.slice(2).join(' ').trim();
if (!message) {
  console.error('Usage: npm run ota -- "what changed"');
  process.exit(1);
}

const targets = [
  { label: 'runtime 1.0.0 (iOS + current Android)', platform: 'all', env: {} },
  ...LEGACY_ANDROID_RUNTIMES.map(rv => ({
    label: `legacy Android runtime ${rv.slice(0, 7)}`,
    platform: 'android',
    env: { OTA_RUNTIME_VERSION: rv },
  })),
];

for (const t of targets) {
  console.log(`\n▶ Publishing to ${t.label}…`);
  const r = spawnSync(
    'npx',
    ['eas-cli@latest', 'update', '--branch', 'preview', '--platform', t.platform, '--message', message, '--non-interactive'],
    { stdio: 'inherit', env: { ...process.env, ...t.env } },
  );
  if (r.status !== 0) {
    console.error(`\n✖ Publishing to ${t.label} failed — stopped here.`);
    process.exit(r.status ?? 1);
  }
}
console.log('\n✔ Published to every installed build.');
