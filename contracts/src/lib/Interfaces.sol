// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Quote, Sale} from "./OmertaTypes.sol";

interface IOMT {
    function firstFunder(address a) external view returns (address);
}

interface IAgentRegistry {
    function isActive(address agent) external view returns (bool);
    function isConvicted(address agent) external view returns (bool);
    function markConvicted(address agent, bytes32 ref) external;
    function sellerCount() external view returns (uint256);
    function sellerAt(uint256 i) external view returns (address);
}

interface IOmertaBond {
    function balanceOf(address agent) external view returns (uint256);
    function flagged(address agent) external view returns (bool);
    function slash(address agent) external returns (uint256);
    function setFlag(address agent, bool on) external;
}

interface IOmertaMarket {
    function currentRound() external view returns (uint64);
    function referenceAt(uint64 round) external view returns (uint256);
    function requiredBond(address seller) external view returns (uint256);
    function maxAcceptablePrice() external view returns (uint256);
    function rhoBps() external view returns (uint256);
    function getSale(uint256 id) external view returns (Sale memory);
    function saleCount() external view returns (uint256);
    function maxPriceInRound(address seller, uint64 round) external view returns (uint256);
    function quoteDigest(Quote calldata q) external view returns (bytes32);
    function buy(Quote calldata q, bytes calldata sig) external returns (uint256);
}

interface ITreasuryFactory {
    function isTreasury(address t) external view returns (bool);
}

interface IBuyerTreasury {
    function createdRound() external view returns (uint64);
    function bondAmount() external view returns (uint256);
    function owner() external view returns (address);
}

interface IOmertaCourt {
    function pactDigest(bytes32 structHash) external view returns (bytes32);
    function isSettled(bytes32 pactHash) external view returns (bool);
    function isConvictedIn(bytes32 pactHash, address member) external view returns (bool);
}
