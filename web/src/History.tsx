import { useState } from 'react'
import { ArrowRight, ArrowUpRight, ChevronRight, CirclePlus, KeyRound } from 'lucide-react'
import { type Entry, type Snapshot, units, short } from './chain'
import { CopyValue, Modal, nickname } from './Controls'
import { type Translate } from './i18n'

export function History({ data, t }: { data: Snapshot; t: Translate }) {
  const [details, setDetails] = useState<Entry>()
  const [filter, setFilter] = useState('all')
  const [count, setCount] = useState(5)
  const labels = { mint: t('铸造', 'Mint'), transfer: t('转账', 'Transfer'), approve: t('授权', 'Approval') }
  const items = data.events.filter(e => filter === 'all' || e.kind === filter)
  function row(log: Entry) {
    const Icon = { mint: CirclePlus, transfer: ArrowUpRight, approve: KeyRound }[log.kind]
    return <button className="event" key={log.hash + log.index} onClick={() => setDetails(log)}>
      <span className="row"><i className={'eventIcon ' + log.kind}><Icon size={16}/></i>{labels[log.kind]}</span>
      <span className="route row">
        {log.kind === 'mint' ? '0x0000…' : nickname(data, log.from, t)}<ArrowRight size={13}/>{nickname(data, log.to, t)}
      </span>
      <span className="eventValue">{units(log.amount, data.decimals)} <em>{data.symbol}</em></span>
      <span className="mono hash">{short(log.hash)}</span>
      <span className="block">#{log.block.toString()}</span>
      <ChevronRight className="more" size={15}/>
    </button>
  }
  const addrLabel = details?.kind === 'approve' ? t('授权人 → 被授权人', 'Owner → Spender') : t('付款人 → 收款人', 'From → To')
  return <section className="panel history">
    <div className="row spread">
      <h2>{t('链上记录', 'On-chain events')}</h2>
      <select aria-label={t('筛选事件', 'Filter events')} value={filter} onChange={e => { setFilter(e.target.value); setCount(5) }}>
        <option value="all">{t('全部事件', 'All events')}</option>
        {Object.entries(labels).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </div>
    <div className="log"><div className="event head">
      <span>{t('类别', 'Event')}</span><span>{t('账户', 'Accounts')}</span><span>{t('数量', 'Amount')}</span>
      <span className="hash">{t('交易哈希', 'Transaction')}</span><span className="block">{t('区块', 'Block')}</span>
    </div>
    {items.slice(0, count).map(row)}
    {!items.length && <p className="hint empty">{t('这里还没有相应的记录。', 'No matching events yet.')}</p>}
    {count < items.length && <button className="link load" onClick={() => setCount(c => c + 10)}>{t('显示更多', 'Show more')}</button>}
    </div>
    <p className="fine">{t('显示最近 1,000 个区块中的最新 50 条事件。代扣可能同时产生授权和转账记录。', 'Last 50 events within 1,000 blocks. Spending can emit both Approval and Transfer.')}</p>
    {details && <Modal title={labels[details.kind] + ' · #' + details.block} close={() => setDetails(undefined)}>
      <p className="dialogValue">{units(details.amount, data.decimals)} {data.symbol}</p>
      <p>{addrLabel}</p>
      <CopyValue value={details.from} t={t} full/><CopyValue value={details.to} t={t} full/>
      <p>{t('交易哈希', 'Transaction hash')}</p>
      <CopyValue value={details.hash} t={t} full/>
      <p className="fine">{details.kind === 'approve' ?
        t('Approval 显示本次事件后的额度。写入 0 表示没有剩余额度。', 'Approval records the resulting allowance. Zero means there is no allowance left.')
        : details.kind === 'mint' ? t('部署时从零地址铸造代币，初始份额分配给部署者。', 'Minted from the zero address at deployment and allocated to the deployer.')
        : t('Transfer 记录代币的流向，包括普通转账和获得授权后的代扣。', 'Transfer records token movement, whether direct or on behalf of an owner.')}</p>
    </Modal>}
  </section>
}
