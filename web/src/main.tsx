import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { AlertTriangle, ArrowRight, Check, ChevronDown, Languages, PlugZap, RefreshCw, Settings2, Wallet, X } from 'lucide-react'
import type { Address } from 'viem'
import { addressOf, localLab, units, short, type Snapshot, type Mode, type Injected } from './chain'
import { Coin, CopyValue, Modal, nickname } from './Controls'
import { Orders } from './Orders'
import { History } from './History'
import { explain, type Translate } from './i18n'
import './style.css'

const params = new URLSearchParams(location.search)
const token = addressOf(params.get('token') || '')
const port = Number(params.get('port') || 8545)
const validPort = (n: number) => Number.isInteger(n) && n >= 1024 && n <= 65535
const lab = validPort(port) && token ? localLab(port, token) : null

function Settings({ t, close }: { t: Translate; close?: () => void }) {
  const [address, setAddress] = useState(token || '')
  const [endpoint, setEndpoint] = useState(String(validPort(port) ? port : 8545))
  return <form className="settings" onSubmit={e => {
    e.preventDefault()
    if (addressOf(address) && validPort(+endpoint))
      location.search = new URLSearchParams({ token: address.trim(), port: String(+endpoint) }).toString()
  }}>
    <p className="hint">{t('新手可以在 web 目录执行 npm run lab，再打开终端给出的完整链接。已有部署时请填入下方信息。', 'Run npm run lab in web and open the full link it prints, or enter an existing local deployment.')}</p>
    <label htmlFor="contract">{t('代币合约地址', 'Token contract address')}</label>
    <input id="contract" value={address} placeholder="0x…" onChange={e => setAddress(e.target.value)}/>
    <label htmlFor="port">{t('本机端口', 'Loopback port')} · 127.0.0.1</label>
    <input id="port" type="number" min="1024" max="65535" value={endpoint} onChange={e => setEndpoint(e.target.value)}/>
    <p className="fine">{t('仅支持本机非分叉 Anvil 链，链 ID 为 31337。请勿输入任何私钥。', 'Only non-forked local Anvil on chain 31337. Never enter private keys.')}</p>
    <button className="primary" disabled={!addressOf(address) || !validPort(+endpoint)}>
      {t('连接本地合约', 'Open local token')}<ArrowRight size={18}/></button>
    {close && <button type="button" className="link load" onClick={close}>{t('返回', 'Back')}</button>}
  </form>
}

