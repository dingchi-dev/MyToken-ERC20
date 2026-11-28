// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title MyToken —— 手写 ERC20，用于教学
/// @notice 刻意不依赖 OpenZeppelin，每个函数都保持最小实现，方便对照 EIP-20 规范阅读
/// @dev 与标准 ERC20 的差异：没有实现 name()/symbol() 的返回值注释、没有 permit、没有 hook
contract MyToken {
    /*//////////////////////////////////////////////////////////////
                                 状态变量
    //////////////////////////////////////////////////////////////*/

    string public name; // 代币全称，例如 "MyToken"
    string public symbol; // 代币简称，例如 "MTK"
    uint8 public constant decimals = 18; // 小数位，业界惯例 18
    uint256 public totalSupply; // 总供应量（已含 10**18 放大）

    /// @dev 每个地址的余额
    mapping(address account => uint256 balance) public balanceOf;

    /// @dev owner 授权给 spender 的额度：allowance[owner][spender]
    mapping(address owner => mapping(address spender => uint256 amount)) public allowance;

    /*//////////////////////////////////////////////////////////////
                                   事件
    //////////////////////////////////////////////////////////////*/

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    /*//////////////////////////////////////////////////////////////
                                 自定义错误
    //////////////////////////////////////////////////////////////*/

    // 用 custom error 比 require 字符串省 gas，且能带参数，链上排查更方便
    error InsufficientBalance(address from, uint256 balance, uint256 needed);
    error InsufficientAllowance(address owner, address spender, uint256 allowed, uint256 needed);
    error InvalidAddress();

    /*//////////////////////////////////////////////////////////////
                                  构造函数
    //////////////////////////////////////////////////////////////*/

    /// @param initialSupply 初始供应量，以「枚」为单位（合约内部自动乘 10**18）
    constructor(string memory name_, string memory symbol_, uint256 initialSupply) {
        name = name_;
        symbol = symbol_;
        _mint(msg.sender, initialSupply * 10 ** decimals);
    }

    /*//////////////////////////////////////////////////////////////
                                外部函数
    //////////////////////////////////////////////////////////////*/

    /// @notice 从自己账户转出 value 个最小单位给 to
    function transfer(address to, uint256 value) external returns (bool) {
        _transfer(msg.sender, to, value);
        return true;
    }

    /// @notice 授权 spender 可以花自己最多 value 个最小单位
    /// @dev 注意：标准允许直接覆盖额度，这里照做；生产项目常需要 increaseAllowance 防抢跑
    function approve(address spender, uint256 value) external returns (bool) {
        if (spender == address(0)) revert InvalidAddress();

        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    /// @notice 以 from 的身份转出（需要事先被授权）
    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        // type(uint256).max 视为无限授权，不扣减
        if (allowed != type(uint256).max) {
            if (allowed < value) revert InsufficientAllowance(from, msg.sender, allowed, value);
            unchecked {
                allowance[from][msg.sender] = allowed - value;
            }
            emit Approval(from, msg.sender, allowed - value);
        }

        _transfer(from, to, value);
        return true;
    }

    /*//////////////////////////////////////////////////////////////
                                内部函数
    //////////////////////////////////////////////////////////////*/

    function _transfer(address from, address to, uint256 value) internal {
        if (to == address(0)) revert InvalidAddress();

        uint256 balance = balanceOf[from];
        if (balance < value) revert InsufficientBalance(from, balance, value);

        // 只有减法能证明不会下溢，才放进 unchecked；加法交给编译器默认溢出检查，
        // 教学项目里宁可多花一点 gas，也不要在安全边界上偷懒
        unchecked {
            balanceOf[from] = balance - value;
        }
        balanceOf[to] += value;

        emit Transfer(from, to, value);
    }

    function _mint(address to, uint256 value) internal {
        if (to == address(0)) revert InvalidAddress();

        totalSupply += value;
        // 这里用 unchecked 是安全的，不是偷懒：
        //   balanceOf[to] 永远不可能超过 totalSupply（所有余额都由 mint 产生），
        //   而上一行对 totalSupply 的加法是受检查的，一旦溢出会先在那里 revert。
        //   省下的这一层检查，是这类合约里最常见的 gas 优化写法。
        unchecked {
            balanceOf[to] += value;
        }

        emit Transfer(address(0), to, value);
    }
}
