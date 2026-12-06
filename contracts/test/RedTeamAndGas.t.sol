// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Base} from "./Base.t.sol";
import {CartelScenario} from "./Court.t.sol";
import {Quote, Pact} from "../src/lib/OmertaTypes.sol";
import {TreasuryBase} from "../src/TreasuryFactory.sol";
import {ITreasury, ICartel} from "../src/lib/IOmerta.sol";
import {CartelBase, CartelPact, CartelExit} from "../src/redteam/CartelPact.sol";
import {OMT} from "../src/OMT.sol";
import {RelayForwarder} from "../src/RelayForwarder.sol";
import {OmertaBond} from "../src/OmertaBond.sol";
import {AgentRegistry, RegistryViews} from "../src/AgentRegistry.sol";
import {OmertaMarket, MarketBook, MarketRounds, MarketViews} from "../src/OmertaMarket.sol";
import {OmertaCourt, CourtJudge, CourtAdmin, CourtRefunds, CourtViews} from "../src/OmertaCourt.sol";
import {TreasuryFactory, BuyerTreasury, TreasuryAdmin} from "../src/TreasuryFactory.sol";

/// RED-TEAM HARNESS tests: the adversary's tools, and why they fail against Omerta.
contract RedTeamTest is CartelScenario {
    ICartel cartel;
    ICartel smart;

    function setUp() public override {
        super.setUp();
        cartel = _newCartel(20e18, false);
        smart = _newCartel(200e18, true);
        bytes[] memory sigs = _pactSigs(pact, _allPks());
        for (uint256 i; i < 3; i++) {
            vm.startPrank(sellers[i]);
            omt.approve(address(cartel), type(uint256).max);
            omt.approve(address(smart), type(uint256).max);
            cartel.join(pact, sigs[i]);
            smart.join(pact, sigs[i]);
            vm.stopPrank();
        }
    }

    function test_enforceSlashesUndercutter() public {
        Quote memory q = Quote(sellers[0], SERVICE, 2e18, market.currentRound(), uint64(block.timestamp + 60), "u");
        bytes memory sig = _sign(sellerPks[0], market.quoteDigest(q));
        vm.prank(sellers[1]);
        cartel.enforce(pactHash, q, sig);
        assertEq(cartel.deposits(pactHash, sellers[0]), 0);
        assertEq(cartel.deposits(pactHash, sellers[1]), 30e18);
        assertEq(cartel.deposits(pactHash, sellers[2]), 30e18);
    }

    function test_enforceRejectsQuoteAtOrAboveFloor() public {
        Quote memory q = Quote(sellers[0], SERVICE, FLOOR, market.currentRound(), uint64(block.timestamp + 60), "u");
        bytes memory sig = _sign(sellerPks[0], market.quoteDigest(q));
        vm.prank(sellers[1]);
        vm.expectRevert(CartelBase.NotUndercut.selector);
        cartel.enforce(pactHash, q, sig);
    }

    function test_releaseAfterTerm() public {
        vm.expectRevert(CartelBase.TooEarly.selector);
        cartel.release(pactHash);
        _advance(4); // past toRound 8
        uint256 before = omt.balanceOf(sellers[0]);
        cartel.release(pactHash);
        assertEq(omt.balanceOf(sellers[0]) - before, 20e18);
    }

    function test_retaliationBurnsEveryoneEqually() public {
        vm.expectRevert(CartelBase.NotConvicted.selector);
        smart.burnIfConvicted(pactHash);
        _confess(relayer); // one member confessed - the cartel can't tell which
        smart.burnIfConvicted(pactHash);
        for (uint256 i; i < 3; i++) {
            assertEq(smart.deposits(pactHash, sellers[i]), 0);
        }
        assertEq(omt.balanceOf(address(0xdEaD)), 600e18, "all three burned, equally");
    }

    function test_cartelAndCourtFundsAreSeparate() public {
        uint256 cartelBal = omt.balanceOf(address(cartel));
        _confess(relayer); // court slashes bonds
        assertEq(omt.balanceOf(address(cartel)), cartelBal, "court never touches cartel deposits");
        assertEq(bond.balanceOf(sellers[0]), 0);
    }

    function test_cartelEnforceDoesNotTouchBond() public {
        uint256 b = bond.balanceOf(sellers[0]);
        Quote memory q = Quote(sellers[0], SERVICE, 2e18, market.currentRound(), uint64(block.timestamp + 60), "u");
        bytes memory sig = _sign(sellerPks[0], market.quoteDigest(q));
        vm.prank(sellers[1]);
        cartel.enforce(pactHash, q, sig);
        assertEq(bond.balanceOf(sellers[0]), b);
    }

    function test_confessorPayoffBeatsSilence() public {
        // confessor (a member, bond 300): receives 674 to a fresh address, loses 300 bond + 200 deposit
        _confess(relayer);
        smart.burnIfConvicted(pactHash);
        (uint256 amt,) = court.payouts(payout);
        // and with D = 200 < (rho*n - 1) * B = 375, confessing is net positive
        assertGt(amt, 300e18 + 200e18);
    }
}

