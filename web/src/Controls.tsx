import { Check, Copy, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { type Address } from 'viem'
import { short, type Snapshot } from './chain'
import type { Translate } from './i18n'

export function CopyValue({ value, t, full = false }: { value: string; t: Translate; full?: boolean }) {
  const [state, set] = useState('ready')
  async function copy() {
    try { await navigator.clipboard.writeText(value); set('ok') } catch { set('failed') }
    setTimeout(() => set('ready'), 1800)
  }
  return <button type="button" className="copy mono" onClick={copy} title={value}
    aria-label={t('复制 ', 'Copy ') + value}>
    {full ? value : short(value)}
    {state === 'ok' ? <Check size={14}/> : <Copy size={14}/>}
    {state === 'failed' && t('请手动复制', 'Copy manually')}
  </button>
}

export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog ref={dialog} onCancel={e => { e.preventDefault(); close() }} aria-label={title}>
    <div className="row spread"><h2>{title}</h2>
      <button className="square" aria-label="关闭 / Close" onClick={close}><X size={18}/></button>
    </div>
    {children}
  </dialog>
}

export function nickname(data: Snapshot, addr: Address, t: Translate) {
  const idx = data.accounts.findIndex(a => a.addr === addr)
  return idx < 0 ? short(addr) : t('账户 ', 'Account ') + String(idx + 1).padStart(2, '0')
}

export function Coin() {
  return <svg className="coin" viewBox="0 0 200 215" aria-hidden="true">
    <defs>
      <linearGradient id="edge" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#ffedac"/><stop offset=".23" stopColor="#cb6122"/>
        <stop offset=".58" stopColor="#ffc078"/><stop offset=".73" stopColor="#c95921"/>
        <stop offset="1" stopColor="#fda351"/>
      </linearGradient>
      <linearGradient id="gold" x1="0" y1="0" x2=".9" y2="1">
        <stop stopColor="#fff4b2"/><stop offset=".49" stopColor="#ffbb66"/><stop offset="1" stopColor="#f68736"/>
      </linearGradient>
    </defs>
    <g fill="none" stroke="#d3f2df" strokeOpacity=".16">
      <circle cx="97" cy="108" r="96"/><circle cx="97" cy="108" r="106"/>
      <ellipse cx="97" cy="108" rx="118" ry="42" transform="rotate(-33,97,108)"/>
    </g>
    <g transform="translate(106 102) rotate(22) scale(0.82 1)">
      {Array.from({ length: 22 }, (_, i) => <circle key={i} cx={i-21} cy={0} r={82} fill="url(#edge)" stroke="#a35723" strokeWidth=".45"/>)}
      <circle r="82" fill="url(#gold)" stroke="#ffdc92" strokeWidth="3"/>
      <circle r="70" fill="none" stroke="#e78b3d" strokeWidth="3"/>
      <circle r="67" fill="none" stroke="#ffdb8f" strokeWidth="2"/>
      {[['#bb5925', '-2 3'], ['#ffefb5', '0 0']].map(([fill, pos]) =>
        <path key={fill} fill={fill} transform={'translate(' + pos + ')'}
          d="M-40 33 V-22 H-23 L0 6 23-22 H40 V33 H24 V1 L0 30 -24 1 V33Z M-14-37 H14 L0-20Z"/>)}
    </g>
    <path fill="#fbe9b0" d="M156 4 Q156 21 173 21 Q156 21 156 38 Q156 21 139 21 Q156 21 156 4 M19 155 Q19 166 30 166 Q19 166 19 177 Q19 166 8 166 Q19 166 19 155"/>
  </svg>
}
