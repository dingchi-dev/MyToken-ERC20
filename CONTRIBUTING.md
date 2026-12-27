# Contributing · 贡献指南

一个改动尽量回答一个明确的问题。指出预期行为、当前结果和复现命令。欢迎补充边界测试、文档示例与界面改进。

## 合约

- Solidity 版本固定为 0.8.28。尽量把对照实验留在 `test/`，保持教学合约简短。
- 涉及标准行为时链接对应的 EIP。写明哪些属于本合约的取舍。
- 涉及余额或授权时同时考虑失败回滚、事件、随机金额和连续调用。涉及 Gas 时提交相同条件下修改前后的数字与编译参数。
- 提交前运行 `forge fmt --check`、`forge build --sizes`、`forge test -vv`、`forge coverage --exclude-tests --report summary`。

## 前端

进入 `web/`，用 Node 24 执行 `npm ci`、`npm run build`、`npm test`。浏览器测试需要 Chrome，必要时用 `CHROME_BIN` 指定路径。修改 ABI 时同步更新前端的读写与事件处理。涉及交互的 PR 请附本地示例数据下的演示。

## 提交边界

只提交源文件和有意保留的示例。不要提交钱包材料、个人 RPC 配置、`.env`、广播记录、缓存或依赖目录。演示仅使用临时 Anvil。请不要在公开 issue 中附带个人钱包或私人文件信息。

## English

Open a focused change with reproduction steps, expected behavior, and the checks you ran. Keep experiments under `test/`. Run the Foundry checks above for Solidity changes. For the UI, run `npm ci`, `npm run build` and `npm test` inside `web/`. Use disposable local accounts for every example. Keep private information and generated build data out of Git.