function App() {
  const [en, setEn] = useState(localStorage.getItem('mtk.lang') === 'en')
  const t = useCallback<Translate>((zh, english) => en ? english : zh, [en])
  const [settings, setSettings] = useState(false)
  const [data, setData] = useState<Snapshot>()
  const [local, setLocal] = useState<Address>()
  const [injected, setInjected] = useState<{ provider: Injected; address: Address }>()
  const [loading, setLoading] = useState(!!lab)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>()
  const revision = useRef(0)

  useEffect(() => {
    document.documentElement.lang = en ? 'en' : 'zh-CN'
    document.title = t('MyToken · ERC-20 实验室', 'MyToken · ERC-20 Lab')
    localStorage.setItem('mtk.lang', en ? 'en' : 'zh')
  }, [t, en])

  const refresh = useCallback(async () => {
    if (!lab) return
    const v = ++revision.current
    setLoading(true)
    setError(undefined)
    try {
      const snapshot = await lab.snapshot(injected?.address)
      if (v === revision.current) setData(snapshot)
    } catch (e) {
      if (v === revision.current) { setError(e); setData(undefined) }
    } finally { if (v === revision.current) setLoading(false) }
  }, [injected])

  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => {
    if (busy || !lab) return
    const timer = window.setInterval(async () => {
      if (!lab || document.hidden) return
      const v = revision.current
      try {
        const next = await lab.snapshot(injected?.address)
        if (v === revision.current) {
          setData(next)
          if (!data) setError(undefined)
        }
      } catch (e) { if (v === revision.current) { setData(undefined); setError(e) } }
    }, 10000)
    return () => { clearInterval(timer); revision.current++ }
  }, [busy, injected, !!data])

  useEffect(() => {
    if (!injected) return
    const disconnect = () => { setInjected(undefined); setLocal(undefined) }
    injected.provider.on?.('accountsChanged', disconnect)
    injected.provider.on?.('chainChanged', disconnect)
    return () => {
      injected.provider.removeListener?.('accountsChanged', disconnect)
      injected.provider.removeListener?.('chainChanged', disconnect)
    }
  }, [injected])

  const accounts = data?.accounts
  const active = accounts?.find(a => a.addr === (injected?.address ?? local)) ?? accounts?.[0]
  const sender = active?.addr
  const recent = useMemo(() => {
    if (!accounts || !active) return []
    const top = accounts.slice(0, 3)
    return top.includes(active) ? top : [accounts[0], accounts[1], active].filter(Boolean)
  }, [accounts, active])

  async function useWallet() {
    if (!lab || !data || busy) return
    if (injected) { setInjected(undefined); return }
    setError(undefined)
    try {
      setBusy(true)
      if (!window.ethereum) throw Error('missing')
      const address = await lab.connect(window.ethereum, data.instance)
      setInjected({ provider: window.ethereum, address })
    } catch (e) { setError(e) } finally { setBusy(false) }
  }
  async function dispatch(mode: Mode, to: Address, value: bigint, owner: Address) {
    if (!lab || !sender || !data || busy) return
    setError(undefined)
    try {
      setBusy(true)
      const hash = await lab.submit(data.instance, sender, mode, to, value, owner, injected?.provider)
      await refresh()
      return hash
    } catch (e) { setError(e) } finally { setBusy(false) }
  }

  return <>
    <header><div className="wrap row spread">
      <div className="brand row"><img src="/mark.svg" width="38" height="38" alt=""/> MyToken
        <span>{t('ERC-20 实验室', 'ERC-20 Lab')}</span></div>
      <div className="tools row">
        <button className="lang" onClick={() => setEn(!en)}><Languages size={16}/>{en ? '中文' : 'EN'}</button>
        {lab && <button className="square" aria-label={t('连接设置', 'Settings')} onClick={() => setSettings(true)} disabled={busy}>
          <Settings2 size={18}/></button>}
        {data && <button className="wallet" disabled={busy || loading} onClick={useWallet}><Wallet size={17}/>
          {injected ? t('断开钱包', 'Disconnect') : t('连接钱包', 'Connect wallet')}</button>}
      </div>
    </div></header>
    <main className="wrap">
      {lab && <section className="network row spread">
        <div className="row"><span className={'status' + (data ? ' online' : '')}>
          <b/>{data ? t('本地链', 'Local') : loading ? t('连接中', 'Connecting') : t('未连接', 'Offline')}</span>
          <code>Anvil · 31337</code><span className="port">127.0.0.1:{port}</span></div>
        <div className="row">{data && <span>#{String(data.blockNumber)}</span>}
          <button className="refresh" aria-label={t('刷新', 'Refresh')} onClick={() => void refresh()} disabled={busy || loading}>
            <RefreshCw size={15} className={loading ? 'spin' : ''}/></button>
        </div>
      </section>}
      {error !== undefined && <div role="alert" className="warning row">
        <AlertTriangle size={18}/>{explain(error, t)}
        {data && <button aria-label={t('关闭', 'Dismiss')} onClick={() => setError(undefined)}><X size={16}/></button>}
      </div>}
      {(!lab || !data && !loading) && <section className="panel setup">
        <h2 className="row"><PlugZap size={22}/>{t('连接实验环境', 'Connect a lab')}</h2>
        <Settings t={t}/>
      </section>}
      {lab && data && token && active && sender && <div className="grid">
        <div className="left">
          <section className="balance">
            <Coin/>
            <div className="account row">
              <div className="selector">
                <select aria-label={t('当前账户', 'Active account')} value={sender} disabled={busy || !!injected}
                  onChange={e => { setLocal(e.target.value as Address); setError(undefined) }}>
                  {data.accounts.map(a => <option value={a.addr} key={a.addr}>{nickname(data, a.addr, t)}</option>)}
                </select><ChevronDown size={15}/>
              </div>
              <CopyValue value={sender} t={t}/>
            </div>
            <div className="caption">{t('可用余额', 'Available balance')}</div>
            <div className={'amount' + (units(active.balance, data.decimals).length > 10 ? ' small' : '')}>
              <strong id="balance">{units(active.balance, data.decimals)}</strong> <span>{data.symbol}</span>
            </div>
            <div className="stats row">
              <div><div>{t('代币总量', 'Total supply')}</div>
                <strong>{units(data.supply, data.decimals)} {data.symbol}</strong></div>
              <div><div>{t('合约地址', 'Contract')}</div><CopyValue value={token} t={t}/></div>
            </div>
          </section>
          <section className="panel holders">
            <div className="row spread"><h2>{t('实验账户', 'Lab accounts')}</h2>
              <span className="fine">{injected ? t('钱包已连接', 'Wallet connected') : t('点击切换身份', 'Click to switch')}</span></div>
            <div className="people">{recent.map((a, i) => <button key={a.addr} disabled={busy || !!injected}
              aria-pressed={a.addr === sender} onClick={() => { setLocal(a.addr); setError(undefined) }}>
              <span className={'avatar tone' + i}>{String(data.accounts.indexOf(a) + 1).padStart(2, '0')}</span>
              <span className="identity">{nickname(data, a.addr, t)}{a.addr === sender && <Check size={14}/>}</span>
              <span className="mono">{short(a.addr)}</span>
              <span>{units(a.balance, data.decimals)} <em>{data.symbol}</em></span>
            </button>)}</div>
          </section>
        </div>
        <Orders key={data.instance + sender} lab={lab} data={data} sender={sender} t={t} busy={busy || loading} dispatch={dispatch}/>
        <History data={data} t={t}/>
      </div>}
      <footer className="row spread"><span>{t('本地练习专用 · 使用无实际价值的测试代币', 'Local practice only · Test tokens have no real value')}</span>
        <span>MyToken / ERC-20</span></footer>
    </main>
    {settings && <Modal title={t('连接设置', 'Connection settings')} close={() => setSettings(false)}>
      <Settings t={t}/>
    </Modal>}
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
