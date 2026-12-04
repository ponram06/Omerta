// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Quote, Pact, Sale} from "./OmertaTypes.sol";

/// @notice Full call surfaces of the faceted contracts (all facets, reached through the entry
/// address). Used by tests, scripts and other contracts. Events and errors live in the
/// facets' shared base contracts (MarketBase, CourtBase, RegistryBase, TreasuryBase, CartelBase).

interface IMarket {
    // OmertaMarket (entry)
    function isTrustedForwarder(address f) external view returns (bool);
    function quoteDigest(Quote calldata q) external view returns (bytes32);
    function isValidQuoteSig(Quote calldata q, bytes calldata sig) external view returns (bool);
    function buy(Quote calldata q, bytes calldata sig) external returns (uint256);
    // MarketBook
    function init(
        address forwarder,
        address omt,
        uint64 roundLength,
        uint256 initialReference,
        address registry,
        address bond,
        address factory,
        address backroom
    ) external;
    function anchorRoot(uint64 round, bytes32 root) external;
    // MarketRounds
    function closeRound() external;
    // MarketViews
    function currentRound() external view returns (uint64);
    function roundStart() external view returns (uint64);
    function roundLength() external view returns (uint64);
    function refPrice() external view returns (uint256);
    function referenceAt(uint64 round) external view returns (uint256);
    function band() external view returns (uint256);
    function alarmActive() external view returns (bool);
    function creepActive() external view returns (bool);
    function creepLine() external view returns (uint256);
    function maxAcceptablePrice() external view returns (uint256);
    function rhoBps() external view returns (uint256);
    function rhoFloorBps() external pure returns (uint256);
    function revenueLast10(address seller) external view returns (uint256);
    function requiredBond(address seller) external view returns (uint256);
    function getSale(uint256 id) external view returns (Sale memory);
    function saleCount() external view returns (uint256);
    function maxPriceInRound(address seller, uint64 round) external view returns (uint256);
    function qualifyingCount(uint64 round) external view returns (uint256);
    function aboveBandCount(uint64 round) external view returns (uint256);
    function roundBuyers(uint64 round) external view returns (address[] memory);
    function nonceUsed(address seller, bytes32 nonce) external view returns (bool);
    function backroomRoot(uint64 round) external view returns (bytes32);
    function domainSeparator() external view returns (bytes32);
}

interface ICourt {
    // OmertaCourt (entry)
    function reveal(
        Pact calldata p,
        bytes[] calldata sigs,
        uint256[][] calldata receiptIds,
        address payout,
        bytes32 salt
    ) external returns (bool);
    // CourtAdmin
    function init(address omt, address market, address bond, address registry, address factory) external;
    function claimPayout(address to) external;
    function sweepExpired(address to) external;
    function repudiateDigest(bytes32 pactHash, address member) external view returns (bytes32);
    function repudiate(bytes32 pactHash, address member, bytes calldata sig) external;
    function flagTreasury(bytes32 pactHash, address treasury, address[] calldata path) external;
    function tracesToConvicted(bytes32 pactHash, address treasury) external view returns (bool);
    // CourtRefunds
    function claimRefund(bytes32 pactHash, address treasury, uint256[] calldata receiptIds) external returns (uint256);
    function withdrawRefund(bytes32 pactHash, address treasury) external returns (uint256);
    // CourtViews
    function pactDigest(bytes32 structHash) external view returns (bytes32);
    function pactHashOf(Pact calldata p) external view returns (bytes32);
    function commitmentOf(bytes32 pactHash, address payout, bytes32 salt) external pure returns (bytes32);
    function commit(bytes32 c) external;
    function omt() external view returns (address);
    function market() external view returns (address);
    function commitments(bytes32 c) external view returns (uint64 blockNumber, address committer);
    function cases(bytes32 h)
        external
        view
        returns (
            bool settled,
            uint64 fromRound,
            uint64 toRound,
            uint64 settledBlock,
            uint256 totalSlashed,
            uint256 payout,
            uint256 pool,
            uint256 totalClaimed,
            uint256 floor
        );
    function isConvictedIn(bytes32 h, address m) external view returns (bool);
    function repudiated(bytes32 h, address m) external view returns (bool);
    function payouts(address a) external view returns (uint256 amount, uint64 deadline);
    function claims(bytes32 h, address t) external view returns (uint256);
    function treasuryFlagged(bytes32 h, address t) external view returns (bool);
    function refundWithdrawn(bytes32 h, address t) external view returns (bool);
    function receiptClaimed(uint256 id) external view returns (bool);
    function reserve() external view returns (uint256);
    function isSettled(bytes32 h) external view returns (bool);
    function convictedAmong(bytes32 h, address[] calldata candidates) external view returns (uint256);
    function repudiationValid(bytes32 h, address member, uint256 floor, uint64 fromRound, uint64 toRound)
        external
        view
        returns (bool);
    function domainSeparator() external view returns (bytes32);
    function relayerTip() external pure returns (uint256);
    function confessionFee() external pure returns (uint256);
    function challengeBlocks() external pure returns (uint64);
}

