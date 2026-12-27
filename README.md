# MyToken · 从转账到授权的 ERC‑20 实验室

[![CI](https://github.com/dingchi-dev/MyToken-ERC20/actions/workflows/test.yml/badge.svg)](https://github.com/dingchi-dev/MyToken-ERC20/actions/workflows/test.yml)
[![Solidity 0.8.28](https://img.shields.io/badge/Solidity-0.8.28-364968)](foundry.toml)
[![MIT](https://img.shields.io/badge/license-MIT-36745e)](LICENSE)
[English](README.en.md) · [合约源码](src/MyToken.sol) · [测试报告](docs/测试设计与不变量.md) · [参与贡献](CONTRIBUTING.md)

你给同学转了 25 枚代币，又允许他替你花 10 枚。**你的余额现在少了多少？** 在浏览器里切换三个账户，亲手转账、授权、代扣和撤销，用余额与事件记录验证答案。

本项目从零实现 [ERC‑20](https://eips.ethereum.org/EIPS/eip-20)。部署时向首个账户发行 100 万枚 MTK，之后总量固定。实验只使用本机临时链，不需要真实资产、个人钱包或私钥。

![MyToken 本地链转账、授权与代扣演示](web/docs/demo.gif)

## 五分钟上手

先安装 [Foundry](https://getfoundry.sh/introduction/installation/) 和 [Node.js](https://nodejs.org/) 24。已有环境可用 `forge --version`、`anvil --version` 和 `node --version` 检查。首次安装依赖及编译器需要联网。

**在 Windows 上**，下载或克隆完整仓库后，双击 [web/start.cmd](web/start.cmd)。首次会在 `web` 目录安装前端依赖。运行期间请保留窗口。

如果你更喜欢**命令行**，请在仓库根目录打开 PowerShell 或其他终端，执行以下命令。

```sh
cd web
npm ci
npm run lab
```

打开终端打印的**完整网址**，包含端口和本次部署的合约地址。也可以从 [本机入口](http://127.0.0.1:5173) 进入，默认端口下会自动跳转。启动器会编译合约、创建临时 Anvil、部署 MTK 并启动页面。默认网页端口 5173，节点端口 18545。初学者直接用“实验账户”即可。

### 第一轮实验

下表中的金额都是整枚 MTK，每一步都等交易确认后再继续。

| 步骤 | 选中账户 | 在页面上操作 | 你应该看到 |
|---|---|---|---|
| 1 | 01 | “转账”给 02，输入 25，点“发送代币” | 01 剩 999,975，02 收到 25 |
| 2 | 01 | “授权”给 02，新额度 10，点“设置授权” | **余额不变**，02 获得 10 的代扣额度 |
| 3 | 02 | 选“代扣”，付款人 01，收款人 03，金额 4，点“执行代扣” | 03 收到 4，剩余额度 6 |
| 4 | 01 | 在“授权”里选 02，点“撤销” | 可用额度归零，已转出的 4 枚不会退回 |

最后三人分别持有 **999,971、25、4** 枚，合计仍是 1,000,000 枚。“链上记录”会展示最近 1,000 个区块里的最新 50 条事件。一次代扣可以同时产生额度变化和转账两条记录，点击查看其交易哈希。

回到终端按 **Ctrl+C** 结束实验。再次启动会创建新账户和新链，旧余额、授权、记录不会保留。请用终端的新网址进入。只想学习 Solidity 或不想装 Node 的读者可以选用[纯命令行路线](docs/命令行实验.md)。

## 它是怎么工作的

```mermaid
flowchart LR
    A["浏览器里切换身份"] --> B["React + TypeScript"]
    B --> C["viem 读取、模拟和发送交易"]
    C --> D["本地 Anvil · 31337"]
    D --> E["MyToken.sol"]
    E --> F["余额、额度和事件"]
    F --> B
    G["Forge 单元测试与随机测试"] --> E
```

| 想解决的问题 | 入口 |
|---|---|
| 为什么传入 1 只转出极小的一部分？ | [01 · ERC‑20 接口和单位](docs/ERC20标准逐条解析.md) |
| 钱包如何知道我还剩多少代币？ | [02 · 编译器展示的存储布局](docs/Solidity存储布局.md) |
| 转账、授权、代扣有什么不同？ | [03 · 有限额度与无限授权](docs/无限授权机制.md) |
| 交易为什么失败？成功时能看到什么？ | [04 · 事件与错误处理](docs/事件与错误处理.md) |
| 自定义错误到底能省多少 Gas？ | [05 · 三种写法的对照实验](docs/Gas优化对照实验.md) |
| 随机操作 8,192 次后，账还能对上吗？ | [06 · 测试设计、覆盖率与不变量](docs/测试设计与不变量.md) |

## 在本机验证

以下命令在仓库根目录执行。在 `web` 目录下请先执行 `cd ..`。

```sh
forge fmt --check
forge build --sizes
forge test -vv
forge coverage --exclude-tests --report summary --report lcov
forge test --match-contract ErrorGasTest -vv
```

本机 Forge 1.9.0 的 5 个测试套件共 **29 项通过**，两条不变量按一组计数。合约和部署脚本在 LCOV 中合计命中 48/48 行、9/9 个分支。源码锚点警告和统计边界见[测试报告](docs/测试设计与不变量.md)。这是一份学习项目，不具备生产审计结论。

在 `web` 中运行 `npm run build` 做类型检查和生产构建，运行 `npm test` 用 Chrome 在另一条隔离的临时链上测试。需先执行 `npm ci`。GitHub Actions 的 [CI](.github/workflows/test.yml) 同时验证两部分，生成 `mytoken-reports`，包含覆盖率和 Gas 报告。

## 常见问题

- **打开后看不到余额**。确认终端中的 `npm run lab` 仍在运行，使用这次打印的完整网址，检查节点端口和合约地址。
- **端口被占用**。PowerShell 中分别执行 `$env:LAB_WEB_PORT=5174`、`$env:LAB_RPC_PORT=18546`，再执行 `npm run lab`。
- **找不到浏览器钱包**。可直接使用页面内的本地账户。外接钱包仅用于同一台本机测试节点的可选练习，不要使用个人资产账户。
- **升级后原部署命令失败**。旧的 `PRIVATE_KEY` 不再生效。本地入口需显式调用 `runLocal()`，其他网络的普通入口要求目标链 ID 和公开签名地址，详见[部署说明](docs/命令行实验.md)。

## 路线图

- [x] 手写合约、边界测试、三账户不变量和 Gas 实验。
- [x] 临时链启动器、中英交互界面、交易记录和浏览器测试。
- [ ] 增加同一笔转账在不同初始余额下的 Gas 对比。
- [ ] 在页面中逐步解释被回滚的状态变化。

欢迎按[贡献指南](CONTRIBUTING.md)提交实验或提出学习问题。代码采用 [MIT 许可](LICENSE)。
