# 01 · 从一次转账读懂 ERC‑20

假设小林有 100 MTK，转给小周 12.5 MTK。转账后，小林剩 87.5 MTK，小周多了 12.5 MTK，总量不变。钱包通过调用相同的一组函数来展示不同代币的余额，这组接口见 [EIP‑20](https://eips.ethereum.org/EIPS/eip-20)。

## 先理解单位

本合约使用 18 位小数。合约账本只保存整数，页面负责移动小数点。`12.5 MTK` 对应整数 `12500000000000000000`。直接调用 `transfer(to, 1)` 只会转出一个最小单位。

有一处容易混淆。这个项目的**构造参数** `initialSupply` 使用整枚单位，部署时传入 `1_000_000`。构造函数内部乘以 `10 ** 18`。其他金额参数都使用最小单位。详见 [MyToken.sol](../src/MyToken.sol)。

## 接口与学习顺序

| 接口 | 在示例中读到什么 | 可运行的测试 |
|---|---|---|
| `name / symbol / decimals` | MyToken、MTK、18。三项元数据在 EIP‑20 中是可选的 | `test_Metadata` |
| `totalSupply()` | 初始供应为 1,000,000 枚，部署后不再增发 | `test_InitialSupplyGoesToDeployer` |
| `balanceOf(account)` | 某个地址持有多少最小单位，默认是 0 | `test_TransferMovesBalance` |
| `transfer(to, value)` | 由调用者直接转账 | `test_ZeroTransferFromEmptyAccountEmitsTransfer` |
| `approve(spender, value)` | 允许某个地址最多代扣多少 | `test_ApproveOverwritesAndRevokes` |
| `allowance(owner, spender)` | 此刻还剩多少可代扣额度 | `testFuzz_PartialAllowance` |
| `transferFrom(from, to, value)` | 由 spender 使用额度代扣 | `test_ExactAllowanceEmitsBothEvents` |

EIP‑20 规定零金额转账也要触发 `Transfer`。本项目在成功写操作中返回 `true`，失败时回滚并附带自定义错误。调用其他 ERC‑20 时，调用方仍需处理其可能返回的 `false`。

## 哪些是本项目的选择

- 拒绝向零地址转账、拒绝授权给零地址。用内部 `_mint` 一次性发行代币，省去外部增发权限。
- `transferFrom` 消耗有限额度时，额外发出剩余额度的 `Approval`。标准要求成功的 `approve` 发出该事件，未强制代扣时也发出。
- 将最大无符号整数当作不递减的额度。详见[无限授权机制](无限授权机制.md)。
- 不支持签名授权、暂停、管理员转账等扩展。

## 动手验证

在仓库根目录执行以下命令。单引号在 PowerShell 和 Bash 均可使用。

```sh
forge test --match-test 'test_Zero' -vvvv
forge test --match-test test_ExactAllowanceEmitsBothEvents -vvvv
```

第一条会跑两项测试，检查零金额直接转账和零金额代扣。第二条会看到授权、代扣和额度归零的调用顺序。继续阅读[存储布局](Solidity存储布局.md)。
