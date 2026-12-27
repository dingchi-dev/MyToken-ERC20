# MyToken · a local ERC‑20 lab

[简体中文](README.md) · [Contract](src/MyToken.sol) · [Tests](test/) · [Contributing](CONTRIBUTING.md)

Move a token between three local accounts and watch balances, allowances and events change. The Solidity implementation is written from scratch. It mints a fixed 1,000,000 MTK to the deployer and uses 18 decimals. There is no external mint function or administrator. A personal wallet is optional.

![Anvil experiment with three local accounts](web/docs/demo.gif)

## Start the lab

Install [Foundry](https://getfoundry.sh/introduction/installation/) and [Node.js](https://nodejs.org/) 24. The first installation needs internet access for npm packages and Solidity 0.8.28. On Windows, double-click [web/start.cmd](web/start.cmd) for automatic setup. Alternatively, run these commands in the project root.

```sh
cd web
npm ci
npm run lab
```

Follow the **full URL printed in the terminal**. The launcher compiles the contract, creates a fresh local Anvil chain on port 18545, deploys MTK and starts the UI on 5173. Choose English in the interface. Use the built-in accounts. Stop with Ctrl+C. Each launch creates new temporary accounts and state. Never send real funds to these addresses.

1. As account 01, send 25 MTK to 02.
2. Approve 02 to spend 10 MTK. No tokens move at this point.
3. Switch to 02 and spend 4 MTK from owner 01 to recipient 03. Six units of allowance remain.
4. Switch back to 01 and revoke 02’s allowance. Check balances of 999,971, 25 and 4 MTK, and a remaining allowance of zero.

The event list shows up to 50 recent events within 1,000 blocks. A single delegated transfer can produce an Approval and a Transfer. Use `LAB_WEB_PORT` or `LAB_RPC_PORT` to select free local ports before launching if needed.

## Run the checks

Start in the repository root.

```sh
forge fmt --check
forge build --sizes
forge test -vv
forge coverage --exclude-tests --report summary --report lcov
forge test --match-contract ErrorGasTest -vv
cd web
npm ci
npm run build
npm test
```

Browser tests need Chrome. Set `CHROME_BIN` if automatic discovery fails. Foundry 1.9.0 reports 29 passing checks across five suites, counting both ledger invariants together. A separate deployment preflight verifies that a missing sender fails in offline simulation. CI uploads LCOV and gas data as `mytoken-reports`.

The [gas comparison](docs/Gas优化对照实验.md) measures three implementations of one check. Reverting used 348 gas with a short string, 288 with a selector-only error, and 347 with the three-argument error. All succeeded at 383 gas. This benchmark measures a single execution frame. Network fees depend on additional factors. See the [test report](docs/测试设计与不变量.md) for measured coverage and source-mapping limitations.

## Scope

The web lab uses temporary Anvil accounts. The separate [PowerShell walkthrough](docs/命令行实验.md) uses a standard local Anvil instance on 8545 and an explicit `runLocal()` entry point. The general `run()` entry point checks `DEPLOY_CHAIN_ID` and a public `DEPLOYER` address. It requires the matching signer to broadcast. The deployment script never reads a private key.

The project is an educational implementation of [EIP‑20](https://eips.ethereum.org/EIPS/eip-20). It has not been audited or tested for deployment with real assets. Future work includes comparisons of state-dependent gas costs and UI explanations of failed transactions. [MIT license](LICENSE).