interface IRegistry {
    function init(address forwarder, address court, address bond, address market) external;
    function isTrustedForwarder(address f) external view returns (bool);
    function register(bytes32 capability, string calldata endpoint) external returns (uint256);
    function giveFeedback(address agent, int8 score, bytes32 ref) external;
    function markConvicted(address agent, bytes32 ref) external;
    function court() external view returns (address);
    function agents(address a)
        external
        view
        returns (
            uint256 id,
            bytes32 capability,
            string memory endpoint,
            uint8 status,
            int128 score,
            uint64 feedbackCount
        );
    function findByCapability(bytes32 capability) external view returns (address[] memory);
    function isActive(address agent) external view returns (bool);
    function isConvicted(address agent) external view returns (bool);
    function status(address agent) external view returns (uint8);
    function sellerCount() external view returns (uint256);
    function sellerAt(uint256 i) external view returns (address);
    function sellers() external view returns (address[] memory);
}

interface ITreasury {
    function initialize(
        address forwarder,
        address omt,
        address market,
        address registry,
        address bond,
        address owner,
        address agent,
        uint256 bondAmount,
        uint256 cap,
        uint256 dailyCap
    ) external;
    function buy(Quote calldata q, bytes calldata sig) external returns (uint256);
    function check(Quote calldata q) external view returns (bytes32);
    function isTrustedForwarder(address f) external view returns (bool);
    function setRules(uint256 cap, uint256 dailyCap) external;
    function withdraw(uint256 amount) external;
    function close() external;
    function owner() external view returns (address);
    function agent() external view returns (address);
    function factory() external view returns (address);
    function createdRound() external view returns (uint64);
    function bondAmount() external view returns (uint256);
    function capPerPurchase() external view returns (uint256);
    function dailyCap() external view returns (uint256);
    function spentToday() external view returns (uint256);
    function closed() external view returns (bool);
}

/// @notice RED-TEAM HARNESS surface (CartelPact family).
interface ICartel {
    function init(address forwarder, address omt, address court, address market, uint256 deposit, bool retaliating)
        external;
    function isTrustedForwarder(address f) external view returns (bool);
    function pactHashOf(Pact calldata p) external view returns (bytes32);
    function join(Pact calldata p, bytes calldata sig) external;
    function membersOf(bytes32 pactHash) external view returns (address[] memory);
    function infoOf(bytes32 pactHash) external view returns (uint256 floor, uint64 fromRound, uint64 toRound, bool released);
    function enforce(bytes32 pactHash, Quote calldata q, bytes calldata qsig) external;
    function release(bytes32 pactHash) external;
    function burnIfConvicted(bytes32 pactHash) external;
    function deposits(bytes32 pactHash, address m) external view returns (uint256);
    function retaliating() external view returns (bool);
    function depositAmount() external view returns (uint256);
}
