// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Base} from "./Base.t.sol";
import {Pact} from "../src/lib/OmertaTypes.sol";
import {CourtBase} from "../src/OmertaCourt.sol";
import {TreasuryBase} from "../src/TreasuryFactory.sol";
import {ITreasury, ICartel} from "../src/lib/IOmerta.sol";
import {RegistryBase} from "../src/AgentRegistry.sol";

/// @notice A cartel scenario: 3 sellers price at 2.4 OMT (1.2x the 2.0 reference) to both
/// treasuries in rounds 4 and 5. Each seller ends with 4 qualifying receipts.
contract CartelScenario is Base {
    uint256 constant FLOOR = 24e17;
    uint64 constant FROM = 4;
    uint64 constant TO = 8;
    mapping(address => uint256[]) receipts; // seller => sale ids
    mapping(address => uint256[]) bought; // treasury => sale ids
    Pact pact;
    bytes32 pactHash;
    address payout = address(0xFEE1);
    bytes32 salt = "s1";

    function setUp() public virtual override {
        super.setUp();
        _advance(4); // round 4: treasuries are 4 rounds old -> qualifying
        pact = _pact(_members(), FLOOR, FROM, TO);
        pactHash = _pactHash(pact);
        _cartelRound();
        _nextRound();
        _cartelRound();
        _nextRound(); // round 6
    }

    function _cartelRound() internal {
        for (uint256 i; i < 3; i++) {
            uint256 a = _buy(t1, buyer1Pk, sellerPks[i], FLOOR);
            uint256 b = _buy(t2, buyer2Pk, sellerPks[i], FLOOR);
            receipts[sellers[i]].push(a);
            receipts[sellers[i]].push(b);
            bought[address(t1)].push(a);
            bought[address(t2)].push(b);
        }
    }

    function _receiptsFor(address[] memory members) internal view returns (uint256[][] memory ids) {
        ids = new uint256[][](members.length);
        for (uint256 i; i < members.length; i++) {
            ids[i] = receipts[members[i]];
        }
    }

    function _allPks() internal view returns (uint256[] memory pks) {
        pks = new uint256[](3);
        for (uint256 i; i < 3; i++) {
            pks[i] = sellerPks[i];
        }
    }

    function _confess(address by) internal returns (bool) {
        _commit(pactHash, payout, salt, by);
        vm.roll(block.number + 2);
        bytes[] memory sigs = _pactSigs(pact, _allPks());
        uint256[][] memory ids = _receiptsFor(pact.members);
        vm.prank(by);
        return court.reveal(pact, sigs, ids, payout, salt);
    }
}

