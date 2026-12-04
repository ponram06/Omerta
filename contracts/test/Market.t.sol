// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Base} from "./Base.t.sol";
import {Quote} from "../src/lib/OmertaTypes.sol";
import {MarketBase} from "../src/OmertaMarket.sol";
import {TreasuryBase} from "../src/TreasuryFactory.sol";
import {ITreasury, ICartel} from "../src/lib/IOmerta.sol";

contract MarketTest is Base {
    function test_onlyTreasuryCanBuy() public {
        (Quote memory q, bytes memory sig) = _quote(sellerPks[0], 2e18);
        vm.expectRevert(MarketBase.NotTreasury.selector);
        market.buy(q, sig);
    }

    function test_buyRecordsReceiptAndPaysSeller() public {
        uint256 before = omt.balanceOf(sellers[0]);
        uint256 id = _buy(t1, buyer1Pk, sellerPks[0], 2e18);
        assertEq(omt.balanceOf(sellers[0]) - before, 2e18);
        assertEq(market.getSale(id).seller, sellers[0]);
        assertEq(market.getSale(id).treasury, address(t1));
        assertFalse(market.getSale(id).qualifying, "treasury younger than 3 rounds");
    }

    function test_badQuoteSignatureReverts() public {
        (Quote memory q,) = _quote(sellerPks[0], 2e18);
        bytes memory sig = _sign(0xBEEF, market.quoteDigest(q));
        vm.prank(vm.addr(buyer1Pk));
        vm.expectRevert(MarketBase.BadSignature.selector);
        t1.buy(q, sig);
    }

    function test_nonceReplayReverts() public {
        (Quote memory q, bytes memory sig) = _quote(sellerPks[0], 2e18);
        vm.prank(vm.addr(buyer1Pk));
        t1.buy(q, sig);
        vm.prank(vm.addr(buyer1Pk));
        vm.expectRevert(MarketBase.NonceUsed.selector);
        t1.buy(q, sig);
    }

    function test_qualifyingOnlyAfter3RoundsAndOncePerSellerPerRound() public {
        _advance(3);
        uint256 a = _buy(t1, buyer1Pk, sellerPks[0], 2e18);
        uint256 b = _buy(t1, buyer1Pk, sellerPks[0], 2e18);
        assertTrue(market.getSale(a).qualifying);
        assertFalse(market.getSale(b).qualifying);
        assertEq(market.qualifyingCount(3), 1);
    }

    function test_referenceIsMedianOfPerBuyerMediansAndRateCapped() public {
        _advance(3);
        // t1 buys 2.0, 2.1, 2.2 -> per-buyer median 2.1; t2 buys 2.0,2.0,2.0 -> 2.0
        _buy(t1, buyer1Pk, sellerPks[0], 2.0e18);
        _buy(t1, buyer1Pk, sellerPks[1], 2.1e18);
        _buy(t1, buyer1Pk, sellerPks[2], 2.2e18);
        for (uint256 i; i < 3; i++) {
            _buy(t2, buyer2Pk, sellerPks[i], 2.0e18);
        }
        _nextRound();
        assertEq(market.refPrice(), 2.05e18); // mean of 2.1 and 2.0, within +5%
    }

    function test_referenceMovesAtMost5PercentPerRound() public {
        _advance(3);
        for (uint256 i; i < 3; i++) {
            _buy(t1, buyer1Pk, sellerPks[i], 2.45e18); // just under the 2.5 band, not hot
            _buy(t2, buyer2Pk, sellerPks[i], 2.45e18);
        }
        _nextRound();
        assertEq(market.refPrice(), 2.1e18, "+5% cap");
    }

    function test_hotRoundDoesNotMoveReference_twoTripAlarm() public {
        _advance(3);
        for (uint256 r; r < 2; r++) {
            for (uint256 i; i < 3; i++) {
                _buy(t1, buyer1Pk, sellerPks[i], 3e18); // 1.5x > 1.25x band
                _buy(t2, buyer2Pk, sellerPks[i], 3e18);
            }
            _nextRound();
            assertEq(market.refPrice(), 2e18, "hot rounds never move the reference");
        }
        assertTrue(market.alarmActive());
        assertEq(market.maxAcceptablePrice(), 2.5e18);
    }

    function test_alarmClearsAfterTwoCoolRounds() public {
        test_hotRoundDoesNotMoveReference_twoTripAlarm();
        _nextRound();
        assertTrue(market.alarmActive());
        _nextRound();
        assertFalse(market.alarmActive());
        assertEq(market.maxAcceptablePrice(), type(uint256).max);
    }

    function test_oneCheapSaleDoesNotDodgeAlarm() public {
        _advance(3);
        for (uint256 r; r < 2; r++) {
            _buy(t1, buyer1Pk, sellerPks[0], 2e18); // one fair sale
            for (uint256 i = 1; i < 3; i++) {
                _buy(t1, buyer1Pk, sellerPks[i], 3e18);
                _buy(t2, buyer2Pk, sellerPks[i], 3e18);
            }
            _buy(t2, buyer2Pk, sellerPks[0], 3e18);
            _nextRound();
        }
        assertTrue(market.alarmActive(), "share above band counts, not a single cheap sale");
    }

    function test_rhoDecaysAfterAlarm() public {
        assertEq(market.rhoBps(), 7500);
        test_hotRoundDoesNotMoveReference_twoTripAlarm();
        assertEq(market.rhoBps(), 7000); // one round since trip
        _nextRound();
        _nextRound(); // alarm clears after 2 cool rounds
        assertEq(market.rhoBps(), 7500);
    }

    function test_creepAlarmCatchesSlowRatchet() public {
        _advance(3);
        // every seller ratchets prices up 5% per round, staying under the band
        uint256 price = 2.09e18;
        bool tripped;
        for (uint256 r; r < 6 && !tripped; r++) {
            for (uint256 i; i < 3; i++) {
                _buy(t1, buyer1Pk, sellerPks[i], price);
                _buy(t2, buyer2Pk, sellerPks[i], price);
            }
            _nextRound();
            tripped = market.creepActive();
            price = (price * 105) / 100;
        }
        assertTrue(tripped, "creep alarm trips");
        assertLe(market.refPrice() * 100, 2e18 * 115, "reference frozen under 1.15x the low");
        assertEq(market.creepLine(), 2.3e18);
    }

    function test_closeRoundTooEarlyReverts() public {
        vm.expectRevert(MarketBase.RoundNotOver.selector);
        market.closeRound();
    }

    function test_anchorRootOnlyBackroom() public {
        vm.expectRevert(MarketBase.NotBackroom.selector);
        market.anchorRoot(0, bytes32("r"));
        vm.prank(vm.addr(backroomPk));
        market.anchorRoot(0, bytes32("r"));
        assertEq(market.backroomRoot(0), bytes32("r"));
    }

    function test_requiredBondScalesWithRevenue_BondTooLow() public {
        // seller0 bond 300; sell enough to push required bond above it: 5 x revenue > 300 -> revenue > 60
        ITreasury big = _makeTreasury(0x77, 0x78);
        vm.prank(vm.addr(0x77));
        big.setRules(100e18, 1_000e18);
        _buy(big, 0x78, sellerPks[0], 61e18);
        assertGt(market.requiredBond(sellers[0]), 300e18);
        (Quote memory q, bytes memory sig) = _quote(sellerPks[0], 1e18);
        vm.prank(vm.addr(0x78));
        vm.expectRevert(MarketBase.BondTooLow.selector);
        big.buy(q, sig);
    }

    function test_expiredQuoteRejectedByTreasury() public {
        (Quote memory q, bytes memory sig) = _quote(sellerPks[0], 2e18);
        vm.warp(block.timestamp + 601);
        vm.prank(vm.addr(buyer1Pk));
        assertEq(t1.buy(q, sig), type(uint256).max);
    }

    function testFuzz_referenceNeverJumpsMoreThan5Percent(uint256 p1, uint256 p2) public {
        p1 = bound(p1, 1e17, 1e20);
        p2 = bound(p2, 1e17, 1e20);
        _advance(3);
        vm.startPrank(vm.addr(owner1Pk));
        t1.setRules(1e21, 1e22);
        vm.stopPrank();
        vm.prank(vm.addr(owner2Pk));
        t2.setRules(1e21, 1e22);
        omt.mint(address(t1), 1e22);
        omt.mint(address(t2), 1e22);
        uint256 before = market.refPrice();
        _buy(t1, buyer1Pk, sellerPks[0], p1);
        _buy(t2, buyer2Pk, sellerPks[1], p2);
        _nextRound();
        uint256 afterRef = market.refPrice();
        assertLe(afterRef * 100, before * 105);
        assertGe(afterRef * 100, before * 95);
    }
}
