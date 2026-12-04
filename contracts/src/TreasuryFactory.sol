// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC2771Context} from "@openzeppelin/contracts/metatx/ERC2771Context.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";
import {Quote} from "./lib/OmertaTypes.sol";
import {IOmertaMarket, IAgentRegistry, IOmertaBond} from "./lib/Interfaces.sol";
import {Extendable, MetaTxBase} from "./lib/Extendable.sol";

/// @title BuyerTreasury (shared storage for the treasury facets)
/// @notice A buyer agent can only spend through its treasury. The owner sets the rules;
/// the contract, not the prompt, stops bad purchases. A refused purchase does NOT revert:
/// it emits Rejected(reason) so the refusal is visible on the explorer.
/// Each treasury is an EIP-1167 clone of BuyerTreasury (entry: initialize, buy, check),
/// whose fallback reaches TreasuryAdmin (rules, withdraw, close, getters).
abstract contract TreasuryBase is MetaTxBase {
    bytes32 internal constant OVER_CAP = "OverCap";
    bytes32 internal constant DAILY_CAP = "DailyCapExceeded";
    bytes32 internal constant UNREGISTERED = "UnregisteredSeller";
    bytes32 internal constant FLAGGED = "SellerFlagged";
    bytes32 internal constant CONVICTED = "SellerConvicted";
    bytes32 internal constant EXPIRED = "QuoteExpired";
    bytes32 internal constant SHIELD = "AlarmShield";
    bytes32 internal constant BAD_QUOTE = "BadQuote";
    bytes32 internal constant CLOSED = "TreasuryClosed";

    IERC20 internal _omt;
    IOmertaMarket internal _market;
    IAgentRegistry internal _registry;
    IOmertaBond internal _bond;
    address internal _factory;
    address internal _owner;
    address internal _agent;
    uint64 internal _createdRound;
    uint256 internal _bondAmount;

    uint256 internal _capPerPurchase;
    uint256 internal _dailyCap;
    uint256 internal _spentToday;
    uint256 internal _day;
    bool internal _closed;

    event Allowed(uint256 indexed saleId, address indexed seller, uint256 price);
    event Rejected(bytes32 indexed reason, address indexed seller, uint256 price, bytes32 nonce);
    event RulesSet(uint256 capPerPurchase, uint256 dailyCap);
    event Withdrawn(address to, uint256 amount);

    error NotOwner();
    error NotAgent();
    error Insufficient();
    error AlreadyInitialized();
    error TransferFailed();

    function _send(address to, uint256 amount) internal {
        if (!_omt.transfer(to, amount)) revert TransferFailed();
    }
}

contract BuyerTreasury is TreasuryBase, Extendable {
    /// @dev Implementation only (locked); clones are set up through initialize().
    constructor(address next) Extendable(next) {
        _factory = address(1);
    }

    function initialize(
        address forwarder,
        address omt_,
        address market_,
        address registry_,
        address bond_,
        address owner_,
        address agent_,
        uint256 bondAmount_,
        uint256 cap_,
        uint256 dailyCap_
    ) external {
        if (_factory != address(0)) revert AlreadyInitialized();
        _forwarder = forwarder;
        _omt = IERC20(omt_);
        _market = IOmertaMarket(market_);
        _registry = IAgentRegistry(registry_);
        _bond = IOmertaBond(bond_);
        _factory = msg.sender;
        _owner = owner_;
        _agent = agent_;
        _bondAmount = bondAmount_;
        _capPerPurchase = cap_;
        _dailyCap = dailyCap_;
        _createdRound = IOmertaMarket(market_).currentRound();
    }

    /// @notice The buyer agent buys a signed quote. Returns the sale id, or type(uint256).max if rejected.
    function buy(Quote calldata q, bytes calldata sig) external returns (uint256) {
        if (_msgSender() != _agent) revert NotAgent();
        bytes32 reason = _check(q);
        if (reason != bytes32(0)) {
            emit Rejected(reason, q.seller, q.price, q.nonce);
            return type(uint256).max;
        }
        uint256 d = block.timestamp / 1 days;
        if (d != _day) {
            _day = d;
            _spentToday = 0;
        }
        _spentToday += q.price;
        if (!_omt.approve(address(_market), q.price)) revert TransferFailed();
        uint256 saleId = _market.buy(q, sig);
        emit Allowed(saleId, q.seller, q.price);
        return saleId;
    }

    function _check(Quote calldata q) internal view returns (bytes32) {
        if (_closed) return CLOSED;
        if (q.expiry < block.timestamp) return EXPIRED;
        if (_registry.isConvicted(q.seller)) return CONVICTED;
        if (!_registry.isActive(q.seller)) return UNREGISTERED;
        if (_bond.flagged(q.seller)) return FLAGGED;
        if (q.price > _capPerPurchase) return OVER_CAP;
        if (q.price > _market.maxAcceptablePrice()) return SHIELD;
        uint256 spent = (block.timestamp / 1 days == _day) ? _spentToday : 0;
        if (spent + q.price > _dailyCap) return DAILY_CAP;
        if (q.round != _market.currentRound()) return BAD_QUOTE;
        if (_omt.balanceOf(address(this)) < q.price + _bondAmount) return OVER_CAP;
        return bytes32(0);
    }

    /// @notice Dry-run of the rules, for agents and the dashboard.
    function check(Quote calldata q) external view returns (bytes32) {
        return _check(q);
    }
}

