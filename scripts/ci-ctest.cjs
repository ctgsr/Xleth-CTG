'use strict';
//
// Runs the engine's ctest suite in CI, without the tests listed in
// engine/known-ctest-failures.json. Any other red fails the job.
//
//   node scripts/ci-ctest.cjs <platform> [extra ctest arguments]
//
// <platform> is linux-ci or windows-ci. An entry with an "on" list only counts on
// those platforms; without one it counts everywhere. Listed tests do not run, so a
// fix does not show up by itself: delete the entry when you fix the test.
//
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const PLATFORMS = ['linux-ci', 'windows-ci'];
const [platform, ...extra] = process.argv.slice(2);
if (!PLATFORMS.includes(platform)) {
  console.error(`usage: node scripts/ci-ctest.cjs <${PLATFORMS.join('|')}> [ctest arguments]`);
  process.exit(2);
}

const root = path.resolve(__dirname, '..');
const entries = JSON.parse(fs.readFileSync(path.join(root, 'engine/known-ctest-failures.json'), 'utf8'));
for (const e of entries) {
  const badOn = e.on && (!Array.isArray(e.on) || !e.on.length || e.on.some((p) => !PLATFORMS.includes(p)));
  if (!e.test || !e.reason || !/^\d{4}-\d{2}-\d{2}$/.test(e.date || '') || badOn) {
    console.error(`known-ctest-failures.json: bad entry: ${JSON.stringify(e)}`);
    process.exit(2);
  }
}
const known = entries.filter((e) => !e.on || e.on.includes(platform));

const args = ['--test-dir', 'build', '-C', 'Release', '--output-on-failure', '--no-tests=error', '--timeout', '300'];
if (known.length) args.push('-E', `^(${known.map((e) => e.test).join('|')})$`);
console.log(`Not run, known failures (${known.length}):`);
for (const e of known) console.log(`  ${e.test}: ${e.reason} (${e.date})`);

const { status, error } = spawnSync('ctest', [...args, ...extra], { cwd: root, stdio: 'inherit' });
if (error) console.error(error.message);
const code = status ?? 1;

if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, [
    `### Engine tests (${platform}): ${code === 0 ? 'passed' : 'FAILED'}`, '',
    `Not run, known failures (${known.length}):`, '',
    ...known.map((e) => `- \`${e.test}\`: ${e.reason} (${e.date})`), '', '',
  ].join('\n'));
}
process.exit(code);
