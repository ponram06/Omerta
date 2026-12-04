// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Pact, Sale, OmertaTypes} from "./lib/OmertaTypes.sol";
import {Sig} from "./lib/Sig.sol";
import {Extendable, DomainBase} from "./lib/Extendable.sol";
import {
    IOMT, IOmertaMarket, IOmertaBond, IAgentRegistry, ITreasuryFactory, IBuyerTreasury
} from "./lib/Interfaces.sol";

/// @title OmertaCourt: anonymous leniency for agent cartels (shared storage for the court facets)
/// @notice Anyone holding a cartel's signed Pact can turn it in:
///   1. commit(c) with c = keccak256(abi.encode(pactHash, payout, salt)), from any address
///      (usually a relayer for a fresh, unfunded key). Reveals nothing.
///   2. reveal(...) 1-20 blocks later, sent to 2+ relayers. The FIRST valid reveal for a pact
///      settles it. The sender is irrelevant: the payout is bound to the commitment.
/// The court checks every signature, the harm test (floor >= 1.05x the reference at
/// fromRound) and corroboration (>= 2 qualifying receipts at or above the floor per member).
/// Every corroborated member - the confessor included - is convicted identically.
/// rho x slashed is credited to the commitment's payout address (pull within 30 days);
/// the rest refunds overcharged buyers after a 30-block challenge window.
/// The court never stores or emits who confessed.
///
/// Facets (Tachi 1M-gas deploy cap): OmertaCourt (entry: reveal checks) -> CourtJudge
/// (corroboration, settlement) -> CourtAdmin (init, payouts, repudiation, flags) ->
/// CourtRefunds (refunds) -> CourtViews (commit, views).
abstract contract CourtBase is DomainBase {
    uint256 internal constant BPS = 10_000;
    uint256 internal constant HARM_BPS = 10_500; // 1.05x
    uint64 internal constant COMMIT_MIN_AGE = 1;
    uint64 internal constant COMMIT_MAX_AGE = 20;
    uint256 internal constant MIN_MEMBERS = 2;
    uint256 internal constant MAX_MEMBERS = 5;
    uint256 internal constant MIN_RECEIPTS = 2;
    uint256 internal constant MAX_RECEIPTS_PER_MEMBER = 4; // 2 are needed; 4 keeps a 5-member reveal under 1M gas
    uint64 internal constant MAX_PACT_ROUNDS = 50;
    uint64 internal constant CHALLENGE_BLOCKS = 30;
    uint64 internal constant PAYOUT_WINDOW = 30 days;
    uint256 internal constant TRACE_HOPS = 3;
    uint256 internal constant CONFESSION_FEE = 1e18; // kept if nobody is convicted
    uint256 internal constant RELAYER_TIP = 1e18; // paid from the payout to the submitting relayer

    bytes32 internal constant NO_HARM = "NoHarm";
    bytes32 internal constant NO_CORROBORATION = "NoCorroboration";
    bytes32 internal constant WASH_TRACE = "WashTrace";
    bytes32 internal constant TOO_NEW = "TreasuryTooNew";

    struct Commitment {
        uint64 blockNumber;
        address committer;
    }

    struct Case {
        bool settled;
        uint64 fromRound;
        uint64 toRound;
        uint64 settledBlock;
        uint256 totalSlashed;
        uint256 payout;
        uint256 pool;
        uint256 totalClaimed;
        uint256 floor;
    }

    struct Payout {
        uint256 amount;
        uint64 deadline;
    }

    struct Verdict {
        bytes32 pactHash;
        address committer;
        address payout;
        address relayer;
    }

    bool internal _initialized;
    IERC20 internal _omt;
    IOmertaMarket internal _market;
    IOmertaBond internal _bond;
    IAgentRegistry internal _registry;
    ITreasuryFactory internal _factory;

    mapping(bytes32 => Commitment) internal _commitments;
    mapping(bytes32 => Case) internal _cases;
    mapping(bytes32 => mapping(address => bool)) internal _isConvictedIn;
    mapping(bytes32 => mapping(address => bool)) internal _repudiated;
    mapping(address => Payout) internal _payouts;
    mapping(bytes32 => mapping(address => uint256)) internal _claims;
    mapping(bytes32 => mapping(address => bool)) internal _treasuryFlagged;
    mapping(bytes32 => mapping(address => bool)) internal _refundWithdrawn;
    mapping(uint256 => bool) internal _receiptClaimed;
    uint256 internal _reserve;

    event Committed(bytes32 indexed commitment, uint64 blockNumber);
    event Repudiated(bytes32 indexed pactHash, address indexed member);
    event RevealRejected(bytes32 indexed pactHash, bytes32 reason);
    event Convicted(bytes32 indexed pactHash, address indexed member, uint256 slashed);
    event PactConvicted(bytes32 indexed pactHash, uint256 members, uint256 totalSlashed, uint256 refundPool);
    event PayoutCredited(address indexed payout, uint256 amount, uint64 deadline);
    event PayoutPaid(address indexed payout, uint256 amount);
    event RefundClaimed(bytes32 indexed pactHash, address indexed treasury, uint256 overcharge);
    event RefundExcluded(bytes32 indexed pactHash, address indexed treasury, bytes32 reason);
    event Refunded(bytes32 indexed pactHash, address indexed treasury, uint256 amount);
    event TreasuryFlagged(bytes32 indexed pactHash, address indexed treasury);

    error NotInitializer();
    error AlreadyInitialized();
    error NotSelf();
    error TransferFailed();
    error NoCommit();
    error RevealWindow();
    error AlreadyCommitted();
    error AlreadySettled();
    error BadMemberList();
    error BadSignature();
    error BadPact();
    error NotSettled();
    error ChallengeOpen();
    error ChallengeClosed();
    error NotTreasury();
    error BadPath();
    error NothingToPay();
    error PayoutExpired();
    error NotExpired();
    error AlreadyWithdrawn();

    function _send(address to, uint256 amount) internal {
        if (!_omt.transfer(to, amount)) revert TransferFailed();
    }

    function _repudiateDigest(bytes32 pactHash, address member) internal view returns (bytes32) {
        return _typedHash(keccak256(abi.encode(OmertaTypes.REPUDIATE_TYPEHASH, pactHash, member)));
    }
}

