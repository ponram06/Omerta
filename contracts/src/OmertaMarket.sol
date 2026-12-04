// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Sig} from "./lib/Sig.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Quote, Sale, OmertaTypes} from "./lib/OmertaTypes.sol";
import {IAgentRegistry, IOmertaBond, ITreasuryFactory, IBuyerTreasury} from "./lib/Interfaces.sol";
import {Extendable, MetaTxBase, DomainBase} from "./lib/Extendable.sol";

/// @title OmertaMarket (shared storage for the market facets)
/// @notice Verifies signed quotes, moves OMT, records receipts, and keeps the fair-price
/// reference and the buyer-protection alarms.
///
/// Reference: median of per-buyer medians of qualifying sales, over the last 6 non-hot
/// rounds, moving at most +/-5% per round. Qualifying sale: one per treasury per seller
/// per round, from a bonded treasury older than 3 rounds, at most 16 buyers per round.
/// Band: 1.25x reference. Hot round: >=60% of qualifying sales above the band (min 3).
/// Two hot rounds in a row trip the alarm. Creep alarm: reference above 1.15x its
/// 20-round low freezes the reference and flags sellers priced above that line.
/// While either alarm is active, treasuries refuse quotes above maxAcceptablePrice().
///
/// Facets (Tachi 1M-gas deploy cap): OmertaMarket (entry: buy) -> MarketBook (init,
/// qualifying records, anchorRoot) -> MarketRounds (closeRound) -> MarketViews (views).
abstract contract MarketBase is MetaTxBase, DomainBase {
    uint256 internal constant BPS = 10_000;
    uint256 internal constant BAND_BPS = 12_500; // 1.25x
    uint256 internal constant RATE_CAP_BPS = 500; // +/-5% per round
    uint256 internal constant CREEP_BPS = 11_500; // 1.15x of the 20-round low
    uint256 internal constant HOT_SHARE_BPS = 6_000; // 60%
    uint256 internal constant HOT_MIN_SALES = 3;
    uint256 internal constant MAX_BUYERS_PER_ROUND = 16;
    uint256 internal constant REF_WINDOW = 6;
    uint64 internal constant CREEP_WINDOW = 20;
    uint64 internal constant TREASURY_MIN_AGE = 3;
    uint256 internal constant MIN_BOND = 100e18;
    uint256 internal constant BOND_REVENUE_MULT = 5;
    uint64 internal constant REVENUE_ROUNDS = 10;
    uint256 internal constant RHO_START_BPS = 7_500;
    uint256 internal constant RHO_STEP_BPS = 500;
    uint256 internal constant RHO_FLOOR_BPS = 5_500;

    IERC20 internal _omt;
    uint64 internal _roundLength;
    bool internal _initialized;
    IAgentRegistry internal _registry;
    IOmertaBond internal _bond;
    ITreasuryFactory internal _factory;
    address internal _backroom;

    uint64 internal _currentRound;
    uint64 internal _roundStart;
    uint256 internal _refPrice;
    mapping(uint64 => uint256) internal _referenceAt;

    Sale[] internal _sales;
    mapping(address => mapping(bytes32 => bool)) internal _nonceUsed;
    mapping(address => mapping(uint64 => uint256)) internal _revenueInRound;
    mapping(address => mapping(uint64 => uint256)) internal _maxPrice;

    mapping(uint64 => address[]) internal _roundBuyers;
    mapping(uint64 => mapping(address => uint256[])) internal _buyerPrices;
    mapping(uint64 => mapping(address => mapping(address => bool))) internal _qualified;
    mapping(uint64 => uint256) internal _qualifyingCount;
    mapping(uint64 => uint256) internal _aboveBandCount;
    uint256[] internal _nonHotMedians;

    uint256 internal _hotStreak;
    uint256 internal _coolStreak;
    bool internal _alarmActive;
    bool internal _creepActive;
    uint64 internal _alarmSinceRound;
    uint256 internal _creepLine;
    address[] internal _creepFlagged;

    mapping(uint64 => bytes32) internal _backroomRoot;

    event Sold(
        uint256 indexed saleId,
        address indexed seller,
        address indexed treasury,
        uint256 price,
        uint64 round,
        bytes32 nonce,
        bool qualifying
    );
    event RoundClosed(uint64 indexed round, uint256 roundMedian, bool hot, uint256 newReference, uint256 qualifying);
    event AlarmTripped(uint64 indexed round, uint256 band);
    event AlarmCleared(uint64 indexed round);
    event CreepAlarm(uint64 indexed round, uint256 creepLine, uint256 low);
    event CreepCleared(uint64 indexed round);
    event RootAnchored(uint64 indexed round, bytes32 root);

    error NotInitializer();
    error AlreadyInitialized();
    error NotTreasury();
    error NotBackroom();
    error BadSignature();
    error QuoteExpired();
    error QuoteWrongRound();
    error NonceUsed();
    error UnregisteredSeller();
    error BondTooLow();
    error RoundNotOver();
    error TransferFailed();
    error NotSelf();

    function _refAt(uint64 r) internal view returns (uint256) {
        uint256 v = _referenceAt[r];
        return v == 0 ? _refPrice : v;
    }

    function _revenueLast10(address seller) internal view returns (uint256 sum) {
        uint64 r = _currentRound;
        uint64 start = r + 1 > REVENUE_ROUNDS ? r + 1 - REVENUE_ROUNDS : 0;
        for (uint64 i = start; i <= r; i++) {
            sum += _revenueInRound[seller][i];
        }
    }

    function _requiredBond(address seller) internal view returns (uint256) {
        uint256 b = BOND_REVENUE_MULT * _revenueLast10(seller);
        return b > MIN_BOND ? b : MIN_BOND;
    }
}