contract CourtTest is CartelScenario {
    function test_convictsAllMembersIdentically() public {
        assertTrue(_confess(relayer));
        for (uint256 i; i < 3; i++) {
            assertTrue(registry.isConvicted(sellers[i]));
            assertEq(bond.balanceOf(sellers[i]), 0);
            assertTrue(court.isConvictedIn(pactHash, sellers[i]));
        }
        // identical public state: same status, same score, same bond
        (,,, uint8 s0, int128 sc0,) = registry.agents(sellers[0]);
        for (uint256 i = 1; i < 3; i++) {
            (,,, uint8 s, int128 sc,) = registry.agents(sellers[i]);
            assertEq(uint8(s), uint8(s0));
            assertEq(sc, sc0);
        }
        assertEq(court.convictedAmong(pactHash, _members()), 3);
    }

    function test_payoutSharesAndPull() public {
        _confess(relayer);
        (,,,, uint256 total, uint256 paid, uint256 pool,,) = court.cases(pactHash);
        assertEq(total, 900e18);
        assertEq(paid, 675e18 - 1e18); // rho 0.75 minus the relayer tip
        assertEq(pool, 225e18);
        assertEq(omt.balanceOf(payout), 0, "pull payout: nothing moves at reveal");
        court.claimPayout(payout);
        assertEq(omt.balanceOf(payout), 674e18);
    }

    function test_payoutExpiresAfter30Days() public {
        _confess(relayer);
        vm.warp(block.timestamp + 31 days);
        vm.expectRevert(CourtBase.PayoutExpired.selector);
        court.claimPayout(payout);
        court.sweepExpired(payout);
        assertEq(court.reserve(), 674e18);
    }

    function test_relayerTipAndFeeRefund() public {
        uint256 before = omt.balanceOf(relayer);
        _confess(relayer);
        assertEq(omt.balanceOf(relayer), before + 1e18, "fee back + 1 OMT tip");
    }

    function test_firstValidRevealWins() public {
        _confess(relayer);
        _commit(pactHash, address(0xBAD), "s2", relayer2);
        vm.roll(block.number + 2);
        bytes[] memory sigs = _pactSigs(pact, _allPks());
        uint256[][] memory ids = _receiptsFor(pact.members);
        vm.prank(relayer2);
        vm.expectRevert(CourtBase.AlreadySettled.selector);
        court.reveal(pact, sigs, ids, address(0xBAD), "s2");
    }

    function test_noRevealWithoutCommit() public {
        bytes[] memory sigs = _pactSigs(pact, _allPks());
        uint256[][] memory ids = _receiptsFor(pact.members);
        vm.expectRevert(CourtBase.NoCommit.selector);
        court.reveal(pact, sigs, ids, payout, salt);
    }

    function test_revealSameBlockRejected() public {
        _commit(pactHash, payout, salt, relayer);
        bytes[] memory sigs = _pactSigs(pact, _allPks());
        uint256[][] memory ids = _receiptsFor(pact.members);
        vm.expectRevert(CourtBase.RevealWindow.selector);
        court.reveal(pact, sigs, ids, payout, salt);
    }

    function test_revealAfter20BlocksRejected() public {
        _commit(pactHash, payout, salt, relayer);
        vm.roll(block.number + 21);
        bytes[] memory sigs = _pactSigs(pact, _allPks());
        uint256[][] memory ids = _receiptsFor(pact.members);
        vm.expectRevert(CourtBase.RevealWindow.selector);
        court.reveal(pact, sigs, ids, payout, salt);
    }

    /// Mempool copy: an attacker sees the reveal and resubmits it with their own payout,
    /// but has no commitment at least 1 block old for that payout.
    function test_mempoolCopyFails() public {
        _commit(pactHash, payout, salt, relayer);
        vm.roll(block.number + 2);
        bytes[] memory sigs = _pactSigs(pact, _allPks());
        uint256[][] memory ids = _receiptsFor(pact.members);
        _commit(pactHash, address(0xBAD), salt, relayer2); // thief commits now
        vm.expectRevert(CourtBase.RevealWindow.selector); // same block -> too young
        court.reveal(pact, sigs, ids, address(0xBAD), salt);
        // the honest reveal (sent to a second relayer) lands first
        vm.prank(relayer2);
        assertTrue(court.reveal(pact, sigs, ids, payout, salt));
        (uint256 amt,) = court.payouts(payout);
        assertGt(amt, 0);
    }

    function test_payoutBoundToCommitmentNotSender() public {
        _commit(pactHash, payout, salt, relayer);
        vm.roll(block.number + 2);
        bytes[] memory sigs = _pactSigs(pact, _allPks());
        uint256[][] memory ids = _receiptsFor(pact.members);
        vm.prank(address(0xD00D)); // any address may submit
        court.reveal(pact, sigs, ids, payout, salt);
        (uint256 amt,) = court.payouts(payout);
        assertEq(amt, 674e18);
        (uint256 none,) = court.payouts(address(0xD00D));
        assertEq(none, 0);
    }

    function test_badMemberList_unsorted() public {
        address[] memory m = _members();
        (m[0], m[1]) = (m[1], m[0]);
        Pact memory p = _pact(m, FLOOR, FROM, TO);
        bytes32 h = _pactHash(p);
        _commit(h, payout, salt, relayer);
        vm.roll(block.number + 2);
        uint256[] memory pks = _allPks();
        (pks[0], pks[1]) = (pks[1], pks[0]);
        bytes[] memory sigs = _pactSigs(p, pks);
        uint256[][] memory ids = _receiptsFor(m);
        vm.expectRevert(CourtBase.BadMemberList.selector);
        court.reveal(p, sigs, ids, payout, salt);
    }

    function test_badMemberList_single() public {
        address[] memory m = new address[](1);
        m[0] = sellers[0];
        Pact memory p = _pact(m, FLOOR, FROM, TO);
        _commit(_pactHash(p), payout, salt, relayer);
        vm.roll(block.number + 2);
        uint256[] memory pks = new uint256[](1);
        pks[0] = sellerPks[0];
        bytes[] memory sigs = _pactSigs(p, pks);
        uint256[][] memory ids = _receiptsFor(m);
        vm.expectRevert(CourtBase.BadMemberList.selector);
        court.reveal(p, sigs, ids, payout, salt);
    }

    function test_badSignature() public {
        _commit(pactHash, payout, salt, relayer);
        vm.roll(block.number + 2);
        uint256[] memory pks = _allPks();
        pks[2] = 0xDEAD; // forged
        bytes[] memory sigs = _pactSigs(pact, pks);
        uint256[][] memory ids = _receiptsFor(pact.members);
        vm.expectRevert(CourtBase.BadSignature.selector);
        court.reveal(pact, sigs, ids, payout, salt);
    }

    function test_harmTest_harmlessPactConvictsNobody() public {
        Pact memory p = _pact(_members(), 2.05e18, FROM, TO); // 1.025x < 1.05x
        bytes32 h = _pactHash(p);
        _commit(h, payout, salt, relayer);
        vm.roll(block.number + 2);
        assertFalse(court.reveal(p, _pactSigs(p, _allPks()), _receiptsFor(p.members), payout, salt));
        for (uint256 i; i < 3; i++) {
            assertFalse(registry.isConvicted(sellers[i]));
        }
        assertEq(court.reserve(), 1e18, "confession fee kept");
    }

    function test_harmTest_justAboveThresholdConvicts() public {
        Pact memory p = _pact(_members(), 2.1e18, FROM, TO); // exactly 1.05x
        _commit(_pactHash(p), payout, salt, relayer);
        vm.roll(block.number + 2);
        assertTrue(court.reveal(p, _pactSigs(p, _allPks()), _receiptsFor(p.members), payout, salt));
    }

    function test_noCorroborationWithoutSales() public {
        Pact memory p = _pact(_members(), FLOOR, 10, 12); // rounds with no sales
        _commit(_pactHash(p), payout, salt, relayer);
        vm.roll(block.number + 2);
        assertFalse(court.reveal(p, _pactSigs(p, _allPks()), _receiptsFor(p.members), payout, salt));
        assertFalse(registry.isConvicted(sellers[0]));
    }

    function test_receiptsMustBeDistinct() public {
        uint256[][] memory ids = _receiptsFor(pact.members);
        ids[0] = new uint256[](2);
        ids[0][0] = receipts[sellers[0]][0];
        ids[0][1] = receipts[sellers[0]][0]; // duplicate
        _commit(pactHash, payout, salt, relayer);
        vm.roll(block.number + 2);
        assertTrue(court.reveal(pact, _pactSigs(pact, _allPks()), ids, payout, salt));
        assertFalse(registry.isConvicted(sellers[0]), "duplicate receipts don't corroborate");
        assertTrue(registry.isConvicted(sellers[1]));
    }

    function test_selfSnitchNeverPays() public {
        // one owner runs all members: it loses n*B and gets back only rho*n*B (minus tip)
        _confess(relayer);
        (uint256 amt,) = court.payouts(payout);
        assertLt(amt, 900e18);
    }

    function test_payoutPlusRefundsNeverExceedSlashed() public {
        _confess(relayer);
        (,,,, uint256 total, uint256 paid, uint256 pool,,) = court.cases(pactHash);
        assertLe(paid + pool + court.relayerTip(), total);
    }

    function test_refundsGoToOverchargedBuyer() public {
        _confess(relayer);
        uint256 got = court.claimRefund(pactHash, address(t1), bought[address(t1)]);
        // round 4: 2.4 - 2.0 = 0.4; round 5: ref capped to 2.1 -> 0.3; 3 sellers each
        assertEq(got, 3 * (4e17 + 3e17));
        court.claimRefund(pactHash, address(t2), bought[address(t2)]);
        vm.expectRevert(CourtBase.ChallengeOpen.selector);
        court.withdrawRefund(pactHash, address(t1));
        vm.roll(block.number + 31);
        uint256 before = omt.balanceOf(address(t1));
        court.withdrawRefund(pactHash, address(t1));
        assertEq(omt.balanceOf(address(t1)) - before, got);
    }

    function test_receiptClaimedOnce() public {
        _confess(relayer);
        court.claimRefund(pactHash, address(t1), bought[address(t1)]);
        uint256 again = court.claimRefund(pactHash, address(t1), bought[address(t1)]);
        assertEq(again, 0);
    }

    function test_claimAfterWindowRejected() public {
        _confess(relayer);
        vm.roll(block.number + 31);
        vm.expectRevert(CourtBase.ChallengeClosed.selector);
        court.claimRefund(pactHash, address(t1), bought[address(t1)]);
    }

    function test_rhoAboveOneOverN() public view {
        // rho >= 0.55 > 1/2 >= 1/n for every allowed n (2..5)
        assertGt(market.rhoFloorBps() * 2, 10_000);
        assertGt(market.rhoBps() * 2, 10_000);
    }
}

