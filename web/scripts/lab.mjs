// Disposable loopback-only lab. No .env private key and no transaction outside this process's node.
import { spawn, execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createServer as tcpServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { createPublicClient, createWalletClient, http } from 'viem'
import { foundry } from 'viem/chains'

const testing = process.argv.includes('--test')
const host = '127.0.0.1'
const root = fileURLToPath(new URL('../../', import.meta.url))
const appPort = Number(process.env.LAB_WEB_PORT || (testing ? 15173 : 5173))
const rpcPort = Number(process.env.LAB_RPC_PORT || (testing ? 28545 : 18545))
const origin = 'http://' + host + ':' + appPort
const rpcUrl = 'http://' + host + ':' + rpcPort
let child, server
async function stop(code) {
  if (child && child.exitCode === null && !child.killed) child.kill()
  await server?.close()
  if (code !== undefined) process.exit(code)
}
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop(0))

async function available(port) {
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid port')
  return new Promise((resolve, reject) => {
    const s = tcpServer()
    s.once('error', () => reject(Error('Port ' + port + ' busy. Change LAB_RPC_PORT or LAB_WEB_PORT.')))
    s.listen(port, host, () => s.close(resolve))
  })
}

async function run() {
  if (rpcPort === appPort) throw Error('Use two different ports.')
  await available(appPort)
  await available(rpcPort)
  execFileSync('forge', ['build', 'src/MyToken.sol', '--quiet'], { cwd: root, windowsHide: true, stdio: 'inherit' })
  const artifact = JSON.parse(await readFile(new URL('../../out/MyToken.sol/MyToken.json', import.meta.url), 'utf8'))
  child = spawn('anvil', ['--host', host, '--port', String(rpcPort), '--chain-id', '31337',
    '--mnemonic-random', '--allow-origin', origin, '--silent'], { windowsHide: true, stdio: 'ignore' })
  let failure
  child.once('error', e => { failure = e })
  const transport = http(rpcUrl, { retryCount: 0, timeout: 3000, fetchOptions: { redirect: 'error' } })
  const client = createPublicClient({ chain: foundry, transport, pollingInterval: 100 })
  const wallet = createWalletClient({ chain: foundry, transport })
  let meta
  for (let i = 0; i < 80; i++) {
    if (failure || child.exitCode !== null) throw failure || Error('Anvil exited before startup.')
    try {
      meta = await client.request({ method: 'anvil_metadata' })
      break
    } catch { await delay(125) }
  }
  if (!meta?.instanceId || meta.forkedNetwork || await client.getChainId() !== 31337 || child.exitCode !== null)
    throw Error('Expected a fresh local Anvil node.')
  const [account] = await wallet.getAddresses()
  const hash = await wallet.deployContract({ abi: artifact.abi, bytecode: artifact.bytecode.object,
    account, args: ['MyToken', 'MTK', 1_000_000n] })
  const receipt = await client.waitForTransactionReceipt({ hash, timeout: 10000 })
  if (!receipt.contractAddress || receipt.status !== 'success') throw Error('Deployment failed')
  const url = origin + '/?port=' + rpcPort + '&token=' + receipt.contractAddress
  server = await createServer({
    logLevel: 'error',
    server: { host, port: appPort, strictPort: true },
    plugins: [{
      name: 'open-deployed-contract',
      configureServer(vite) {
        vite.middlewares.use((req, res, next) => {
          if (req.url !== '/') return next()
          res.writeHead(302, { Location: url, 'Cache-Control': 'no-store' })
          res.end()
        })
      },
    }],
  })
  await server.listen()
  console.log('\nMyToken · Anvil 31337 · ' + rpcUrl + '\n\n  ' + url + '\n\nCtrl+C to stop this temporary lab.\n')
  child.once('exit', () => { if (!child.killed) void stop(1) })
  if (testing) {
    const { test } = await import('./smoke.mjs')
    await test({ url, rpcUrl, address: receipt.contractAddress, client, wallet, gif: process.argv.includes('--gif') })
    await stop(0)
  }
}
run().catch(async e => { console.error(e.message); await stop(1) })
