// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import { Test, stdError } from "forge-std/Test.sol";
import { MyToken } from "../src/MyToken.sol";

contract EdgesTest is Test {
    MyToken internal token;
    address internal owner = address(this);
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    uint256 internal constant INITIAL = 1_000_000;
    uint256 internal constant SUPPLY = INITIAL * 10 ** 18;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    function setUp() public {
        token = new MyToken("MyToken", "MTK", INITIAL);
    }

    function test_ConstructorEmitsMintTransfer() public {
        address predicted = vm.computeCreateAddress(owner, vm.getNonce(owner));
        vm.expectEmit(true, true, false, true, predicted);
        emit Transfer(address(0), owner, SUPPLY);
        new MyToken("MyToken", "MTK", INITIAL);
    }

    function test_RevertWhen_InitialScaleOverflows() public {
        uint256 limit = type(uint256).max / (10 ** 18);
        vm.expectRevert(stdError.arithmeticError);
        new MyToken("TooMany", "MAX", limit + 1);
    }

    function test_RevertWhen_MintToZero() public {
        // 在内存 EVM 中模拟零地址发起构造，独立验证内部 _mint 的前置条件。
        vm.prank(address(0));
        vm.expectRevert(MyToken.InvalidAddress.selector);
        new MyToken("Test", "TEST", 1);
    }

    function test_ZeroTransferFromEmptyAccountEmitsTransfer() public {
        vm.expectEmit(true, true, false, true, address(token));
        emit Transfer(alice, bob, 0);
        vm.prank(alice);
        assertTrue(token.transfer(bob, 0));
        assertEq(token.balanceOf(bob), 0);
    }

    function test_ZeroDelegatedTransferEmitsTransfer() public {
        vm.expectEmit(true, true, false, true, address(token));
        emit Transfer(owner, bob, 0);
        vm.prank(alice);
        assertTrue(token.transferFrom(owner, bob, 0));
        assertEq(token.allowance(owner, alice), 0);
    }

    function test_SelfTransferKeepsBalanceAndEmitsTransfer() public {
        vm.expectEmit(true, true, false, true, address(token));
        emit Transfer(owner, owner, SUPPLY);
        assertTrue(token.transfer(owner, SUPPLY));
        assertEq(token.balanceOf(owner), SUPPLY);
    }

    function test_ApproveOverwritesAndRevokes() public {
        assertTrue(token.approve(alice, 90));
        assertTrue(token.approve(alice, 30));
        assertEq(token.allowance(owner, alice), 30);
        vm.expectEmit(true, true, false, true, address(token));
        emit Approval(owner, alice, 0);
        assertTrue(token.approve(alice, 0));
        assertEq(token.allowance(owner, alice), 0);
    }

    function test_RevertWhen_SpenderIsZero() public {
        vm.expectRevert(MyToken.InvalidAddress.selector);
        token.approve(address(0), 42);
    }

    function test_FailedTransferFromRestoresAllowance() public {
        vm.prank(alice);
        token.approve(owner, 30);
        vm.expectRevert(abi.encodeWithSelector(MyToken.InsufficientBalance.selector, alice, 0, 20));
        token.transferFrom(alice, bob, 20);
        assertEq(token.allowance(alice, owner), 30);
        assertEq(token.balanceOf(bob), 0);
    }

    function test_ExactAllowanceEmitsBothEvents() public {
        token.approve(alice, 30);
        vm.expectEmit(true, true, false, true, address(token));
        emit Approval(owner, alice, 0);
        vm.expectEmit(true, true, false, true, address(token));
        emit Transfer(owner, bob, 30);
        vm.prank(alice);
        assertTrue(token.transferFrom(owner, bob, 30));
        assertEq(token.balanceOf(bob), 30);
        assertEq(token.allowance(owner, alice), 0);
    }

    function testFuzz_PartialAllowance(uint96 rawLimit, uint96 rawSpend) public {
        uint256 limit = bound(rawLimit, 0, SUPPLY);
        uint256 amount = bound(rawSpend, 0, limit);
        token.approve(alice, limit);
        vm.prank(alice);
        assertTrue(token.transferFrom(owner, bob, amount));
        assertEq(token.allowance(owner, alice), limit - amount);
        assertEq(token.balanceOf(owner), SUPPLY - amount);
        assertEq(token.balanceOf(bob), amount);
    }
}