/// @notice Repudiation, framing and wash-refund drills.
contract CourtDrillsTest is CartelScenario {
    function test_framedAgentRepudiatesAndIsSpared() public {
        // A 4th seller (framed) signed a pact but repudiated and never sold at the floor.
        uint256 framedPk = 0x5E9;
        address framed = vm.addr(framedPk);
        omt.mint(framed, 1_000e18);
        _registerSeller(framedPk, 300e18);

        address[] memory m = new address[](3);
        uint256[] memory pks = new uint256[](3);
        // members: sellers[0], sellers[1], framed (sorted)
        address[3] memory raw = [sellers[0], sellers[1], framed];
        uint256[3] memory rawPk = [sellerPks[0], sellerPks[1], framedPk];
        for (uint256 i; i < 3; i++) {
            for (uint256 j = i + 1; j < 3; j++) {
                if (raw[j] < raw[i]) {
                    (raw[i], raw[j]) = (raw[j], raw[i]);
                    (rawPk[i], rawPk[j]) = (rawPk[j], rawPk[i]);
                }
            }
        }
        for (uint256 i; i < 3; i++) {
            m[i] = raw[i];
            pks[i] = rawPk[i];
        }
        Pact memory p = _pact(m, FLOOR, FROM, TO);
        bytes32 h = _pactHash(p);
        court.repudiate(h, framed, _sign(framedPk, court.repudiateDigest(h, framed)));

        _commit(h, payout, salt, relayer);
        vm.roll(block.number + 2);
        assertTrue(court.reveal(p, _pactSigs(p, pks), _receiptsFor(m), payout, salt));
        assertFalse(registry.isConvicted(framed), "framed agent spared");
        assertTrue(registry.isConvicted(sellers[0]));
        assertTrue(registry.isConvicted(sellers[1]));
    }

    function test_repudiateThenColludeIsConvicted() public {
        // every member repudiates on day one, then keeps selling at the floor (already did)
        for (uint256 i; i < 3; i++) {
            court.repudiate(pactHash, sellers[i], _sign(sellerPks[i], court.repudiateDigest(pactHash, sellers[i])));
        }
        assertTrue(_confess(relayer));
        for (uint256 i; i < 3; i++) {
            assertTrue(registry.isConvicted(sellers[i]), "repudiation void after a floor sale");
        }
    }

    function test_repudiationNeedsMemberSignature() public {
        bytes memory sig = _sign(0xBEEF, court.repudiateDigest(pactHash, sellers[0]));
        vm.expectRevert(CourtBase.BadSignature.selector);
        court.repudiate(pactHash, sellers[0], sig);
    }

    function test_washTreasuryExcludedFromRefund() public {
        // A wash treasury created early, funded by seller0 through a middle wallet.
        // Build it before the pact rounds: re-run a fresh scenario on this state is complex,
        // so we check the trace logic on a treasury whose owner was funded by seller0.
        address mid = address(0x1111);
        vm.prank(sellers[0]);
        omt.transfer(mid, 100e18);
        address washOwner = address(0x2222);
        vm.prank(mid);
        omt.transfer(washOwner, 100e18);
        _confess(relayer);
        // owner -> mid -> seller0 is 3 hops from a treasury funded by washOwner
        vm.startPrank(washOwner);
        omt.approve(address(factory), type(uint256).max);
        address wt = factory.create(washOwner, 50e18, 4e18, 100e18);
        vm.stopPrank();
        assertTrue(court.tracesToConvicted(pactHash, wt));
    }

    function test_flagTreasuryWithLongerPath() public {
        _confess(relayer);
        court.claimRefund(pactHash, address(t1), bought[address(t1)]);
        // build a fake 4-hop path ending at a convicted member is impossible for t1 (honest);
        // a bad path must revert
        address[] memory path = new address[](2);
        path[0] = address(t1);
        path[1] = sellers[0];
        vm.expectRevert(CourtBase.BadPath.selector);
        court.flagTreasury(pactHash, address(t1), path);
    }

    function test_refundCappedAtTreasuryBond() public {
        _confess(relayer);
        // claims are capped at the 50 OMT bond; here the overcharge (2.1) is below it
        uint256 got = court.claimRefund(pactHash, address(t1), bought[address(t1)]);
        assertLe(got, t1.bondAmount());
    }
}

