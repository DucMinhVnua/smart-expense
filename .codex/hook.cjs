const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const event = JSON.parse(fs.readFileSync(0, 'utf8'))
const input = event.tool_input
const shell = event.tool_name === 'Bash'
const command = typeof input === 'string' ? input : input.command ?? input.cmd ?? ''
const target = shell ? command : JSON.stringify(input)

if (event.hook_event_name === 'PreToolUse') {
  const envFile = /(?:^|[^\w.-])\.env(?:\b|$)/i
  const destructive = /\b(?:rm|rmdir|rd|del|erase|remove-item|ri|clear-disk|format-volume|mkfs)(?:\.exe)?(?=\s|$)|\bgit\s+(?:reset\b[^\r\n]*--hard|clean\b[^\r\n]*-[a-z]*f|push\b[^\r\n]*-(?:-force|f)\b|restore\s+\.)|\b(?:drop\s+(?:table|database|schema)|truncate\s+table)\b/i
  const reason = envFile.test(target) ? 'Protected .env file'
    : shell && destructive.test(command) ? 'Destructive command' : null
  if (reason) {
    console.log(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse', permissionDecision: 'deny',
        permissionDecisionReason: reason
      }
    }))
  }
  process.exitCode = 0
} else if (event.hook_event_name === 'PostToolUse') {
  // Skip shell reads and explicit checks. Patches always trigger checks.
  if (shell && !/(?:>|(?:\b(?:set-content|add-content|out-file|new-item|move-item|copy-item|tee|mv|cp|touch|sed|node|python3?|npm\s+(?:install|i|uninstall))\b))/i.test(command)) return
  const cwd = path.resolve(__dirname, '..')
  const manifest = path.join(cwd, 'package.json')
  if (!fs.existsSync(manifest)) return
  const { scripts = {} } = JSON.parse(fs.readFileSync(manifest, 'utf8'))
  for (const name of ['typecheck', 'lint']) {
    if (!scripts[name]) continue
    const result = spawnSync('npm', ['run', name], {
      cwd, shell: process.platform === 'win32', encoding: 'utf8', timeout: 80000
    })
    if (result.status !== 0) {
      console.error(name, result.error?.message ?? '', result.stdout, result.stderr)
      process.exitCode = 2
    }
  }
}
