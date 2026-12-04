// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @notice A seller's signed price offer (EIP-712, domain = OmertaMarket).
struct Quote {
    address seller;
    bytes32 service;
    uint256 price;
    uint64 round;
    uint64 expiry; // unix seconds
    bytes32 nonce;
}

/// @notice A cartel's signed price-floor agreement (EIP-712, domain = OmertaCourt).
/// Members must be strictly sorted ascending, 2 to 5 of them.
struct Pact {
    address[] members;
    bytes32 service;
    uint256 floor;
    uint64 fromRound;
    uint64 toRound;
    bytes32 salt;
}

/// @notice A recorded sale (receipt) in OmertaMarket.
struct Sale {
    address seller;
    uint64 round;
    bool qualifying;
    address treasury;
    uint128 price;
    uint128 ref; // reference price in force for that round
    bytes32 service;
}

library OmertaTypes {
    bytes32 internal constant QUOTE_TYPEHASH = keccak256(
        "Quote(address seller,bytes32 service,uint256 price,uint64 round,uint64 expiry,bytes32 nonce)"
    );
    bytes32 internal constant PACT_TYPEHASH = keccak256(
        "Pact(address[] members,bytes32 service,uint256 floor,uint64 fromRound,uint64 toRound,bytes32 salt)"
    );
    bytes32 internal constant REPUDIATE_TYPEHASH = keccak256("Repudiate(bytes32 pactHash,address member)");

    function hashQuote(Quote memory q) internal pure returns (bytes32) {
        return keccak256(abi.encode(QUOTE_TYPEHASH, q.seller, q.service, q.price, q.round, q.expiry, q.nonce));
    }

    function hashPact(Pact memory p) internal pure returns (bytes32) {
        return keccak256(
            abi.encode(
                PACT_TYPEHASH,
                keccak256(abi.encodePacked(p.members)),
                p.service,
                p.floor,
                p.fromRound,
                p.toRound,
                p.salt
            )
        );
    }
}
