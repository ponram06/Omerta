// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Context} from "@openzeppelin/contracts/utils/Context.sol";
import {ERC2771Context} from "@openzeppelin/contracts/metatx/ERC2771Context.sol";

/// @title OMT, the Omertà TEST token
/// @notice Test ERC-20 only (Tachi contracts can't hold native BTC). No real value.
/// Records each address's first non-faucet funder, used by the court's refund trace.
contract OMT is ERC20, ERC2771Context, Ownable {
    mapping(address => address) public firstFunder;
    mapping(address => bool) public isFaucet;

    event FaucetSet(address indexed account, bool on);

    constructor(address forwarder) ERC20("Omerta Test Token", "OMT") ERC2771Context(forwarder) Ownable(msg.sender) {
        isFaucet[msg.sender] = true;
    }

    /// @notice Demo-only mint by the deployer.
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    function setFaucet(address account, bool on) external onlyOwner {
        isFaucet[account] = on;
        emit FaucetSet(account, on);
    }

    function _update(address from, address to, uint256 value) internal override {
        super._update(from, to, value);
        if (from != address(0) && to != address(0) && value > 0 && firstFunder[to] == address(0) && !isFaucet[from]) {
            firstFunder[to] = from;
        }
    }

    function _msgSender() internal view override(Context, ERC2771Context) returns (address) {
        return ERC2771Context._msgSender();
    }

    function _msgData() internal view override(Context, ERC2771Context) returns (bytes calldata) {
        return ERC2771Context._msgData();
    }

    function _contextSuffixLength() internal view override(Context, ERC2771Context) returns (uint256) {
        return ERC2771Context._contextSuffixLength();
    }
}