/// @notice Entry facet: reveals (signature, window and harm checks).
contract OmertaCourt is CourtBase, Extendable {
    constructor(address next) Extendable(next) {}

    /// @notice Reveal the evidence. Returns true if the pact was convicted.
    function reveal(
        Pact calldata p,
        bytes[] calldata sigs,
        uint256[][] calldata receiptIds,
        address payout,
        bytes32 salt
    ) external returns (bool) {
        bytes32 pactHash = _typedHash(OmertaTypes.hashPact(p));
        address committer = _consumeCommit(keccak256(abi.encode(pactHash, payout, salt)));
        if (_cases[pactHash].settled) revert AlreadySettled();
        _checkStructure(p, sigs, receiptIds, pactHash);

        // Harm test: only a floor at least 5% above the fair price counts.
        if (p.floor * BPS < _market.referenceAt(p.fromRound) * HARM_BPS) {
            _reserve += CONFESSION_FEE;
            emit RevealRejected(pactHash, NO_HARM);
            return false;
        }

        return CourtJudge(address(this)).judge(p, receiptIds, Verdict(pactHash, committer, payout, msg.sender));
    }

    function _consumeCommit(bytes32 c) internal returns (address committer) {
        Commitment memory cm = _commitments[c];
        if (cm.blockNumber == 0) revert NoCommit();
        uint256 age = block.number - cm.blockNumber;
        if (age < COMMIT_MIN_AGE || age > COMMIT_MAX_AGE) revert RevealWindow();
        delete _commitments[c];
        return cm.committer;
    }

    function _checkStructure(Pact calldata p, bytes[] calldata sigs, uint256[][] calldata receiptIds, bytes32 pactHash)
        internal
        pure
    {
        uint256 n = p.members.length;
        if (n < MIN_MEMBERS || n > MAX_MEMBERS || sigs.length != n || receiptIds.length != n) revert BadMemberList();
        for (uint256 i = 1; i < n; i++) {
            if (p.members[i] <= p.members[i - 1]) revert BadMemberList();
        }
        if (p.toRound < p.fromRound || p.toRound - p.fromRound > MAX_PACT_ROUNDS) revert BadPact();
        for (uint256 i; i < n; i++) {
            address signer = Sig.recover(pactHash, sigs[i]);
            if (signer == address(0) || signer != p.members[i]) revert BadSignature();
        }
    }

}