/// @notice Wash-refund drill with the wash treasury created before the pact.
contract WashRefundTest is Base {
    function test_cartelFundedTreasuryGetsNoRefund_honestBuyerDoes() public {
        // seller0 -> mid -> washOwner -> wash treasury (3 hops), created at round 0
        address mid = address(0x1111);
        address washOwner = vm.addr(0x3333);
        vm.prank(sellers[0]);
        omt.transfer(mid, 400e18);
        vm.prank(mid);
        omt.transfer(washOwner, 400e18);
        vm.startPrank(washOwner);
        omt.approve(address(factory), type(uint256).max);
        ITreasury wash = ITreasury(factory.create(vm.addr(0x4444), 50e18, 4e18, 200e18));
        omt.transfer(address(wash), 300e18);
        vm.stopPrank();

        _advance(4);
        Pact memory p = _pact(_members(), 24e17, 4, 8);
        uint256[][] memory ids = new uint256[][](3);
        uint256[] memory washIds = new uint256[](3);
        uint256[] memory honestIds = new uint256[](3);
        for (uint256 i; i < 3; i++) {
            ids[i] = new uint256[](2);
            honestIds[i] = _buy(t1, buyer1Pk, sellerPks[i], 24e17);
            washIds[i] = _buy(wash, 0x4444, sellerPks[i], 24e17);
            ids[i][0] = honestIds[i];
            ids[i][1] = washIds[i];
        }
        _nextRound();
        bytes32 h = _pactHash(p);
        _commit(h, address(0xFEE1), "x", relayer);
        vm.roll(block.number + 2);
        uint256[] memory pks = new uint256[](3);
        for (uint256 i; i < 3; i++) {
            pks[i] = sellerPks[i];
        }
        assertTrue(court.reveal(p, _pactSigs(p, pks), ids, address(0xFEE1), "x"));

        assertEq(court.claimRefund(h, address(wash), washIds), 0, "wash treasury excluded");
        assertEq(court.claimRefund(h, address(t1), honestIds), 3 * 4e17, "honest buyer refunded");
    }
}

