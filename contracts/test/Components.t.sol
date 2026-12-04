// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Base} from "./Base.t.sol";
import {Quote} from "../src/lib/OmertaTypes.sol";
import {TreasuryBase} from "../src/TreasuryFactory.sol";
import {ITreasury, ICartel} from "../src/lib/IOmerta.sol";
import {RegistryBase} from "../src/AgentRegistry.sol";
import {OmertaBond} from "../src/OmertaBond.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract TreasuryTest is Base {
    event Rejected(bytes32 indexed reason, address indexed seller, uint256 price, bytes32 nonce);
    event Allowed(uint256 indexed saleId, address indexed seller, uint256 price);

    function test_allowedPurchaseEmitsAllowed() public {
        (Quote memory q, bytes memory sig) = _quote(sellerPks[0], 2e18);
        vm.expectEmit(false, true, false, true);
        emit Allowed(0, sellers[0], 2e18);
        vm.prank(vm.addr(buyer1Pk));
        t1.buy(q, sig);
    }

    function test_overCapRejectedWithoutRevert() public {
        (Quote memory q, bytes memory sig) = _quote(sellerPks[0], 5e18); // cap 4
        vm.expectEmit(true, true, false, true);
        emit Rejected("OverCap", sellers[0], 5e18, q.nonce);
        vm.prank(vm.addr(buyer1Pk));
        assertEq(t1.buy(q, sig), type(uint256).max);
        assertEq(market.saleCount(), 0);
    }

    function test_dailyCapRejected() public {
        vm.prank(vm.addr(owner1Pk));
        t1.setRules(4e18, 5e18);
        _buy(t1, buyer1Pk, sellerPks[0], 3e18);
        (Quote memory q, bytes memory sig) = _quote(sellerPks[1], 3e18);
        assertEq(t1.check(q), bytes32("DailyCapExceeded"));
        vm.prank(vm.addr(buyer1Pk));
        assertEq(t1.buy(q, sig), type(uint256).max);
    }

    function test_unregisteredSellerRejected() public {
        uint256 pk = 0x999;
        Quote memory q = Quote(vm.addr(pk), SERVICE, 1e18, 0, uint64(block.timestamp + 60), bytes32("n"));
        assertEq(t1.check(q), bytes32("UnregisteredSeller"));
    }

    function test_alarmShieldRejectsOverpricedAllowsFair() public {
        _advance(3);
        for (uint256 r; r < 2; r++) {
            for (uint256 i; i < 3; i++) {
                _buy(t1, buyer1Pk, sellerPks[i], 3e18);
                _buy(t2, buyer2Pk, sellerPks[i], 3e18);
            }
            _nextRound();
        }
        assertTrue(market.alarmActive());
        (Quote memory hi,) = _quote(sellerPks[0], 3e18);
        (Quote memory fair,) = _quote(sellerPks[1], 2e18);
        assertEq(t1.check(hi), bytes32("AlarmShield"));
        assertEq(t1.check(fair), bytes32(0));
    }

    function test_flaggedSellerRejected() public {
        vm.prank(address(court));
        bond.setFlag(sellers[0], true);
        (Quote memory q,) = _quote(sellerPks[0], 2e18);
        assertEq(t1.check(q), bytes32("SellerFlagged"));
    }

    function test_onlyAgentCanBuy() public {
        (Quote memory q, bytes memory sig) = _quote(sellerPks[0], 2e18);
        vm.expectRevert(TreasuryBase.NotAgent.selector);
        t1.buy(q, sig);
    }

    function test_ownerCanAlwaysWithdrawFreeBalanceAndClose() public {
        address o = vm.addr(owner1Pk);
        uint256 before = omt.balanceOf(o);
        vm.prank(o);
        t1.withdraw(300e18);
        assertEq(omt.balanceOf(o) - before, 300e18);
        vm.prank(o);
        vm.expectRevert(TreasuryBase.Insufficient.selector);
        t1.withdraw(1);
        vm.prank(o);
        t1.close();
        assertEq(omt.balanceOf(address(t1)), 0);
        assertEq(omt.balanceOf(o) - before, 350e18);
    }

    function test_nonOwnerCannotWithdraw() public {
        vm.expectRevert(TreasuryBase.NotOwner.selector);
        t1.withdraw(1);
    }

    function test_implementationCannotBeInitialized() public {
        ITreasury impl = ITreasury(factory.implementation());
        vm.expectRevert(TreasuryBase.AlreadyInitialized.selector);
        impl.initialize(address(0), address(0), address(0), address(0), address(0), address(0), address(0), 0, 0, 0);
    }
}

