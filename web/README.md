# MyToken 本地实验室

[English quick start](#english-quick-start) · [合约源码](../src/MyToken.sol) · [回到项目首页](../README.md)

这个页面连接一条只在你电脑上运行的临时 Anvil 链。你可以切换三个账户，亲手转账、给别人额度、代别人付款，再从链上事件核对每一步。页面使用 React、TypeScript 和 viem。练习时不需要安装钱包插件、输入私钥或购买代币。

![用三个账户完成转账、授权、代扣和撤销的实际浏览器操作](docs/demo.gif)

## 1. 启动

先安装 [Foundry](https://getfoundry.sh/introduction/installation/) 和 [Node.js](https://nodejs.org/)。推荐 Node 24，最低 22.12。重新打开终端，确认以下命令都能显示版本号。

```powershell
node --version
npm --version
forge --version
anvil --version
```

**Windows** 用户可直接双击本目录的 `start.cmd`。它在缺少前端依赖时运行 `npm ci`，随后执行 `npm run lab`。请保留命令窗口。看到网址后，在浏览器打开 [127.0.0.1:5173](http://127.0.0.1:5173) 或终端打印的完整链接。

在 macOS、Linux 或 Windows 终端中，从仓库根目录执行下面三行也可以。首次安装和下载 Solidity 0.8.28 编译器需要网络。

```sh
cd web
npm ci
npm run lab
```

启动器会编译本仓库的合约，启动全新的本机 Anvil，在第一个解锁账户上部署 1,000,000 枚 MTK，并把本次合约地址自动传给网页。账户地址每次重启都会变化。页面右上角可切换中英文、修改连接或接入测试钱包。

**结束时** 回到终端按 Ctrl+C。默认实验链只在内存中运行。账户、交易、额度和余额都会随节点结束消失。刷新浏览器不会重置仍在运行的链。下一次启动请用新的完整链接或重新访问上面的根网址。

## 2. 跟着做一次转账和代扣

可以把「授权」想成给另一位同学设置代付额度。设置额度时双方的余额都不动。只有对方实际使用额度，代币才从你指定的付款人流向收款人。

1. 选择 **账户 01**。在「转账」页点收款人上方的「账户 02」，填入 `25`，点「发送代币」。当前余额变成 999,975。账户 02 收到 25。
2. 留在 **账户 01**。切到「授权」，选择被授权人「账户 02」，填入 `10`，点「设置授权」。当前额度变为 10。你也可以只填被授权人来查询额度。再次设置会覆盖旧值。
3. 点击列表中的 **账户 02** 切换身份，再选择「代扣」。付款人选「账户 01」，收款人选「账户 03」。填入 `4`，点「执行代扣」。付款人少 4，收款人多 4，账户 02 自己的 25 枚保持不变。可用额度降为 6。
4. 切回 **账户 01**，在「授权」页选「账户 02」，点击「撤销」。剩余额度变为 0。切到 02，再尝试从 01 代扣 1，页面会显示授权不足。
5. 点开下方「链上记录」中的任意一行，可查看完整地址、交易哈希和事件说明。一次代扣可能在同一区块显示两条记录。相同哈希表示它们来自同一笔交易。

| 操作完成后 | 01 的余额 | 02 的余额 | 03 的余额 | 01 给 02 的额度 |
| --- | ---: | ---: | ---: | ---: |
| 初始 | 1,000,000 | 0 | 0 | 0 |
| 转账 25 | 999,975 | 25 | 0 | 0 |
| 授权 10 | 999,975 | 25 | 0 | 10 |
| 代扣 4 | 999,971 | 25 | 4 | 6 |
| 撤销 | 999,971 | 25 | 4 | 0 |

把三人的余额加起来，总数仍然是 1,000,000。这个例子演示了合约账本里「余额」和「额度」的差别。

### 页面操作对应哪些合约调用？

| 页面元素 | 方法或事件 | 观察重点 |
| --- | --- | --- |
| 账户余额、总量 | `balanceOf`、`totalSupply` | 页面以 MTK 显示，精度为 18 位 |
| 转账 | `transfer(to, value)` | 当前账户给收款人转账 |
| 查询授权 | `allowance(owner, spender)` | 额度有方向，01 给 02 与 02 给 01 分开记录 |
| 设置与撤销 | `approve(spender, value)` | 撤销将额度写为 0 |
| 代扣 | `transferFrom(from, to, value)` | 调用者使用付款人给它的额度 |
| 链上记录 | `Transfer`、`Approval` | 最近 1,000 个区块中的最新 50 条事件，初始铸造也产生 Transfer |

所有金额都用整数最小单位计算。输入 `0.5` 表示半枚 MTK。不要输入千位逗号或自行乘以 10 的 18 次方。页面会拒绝小数位过长、余额不足和超额代扣。合约允许金额为 0 的转账。

## 3. 高级连接与故障排查

- **已有本地链**。在 `web` 下运行 `npm run dev`，打开 Vite 给出的本机链接，输入部署好的 MyToken 地址与端口，通常是 8545。手动模式不会部署合约或关闭你的节点。
- **钱包扩展**。可选的「连接钱包」只在你点击时发起请求。请仅用隔离的测试账户。扩展必须连接同一个本地 Anvil 节点、允许读取 `anvil_metadata`，并有足够的测试 ETH 支付交易费。某些扩展会过滤 Anvil 特有请求，此时页面将拒绝连接，可直接使用实验账户。页面不提供私钥导入、导出或跨链切换。
- **端口被占用**。不要结束不认识的服务。在 PowerShell 中运行下列命令改用两个空闲端口，再打开终端给出的新链接。

```powershell
$env:LAB_WEB_PORT = "5174"
$env:LAB_RPC_PORT = "18546"
npm run lab
```

- **无法连接或提示没有合约**。确认终端仍在运行。重启后不要沿用旧合约地址。使用右上角的设置按钮，或重新从终端打开链接。
- **看到过期余额**。交易成功后页面会更新。外部交易可以用右上角的刷新按钮核对，前台页面也会每 10 秒重新查询。
- **本地使用范围**。RPC 地址固定为 `127.0.0.1`，只允许 1024 至 65535 的端口。页面要求非分叉 Anvil 链和链 ID 31337，发送前会再次校验节点实例。实验节点有解锁账户，请勿转发端口、公开服务或把真实资产转入测试账户。

## 4. 开发与验证

| 命令 | 用途 |
| --- | --- |
| `npm run build` | TypeScript 检查并生成 `dist/` 静态文件 |
| `npm run preview` | 查看构建产物，手动连接已有本机合约 |
| `npm test` | 在独立端口 15173、28545 启动临时服务和无头浏览器，发送本机交易并从链上核对结果 |
| `npm run demo` | 运行相同测试，并用 FFmpeg 重新生成 `docs/demo.gif` |

自动化测试使用已安装的 Chrome 或 Edge。需要指定路径时，在 PowerShell 中将 `$env:CHROME_BIN` 设为浏览器可执行文件的完整路径。测试覆盖真实本地交易、错误输入、双语页面在 7 种宽度下的 3 个操作页、钱包协议测试适配器和错误链拒绝。没有接入真实钱包扩展或公共网络。

## English quick start

Use Foundry and Node 24 (minimum 22.12). From this folder, run `npm ci`, then `npm run lab`. Open the printed URL and choose **EN** in the header. On Windows, double-click `start.cmd` to install missing dependencies and launch the lab.

The launcher deploys MyToken to a fresh, non-forked Anvil chain on your computer. It uses temporary unlocked accounts and never needs your private key. Keep the terminal running. Press Ctrl+C to discard the session.

1. As account 01, transfer 25 MTK to 02.
2. Approve account 02 for 10 MTK. Balances stay the same.
3. Switch to 02. Select **Spend**. Use 01 as owner and 03 as recipient, then spend 4. The remaining allowance is 6.
4. Switch back to 01 and revoke the allowance for 02. Check final balances of 999,971, 25 and 4 MTK in the account list.
5. Open a log entry to inspect its transaction and addresses.

Use `npm run dev` for a separate local deployment and `npm run build` for a production bundle. `npm test` runs a Chrome smoke test on a disposable local chain. Set `CHROME_BIN` if the browser is installed at a custom path. Wallet extensions must expose the same Anvil instance via `anvil_metadata`. The built-in accounts work without extensions.
