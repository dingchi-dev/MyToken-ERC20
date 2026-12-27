// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import { Test } from "forge-std/Test.sol";
import { DeployMyToken } from "../script/Deploy.s.sol";
import { MyToken } from "../src/MyToken.sol";

/// @dev 单元测试只在 Forge 内存 EVM 运行，不连接 RPC。
contract DeployTest is Test {
    DeployMyToken internal script;
    address internal constant ANVIL_ACCOUNT = 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266;

    function setUp() public {
        script = new DeployMyToken();
    }

    function test_LocalSupplyGoesToAnvilAccount() public {
        vm.chainId(31337);
        MyToken token = script.runLocal();
        assertEq(token.balanceOf(ANVIL_ACCOUNT), 1_000_000 ether);
    }

    function test_LocalModeRejectsOtherNetworks() public {
        vm.chainId(11155111);
        vm.expectRevert(abi.encodeWithSelector(DeployMyToken.UnexpectedChain.selector, 11155111));
        script.runLocal();
    }

    function test_DefaultModeCannotUseLocalChain() public {
        vm.chainId(31337);
        vm.expectRevert(abi.encodeWithSelector(DeployMyToken.UnexpectedChain.selector, 31337));
        script.run();
    }

    function test_RemoteModeRequiresMatchingChainAndExplicitSigner() public {
        // 所有环境变量仅在测试进程内设置。按顺序验证各个关卡，再验证初始余额。
        vm.setEnv("DEPLOY_CHAIN_ID", "11155111");
        vm.chainId(1);
        vm.expectRevert(abi.encodeWithSelector(DeployMyToken.UnexpectedChain.selector, 1));
        script.run();

        vm.chainId(11155111);
        vm.setEnv("DEPLOYER", vm.toString(address(0)));
        vm.expectRevert(DeployMyToken.InvalidDeployer.selector);
        script.run();

        vm.setEnv("DEPLOYER", vm.toString(ANVIL_ACCOUNT));
        vm.expectRevert(DeployMyToken.InvalidDeployer.selector);
        script.run();

        address signer = makeAddr("example");
        vm.setEnv("DEPLOYER", vm.toString(signer));
        MyToken token = script.run();
        assertEq(token.balanceOf(signer), 1_000_000 ether);
        assertEq(token.balanceOf(ANVIL_ACCOUNT), 0);
    }
}
