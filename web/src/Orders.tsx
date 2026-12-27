import { useEffect, useState } from 'react'
import { ArrowUpRight, Ban, CheckCircle2, CircleAlert, CornerDownRight } from 'lucide-react'
import { formatUnits, type Address } from 'viem'
import { addressOf, readAmount, short, units, type Lab, type Mode, type Snapshot } from './chain'
import { nickname } from './Controls'
import type { Translate } from './i18n'

type Props = {
  lab: Lab; data: Snapshot; sender: Address; t: Translate; busy: boolean
  dispatch: (mode: Mode, to: Address, amount: bigint, from: Address) => Promise<string | undefined>
}

export function Orders({ lab, data, sender, t, busy, dispatch }: Props) {
  const [mode, setMode] = useState<Mode>('transfer')
  const [recipient, setRecipient] = useState('')
  const [source, setSource] = useState('')
  const [amount, setAmount] = useState('')
  const [last, setLast] = useState('')
  const [approval, setApproval] = useState<{ id: string; value?: bigint }>()
  const to = addressOf(recipient)
  const owner = mode === 'transferFrom' ? addressOf(source) : sender
  const spender = mode === 'approve' ? to : sender
  const lookup = mode !== 'transfer' && owner && spender
    ? [data.instance, data.blockNumber, owner, spender].join(':') : ''
  useEffect(() => {
    if (!lookup || !owner || !spender) return
    let current = true
    lab.allowance(owner, spender).then(value => {
      if (current) setApproval({ id: lookup, value })
    }).catch(() => { if (current) setApproval({ id: lookup }) })
    return () => { current = false }
  }, [lab, lookup, owner, spender])

  const limit = lookup && lookup === approval?.id ? approval.value : undefined
  const { decimals, symbol, accounts } = data
  const balance = accounts.find(a => a.addr === owner)?.balance
  const max = mode === 'transferFrom' ? (balance !== undefined && limit !== undefined && balance < limit ? balance : limit) : balance
  const value = readAmount(amount.trim(), decimals)
  const options: Record<Mode, string> = {
    transfer: t('转账', 'Transfer'), approve: t('授权', 'Approve'), transferFrom: t('代扣', 'Spend'),
  }
  const hints: Record<Mode, string> = {
    transfer: t('把当前账户的代币直接发给另一个地址。', 'Send tokens from the active account to another address.'),
    approve: t('设置对方的可用额度，原额度将被替换。授权本身不转账。', 'Replace a spender’s allowance without moving any tokens.'),
    transferFrom: t('用当前账户获得的授权，从付款人转给收款人。', 'Move funds from an owner who has approved your active account.'),
  }
  const labels: Record<Mode, string> = {
    transfer: t('发送代币', 'Send tokens'), approve: t('设置授权', 'Set allowance'), transferFrom: t('执行代扣', 'Spend allowance'),
  }
  const error = (recipient && !to) || (mode === 'transferFrom' && source && !owner)
    ? t('请填写有效的非零地址。', 'Enter a valid nonzero address.')
    : amount && value === undefined ? t('请检查金额和小数位数。', 'Check the amount and decimal places.')
    : value !== undefined && mode !== 'approve' && balance !== undefined && value > balance
      ? t('付款人余额不足。', 'Insufficient owner balance.')
    : value !== undefined && mode === 'transferFrom' && limit !== undefined && value > limit
      ? t('授权不足，先让付款人给当前账户授权。', 'Ask the owner to approve this account first.')
    : ''
  function addressField(isOwner: boolean) {
    const label = isOwner ? t('付款人', 'Owner') : mode === 'approve' ? t('被授权人', 'Spender') : t('收款人', 'Recipient')
    const update = (s: string) => { setLast(''); (isOwner ? setSource : setRecipient)(s) }
    return <div className="field">
      <div className="row spread"><label htmlFor={isOwner ? 'owner' : 'to'}>{label}</label>
        <div className="quick">{accounts.filter(a => a.addr !== sender).slice(0, 2).map(a =>
          <button type="button" key={a.addr} onClick={() => update(a.addr)} title={a.addr}>
            {nickname(data, a.addr, t)}
          </button>)}</div></div>
      <input id={isOwner ? 'owner' : 'to'} placeholder={t('0x… 或选择上方账户', '0x… or choose above')}
        autoComplete="off" spellCheck="false" value={isOwner ? source : recipient} onChange={e => update(e.target.value)}/>
    </div>
  }
  async function send(revoke = false) {
    if (!to || !owner || busy || (!revoke && (error || value === undefined))) return
    setLast('')
    const hash = await dispatch(mode, to, revoke ? 0n : value!, owner)
    if (hash) { setAmount(''); setLast(hash) }
  }
  return <section className="panel orders">
    <div className="tabs" role="group" aria-label={t('操作', 'Actions')}>{(Object.keys(options) as Mode[]).map(m =>
      <button key={m} type="button" data-mode={m} disabled={busy} aria-pressed={m === mode}
        onClick={() => { setMode(m); setRecipient(''); setSource(''); setAmount(''); setLast('') }}>
        {options[m]}
      </button>)}</div>
    <p className="hint">{hints[mode]}</p>
    <form onSubmit={e => { e.preventDefault(); void send() }}>
      <fieldset disabled={busy}>
        {mode === 'transferFrom' && addressField(true)}
        {addressField(false)}
        {mode !== 'transfer' && <div className="allowance row">
          <CornerDownRight size={15}/>{t('当前额度', 'Allowance')}
          <strong id="allowance">{!lookup ? '—' : limit !== undefined ? units(limit, decimals) + ' ' + symbol
            : approval?.id === lookup ? t('读取失败', 'Unavailable') : '…'}</strong>
          {mode === 'approve' && <button id="revoke" type="button" disabled={!to || !limit}
            onClick={() => void send(true)}><Ban size={14}/>{t('撤销', 'Revoke')}</button>}
        </div>}
        <div className="field">
          <div className="row spread"><label htmlFor="amount">{mode === 'approve' ? t('新额度', 'New allowance') : t('金额', 'Amount')}</label>
            {max !== undefined && mode !== 'approve' && <button className="link" type="button"
              onClick={() => { setAmount(formatUnits(max, decimals)); setLast('') }}>{t('全部', 'Max')}</button>}
          </div>
          <div className="valueInput"><input id="amount" placeholder="0.00" inputMode="decimal" autoComplete="off"
            value={amount} onChange={e => { setAmount(e.target.value); setLast('') }}/><b>{symbol}</b></div>
        </div>
        <button className="primary" id="send" type="submit" disabled={!to || !owner || value === undefined || !!error || (mode === 'transferFrom' && limit === undefined)}>
          {busy ? t('等待确认…', 'Confirming…') : labels[mode]}<ArrowUpRight size={18}/>
        </button>
      </fieldset>
    </form>
    <div aria-live="polite" className={'feedback row ' + (error ? 'error' : '')}>
      {error ? <><CircleAlert size={15}/>{error}</> : last ?
        <><CheckCircle2 size={15}/>{t('已确认', 'Confirmed')} <span className="mono">{short(last)}</span></>
        : <code>{mode}({mode === 'transfer' ? 'to, value' : mode === 'approve' ? 'spender, value' : 'from, to, value'})</code>}
    </div>
  </section>
}
