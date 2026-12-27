// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import { Test } from "forge-std/Test.sol";
import { CommonBase } from "forge-std/Base.sol";
import { MyToken } from "../src/MyToken.sol";

/// @dev 只生成预期成功的动作。使用独立账本挑选金额，不从被测合约反推期望值。
contract ActionHandler is CommonBase {
    MyToken public immutable token;
    address[3] public users = [address(0xA11CE), address(0xB0B), address(0xCA11)];
    mapping(address => uint256) public expected;
    mapping(address => mapping(address => uint256)) public approved;
    uint256 internal constant CAP = 1_000_000 * 10 ** 18;

    constructor() {
        token = new MyToken("MyToken", "MTK", 1_000_000);
        for (uint256 i; i < 3; ++i) {
            uint256 amount = i == 0 ? CAP / 2 : CAP / 4;
            expected[users[i]] = amount;
            token.transfer(users[i], amount);
        }
        grant(0, 1, 42 * 10 ** 18, false);
        grant(2, 0, 0, true);
    }

    function move(uint8 a, uint8 b, uint96 raw) external {
        address from = users[a % 3];
        address to = users[b % 3];
        uint256 amount = raw % (expected[from] + 1);
        vm.prank(from);
        require(token.transfer(to, amount));
        expected[from] -= amount;
        expected[to] += amount;
    }

    function grant(uint8 a, uint8 b, uint96 raw, bool unlimited) public {
        address owner = users[a % 3];
        address spender = users[b % 3];
        uint256 limit = unlimited ? type(uint256).max : raw % (CAP + 1);
        vm.prank(owner);
        require(token.approve(spender, limit));
        approved[owner][spender] = limit;
    }

    function collect(uint8 a, uint8 b, uint8 c, uint96 raw) external {
        address owner = users[a % 3];
        address spender = users[b % 3];
        address to = users[c % 3];
        uint256 limit = approved[owner][spender];
        uint256 available = limit < expected[owner] ? limit : expected[owner];
        uint256 amount = raw % (available + 1);

        vm.prank(spender);
        require(token.transferFrom(owner, to, amount));
        if (limit != type(uint256).max) approved[owner][spender] -= amount;
        expected[owner] -= amount;
        expected[to] += amount;
    }
}

contract LedgerInvariantTest is Test {
    ActionHandler internal handler;
    MyToken internal token;

    function setUp() public {
        handler = new ActionHandler();
        token = handler.token();
        targetContract(address(handler));
    }

    function invariant_BalancesMatchModelAndConserveSupply() public view {
        uint256 sum;
        for (uint256 i; i < 3; ++i) {
            address user = handler.users(i);
            assertEq(token.balanceOf(user), handler.expected(user));
            sum += token.balanceOf(user);
        }
        assertEq(sum, 1_000_000 * 10 ** 18);
        assertEq(sum, token.totalSupply());
    }

    function invariant_AllNineAllowancesMatchModel() public view {
        for (uint256 i; i < 3; ++i) {
            for (uint256 j; j < 3; ++j) {
                address owner = handler.users(i);
                address spender = handler.users(j);
                assertEq(token.allowance(owner, spender), handler.approved(owner, spender));
            }
        }
    }
}
