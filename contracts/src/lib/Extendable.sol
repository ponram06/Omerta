// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title Extendable
/// @notice Tachi caps every transaction - deployments included - at 1,000,000 gas, and code
/// costs 200 gas per byte to store, so no single contract can exceed ~4 KB on Tachi.
/// Larger contracts are split into facets that share one storage layout (a common base
/// contract). Callers use the ENTRY facet's address; any selector it doesn't implement falls
/// through `fallback` to the next facet via delegatecall (storage, msg.sender and
/// address(this) are preserved). `next` is an immutable, so this also works behind clones.
abstract contract Extendable {
    address private immutable _NEXT;
    address internal immutable _INITIALIZER;

    error UnknownSelector();

    constructor(address next) {
        _NEXT = next;
        _INITIALIZER = msg.sender;
    }

    fallback() external {
        address n = _NEXT;
        if (n == address(0)) revert UnknownSelector();
        assembly {
            calldatacopy(0, 0, calldatasize())
            let ok := delegatecall(gas(), n, 0, calldatasize(), 0, 0)
            returndatacopy(0, 0, returndatasize())
            switch ok
            case 0 { revert(0, returndatasize()) }
            default { return(0, returndatasize()) }
        }
    }
}

/// @notice Minimal ERC-2771 recipient with the forwarder in storage (facets share it).
abstract contract MetaTxBase {
    address internal _forwarder;

    function _msgSender() internal view returns (address sender) {
        if (msg.sender == _forwarder && msg.data.length >= 20) {
            assembly {
                sender := shr(96, calldataload(sub(calldatasize(), 20)))
            }
        } else {
            sender = msg.sender;
        }
    }
}

/// @notice EIP-712 domain separator kept in storage (computed once at init).
abstract contract DomainBase {
    bytes32 internal _domainSeparator;

    function _initDomain(string memory name, string memory version) internal {
        _domainSeparator = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256(bytes(name)),
                keccak256(bytes(version)),
                block.chainid,
                address(this)
            )
        );
    }

    function _typedHash(bytes32 structHash) internal view returns (bytes32 d) {
        bytes32 ds = _domainSeparator;
        assembly {
            let p := mload(0x40)
            mstore(p, hex"1901")
            mstore(add(p, 0x02), ds)
            mstore(add(p, 0x22), structHash)
            d := keccak256(p, 0x42)
        }
    }
}
