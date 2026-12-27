# 02 · 余额和授权存在哪里

所有地址的 MTK 余额都由同一个合约维护。钱包可以调用 `balanceOf` 获取自己的余额，无需把所有交易重新加一遍。

## 看编译器输出

在仓库根目录执行 `forge inspect MyToken storage-layout`，Solidity 0.8.28 会列出以下布局。

| 槽位 | 变量 | 样例值或用途 |
|---|---|---|
| 0 | `name` | `MyToken` |
| 1 | `symbol` | `MTK` |
| 2 | `totalSupply` | `1000000000000000000000000` |
| 3 | `balanceOf` | 地址到余额的映射起点 |
| 4 | `allowance` | 所有者、被授权人到额度的嵌套映射起点 |

`decimals` 是编译期常量，访问时返回 18，不占普通状态槽。映射通过键定位对应的储存单元，映射的起始槽并不保存全部数据。动态字符串的存储位置则与长度有关。细节见 [Solidity 对存储布局的说明](https://docs.soliditylang.org/en/v0.8.28/internals/layout_in_storage.html)。

## 做一次只读实验

先按[快速开始](../README.md)启动 `npm run lab`。另开一个 PowerShell，在打开页面的网址中找到 `token=` 后的合约地址并粘贴给下面的命令。若改过端口，请使用终端打印的 RPC。

```powershell
$token = Read-Host "粘贴 MTK 合约地址"
$rpc = 'http://127.0.0.1:18545'
cast call $token 'totalSupply()(uint256)' --rpc-url $rpc
cast storage $token 2 --rpc-url $rpc
```

第一条返回十进制总量，第二条读取 2 号槽的原始十六进制值。可以用 `cast to-dec (cast storage $token 2 --rpc-url $rpc)` 转换后比较。在网页转出 1 MTK 再执行一次，两者都应保持不变。

## 追踪一次余额更新

以转出 3 枚为例，`_transfer` 先检查余额是否足够，再写回发送方余额，最后从接收方的**当前**余额上增加 3。如果收款方恰好是自己，第二次写入读到的是刚扣完的钱，最终余额恢复。运行 `forge test --match-test test_SelfTransferKeepsBalanceAndEmitsTransfer -vvvv` 可以看到这项行为。

本表只适用于当前合约。改变变量顺序、增加父合约或升级编译设置后请重新执行 `forge inspect`。