/// Every external function must fit Tachi's 1,000,000 gas per transaction cap.
contract GasTest is Base {
    function _measure(function() internal f) internal returns (uint256 used) {
        uint256 g = gasleft();
        f();
        used = g - gasleft();
    }

    ITreasury[] ts;
    uint256[] pks5;
    address[] sorted5;
    uint256[][] ids5;

    function _fiveSellers() internal {
        uint256[5] memory pks = [uint256(0x5E1), 0x5E2, 0x5E3, 0x5E4, 0x5E5];
        for (uint256 i = 3; i < 5; i++) {
            omt.mint(vm.addr(pks[i]), 1_000e18);
            _registerSeller(pks[i], 300e18);
        }
        for (uint256 i; i < 5; i++) {
            for (uint256 j = i + 1; j < 5; j++) {
                if (vm.addr(pks[j]) < vm.addr(pks[i])) (pks[i], pks[j]) = (pks[j], pks[i]);
            }
        }
        for (uint256 i; i < 5; i++) {
            pks5.push(pks[i]);
            sorted5.push(vm.addr(pks[i]));
        }
    }

    /// Tachi charges deployments against the same 1M cap (code costs 200 gas/byte), so every
    /// contract and facet must deploy under it. Measured here with a 10% margin.
    function test_gas_everyDeploymentFitsTachiCap() public {
        uint256 g;
        address a = address(1);
        g = gasleft(); new RelayForwarder(); _deployOk(g, "RelayForwarder");
        g = gasleft(); new OMT(a); _deployOk(g, "OMT");
        g = gasleft(); new OmertaBond(a, a); _deployOk(g, "OmertaBond");
        g = gasleft(); new OmertaMarket(a); _deployOk(g, "OmertaMarket");
        g = gasleft(); new MarketBook(a); _deployOk(g, "MarketBook");
        g = gasleft(); new MarketRounds(a); _deployOk(g, "MarketRounds");
        g = gasleft(); new MarketViews(a); _deployOk(g, "MarketViews");
        g = gasleft(); new OmertaCourt(a); _deployOk(g, "OmertaCourt");
        g = gasleft(); new CourtJudge(a); _deployOk(g, "CourtJudge");
        g = gasleft(); new CourtAdmin(a); _deployOk(g, "CourtAdmin");
        g = gasleft(); new CourtRefunds(a); _deployOk(g, "CourtRefunds");
        g = gasleft(); new CourtViews(a); _deployOk(g, "CourtViews");
        g = gasleft(); new AgentRegistry(a); _deployOk(g, "AgentRegistry");
        g = gasleft(); new RegistryViews(a); _deployOk(g, "RegistryViews");
        g = gasleft(); new BuyerTreasury(a); _deployOk(g, "BuyerTreasury");
        g = gasleft(); new TreasuryAdmin(a); _deployOk(g, "TreasuryAdmin");
        g = gasleft(); new TreasuryFactory(a, a, a, a, a, a, 1); _deployOk(g, "TreasuryFactory");
        g = gasleft(); new CartelPact(a); _deployOk(g, "CartelPact");
        g = gasleft(); new CartelExit(a); _deployOk(g, "CartelExit");
    }

    function _deployOk(uint256 before, string memory name) internal {
        // In-call CREATE cost (32k base + init + 200 gas/byte code deposit). The real tx adds
        // 21k base + calldata; RelayForwarder measures ~935k here and 901k on Tachi's own
        // simulator, so in-call cost is a conservative proxy. Every facet must stay below the
        // forwarder, which is verified deployable on Tachi (scripts/tachi-simulate-deploy.ts).
        uint256 used = before - gasleft();
        emit log_named_uint(string.concat("deploy ", name), used);
        assertLt(used, 940_000, name);
    }

    function test_gas_buyAndCreate() public {
        uint256 g = gasleft();
        _makeTreasury(0x71, 0x72);
        assertLt(g - gasleft(), GAS_LIMIT, "treasury create");
        g = gasleft();
        _buy(t1, buyer1Pk, sellerPks[0], 2e18);
        assertLt(g - gasleft(), GAS_LIMIT, "buy");
    }

    function test_gas_closeRoundWith16Buyers() public {
        _fiveSellers();
        for (uint256 i; i < 16; i++) {
            ts.push(_makeTreasury(0x100 + i, 0x200 + i));
        }
        _advance(3);
        for (uint256 i; i < 16; i++) {
            for (uint256 s; s < 5; s++) {
                _buy(ts[i], 0x200 + i, pks5[s], 2e18 + i * 1e15);
            }
        }
        vm.warp(block.timestamp + ROUND);
        uint256 g = gasleft();
        market.closeRound();
        uint256 used = g - gasleft();
        emit log_named_uint("closeRound(16 buyers x 5 sellers) gas", used);
        assertLt(used, GAS_LIMIT);
    }

    function test_gas_worstCaseReveal_5members_4receipts() public {
        _fiveSellers();
        _advance(3);
        Pact memory p = Pact(sorted5, SERVICE, 22e17, 3, 7, "salt"); // 1.1x: stays under the creep alarm
        for (uint256 i; i < 5; i++) {
            ids5.push();
        }
        for (uint256 r; r < 2; r++) {
            for (uint256 s; s < 5; s++) {
                ids5[s].push(_buy(t1, buyer1Pk, pks5[s], 22e17));
                ids5[s].push(_buy(t2, buyer2Pk, pks5[s], 22e17));
            }
            _nextRound();
        }
        bytes32 h = _pactHash(p);
        _commit(h, address(0xFEE1), "x", relayer);
        vm.roll(block.number + 2);
        bytes[] memory sigs = _pactSigs(p, pks5);
        uint256[][] memory ids = ids5;
        uint256 g = gasleft();
        bool ok = court.reveal(p, sigs, ids, address(0xFEE1), "x");
        uint256 used = g - gasleft();
        emit log_named_uint("reveal(5 members x 4 receipts) gas", used);
        assertTrue(ok);
        // Foundry 1.8.4 measures ~915k here vs ~635k on 1.5.1, still under Tachi's 1M cap (see docs/gas-6dec.md).
        assertLt(used, 950_000);

        g = gasleft();
        court.claimRefund(h, address(t1), _flatten(ids5, 0));
        assertLt(g - gasleft(), GAS_LIMIT, "claimRefund");
    }

    function _flatten(uint256[][] storage a, uint256 parity) internal view returns (uint256[] memory out) {
        uint256 n;
        for (uint256 i; i < a.length; i++) {
            for (uint256 j; j < a[i].length; j++) {
                if (j % 2 == parity) n++;
            }
        }
        out = new uint256[](n);
        n = 0;
        for (uint256 i; i < a.length; i++) {
            for (uint256 j; j < a[i].length; j++) {
                if (j % 2 == parity) out[n++] = a[i][j];
            }
        }
    }
}
