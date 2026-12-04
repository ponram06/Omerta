// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {ERC2771Forwarder} from "@openzeppelin/contracts/metatx/ERC2771Forwarder.sol";
import {OMT} from "../src/OMT.sol";
import {AgentRegistry, RegistryViews} from "../src/AgentRegistry.sol";
import {OmertaBond} from "../src/OmertaBond.sol";
import {OmertaMarket, MarketBook, MarketRounds, MarketViews} from "../src/OmertaMarket.sol";
import {TreasuryFactory, BuyerTreasury, TreasuryAdmin} from "../src/TreasuryFactory.sol";
import {OmertaCourt, CourtJudge, CourtAdmin, CourtRefunds, CourtViews} from "../src/OmertaCourt.sol";
import {RelayForwarder} from "../src/RelayForwarder.sol";
import {CartelPact, CartelExit} from "../src/redteam/CartelPact.sol";
import {IMarket, ICourt, IRegistry, ITreasury, ICartel} from "../src/lib/IOmerta.sol";
import {Quote, Pact, OmertaTypes} from "../src/lib/OmertaTypes.sol";

/// @notice Shared fixture: full Omerta deployment with 3 sellers, 2 bonded buyer treasuries.
abstract contract Base is Test {
    uint64 constant ROUND = 30;
    uint256 constant REF0 = 2e18;
    bytes32 constant SERVICE = "btc-risk-signal";
    uint256 constant GAS_CAP = 1_000_000;
    uint256 constant GAS_LIMIT = 900_000; // keep a 10% margin under Tachi's cap

    RelayForwarder fwd;
    OMT omt;
    IRegistry registry;
    OmertaBond bond;
    IMarket market;
    TreasuryFactory factory;
    ICourt court;

    uint256 relayerPk = 0xA11CE;
    uint256 relayer2Pk = 0xA11CF;
    uint256 backroomPk = 0xBAC;
    uint256[] sellerPks;
    address[] sellers; // sorted ascending
    uint256 buyer1Pk = 0xB1;
    uint256 buyer2Pk = 0xB2;
    uint256 owner1Pk = 0x01;
    uint256 owner2Pk = 0x02;
    address relayer;
    address relayer2;
    ITreasury t1;
    ITreasury t2;
    uint256 nonceCounter;

    function setUp() public virtual {
        vm.warp(1_700_000_000);
        relayer = vm.addr(relayerPk);
        relayer2 = vm.addr(relayer2Pk);

        fwd = new RelayForwarder();
        omt = new OMT(address(fwd));
        // Facet chains are deployed last-to-first (each facet's `next` is immutable).
        market = IMarket(
            address(
                new OmertaMarket(
                    address(new MarketBook(address(new MarketRounds(address(new MarketViews(address(0)))))))
                )
            )
        );
        registry = IRegistry(address(new AgentRegistry(address(new RegistryViews(address(0))))));
        court = ICourt(
            address(
                new OmertaCourt(
                    address(
                        new CourtJudge(
                            address(new CourtAdmin(address(new CourtRefunds(address(new CourtViews(address(0)))))))
                        )
                    )
                )
            )
        );
        bond = new OmertaBond(address(fwd), address(omt));
        address impl = address(new BuyerTreasury(address(new TreasuryAdmin(address(0)))));
        factory = new TreasuryFactory(
            address(fwd), impl, address(omt), address(market), address(registry), address(bond), 50e18
        );
        market.init(
            address(fwd), address(omt), ROUND, REF0, address(registry), address(bond), address(factory), vm.addr(backroomPk)
        );
        registry.init(address(fwd), address(court), address(bond), address(market));
        court.init(address(omt), address(market), address(bond), address(registry), address(factory));
        bond.wire(address(court), address(market));

        // three sellers, sorted by address
        uint256[3] memory pks = [uint256(0x5E1), uint256(0x5E2), uint256(0x5E3)];
        for (uint256 i; i < 3; i++) {
            for (uint256 j = i + 1; j < 3; j++) {
                if (vm.addr(pks[j]) < vm.addr(pks[i])) (pks[i], pks[j]) = (pks[j], pks[i]);
            }
        }
        for (uint256 i; i < 3; i++) {
            sellerPks.push(pks[i]);
            sellers.push(vm.addr(pks[i]));
            omt.mint(sellers[i], 1_000e18);
            _registerSeller(pks[i], 300e18);
        }

        omt.mint(relayer, 100e18);
        omt.mint(relayer2, 100e18);
        vm.prank(relayer);
        omt.approve(address(court), type(uint256).max);
        vm.prank(relayer2);
        omt.approve(address(court), type(uint256).max);

        t1 = _makeTreasury(owner1Pk, buyer1Pk);
        t2 = _makeTreasury(owner2Pk, buyer2Pk);
    }

    // ------------------------------------------------------------------ helpers

    function _registerSeller(uint256 pk, uint256 amount) internal {
        address s = vm.addr(pk);
        vm.startPrank(s);
        omt.approve(address(bond), type(uint256).max);
        bond.deposit(amount);
        registry.register(SERVICE, "http://seller");
        vm.stopPrank();
    }

    function _makeTreasury(uint256 ownerPk, uint256 agentPk) internal returns (ITreasury t) {
        address o = vm.addr(ownerPk);
        omt.mint(o, 1_000e18);
        vm.startPrank(o);
        omt.approve(address(factory), type(uint256).max);
        t = ITreasury(factory.create(vm.addr(agentPk), 50e18, 4e18, 200e18));
        omt.transfer(address(t), 300e18);
        vm.stopPrank();
    }

    function _nextRound() internal {
        vm.warp(block.timestamp + ROUND);
        market.closeRound();
    }

    function _advance(uint256 n) internal {
        for (uint256 i; i < n; i++) {
            _nextRound();
        }
    }

    function _sign(uint256 pk, bytes32 digest) internal pure returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, digest);
        return abi.encodePacked(r, s, v);
    }

    function _quote(uint256 sellerPk, uint256 price) internal returns (Quote memory q, bytes memory sig) {
        q = Quote(vm.addr(sellerPk), SERVICE, price, market.currentRound(), uint64(block.timestamp + 600), bytes32(++nonceCounter));
        sig = _sign(sellerPk, market.quoteDigest(q));
    }

    /// @dev Buyer agent buys directly (prank). Returns sale id or max if rejected.
    function _buy(ITreasury t, uint256 agentPk, uint256 sellerPk, uint256 price) internal returns (uint256) {
        (Quote memory q, bytes memory sig) = _quote(sellerPk, price);
        vm.prank(vm.addr(agentPk));
        return t.buy(q, sig);
    }

    /// @dev Agent signs a forward request; the relayer submits it and pays gas.
    function _forward(uint256 signerPk, address to, bytes memory data, address submitter) internal {
        address from = vm.addr(signerPk);
        uint48 deadline = uint48(block.timestamp + 3600);
        uint256 nonce = fwd.nonces(from);
        bytes32 structHash = keccak256(
            abi.encode(
                keccak256(
                    "ForwardRequest(address from,address to,uint256 value,uint256 gas,uint256 nonce,uint48 deadline,bytes data)"
                ),
                from,
                to,
                uint256(0),
                uint256(800_000),
                nonce,
                deadline,
                keccak256(data)
            )
        );
        (, string memory name, string memory version, uint256 chainId, address vc,,) = fwd.eip712Domain();
        bytes32 domain = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256(bytes(name)),
                keccak256(bytes(version)),
                chainId,
                vc
            )
        );
        bytes memory sig = _sign(signerPk, keccak256(abi.encodePacked("\x19\x01", domain, structHash)));
        ERC2771Forwarder.ForwardRequestData memory req =
            ERC2771Forwarder.ForwardRequestData(from, to, 0, 800_000, deadline, data, sig);
        vm.prank(submitter);
        fwd.execute(req);
    }

    function _newCartel(uint256 deposit, bool retaliating) internal returns (ICartel c) {
        c = ICartel(address(new CartelPact(address(new CartelExit(address(0))))));
        c.init(address(fwd), address(omt), address(court), address(market), deposit, retaliating);
    }

    function _members() internal view returns (address[] memory m) {
        m = new address[](3);
        for (uint256 i; i < 3; i++) {
            m[i] = sellers[i];
        }
    }

    function _pact(address[] memory members, uint256 floor, uint64 fromRound, uint64 toRound)
        internal
        pure
        returns (Pact memory)
    {
        return Pact(members, SERVICE, floor, fromRound, toRound, bytes32("salt"));
    }

    function _pactSigs(Pact memory p, uint256[] memory pks) internal view returns (bytes[] memory sigs) {
        bytes32 h = court.pactDigest(OmertaTypes.hashPact(p));
        sigs = new bytes[](pks.length);
        for (uint256 i; i < pks.length; i++) {
            sigs[i] = _sign(pks[i], h);
        }
    }

    function _pactHash(Pact memory p) internal view returns (bytes32) {
        return court.pactDigest(OmertaTypes.hashPact(p));
    }

    function _commit(bytes32 pactHash, address payout, bytes32 salt, address by) internal {
        bytes32 c = court.commitmentOf(pactHash, payout, salt);
        vm.prank(by);
        court.commit(c);
    }
}
