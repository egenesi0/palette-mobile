// Checks the in-app update rules (native/updates.js): version order, which
// release offers an APK, and that a release without a checksum is not offered.
// Ported from slate-app's scripts/test-update.ts.
//
//   node scripts/test-update.mjs
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const window = {};
vm.runInNewContext(await readFile(join(root, 'native/updates.js'), 'utf8'), { window });
const { availableUpdate, isNewer, updateFromRelease } = window.PaletteAppUpdateRules;

let failures = 0;
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}: ${JSON.stringify(actual)}${ok ? '' : ` (expected ${JSON.stringify(expected)})`}`);
}

const SHA = 'a'.repeat(64);
const URL = 'https://github.com/egenesi0/palette-mobile/releases/download/v1.2/palette-v1.2.apk';
const release = (over = {}) => ({
  tag_name: 'v1.2',
  html_url: 'https://github.com/egenesi0/palette-mobile/releases/tag/v1.2',
  body: 'Notes',
  draft: false,
  prerelease: false,
  assets: [
    { name: 'palette-v1.2.aab', browser_download_url: URL.replace('.apk', '.aab'), digest: `sha256:${'b'.repeat(64)}` },
    { name: 'palette-v1.2.apk', browser_download_url: URL, digest: `sha256:${SHA}`, size: 4_000_000 },
  ],
  ...over,
});

console.log('\n=== Version order ===');
check('1.2 is newer than 1.1', isNewer('1.2', '1.1'), true);
check('v-prefix is ignored', isNewer('v1.10', '1.9.9'), true);
check('1.1 and 1.1.0 are the same', isNewer('1.1.0', '1.1'), false);
check('older is not newer', isNewer('1.0', '1.1'), false);
check('patch counts', isNewer('1.1.1', '1.1'), true);
check('unknown strings are never newer', isNewer('dev', '1.1') || isNewer('1.1', '?'), false);

console.log('\n=== Which release offers an APK ===');
check('the APK (not the AAB) is offered, with its checksum', updateFromRelease(release())?.sha256, SHA);
check('the version comes from the tag', updateFromRelease(release())?.version, '1.2');
check('no checksum: not offered', updateFromRelease(release({ assets: [{ name: 'palette-v1.2.apk', browser_download_url: URL, digest: null }] })), null);
check('no APK: not offered', updateFromRelease(release({ assets: [{ name: 'SHA256SUMS.txt', browser_download_url: 'https://x/s.txt', digest: `sha256:${SHA}` }] })), null);
check('draft: not offered', updateFromRelease(release({ draft: true })), null);
check('pre-release: not offered', updateFromRelease(release({ prerelease: true })), null);
check('non-https download: not offered', updateFromRelease(release({ assets: [{ name: 'palette-v1.2.apk', browser_download_url: 'http://x/a.apk', digest: `sha256:${SHA}` }] })), null);

console.log('\n=== Offered to this installed version ===');
check('1.2 offered to 1.1', availableUpdate(release(), '1.1')?.version, '1.2');
check('nothing offered to 1.2', availableUpdate(release(), '1.2'), null);

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) FAILED.`);
process.exit(failures === 0 ? 0 : 1);