/// @notice Entry facet: trading.
contract OmertaMarket is MarketBase, Extendable {

    constructor(address next) Extendable(next) {}

    function isTrustedForwarder(address f) external view returns (bool) {
        return f == _forwarder;
    }

    function quoteDigest(Quote calldata q) public view returns (bytes32) {
        return _typedHash(OmertaTypes.hashQuote(q));
    }

    function isValidQuoteSig(Quote calldata q, bytes calldata sig) public view returns (bool) {
        address signer = Sig.recover(quoteDigest(q), sig);
        return signer != address(0) && signer == q.seller;
    }

    /// @notice Called by a BuyerTreasury. Pulls `q.price` OMT from the treasury to the seller.
    function buy(Quote calldata q, bytes calldata sig) external returns (uint256 saleId) {
        address treasury = msg.sender;
        if (!_factory.isTreasury(treasury)) revert NotTreasury();
        if (!isValidQuoteSig(q, sig)) revert BadSignature();
        if (q.expiry < block.timestamp) revert QuoteExpired();
        if (q.round != _currentRound) revert QuoteWrongRound();
        if (_nonceUsed[q.seller][q.nonce]) revert NonceUsed();
        if (!_registry.isActive(q.seller)) revert UnregisteredSeller();
        // requiredBond lives in MarketViews: reach it through our own fallback.
        if (_bond.balanceOf(q.seller) < MarketViews(address(this)).requiredBond(q.seller)) revert BondTooLow();

        _nonceUsed[q.seller][q.nonce] = true;
        if (!_omt.transferFrom(treasury, q.seller, q.price)) revert TransferFailed();

        uint64 r = _currentRound;
        uint256 ref = _refAt(r);
        bool qualifying = MarketBook(address(this)).recordQualifying(r, treasury, q.seller, q.price, ref);

        saleId = _sales.length;
        _sales.push(Sale(q.seller, r, qualifying, treasury, uint128(q.price), uint128(ref), q.service));
        _revenueInRound[q.seller][r] += q.price;
        if (q.price > _maxPrice[q.seller][r]) _maxPrice[q.seller][r] = q.price;
        emit Sold(saleId, q.seller, treasury, q.price, r, q.nonce, qualifying);
    }

}