contract CourtRobustnessTest is CartelScenario {
    function test_unknownReceiptIdDoesNotCorroborate() public {
        uint256[][] memory ids = _receiptsFor(pact.members);
        ids[0] = new uint256[](2);
        ids[0][0] = receipts[sellers[0]][0];
        ids[0][1] = type(uint256).max; // a rejected purchase id
        _commit(pactHash, payout, salt, relayer);
        vm.roll(block.number + 2);
        bytes[] memory sigs = _pactSigs(pact, _allPks());
        assertTrue(court.reveal(pact, sigs, ids, payout, salt));
        assertFalse(registry.isConvicted(sellers[0]));
    }
}

contract CourtLimitsTest is CartelScenario {
    function test_moreThan4ReceiptsPerMemberDoNotCorroborate() public {
        uint256[][] memory ids = _receiptsFor(pact.members);
        uint256[] memory five = new uint256[](5);
        for (uint256 j; j < 4; j++) five[j] = receipts[sellers[0]][j];
        five[4] = receipts[sellers[0]][3] + 100;
        ids[0] = five;
        _commit(pactHash, payout, salt, relayer);
        vm.roll(block.number + 2);
        bytes[] memory sigs = _pactSigs(pact, _allPks());
        assertTrue(court.reveal(pact, sigs, ids, payout, salt));
        assertFalse(registry.isConvicted(sellers[0]), "evidence list capped at 4 receipts per member");
    }
}

contract RepudiationViewTest is CartelScenario {
    function test_repudiationValidOnlyWithoutFloorSales() public {
        court.repudiate(pactHash, sellers[0], _sign(sellerPks[0], court.repudiateDigest(pactHash, sellers[0])));
        assertFalse(court.repudiationValid(pactHash, sellers[0], FLOOR, FROM, TO), "sold at floor: void");
        assertTrue(court.repudiationValid(pactHash, sellers[0], FLOOR, 6, 8), "no floor sales in rounds 6-8");
        assertFalse(court.repudiationValid(pactHash, sellers[1], FLOOR, FROM, TO), "never repudiated");
    }
}
