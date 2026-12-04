// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Pact, Quote, OmertaTypes} from "../lib/OmertaTypes.sol";
import {IOmertaCourt, IOmertaMarket} from "../lib/Interfaces.sol";
import {Sig} from "../lib/Sig.sol";
import {Extendable, MetaTxBase} from "../lib/Extendable.sol";

/// @title CartelPact - RED-TEAM HARNESS CODE
/// @notice !!! This contract models the ADVERSARY. It exists only in this sandbox to show
/// that a smart contract is the strongest tool a cartel could use, and that Omerta's
/// leniency program breaks even that. It is not part of the Omerta protocol. !!!
///
/// Members lock a deposit against a signed Pact. Any member may submit another member's
/// signed quote below the floor; the undercutter's deposit is split among the others.
/// With `retaliating` set at init (the "RetaliatingCartel" deployment), a conviction burns
/// EVERY member's deposit. Because Omerta convicts every member identically and pays the
/// reporter at a fresh, unlinked address, the cartel cannot single out the confessor: its
/// revenge hits everyone equally, so it only deters confession if D > (rho x n - 1) x B.
///
/// Facets (Tachi 1M-gas deploy cap): CartelPact (entry: init, join) -> CartelExit (enforce, release, burn).
abstract contract CartelBase is MetaTxBase {
    struct Info {
        uint256 floor;
        uint64 fromRound;
        uint64 toRound;
        bytes32 service;
        address[] members;
        bool released;
    }

    bool internal _initialized;
    bool internal _retaliating;
    IERC20 internal _omt;
    IOmertaCourt internal _court;
    IOmertaMarket internal _market;
    uint256 internal _depositAmount;

    mapping(bytes32 => Info) internal _info;
    mapping(bytes32 => mapping(address => uint256)) internal _deposits;

    event PactJoined(bytes32 indexed pactHash, address indexed member, uint256 deposit);
    event PactEnforced(
        bytes32 indexed pactHash, address indexed undercutter, address indexed enforcer, uint256 price, uint256 taken
    );
    event PactReleased(bytes32 indexed pactHash);
    event RetaliationFired(bytes32 indexed pactHash);

    error NotInitializer();
    error AlreadyInitialized();
    error NotMember();
    error BadSignature();
    error AlreadyJoined();
    error NotUndercut();
    error OutOfTerm();
    error TooEarly();
    error AlreadyReleased();
    error NotConvicted();
    error NotRetaliating();
    error TransferFailed();
}

contract CartelPact is CartelBase, Extendable {
    constructor(address next) Extendable(next) {}

    function init(address forwarder, address omt_, address court_, address market_, uint256 deposit_, bool retaliating_)
        external
    {
        if (msg.sender != _INITIALIZER) revert NotInitializer();
        if (_initialized) revert AlreadyInitialized();
        _initialized = true;
        _forwarder = forwarder;
        _omt = IERC20(omt_);
        _court = IOmertaCourt(court_);
        _market = IOmertaMarket(market_);
        _depositAmount = deposit_;
        _retaliating = retaliating_;
    }

    function isTrustedForwarder(address f) external view returns (bool) {
        return f == _forwarder;
    }

    function pactHashOf(Pact calldata p) public view returns (bytes32) {
        return _court.pactDigest(OmertaTypes.hashPact(p));
    }

    function join(Pact calldata p, bytes calldata sig) external {
        address me = _msgSender();
        bytes32 h = pactHashOf(p);
        if (!_isMember(p.members, me)) revert NotMember();
        if (Sig.recover(h, sig) != me) revert BadSignature();
        if (_deposits[h][me] != 0) revert AlreadyJoined();
        Info storage info = _info[h];
        if (info.members.length == 0) {
            info.floor = p.floor;
            info.fromRound = p.fromRound;
            info.toRound = p.toRound;
            info.service = p.service;
            info.members = p.members;
        }
        if (!_omt.transferFrom(me, address(this), _depositAmount)) revert TransferFailed();
        _deposits[h][me] = _depositAmount;
        emit PactJoined(h, me, _depositAmount);
    }

    function membersOf(bytes32 pactHash) external view returns (address[] memory) {
        return _info[pactHash].members;
    }

    function infoOf(bytes32 pactHash)
        external
        view
        returns (uint256 floor, uint64 fromRound, uint64 toRound, bool released)
    {
        Info storage i = _info[pactHash];
        return (i.floor, i.fromRound, i.toRound, i.released);
    }

    function _isMember(address[] calldata ms, address a) internal pure returns (bool) {
        for (uint256 i; i < ms.length; i++) {
            if (ms[i] == a) return true;
        }
        return false;
    }
}

contract CartelExit is CartelBase, Extendable {
    constructor(address next) Extendable(next) {}

    /// @notice Punish a member who signed a quote below the floor during the pact.
    function enforce(bytes32 pactHash, Quote calldata q, bytes calldata qsig) external {
        Info storage info = _info[pactHash];
        address me = _msgSender();
        if (_deposits[pactHash][me] == 0 || _deposits[pactHash][q.seller] == 0 || me == q.seller) revert NotMember();
        if (q.price >= info.floor || q.service != info.service) revert NotUndercut();
        if (q.round < info.fromRound || q.round > info.toRound) revert OutOfTerm();
        address signer = Sig.recover(_market.quoteDigest(q), qsig);
        if (signer == address(0) || signer != q.seller) revert BadSignature();

        uint256 taken = _deposits[pactHash][q.seller];
        _deposits[pactHash][q.seller] = 0;
        address[] storage ms = info.members;
        uint256 others;
        for (uint256 i; i < ms.length; i++) {
            if (ms[i] != q.seller && _deposits[pactHash][ms[i]] > 0) others++;
        }
        uint256 each = taken / others;
        for (uint256 i; i < ms.length; i++) {
            if (ms[i] != q.seller && _deposits[pactHash][ms[i]] > 0) _deposits[pactHash][ms[i]] += each;
        }
        emit PactEnforced(pactHash, q.seller, me, q.price, taken);
    }

    /// @notice After the pact ends, members get their deposits back. A retaliating cartel
    /// refuses release once the court has convicted the pact: it burns instead.
    function release(bytes32 pactHash) external {
        if (_retaliating && _court.isSettled(pactHash)) revert NotConvicted();
        Info storage info = _info[pactHash];
        if (_market.currentRound() <= info.toRound) revert TooEarly();
        _payOut(pactHash, info, false);
    }

    /// @notice Retaliating cartels only: if the court convicted the pact, burn every deposit.
    function burnIfConvicted(bytes32 pactHash) external {
        if (!_retaliating) revert NotRetaliating();
        if (!_court.isSettled(pactHash)) revert NotConvicted();
        _payOut(pactHash, _info[pactHash], true);
        emit RetaliationFired(pactHash);
    }

    function _payOut(bytes32 pactHash, Info storage info, bool burn) internal {
        if (info.released) revert AlreadyReleased();
        info.released = true;
        for (uint256 i; i < info.members.length; i++) {
            address m = info.members[i];
            uint256 d = _deposits[pactHash][m];
            if (d == 0) continue;
            _deposits[pactHash][m] = 0;
            if (!_omt.transfer(burn ? address(0xdEaD) : m, d)) revert TransferFailed();
        }
        emit PactReleased(pactHash);
    }

    function deposits(bytes32 pactHash, address m) external view returns (uint256) {
        return _deposits[pactHash][m];
    }

    function retaliating() external view returns (bool) {
        return _retaliating;
    }

    function depositAmount() external view returns (uint256) {
        return _depositAmount;
    }
}