/// @notice Corroboration and settlement (the second half of reveal).
contract CourtJudge is CourtBase, Extendable {
    constructor(address next) Extendable(next) {}

    /// @notice Second half of reveal() (corroboration and settlement), reached by a self-call
    /// through the facet chain.
    /// `v.relayer` is the reveal's submitter, who receives the gas tip.
    function judge(Pact calldata p, uint256[][] calldata receiptIds, Verdict calldata v) external returns (bool) {
        if (msg.sender != address(this)) revert NotSelf();
        bytes32 pactHash = v.pactHash;
        (address[] memory guilty, uint256 k) = _findGuilty(p, receiptIds);
        if (k < 2) {
            _reserve += CONFESSION_FEE;
            emit RevealRejected(pactHash, NO_CORROBORATION);
            return false;
        }
        Case storage cs = _cases[pactHash];
        cs.settled = true;
        cs.fromRound = p.fromRound;
        cs.toRound = p.toRound;
        cs.floor = p.floor;
        cs.settledBlock = uint64(block.number);

        uint256 total;
        for (uint256 i; i < k; i++) {
            address m = guilty[i];
            uint256 slashed = _bond.slash(m);
            _registry.markConvicted(m, pactHash);
            _isConvictedIn[pactHash][m] = true;
            total += slashed;
            emit Convicted(pactHash, m, slashed);
        }

        uint256 share = (total * _market.rhoBps()) / BPS;
        uint256 tip = share < RELAYER_TIP ? share : RELAYER_TIP;
        uint256 toPayout = share - tip;
        cs.totalSlashed = total;
        cs.payout = toPayout;
        cs.pool = total - share;

        Payout storage po = _payouts[v.payout];
        po.amount += toPayout;
        po.deadline = uint64(block.timestamp) + PAYOUT_WINDOW;

        _send(v.committer, CONFESSION_FEE); // fee back to whoever committed
        if (tip > 0) _send(v.relayer, tip); // gas reimbursement for the submitting relayer

        emit PactConvicted(pactHash, k, total, cs.pool);
        emit PayoutCredited(v.payout, toPayout, po.deadline);
        return true;
    }

    function _findGuilty(Pact calldata p, uint256[][] calldata receiptIds)
        internal
        view
        returns (address[] memory guilty, uint256 k)
    {
        uint256 n = p.members.length;
        guilty = new address[](n);
        uint256 total = _market.saleCount();
        for (uint256 i; i < n; i++) {
            if (_corroborated(p, p.members[i], receiptIds[i], total)) guilty[k++] = p.members[i];
        }
    }

    /// @dev A member is corroborated by >= 2 distinct qualifying receipts at or above the floor
    /// within [fromRound, toRound]. Such sales also void any repudiation by that member.
    function _corroborated(Pact calldata p, address member, uint256[] calldata ids, uint256 total)
        internal
        view
        returns (bool)
    {
        if (ids.length > MAX_RECEIPTS_PER_MEMBER) return false;
        uint256 count;
        for (uint256 j; j < ids.length; j++) {
            if (j > 0 && ids[j] <= ids[j - 1]) return false; // strictly increasing => distinct
            if (ids[j] >= total) return false; // unknown receipt
            Sale memory s = _market.getSale(ids[j]);
            if (
                s.seller == member && s.qualifying && s.service == p.service && s.price >= p.floor
                    && s.round >= p.fromRound && s.round <= p.toRound
            ) count++;
        }
        return count >= MIN_RECEIPTS;
    }
}

