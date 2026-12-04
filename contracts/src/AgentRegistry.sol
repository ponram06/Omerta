// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IOmertaBond, IOmertaMarket} from "./lib/Interfaces.sol";
import {Extendable, MetaTxBase} from "./lib/Extendable.sol";

/// @title AgentRegistry (ERC-8004-shaped; shared storage for the registry facets)
/// @notice Identity + discovery + reputation. Sellers register a capability and an
/// endpoint; buyers discover by capability; anyone leaves feedback; the court writes
/// negative feedback and delists convicted agents.
/// Facets (Tachi 1M-gas deploy cap): AgentRegistry (entry: init, writes) -> RegistryViews.
abstract contract RegistryBase is MetaTxBase {
    enum Status {
        None,
        Active,
        Convicted
    }

    struct Agent {
        uint256 id;
        bytes32 capability;
        string endpoint;
        Status status; // status, score and feedbackCount share one slot
        int128 score;
        uint64 feedbackCount;
    }

    bool internal _initialized;
    address internal _court;
    IOmertaBond internal _bond;
    IOmertaMarket internal _market;

    mapping(address => Agent) internal _agents;
    address[] internal _sellers;

    event Registered(address indexed agent, uint256 id, bytes32 capability, string endpoint);
    event Feedback(address indexed agent, address indexed from, int8 score, bytes32 ref);
    event Delisted(address indexed agent, bytes32 ref);

    error AlreadyRegistered();
    error BondTooLow();
    error NotCourt();
    error NotInitializer();
    error AlreadyInitialized();
    error UnknownAgent();
}

contract AgentRegistry is RegistryBase, Extendable {
    constructor(address next) Extendable(next) {}

    function init(address forwarder, address court_, address bond_, address market_) external {
        if (msg.sender != _INITIALIZER) revert NotInitializer();
        if (_initialized) revert AlreadyInitialized();
        _initialized = true;
        _forwarder = forwarder;
        _court = court_;
        _bond = IOmertaBond(bond_);
        _market = IOmertaMarket(market_);
    }

    function isTrustedForwarder(address f) external view returns (bool) {
        return f == _forwarder;
    }

    function register(bytes32 capability, string calldata endpoint) external returns (uint256 id) {
        address agent = _msgSender();
        if (_agents[agent].status != Status.None) revert AlreadyRegistered();
        if (_bond.balanceOf(agent) < _market.requiredBond(agent)) revert BondTooLow();
        _sellers.push(agent);
        id = _sellers.length;
        _agents[agent] = Agent(id, capability, endpoint, Status.Active, 0, 0);
        emit Registered(agent, id, capability, endpoint);
    }

    function giveFeedback(address agent, int8 score, bytes32 ref) external {
        if (_agents[agent].status == Status.None) revert UnknownAgent();
        _feedback(agent, _msgSender(), score, ref);
    }

    function markConvicted(address agent, bytes32 ref) external {
        if (msg.sender != _court) revert NotCourt();
        _agents[agent].status = Status.Convicted;
        _feedback(agent, msg.sender, -100, ref);
        emit Delisted(agent, ref);
    }

    function _feedback(address agent, address from, int8 score, bytes32 ref) internal {
        Agent storage a = _agents[agent];
        a.score += int128(score);
        a.feedbackCount++;
        emit Feedback(agent, from, score, ref);
    }
}

contract RegistryViews is RegistryBase, Extendable {
    constructor(address next) Extendable(next) {}

    function court() external view returns (address) {
        return _court;
    }

    function agents(address a)
        external
        view
        returns (
            uint256 id,
            bytes32 capability,
            string memory endpoint,
            Status status_,
            int128 score,
            uint64 feedbackCount
        )
    {
        Agent storage x = _agents[a];
        return (x.id, x.capability, x.endpoint, x.status, x.score, x.feedbackCount);
    }

    function findByCapability(bytes32 capability) external view returns (address[] memory out) {
        uint256 n;
        for (uint256 i; i < _sellers.length; i++) {
            Agent storage a = _agents[_sellers[i]];
            if (a.status == Status.Active && a.capability == capability) n++;
        }
        out = new address[](n);
        n = 0;
        for (uint256 i; i < _sellers.length; i++) {
            Agent storage a = _agents[_sellers[i]];
            if (a.status == Status.Active && a.capability == capability) out[n++] = _sellers[i];
        }
    }

    function isActive(address agent) external view returns (bool) {
        return _agents[agent].status == Status.Active;
    }

    function isConvicted(address agent) external view returns (bool) {
        return _agents[agent].status == Status.Convicted;
    }

    function status(address agent) external view returns (Status) {
        return _agents[agent].status;
    }

    function sellerCount() external view returns (uint256) {
        return _sellers.length;
    }

    function sellerAt(uint256 i) external view returns (address) {
        return _sellers[i];
    }

    function sellers() external view returns (address[] memory) {
        return _sellers;
    }
}
