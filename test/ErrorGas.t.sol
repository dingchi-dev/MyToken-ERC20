// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import { Test } from "forge-std/Test.sol";
import { MyToken } from "../src/MyToken.sol";

/// @dev 三个探针使用相同函数签名、相同输入和返回类型。仅失败时构造的错误不同。
interface BalanceProbe {
    function check(uint256 balance, uint256 amount) external view returns (uint256);
}

contract StringProbe is BalanceProbe {
    function check(uint256 balance, uint256 amount) external pure returns (uint256) {
        require(balance >= amount, "Insufficient balance");
        return balance - amount;
    }
}

contract ShortErrorProbe is BalanceProbe {
    error TooLittle();

    function check(uint256 balance, uint256 amount) external pure returns (uint256) {
        if (balance < amount) revert TooLittle();
        return balance - amount;
    }
}

contract DetailedErrorProbe is BalanceProbe {
    function check(uint256 balance, uint256 amount) external view returns (uint256) {
        if (balance < amount) revert MyToken.InsufficientBalance(msg.sender, balance, amount);
        return balance - amount;
    }
}

contract ErrorGasTest is Test {
    function _compare(bool success) private {
        address[3] memory targets = [
            address(new StringProbe()),
            address(new ShortErrorProbe()),
            address(new DetailedErrorProbe())
        ];
        string[3] memory labels = ["require(string)", "custom()", "custom(address,uint256,uint256)"];
        uint256 amount = success ? 3 : 9;
        bytes memory payload = abi.encodeCall(BalanceProbe.check, (7, amount));
        bytes[3] memory failures = [
            abi.encodeWithSignature("Error(string)", "Insufficient balance"),
            abi.encodeWithSelector(ShortErrorProbe.TooLittle.selector),
            abi.encodeWithSelector(MyToken.InsufficientBalance.selector, address(this), 7, amount)
        ];
        for (uint256 i; i < targets.length; ++i) {
            (bool ok, bytes memory data) = targets[i].staticcall(payload);
            // 在下一次外部调用之前读取上一个被测调用帧的开销。
            uint256 spent = vm.lastFrameGas().gasTotalUsed;
            assertEq(ok, success);
            assertEq(data, success ? abi.encode(uint256(4)) : failures[i]);
            emit log_named_uint(labels[i], spent);
            emit log_named_uint("  return bytes", data.length);
            emit log_named_uint("  runtime bytes", targets[i].code.length);
        }
    }

    function test_GasSuccess() public {
        _compare(true);
    }

    function test_GasRevert() public {
        _compare(false);
    }
}
