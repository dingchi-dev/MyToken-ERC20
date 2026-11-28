# MyToken — 手写 ERC20 合约（不依赖 OpenZeppelin）

[![CI](https://github.com/dc3357371337-ux/MyToken-ERC20/actions/workflows/test.yml/badge.svg)](https://github.com/dc3357371337-ux/MyToken-ERC20/actions/workflows/test.yml)


一个**从零手写**的 ERC20 代币实现，刻意不使用 OpenZeppelin，目的是对照 [EIP-20](https://eips.ethereum.org/EIPS/eip-20) 规范逐个函数读代码、理解边界条件。

包含完整的 Foundry 工程：单元测试、模糊测试、部署脚本、CI。`forge test` 本地 **11/11 通过**。

## 为什么不用 OpenZeppelin

用库能快速落地，但会跳过“为什么这么写”这一层。这个项目要回答的是：

- `transfer` 为什么要检查零地址？
- `transferFrom` 的 allowance 什么时候扣、什么时候不扣？
- 无限授权（`type(uint256).max`）为什么不能被扣减？
- 自定义 error 比 `require` 字符串省多少 gas？

每个问题都能在测试里找到对应用例。

## 实现范围

| 类别 | 内容 |
|---|---|
| 状态 | `name` / `symbol` / `decimals`（18）/ `totalSupply` / `balanceOf` / `allowance` |
| 方法 | `transfer` / `approve` / `transferFrom` |
| 事件 | `Transfer` / `Approval` |
| 错误 | `InsufficientBalance` / `InsufficientAllowance` / `InvalidAddress`（自定义 error，省 gas） |
| 内部 | `_transfer` / `_mint` |
| **未实现** | `permit`（EIP-2612）、hook、暂停、权控 |
| **特殊行为** | `transferFrom` 对无限授权不做扣减（与主流实现一致） |

## 目录结构

```
.
├── src/MyToken.sol          手写 ERC20 合约
├── test/MyToken.t.sol       11 个测试：正常路径 / 自定义错误 / 事件 / fuzz
├── script/Deploy.s.sol      部署脚本（本地链 / 测试网通用）
├── lib/forge-std/           测试库（已 vendor，无需 submodule）
├── foundry.toml             编译器版本、optimizer、fuzz 参数、RPC 端点
├── .env.example             环境变量模板
└── .github/workflows/       CI：fmt + build + test
```

## 快速开始

需要 [Foundry](https://book.getfoundry.sh/getting-started/installation)。

```bash
# 编译
forge build

# 跑测试
forge test

# 看详细日志 / gas 报告 / 覆盖率
forge test -vvv
forge test --gas-report
forge coverage
```

## 测试覆盖

| 测试 | 验证点 |
|---|---|
| `test_Metadata` | 名称、符号、精度 |
| `test_InitialSupplyGoesToDeployer` | 初始供应量给部署者 |
| `test_TransferMovesBalance` | 转账改变双方余额 |
| `test_TransferEmitsEvent` | 转账发出 `Transfer` 事件 |
| `test_RevertWhen_TransferExceedsBalance` | 余额不足时回滚 |
| `test_RevertWhen_TransferToZeroAddress` | 转给零地址时回滚 |
| `test_ApproveSetsAllowance` | 授权额度写入 |
| `test_TransferFromSpendsAllowance` | 代扣时扣减额度 |
| `test_RevertWhen_TransferFromWithoutAllowance` | 超额代扣时回滚 |
| `test_InfiniteAllowanceIsNotDecremented` | 无限授权不被扣减 |
| `testFuzz_TransferKeepsTotalSupply` | 模糊测试：任意转账后总量不变（256 runs） |

## 本地部署

```bash
# 起本地链
anvil

# 另开一个终端部署
forge script script/Deploy.s.sol --rpc-url local --broadcast
```

`foundry.toml` 里已配置 `local = "http://127.0.0.1:8545"` 与 `sepolia = "${SEPOLIA_RPC_URL}"`。

## 部署到测试网

```bash
cp .env.example .env    # 填写 SEPOLIA_RPC_URL / ETHERSCAN_API_KEY / PRIVATE_KEY
forge script script/Deploy.s.sol --rpc-url sepolia --broadcast --verify
```

## 关于 `Deploy.s.sol` 里的私钥

脚本里硬编码了一个 `ANVIL_KEY`，那是 **anvil 默认的第一个账户私钥**，Foundry 官方文档公开列出，全世界都知道。它只用于本地链，**不要往这个地址打任何真实资产**。部署到测试网时会优先读取 `.env` 里的 `PRIVATE_KEY`。

真正的私钥、RPC、API Key 一律通过 `.env` 注入，`.env` 已在 `.gitignore` 中。

## 许可

MIT