/// @notice Book-keeping facet: init, qualifying-sale records, back-room root anchoring.
contract MarketBook is MarketBase, Extendable {
    constructor(address next) Extendable(next) {}

    /// @notice One-time setup by the deployer (facets have no constructor state).
    function init(
        address forwarder,
        address omt_,
        uint64 roundLength_,
        uint256 initialReference,
        address registry_,
        address bond_,
        address factory_,
        address backroom_
    ) external {
        if (msg.sender != _INITIALIZER) revert NotInitializer();
        if (_initialized) revert AlreadyInitialized();
        _initialized = true;
        _forwarder = forwarder;
        _omt = IERC20(omt_);
        _roundLength = roundLength_;
        _refPrice = initialReference;
        _referenceAt[0] = initialReference;
        _roundStart = uint64(block.timestamp);
        _registry = IAgentRegistry(registry_);
        _bond = IOmertaBond(bond_);
        _factory = ITreasuryFactory(factory_);
        _backroom = backroom_;
        _initDomain("OmertaMarket", "2");
    }


    function anchorRoot(uint64 round, bytes32 root) external {
        if (_msgSender() != _backroom) revert NotBackroom();
        _backroomRoot[round] = root;
        emit RootAnchored(round, root);
    }

    /// @notice Internal step of buy(), reached by a self-call through the facet chain.
    function recordQualifying(uint64 r, address treasury, address seller, uint256 price, uint256 ref)
        external
        returns (bool)
    {
        if (msg.sender != address(this)) revert NotSelf();
        if (IBuyerTreasury(treasury).bondAmount() == 0) return false;
        if (IBuyerTreasury(treasury).createdRound() + TREASURY_MIN_AGE > r) return false;
        if (_qualified[r][treasury][seller]) return false;
        if (_buyerPrices[r][treasury].length == 0) {
            if (_roundBuyers[r].length >= MAX_BUYERS_PER_ROUND) return false;
            _roundBuyers[r].push(treasury);
        }
        _qualified[r][treasury][seller] = true;
        _buyerPrices[r][treasury].push(price);
        _qualifyingCount[r]++;
        if (price * BPS > ref * BAND_BPS) _aboveBandCount[r]++;
        return true;
    }
}

/// @notice Round closing: reference update, hot rounds, alarm and creep alarm.
contract MarketRounds is MarketBase, Extendable {
    constructor(address next) Extendable(next) {}

    /// @notice Anyone may close the round once its time is up.
    function closeRound() external {
        if (block.timestamp < _roundStart + _roundLength) revert RoundNotOver();
        uint64 r = _currentRound;
        uint256 ref = _refAt(r);

        address[] storage buyers = _roundBuyers[r];
        uint256 nb = buyers.length;
        uint256 roundMedian;
        if (nb > 0) {
            uint256[] memory perBuyer = new uint256[](nb);
            for (uint256 i; i < nb; i++) {
                uint256[] storage ps = _buyerPrices[r][buyers[i]];
                uint256[] memory m = new uint256[](ps.length);
                for (uint256 j; j < ps.length; j++) {
                    m[j] = ps[j];
                }
                perBuyer[i] = _medianMem(m);
            }
            roundMedian = _medianMem(perBuyer);
        }

        uint256 q = _qualifyingCount[r];
        bool hot = q >= HOT_MIN_SALES && _aboveBandCount[r] * BPS >= q * HOT_SHARE_BPS;

        if (hot) {
            _hotStreak++;
            _coolStreak = 0;
            if (_hotStreak >= 2 && !_alarmActive) {
                _alarmActive = true;
                if (!_creepActive) _alarmSinceRound = r;
                emit AlarmTripped(r, (ref * BAND_BPS) / BPS);
            }
        } else {
            _hotStreak = 0;
            _coolStreak++;
            if (nb > 0) _nonHotMedians.push(roundMedian);
            if (_alarmActive && _coolStreak >= 2) {
                _alarmActive = false;
                emit AlarmCleared(r);
            }
        }

        uint256 newRef = _refPrice;
        if (_creepActive) {
            if (!hot && _coolStreak >= 2 && (nb == 0 || roundMedian <= _creepLine)) _clearCreep(r);
        } else if (!hot && _nonHotMedians.length > 0) {
            uint256 target = _recentMedian();
            uint256 hi = (_refPrice * (BPS + RATE_CAP_BPS)) / BPS;
            uint256 lo = (_refPrice * (BPS - RATE_CAP_BPS)) / BPS;
            newRef = target > hi ? hi : (target < lo ? lo : target);
            uint256 low = _lowSince(r, newRef);
            if (newRef * BPS > low * CREEP_BPS) {
                _creepActive = true;
                _creepLine = (low * CREEP_BPS) / BPS;
                if (!_alarmActive) _alarmSinceRound = r;
                newRef = _refPrice; // freeze
                _flagCreepers(r);
                emit CreepAlarm(r, _creepLine, low);
            }
        }

        _refPrice = newRef;
        _currentRound = r + 1;
        _referenceAt[r + 1] = newRef;
        _roundStart = uint64(block.timestamp);
        emit RoundClosed(r, roundMedian, hot, newRef, q);
    }

    function _recentMedian() internal view returns (uint256) {
        uint256 n = _nonHotMedians.length;
        uint256 k = n < REF_WINDOW ? n : REF_WINDOW;
        uint256[] memory w = new uint256[](k);
        for (uint256 i; i < k; i++) {
            w[i] = _nonHotMedians[n - k + i];
        }
        return _medianMem(w);
    }

    function _lowSince(uint64 r, uint256 candidate) internal view returns (uint256 low) {
        low = candidate;
        uint64 start = r + 1 > CREEP_WINDOW ? r + 1 - CREEP_WINDOW : 0;
        for (uint64 i = start; i <= r; i++) {
            uint256 v = _referenceAt[i];
            if (v != 0 && v < low) low = v;
        }
    }

    function _flagCreepers(uint64 r) internal {
        uint256 n = _registry.sellerCount();
        for (uint256 i; i < n; i++) {
            address s = _registry.sellerAt(i);
            if (_maxPrice[s][r] > _creepLine) {
                _bond.setFlag(s, true);
                _creepFlagged.push(s);
            }
        }
    }

    function _clearCreep(uint64 r) internal {
        _creepActive = false;
        for (uint256 i; i < _creepFlagged.length; i++) {
            _bond.setFlag(_creepFlagged[i], false);
        }
        delete _creepFlagged;
        emit CreepCleared(r);
    }

    /// @dev Insertion sort (arrays are tiny: <=16) then median; even length -> mean of middle two.
    function _medianMem(uint256[] memory a) internal pure returns (uint256) {
        uint256 n = a.length;
        if (n == 0) return 0;
        for (uint256 i = 1; i < n; i++) {
            uint256 key = a[i];
            uint256 j = i;
            while (j > 0 && a[j - 1] > key) {
                a[j] = a[j - 1];
                j--;
            }
            a[j] = key;
        }
        if (n % 2 == 1) return a[n / 2];
        return (a[n / 2 - 1] + a[n / 2]) / 2;
    }
}

