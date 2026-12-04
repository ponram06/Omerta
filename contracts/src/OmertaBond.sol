// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC2771Context} from "@openzeppelin/contracts/metatx/ERC2771Context.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IOmertaMarket} from "./lib/Interfaces.sol";

/// @title OmertaBond
/// @notice Seller collateral. Required bond = max(100 OMT, 5 x last-10-round revenue)
/// (computed by the market). Exit takes 10 rounds and is blocked while flagged.
/// Only the court can slash.
contract OmertaBond is ERC2771Context {
    using SafeERC20 for IERC20;

    uint64 public constant EXIT_DELAY_ROUNDS = 10;

    IERC20 public immutable omt;
    address public immutable deployer;
    address public court;
    IOmertaMarket public market;

    mapping(address => uint256) public balanceOf;
    mapping(address => uint64) public exitRequestedRound; // 0 = none (stored as round+1)
    mapping(address => bool) public flagged;

    event Deposited(address indexed agent, uint256 amount, uint256 total);
    event ExitRequested(address indexed agent, uint64 round);
    event Withdrawn(address indexed agent, uint256 amount);
    event Slashed(address indexed agent, uint256 amount);
    event Flagged(address indexed agent, bool on);

    error NotDeployer();
    error AlreadyWired();
    error NotCourt();
    error NotCourtOrMarket();
    error UnderInvestigation();
    error ExitNotRequested();
    error ExitDelay();
    error ZeroAmount();

    constructor(address forwarder, address omt_) ERC2771Context(forwarder) {
        omt = IERC20(omt_);
        deployer = msg.sender;
    }

    function wire(address court_, address market_) external {
        if (msg.sender != deployer) revert NotDeployer();
        if (court != address(0)) revert AlreadyWired();
        court = court_;
        market = IOmertaMarket(market_);
    }

    function deposit(uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        address agent = _msgSender();
        omt.safeTransferFrom(agent, address(this), amount);
        balanceOf[agent] += amount;
        emit Deposited(agent, amount, balanceOf[agent]);
    }

    function requestExit() external {
        address agent = _msgSender();
        if (flagged[agent]) revert UnderInvestigation();
        uint64 r = market.currentRound();
        exitRequestedRound[agent] = r + 1;
        emit ExitRequested(agent, r);
    }

    function withdraw() external {
        address agent = _msgSender();
        if (flagged[agent]) revert UnderInvestigation();
        uint64 req = exitRequestedRound[agent];
        if (req == 0) revert ExitNotRequested();
        if (market.currentRound() < req - 1 + EXIT_DELAY_ROUNDS) revert ExitDelay();
        uint256 amount = balanceOf[agent];
        balanceOf[agent] = 0;
        exitRequestedRound[agent] = 0;
        omt.safeTransfer(agent, amount);
        emit Withdrawn(agent, amount);
    }

    function slash(address agent) external returns (uint256 amount) {
        if (msg.sender != court) revert NotCourt();
        amount = balanceOf[agent];
        balanceOf[agent] = 0;
        exitRequestedRound[agent] = 0;
        if (amount > 0) omt.safeTransfer(court, amount);
        emit Slashed(agent, amount);
    }

    function setFlag(address agent, bool on) external {
        if (msg.sender != court && msg.sender != address(market)) revert NotCourtOrMarket();
        flagged[agent] = on;
        emit Flagged(agent, on);
    }

    function requiredBond(address agent) external view returns (uint256) {
        return market.requiredBond(agent);
    }
}