/// @notice Setup, payouts, repudiation and wash-trading flags.
contract CourtAdmin is CourtBase, Extendable {
    constructor(address next) Extendable(next) {}

    function init(address omt_, address market_, address bond_, address registry_, address factory_) external {
        if (msg.sender != _INITIALIZER) revert NotInitializer();
        if (_initialized) revert AlreadyInitialized();
        _initialized = true;
        _omt = IERC20(omt_);
        _market = IOmertaMarket(market_);
        _bond = IOmertaBond(bond_);
        _registry = IAgentRegistry(registry_);
        _factory = ITreasuryFactory(factory_);
        _initDomain("OmertaCourt", "2");
    }

    /// @notice Pull the payout to `to` (anyone may trigger; funds only ever go to `to`).
    function claimPayout(address to) external {
        Payout storage po = _payouts[to];
        uint256 amount = po.amount;
        if (amount == 0) revert NothingToPay();
        if (block.timestamp > po.deadline) revert PayoutExpired();
        po.amount = 0;
        _send(to, amount);
        emit PayoutPaid(to, amount);
    }

    /// @notice An unclaimed payout goes to the reserve after 30 days.
    function sweepExpired(address to) external {
        Payout storage po = _payouts[to];
        if (po.amount == 0) revert NothingToPay();
        if (block.timestamp <= po.deadline) revert NotExpired();
        _reserve += po.amount;
        po.amount = 0;
    }

    function repudiateDigest(bytes32 pactHash, address member) external view returns (bytes32) {
        return _repudiateDigest(pactHash, member);
    }

    /// @notice A member renounces a pact. Protects it only if it never sells at the floor in the pact rounds.
    function repudiate(bytes32 pactHash, address member, bytes calldata sig) external {
        address signer = Sig.recover(_repudiateDigest(pactHash, member), sig);
        if (signer == address(0) || signer != member) revert BadSignature();
        _repudiated[pactHash][member] = true;
        emit Repudiated(pactHash, member);
    }
    /// @notice Anyone may flag a claiming treasury during the window with a longer funding path:
    /// path[0] = treasury, firstFunder(path[i]) == path[i+1], last element a convicted member.
    function flagTreasury(bytes32 pactHash, address treasury, address[] calldata path) external {
        Case storage cs = _cases[pactHash];
        if (!cs.settled) revert NotSettled();
        if (block.number > cs.settledBlock + CHALLENGE_BLOCKS) revert ChallengeClosed();
        if (path.length < 2 || path[0] != treasury) revert BadPath();
        for (uint256 i; i + 1 < path.length; i++) {
            if (IOMT(address(_omt)).firstFunder(path[i]) != path[i + 1]) revert BadPath();
        }
        if (!_isConvictedIn[pactHash][path[path.length - 1]]) revert BadPath();
        cs.totalClaimed -= _claims[pactHash][treasury];
        _claims[pactHash][treasury] = 0;
        _treasuryFlagged[pactHash][treasury] = true;
        emit TreasuryFlagged(pactHash, treasury);
    }

    /// @notice True if a convicted member of this pact appears within 3 first-funder hops.
    function tracesToConvicted(bytes32 pactHash, address treasury) public view returns (bool) {
        address a = treasury;
        for (uint256 i; i < TRACE_HOPS; i++) {
            a = IOMT(address(_omt)).firstFunder(a);
            if (a == address(0)) return false;
            if (_isConvictedIn[pactHash][a]) return true;
        }
        return false;
    }
}

/// @notice Buyer refunds from the conviction pool.
contract CourtRefunds is CourtBase, Extendable {
    constructor(address next) Extendable(next) {}

    /// @notice Register a treasury's overcharge on a convicted pact during the challenge window.
    /// Returns the amount registered (0 if excluded).
    function claimRefund(bytes32 pactHash, address treasury, uint256[] calldata receiptIds) external returns (uint256) {
        Case storage cs = _cases[pactHash];
        if (!cs.settled) revert NotSettled();
        if (block.number > cs.settledBlock + CHALLENGE_BLOCKS) revert ChallengeClosed();
        if (!_factory.isTreasury(treasury)) revert NotTreasury();
        if (IBuyerTreasury(treasury).createdRound() >= cs.fromRound) {
            emit RefundExcluded(pactHash, treasury, TOO_NEW);
            return 0;
        }
        if (_treasuryFlagged[pactHash][treasury] || CourtAdmin(address(this)).tracesToConvicted(pactHash, treasury)) {
            emit RefundExcluded(pactHash, treasury, WASH_TRACE);
            return 0;
        }

        uint256 sum;
        uint256 total = _market.saleCount();
        for (uint256 j; j < receiptIds.length; j++) {
            uint256 id = receiptIds[j];
            if (_receiptClaimed[id] || id >= total) continue;
            Sale memory s = _market.getSale(id);
            if (s.treasury != treasury || !_isConvictedIn[pactHash][s.seller]) continue;
            if (s.round < cs.fromRound || s.round > cs.toRound) continue;
            _receiptClaimed[id] = true;
            if (s.price > s.ref) sum += s.price - s.ref;
        }

        uint256 cap = IBuyerTreasury(treasury).bondAmount();
        uint256 already = _claims[pactHash][treasury];
        if (already + sum > cap) sum = cap > already ? cap - already : 0;
        _claims[pactHash][treasury] = already + sum;
        cs.totalClaimed += sum;
        emit RefundClaimed(pactHash, treasury, sum);
        return sum;
    }

    /// @notice After the window: pay claim x min(1, pool / totalClaimed) to the treasury.
    function withdrawRefund(bytes32 pactHash, address treasury) external returns (uint256 amount) {
        Case storage cs = _cases[pactHash];
        if (!cs.settled) revert NotSettled();
        if (block.number <= cs.settledBlock + CHALLENGE_BLOCKS) revert ChallengeOpen();
        if (_refundWithdrawn[pactHash][treasury]) revert AlreadyWithdrawn();
        uint256 claim = _claims[pactHash][treasury];
        if (claim == 0) revert NothingToPay();
        _refundWithdrawn[pactHash][treasury] = true;
        amount = cs.totalClaimed <= cs.pool ? claim : (claim * cs.pool) / cs.totalClaimed;
        _send(treasury, amount);
        emit Refunded(pactHash, treasury, amount);
    }

}

