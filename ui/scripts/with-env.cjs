// Runs an npm script with environment variables set, the same way in cmd.exe and sh:
//   node scripts/with-env.cjs NAME=value [NAME=value ...] <npm script>
// Meant to be called from package.json (npm sets npm_execpath).
const { spawnSync } = require('child_process')

const args = process.argv.slice(2)
const script = args.pop()
const env = { ...process.env }
for (const arg of args) {
  const eq = arg.indexOf('=')
  if (eq < 1) throw new Error(`with-env: expected NAME=value, got "${arg}"`)
  env[arg.slice(0, eq)] = arg.slice(eq + 1)
}
if (!script || !env.npm_execpath) throw new Error('with-env: run it from a package.json script')

const result = spawnSync(process.execPath, [env.npm_execpath, 'run', script], { env, stdio: 'inherit' })
if (result.error) throw result.error
process.exit(result.status ?? 1)