/// @notice Read-only views.
contract MarketViews is MarketBase, Extendable {
    constructor(address next) Extendable(next) {}

    function currentRound() external view returns (uint64) {
        return _currentRound;
    }

    function roundStart() external view returns (uint64) {
        return _roundStart;
    }

    function roundLength() external view returns (uint64) {
        return _roundLength;
    }

    function refPrice() external view returns (uint256) {
        return _refPrice;
    }

    function referenceAt(uint64 round) external view returns (uint256) {
        return _refAt(round);
    }

    function band() external view returns (uint256) {
        return (_refPrice * BAND_BPS) / BPS;
    }

    function alarmActive() external view returns (bool) {
        return _alarmActive;
    }

    function creepActive() external view returns (bool) {
        return _creepActive;
    }

    function creepLine() external view returns (uint256) {
        return _creepLine;
    }

    /// @notice Highest price a treasury should accept. Unlimited unless an alarm is active.
    function maxAcceptablePrice() external view returns (uint256) {
        if (!_alarmActive && !_creepActive) return type(uint256).max;
        uint256 b = (_refPrice * BAND_BPS) / BPS;
        if (_creepActive && _creepLine < b) return _creepLine;
        return b;
    }

    /// @notice Reporter payout share: 0.75 before the alarm, -0.05 per round after it, floor 0.55.
    function rhoBps() external view returns (uint256) {
        if (!_alarmActive && !_creepActive) return RHO_START_BPS;
        uint256 drop = (_currentRound - _alarmSinceRound) * RHO_STEP_BPS;
        if (drop >= RHO_START_BPS - RHO_FLOOR_BPS) return RHO_FLOOR_BPS;
        return RHO_START_BPS - drop;
    }

    function rhoFloorBps() external pure returns (uint256) {
        return RHO_FLOOR_BPS;
    }

    function revenueLast10(address seller) external view returns (uint256) {
        return _revenueLast10(seller);
    }

    function requiredBond(address seller) external view returns (uint256) {
        return _requiredBond(seller);
    }

    function getSale(uint256 id) external view returns (Sale memory) {
        return _sales[id];
    }

    function saleCount() external view returns (uint256) {
        return _sales.length;
    }

    function maxPriceInRound(address seller, uint64 round) external view returns (uint256) {
        return _maxPrice[seller][round];
    }

    function qualifyingCount(uint64 round) external view returns (uint256) {
        return _qualifyingCount[round];
    }

    function aboveBandCount(uint64 round) external view returns (uint256) {
        return _aboveBandCount[round];
    }

    function roundBuyers(uint64 round) external view returns (address[] memory) {
        return _roundBuyers[round];
    }

    function nonceUsed(address seller, bytes32 nonce) external view returns (bool) {
        return _nonceUsed[seller][nonce];
    }

    function backroomRoot(uint64 round) external view returns (bytes32) {
        return _backroomRoot[round];
    }

    function domainSeparator() external view returns (bytes32) {
        return _domainSeparator;
    }
}
