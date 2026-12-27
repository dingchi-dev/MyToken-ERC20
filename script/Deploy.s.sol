// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import { Script, console } from "forge-std/Script.sol";
import { MyToken } from "../src/MyToken.sol";

/// @notice 本地链显式调用 runLocal()。其他网络使用 run()，签名由 Forge 钱包完成。
contract DeployMyToken is Script {
    uint256 internal constant LOCAL_CHAIN = 31337;
    // Anvil 默认的首个公开测试地址。脚本不接触私钥。
    address internal constant ANVIL_ACCOUNT = 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266;

    error UnexpectedChain(uint256 actual);
    error InvalidDeployer();

    function runLocal() external returns (MyToken) {
        if (block.chainid != LOCAL_CHAIN) revert UnexpectedChain(block.chainid);
        return _deploy(ANVIL_ACCOUNT);
    }

    function run() external returns (MyToken) {
        if (block.chainid == LOCAL_CHAIN || block.chainid != vm.envUint("DEPLOY_CHAIN_ID")) {
            revert UnexpectedChain(block.chainid);
        }
        address deployer = vm.envAddress("DEPLOYER");
        if (deployer == address(0) || deployer == ANVIL_ACCOUNT) revert InvalidDeployer();
        return _deploy(deployer);
    }

    function _deploy(address deployer) private returns (MyToken token) {
        vm.startBroadcast(deployer);
        token = new MyToken("MyToken", "MTK", 1_000_000);
        vm.stopBroadcast();

        console.log("MyToken deployed at:", address(token));
        console.log("Deployer:", deployer);
        console.log("Total supply (base units):", token.totalSupply());
    }
}
