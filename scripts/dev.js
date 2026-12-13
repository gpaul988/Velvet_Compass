import { spawn } from 'node:child_process'
import { resolve } from 'node:path'

const children = [
  { name: 'API', command: resolve('server/index.js') },
  { name: 'Vite', command: resolve('node_modules/vite/bin/vite.js') },
].map(({ name, command }) => {
  const child = spawn(process.execPath, [command], { stdio: 'inherit' })
  child.on('error', (error) => {
    console.error(`${name} could not start: ${error.message}`)
    stopChildren(1)
  })
  child.on('exit', (code, signal) => {
    if (stopping) return
    const exitCode = code ?? (signal ? 1 : 0)
    if (exitCode !== 0) console.error(`${name} exited with code ${exitCode}${signal ? ` (${signal})` : ''}.`)
    stopChildren(exitCode)
  })
  return child
})

let stopping = false

function stopChildren(exitCode) {
  if (stopping) return
  stopping = true
  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) child.kill()
  }
  process.exitCode = exitCode
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => stopChildren(0))
}
