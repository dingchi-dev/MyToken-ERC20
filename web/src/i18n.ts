export type Translate = (zh: string, en: string) => string

export function explain(e: unknown, t: Translate) {
  const code = e instanceof Error ? e.message : String(e)
  const reasons: Record<string, string> = {
    offline: t('无法连接本机 Anvil。请确认节点正在运行，且端口正确。', 'Cannot reach Anvil. Check that the local node and port are correct.'),
    chain: t('本机节点已改变或链不兼容。仅接受未分叉的 Anvil 31337。请刷新。', 'Node changed or incompatible. Refresh and use a non-forked Anvil chain with ID 31337.'),
    wallet: t('请让钱包连接同一台 Anvil 节点。若扩展不支持验证，请使用本地账户。', 'Connect to this same Anvil instance. If your wallet cannot verify it, use local accounts.'),
    missing: t('没有检测到浏览器钱包。可直接用本地账户完成实验。', 'No browser wallet found. You can use local accounts without an extension.'),
    contract: t('此地址没有合约。重启实验后请打开终端中的新链接。', 'No contract here. Use the new terminal link after restarting the lab.'),
    accounts: t('账户不可用，请重新连接。', 'Account unavailable. Reconnect and try again.'),
    reverted: t('交易已回滚。请核对余额和授权。', 'Transaction reverted. Check balances and allowance.'),
    pending: t('交易已发送，暂未确认。请刷新记录核对，勿重复提交。', 'Sent but unconfirmed. Refresh the log before trying again.'),
  }
  if (/reject|denied/i.test(code)) return t('钱包已取消本次请求。', 'Wallet request cancelled.')
  return reasons[code] || t('请求失败，请检查合约地址、余额、授权与本地节点状态。', 'Check the contract, balance, allowance and local node.')
}