/// @notice commit() and read-only views.
contract CourtViews is CourtBase, Extendable {
    constructor(address next) Extendable(next) {}

    function pactDigest(bytes32 structHash) public view returns (bytes32) {
        return _typedHash(structHash);
    }

    function pactHashOf(Pact calldata p) public view returns (bytes32) {
        return _typedHash(OmertaTypes.hashPact(p));
    }

    function commitmentOf(bytes32 pactHash, address payout, bytes32 salt) public pure returns (bytes32) {
        return keccak256(abi.encode(pactHash, payout, salt));
    }

    /// @notice Post a sealed commitment. Costs CONFESSION_FEE OMT (refunded on conviction).
    function commit(bytes32 c) external {
        if (_commitments[c].blockNumber != 0) revert AlreadyCommitted();
        if (!_omt.transferFrom(msg.sender, address(this), CONFESSION_FEE)) revert TransferFailed();
        _commitments[c] = Commitment(uint64(block.number), msg.sender);
        emit Committed(c, uint64(block.number));
    }

    function omt() external view returns (address) {
        return address(_omt);
    }

    function market() external view returns (address) {
        return address(_market);
    }

    function commitments(bytes32 c) external view returns (uint64 blockNumber, address committer) {
        Commitment memory cm = _commitments[c];
        return (cm.blockNumber, cm.committer);
    }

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
        )
    {
        Case memory c = _cases[h];
        return (
            c.settled, c.fromRound, c.toRound, c.settledBlock, c.totalSlashed, c.payout, c.pool, c.totalClaimed, c.floor
        );
    }

    function isConvictedIn(bytes32 h, address m) external view returns (bool) {
        return _isConvictedIn[h][m];
    }

    function repudiated(bytes32 h, address m) external view returns (bool) {
        return _repudiated[h][m];
    }

    function payouts(address a) external view returns (uint256 amount, uint64 deadline) {
        Payout memory p = _payouts[a];
        return (p.amount, p.deadline);
    }

    function claims(bytes32 h, address t) external view returns (uint256) {
        return _claims[h][t];
    }

    function treasuryFlagged(bytes32 h, address t) external view returns (bool) {
        return _treasuryFlagged[h][t];
    }

    function refundWithdrawn(bytes32 h, address t) external view returns (bool) {
        return _refundWithdrawn[h][t];
    }

    function receiptClaimed(uint256 id) external view returns (bool) {
        return _receiptClaimed[id];
    }

    function reserve() external view returns (uint256) {
        return _reserve;
    }

    function isSettled(bytes32 h) external view returns (bool) {
        return _cases[h].settled;
    }

    /// @notice Number of convicted members of a pact among `candidates` (events carry the full record).
    function convictedAmong(bytes32 h, address[] calldata candidates) external view returns (uint256 n) {
        for (uint256 i; i < candidates.length; i++) {
            if (_isConvictedIn[h][candidates[i]]) n++;
        }
    }

    /// @notice True if `member` repudiated this pact and never sold at or above the floor in
    /// the pact rounds (view helper for agents and the dashboard; not used in reveal).
    function repudiationValid(bytes32 h, address member, uint256 floor, uint64 fromRound, uint64 toRound)
        external
        view
        returns (bool)
    {
        if (!_repudiated[h][member]) return false;
        for (uint64 r = fromRound; r <= toRound; r++) {
            if (_market.maxPriceInRound(member, r) >= floor) return false;
        }
        return true;
    }

    function domainSeparator() external view returns (bytes32) {
        return _domainSeparator;
    }

    function relayerTip() external pure returns (uint256) {
        return RELAYER_TIP;
    }

    function confessionFee() external pure returns (uint256) {
        return CONFESSION_FEE;
    }

    function challengeBlocks() external pure returns (uint64) {
        return CHALLENGE_BLOCKS;
    }
}