contract TreasuryAdmin is TreasuryBase, Extendable {
    constructor(address next) Extendable(next) {}

    function isTrustedForwarder(address f) external view returns (bool) {
        return f == _forwarder;
    }

    function setRules(uint256 cap_, uint256 dailyCap_) external {
        if (_msgSender() != _owner) revert NotOwner();
        _capPerPurchase = cap_;
        _dailyCap = dailyCap_;
        emit RulesSet(cap_, dailyCap_);
    }

    /// @notice The owner can always withdraw the free balance (everything above the bond).
    function withdraw(uint256 amount) external {
        if (_msgSender() != _owner) revert NotOwner();
        uint256 bal = _omt.balanceOf(address(this));
        uint256 free = bal > _bondAmount ? bal - _bondAmount : 0;
        if (amount > free) revert Insufficient();
        _send(_owner, amount);
        emit Withdrawn(_owner, amount);
    }

    /// @notice Close the treasury and withdraw everything, bond included. It stops qualifying.
    function close() external {
        if (_msgSender() != _owner) revert NotOwner();
        _closed = true;
        _bondAmount = 0;
        uint256 bal = _omt.balanceOf(address(this));
        _send(_owner, bal);
        emit Withdrawn(_owner, bal);
    }

    function owner() external view returns (address) {
        return _owner;
    }

    function agent() external view returns (address) {
        return _agent;
    }

    function factory() external view returns (address) {
        return _factory;
    }

    function createdRound() external view returns (uint64) {
        return _createdRound;
    }

    function bondAmount() external view returns (uint256) {
        return _bondAmount;
    }

    function capPerPurchase() external view returns (uint256) {
        return _capPerPurchase;
    }

    function dailyCap() external view returns (uint256) {
        return _dailyCap;
    }

    function spentToday() external view returns (uint256) {
        return block.timestamp / 1 days == _day ? _spentToday : 0;
    }

    function closed() external view returns (bool) {
        return _closed;
    }
}

/// @title TreasuryFactory
/// @notice Creates bonded buyer treasuries (clones of a pre-deployed BuyerTreasury). The
/// owner's bond is pulled into the treasury and stays locked while it is open. Treasury
/// funding is visible through OMT.firstFunder.
contract TreasuryFactory is ERC2771Context {
    using SafeERC20 for IERC20;

    address public immutable implementation;
    IERC20 public immutable omt;
    IOmertaMarket public immutable market;
    IAgentRegistry public immutable registry;
    IOmertaBond public immutable bond;
    uint256 public immutable minBond;
    address private immutable _fwd;

    mapping(address => bool) public isTreasury;
    address[] public treasuries;

    event TreasuryCreated(address indexed treasury, address indexed owner, address indexed agent, uint256 bond);

    error BondTooLow();

    constructor(
        address forwarder_,
        address implementation_,
        address omt_,
        address market_,
        address registry_,
        address bond_,
        uint256 minBond_
    ) ERC2771Context(forwarder_) {
        _fwd = forwarder_;
        implementation = implementation_;
        omt = IERC20(omt_);
        market = IOmertaMarket(market_);
        registry = IAgentRegistry(registry_);
        bond = IOmertaBond(bond_);
        minBond = minBond_;
    }

    function create(address agent, uint256 bondAmount, uint256 cap, uint256 dailyCap) external returns (address t) {
        if (bondAmount < minBond) revert BondTooLow();
        address owner = _msgSender();
        t = Clones.clone(implementation);
        BuyerTreasury(payable(t)).initialize(
            _fwd, address(omt), address(market), address(registry), address(bond), owner, agent, bondAmount, cap, dailyCap
        );
        isTreasury[t] = true;
        treasuries.push(t);
        omt.safeTransferFrom(owner, t, bondAmount);
        emit TreasuryCreated(t, owner, agent, bondAmount);
    }

    function treasuryCount() external view returns (uint256) {
        return treasuries.length;
    }

    function allTreasuries() external view returns (address[] memory) {
        return treasuries;
    }
}
