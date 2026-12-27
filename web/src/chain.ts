import {
  createPublicClient, createWalletClient, custom, erc20Abi, formatUnits,
  getAddress, http, isAddress, maxUint256, parseUnits, zeroAddress,
  type Address, type EIP1193Provider, type Hash,
} from 'viem'
import { foundry } from 'viem/chains'

export type Mode = 'transfer' | 'approve' | 'transferFrom'
export type Entry = {
  kind: 'mint' | 'approve' | 'transfer'
  from: Address
  to: Address
  amount: bigint
  hash: Hash
  block: bigint
  index: number
}
export type Injected = EIP1193Provider
declare global { interface Window { ethereum?: Injected } }

export const short = (a: string) => a.slice(0, 6) + '…' + a.slice(-4)
export function units(number: bigint, decimals: number) {
  if (number === maxUint256) return '∞'
  const [whole, fraction] = formatUnits(number, decimals).split('.')
  return BigInt(whole).toLocaleString('en-US') + (fraction ? '.' + fraction : '')
}
export function readAmount(raw: string, decimals: number) {
  if (raw.length > 80 || !/^\d+(\.\d+)?$/.test(raw) || (raw.split('.')[1]?.length ?? 0) > decimals)
    return undefined
  const n = parseUnits(raw, decimals)
  return n <= maxUint256 ? n : undefined
}
export function addressOf(text: string) {
  const a = text.trim()
  return isAddress(a) && a !== zeroAddress ? getAddress(a) : undefined
}

export function localLab(port: number, address: Address) {
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('port')
  const transport = http('http://127.0.0.1:' + port, {
    retryCount: 0, timeout: 5000, fetchOptions: { redirect: 'error' },
  })
  const client = createPublicClient({ transport, chain: foundry, cacheTime: 0, pollingInterval: 300, ccipRead: false })
  const rpc = createWalletClient({ chain: foundry, transport })
  const contract = { address, abi: erc20Abi } as const
  const metadata = async (target: { request: unknown }) => {
    type Request = (args: { method: string }) => Promise<{ instanceId: string; forkedNetwork?: unknown }>
    const meta = await (target.request as Request)({ method: 'anvil_metadata' })
    if (!meta?.instanceId || meta.forkedNetwork) throw Error('chain')
    return meta.instanceId
  }

  async function inspect() {
    try {
      if (await client.getChainId() !== foundry.id) throw Error('chain')
      return await metadata(client)
    } catch (e) {
      if (e instanceof Error && e.message === 'chain') throw e
      throw Error('offline')
    }
  }

  async function snapshot(external?: Address) {
    const instance = await inspect()
    if (!(await client.getCode({ address }))) throw Error('contract')
    const [accounts, blockNumber] = await Promise.all([rpc.getAddresses(), client.getBlockNumber()])
    const list = [...new Set([...accounts.slice(0, 10), ...(external ? [external] : [])])]
    if (!list.length) throw Error('accounts')
    const at = { ...contract, blockNumber }
    const [symbol, decimals, supply, balances, logs] = await Promise.all([
      client.readContract({ ...at, functionName: 'symbol' }),
      client.readContract({ ...at, functionName: 'decimals' }),
      client.readContract({ ...at, functionName: 'totalSupply' }),
      Promise.all(list.map(account => client.readContract({ ...at, functionName: 'balanceOf', args: [account] }))),
      client.getContractEvents({ ...contract, strict: true, fromBlock: blockNumber > 999n ? blockNumber - 999n : 0n,
        toBlock: blockNumber }),
    ])
    const events: Entry[] = logs.slice(-50).reverse().map(log => {
      const common = { hash: log.transactionHash, index: log.logIndex, block: log.blockNumber }
      if (log.eventName === 'Approval')
        return { ...common, kind: 'approve', from: log.args.owner, to: log.args.spender, amount: log.args.value }
      return { ...common, kind: log.args.from === zeroAddress ? 'mint' : 'transfer',
        from: log.args.from, to: log.args.to, amount: log.args.value }
    })
    return { instance, symbol, decimals, supply, events, blockNumber,
      accounts: list.map((addr, i) => ({ addr, balance: balances[i] })) }
  }
  const allowance = (from: Address, to: Address) =>
    client.readContract({ ...contract, functionName: 'allowance', args: [from, to] })

  async function extension(provider: Injected, instance: string) {
    const wallet = createWalletClient({ chain: foundry, transport: custom(provider, { retryCount: 0 }) })
    try {
      if (await wallet.getChainId() !== foundry.id || await metadata(wallet) !== instance) throw Error('wallet')
    } catch { throw Error('wallet') }
    return wallet
  }
  async function connect(provider: Injected, instance: string) {
    const wallet = await extension(provider, instance)
    const [user] = await wallet.requestAddresses()
    if (!user) throw Error('accounts')
    return user
  }

  async function submit(instance: string, account: Address, mode: Mode, to: Address, value: bigint,
    owner: Address, provider?: Injected) {
    if (await inspect() !== instance) throw Error('chain')
    const wallet = provider ? await extension(provider, instance) : rpc
    if (!(await wallet.getAddresses()).includes(account)) throw Error('accounts')
    const common = { ...contract, account }
    let hash: Hash
    if (mode === 'transferFrom') {
      const tx = await client.simulateContract({ ...common, functionName: mode, args: [owner, to, value] })
      hash = await wallet.writeContract(tx.request)
    } else {
      const tx = await client.simulateContract({ ...common, functionName: mode, args: [to, value] })
      hash = await wallet.writeContract(tx.request)
    }
    try {
      const receipt = await client.waitForTransactionReceipt({ hash, timeout: 25000 })
      if (receipt.status !== 'success') throw Error('reverted')
    } catch (e) {
      if (e instanceof Error && e.message === 'reverted') throw e
      throw Error('pending')
    }
    return hash
  }
  return { snapshot, allowance, connect, submit }
}
export type Lab = ReturnType<typeof localLab>
export type Snapshot = Awaited<ReturnType<Lab['snapshot']>>
