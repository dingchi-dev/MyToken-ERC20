// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import { Test } from "forge-std/Test.sol";
import { MyToken } from "../src/MyToken.sol";

/// @notice MyToken 的测试集：覆盖正常路径、边界条件、自定义错误、事件、以及 fuzz 测试
contract MyTokenTest is Test {
    MyToken internal token;

    // makeAddr 是 forge-std 的工具，会生成一个可读地址（内部由字符串哈希得到）并打上标签
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");

    uint256 internal constant INITIAL = 1_000_000; // 100 万枚
    uint256 internal constant ONE = 10 ** 18; // 1 枚的最小单位

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    function setUp() public {
        token = new MyToken("MyToken", "MTK", INITIAL);
    }

    /*//////////////////////////////////////////////////////////////
                              部署与元数据
    //////////////////////////////////////////////////////////////*/

    function test_Metadata() public view {
        assertEq(token.name(), "MyToken");
        assertEq(token.symbol(), "MTK");
        assertEq(token.decimals(), 18);
    }

    function test_InitialSupplyGoesToDeployer() public view {
        // 部署者是测试合约自己（address(this)）
        assertEq(token.totalSupply(), INITIAL * ONE);
        assertEq(token.balanceOf(address(this)), INITIAL * ONE);
        assertEq(token.balanceOf(alice), 0);
    }

    /*//////////////////////////////////////////////////////////////
                                 transfer
    //////////////////////////////////////////////////////////////*/

    function test_TransferMovesBalance() public {
        uint256 amount = 100 * ONE;

        token.transfer(alice, amount);

        assertEq(token.balanceOf(alice), amount);
        assertEq(token.balanceOf(address(this)), INITIAL * ONE - amount);
    }

    function test_TransferEmitsEvent() public {
        uint256 amount = 1 * ONE;

        // 四个布尔值依次控制 topic1、topic2、topic3、data。最后传入期望的事件合约。
        vm.expectEmit(true, true, false, true, address(token));
        emit Transfer(address(this), alice, amount);

        token.transfer(alice, amount);
    }

    function test_RevertWhen_TransferExceedsBalance() public {
        vm.prank(alice); // 下一笔调用以 alice 的身份发出
        vm.expectRevert(
            abi.encodeWithSelector(MyToken.InsufficientBalance.selector, alice, 0, 1 * ONE)
        );
        token.transfer(bob, 1 * ONE);
    }

    function test_RevertWhen_TransferToZeroAddress() public {
        vm.expectRevert(MyToken.InvalidAddress.selector);
        token.transfer(address(0), 1 * ONE);
    }

    /*//////////////////////////////////////////////////////////////
                            approve / transferFrom
    //////////////////////////////////////////////////////////////*/

    function test_ApproveSetsAllowance() public {
        vm.expectEmit(true, true, false, true, address(token));
        emit Approval(address(this), alice, 500 * ONE);

        token.approve(alice, 500 * ONE);

        assertEq(token.allowance(address(this), alice), 500 * ONE);
    }

    function test_TransferFromSpendsAllowance() public {
        token.approve(alice, 500 * ONE);

        vm.prank(alice);
        token.transferFrom(address(this), bob, 300 * ONE);

        assertEq(token.balanceOf(bob), 300 * ONE);
        assertEq(token.allowance(address(this), alice), 200 * ONE);
    }

    function test_RevertWhen_TransferFromWithoutAllowance() public {
        vm.prank(alice);
        vm.expectRevert(
            abi.encodeWithSelector(
                MyToken.InsufficientAllowance.selector, address(this), alice, 0, 1 * ONE
            )
        );
        token.transferFrom(address(this), bob, 1 * ONE);
    }

    function test_InfiniteAllowanceIsNotDecremented() public {
        token.approve(alice, type(uint256).max);

        vm.prank(alice);
        token.transferFrom(address(this), bob, 1 * ONE);

        assertEq(token.allowance(address(this), alice), type(uint256).max);
    }

    /*//////////////////////////////////////////////////////////////
                                 fuzz 测试
    //////////////////////////////////////////////////////////////*/

    /// @dev 默认生成 256 个输入，bound 把输入限制到合法余额范围。
    function testFuzz_TransferKeepsTotalSupply(uint96 rawAmount) public {
        uint256 amount = bound(uint256(rawAmount), 0, INITIAL * ONE);

        token.transfer(alice, amount);

        assertEq(token.balanceOf(alice), amount);
        // 守恒：总量不变，两边加起来等于总供应
        assertEq(token.balanceOf(address(this)) + token.balanceOf(alice), INITIAL * ONE);
    }
}