contract RegistryBondTokenTest is Base {
    function test_registerRequiresBond() public {
        address s = vm.addr(0x5E7);
        vm.prank(s);
        vm.expectRevert(RegistryBase.BondTooLow.selector);
        registry.register(SERVICE, "x");
    }

    function test_doubleRegisterReverts() public {
        vm.prank(sellers[0]);
        vm.expectRevert(RegistryBase.AlreadyRegistered.selector);
        registry.register(SERVICE, "x");
    }

    function test_findByCapability() public view {
        assertEq(registry.findByCapability(SERVICE).length, 3);
        assertEq(registry.findByCapability("other").length, 0);
    }

    function test_feedbackAndConvictionDelists() public {
        registry.giveFeedback(sellers[0], 5, "good");
        vm.expectRevert(RegistryBase.NotCourt.selector);
        registry.markConvicted(sellers[0], "x");
        vm.prank(address(court));
        registry.markConvicted(sellers[0], "x");
        assertEq(registry.findByCapability(SERVICE).length, 2);
        (,,,, int128 score,) = registry.agents(sellers[0]);
        assertEq(score, -95);
    }

    function test_bondExitDelayAndFlagBlocksExit() public {
        vm.prank(sellers[0]);
        bond.requestExit();
        vm.prank(sellers[0]);
        vm.expectRevert(OmertaBond.ExitDelay.selector);
        bond.withdraw();
        _advance(10);
        vm.prank(address(court));
        bond.setFlag(sellers[0], true);
        vm.prank(sellers[0]);
        vm.expectRevert(OmertaBond.UnderInvestigation.selector);
        bond.withdraw();
        vm.prank(address(court));
        bond.setFlag(sellers[0], false);
        vm.prank(sellers[0]);
        bond.withdraw();
        assertEq(bond.balanceOf(sellers[0]), 0);
    }

    function test_onlyCourtSlashes() public {
        vm.expectRevert(OmertaBond.NotCourt.selector);
        bond.slash(sellers[0]);
    }

    function test_omtMintOnlyOwner() public {
        vm.prank(sellers[0]);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, sellers[0]));
        omt.mint(sellers[0], 1);
    }

    function test_firstFunderRecordedOnceAndFaucetIgnored() public {
        address a = address(0xAAAA);
        omt.mint(address(this), 10e18);
        omt.transfer(a, 1e18); // test contract is the faucet (deployer)
        assertEq(omt.firstFunder(a), address(0));
        vm.prank(sellers[0]);
        omt.transfer(a, 1e18);
        vm.prank(sellers[1]);
        omt.transfer(a, 1e18);
        assertEq(omt.firstFunder(a), sellers[0]);
    }

    /// Agents only sign: a relayer submits a seller's bond deposit + registration.
    function test_metaTxThroughRelayer() public {
        uint256 pk = 0x5E8;
        address s = vm.addr(pk);
        omt.mint(s, 500e18);
        _forward(pk, address(omt), abi.encodeCall(omt.approve, (address(bond), type(uint256).max)), relayer);
        _forward(pk, address(bond), abi.encodeCall(bond.deposit, (200e18)), relayer);
        _forward(pk, address(registry), abi.encodeCall(registry.register, (SERVICE, "http://s")), relayer2);
        assertEq(bond.balanceOf(s), 200e18);
        assertTrue(registry.isActive(s));
        assertEq(s.balance, 0, "the agent never paid gas");
    }

    function test_metaTxBuyThroughTreasury() public {
        (Quote memory q, bytes memory sig) = _quote(sellerPks[0], 2e18);
        _forward(buyer1Pk, address(t1), abi.encodeCall(t1.buy, (q, sig)), relayer);
        assertEq(market.saleCount(), 1);
    }
}
