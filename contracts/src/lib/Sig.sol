// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @notice Compact ECDSA recovery (65-byte r,s,v; low-s enforced). Returns address(0) on any
/// malformed signature. Smaller than OpenZeppelin's ECDSA, which matters under Tachi's
/// ~4 KB-per-contract deploy limit.
library Sig {
    uint256 private constant HALF_N = 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0;

    function recover(bytes32 digest, bytes calldata sig) internal pure returns (address) {
        if (sig.length != 65) return address(0);
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := calldataload(sig.offset)
            s := calldataload(add(sig.offset, 32))
            v := byte(0, calldataload(add(sig.offset, 64)))
        }
        if (uint256(s) > HALF_N) return address(0);
        return ecrecover(digest, v, r, s);
    }
}
