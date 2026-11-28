// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import { Script, console } from "forge-std/Script.sol";
import { MyToken } from "../src/MyToken.sol";

/// @notice 部署脚本：forge script script/Deploy.s.sol --rpc-url local --broadcast
contract DeployMyToken is Script {
    // anvil 默认的第一个私钥，仅用于本地链；主网/测试网必须用 .env 里的 PRIVATE_KEY
    uint256 internal constant ANVIL_KEY =
        0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80;

    function run() external returns (MyToken token) {
        uint256 pk = vm.envOr("PRIVATE_KEY", ANVIL_KEY);

        vm.startBroadcast(pk);
        token = new MyToken("MyToken", "MTK", 1_000_000);
        vm.stopBroadcast();

        console.log("MyToken deployed at:", address(token));
        console.log("Total supply:", token.totalSupply());
    }
}
