// Deploys the whole Omerta system with one deployer key, then sets up agents through the
// relayers (agents only sign). Shared by `pnpm local` (Anvil) and `pnpm tachi:deploy`.
import { type Abi, type Address, type Hex, type LocalAccount, encodeFunctionData, zeroAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { artifacts, facetArtifacts, type ContractName, type FacetName } from "./artifacts.js";
import type { ChainReader, ChainSender, TxResult } from "./chain.js";
import { Omerta, saveDeployment } from "./contracts.js";
import { SERVICE } from "./eip712.js";
import { omt } from "./math.js";
import type { Deployment } from "./types.js";

export interface DeployOptions {
  network: "local" | "tachi";
  chainId: number;
  roundLength: number; // seconds
  initialReference: bigint;
  /** RetaliatingCartel deposit per member (arms C1/C2); default 200 OMT. */
  retaliationDeposit?: bigint;
  log?: (s: string) => void;
}

function must(r: TxResult, what: string): TxResult {
  if (r.status !== "success") throw new Error(`${what} failed: ${r.error ?? r.hash}`);
  return r;
}

async function deployUnit(s: ChainSender, unit: FacetName, args: readonly unknown[], units: Record<string, Address>) {
  const a = facetArtifacts[unit];
  const r = must(await s.deploy(a.abi as unknown as Abi, a.bytecode as Hex, args), `deploy ${unit}`);
  if (!r.contractAddress) throw new Error(`deploy ${unit}: no contract address`);
  units[unit] = r.contractAddress;
  return r.contractAddress;
}

/** Deploy a logical contract: a single unit, or a facet chain last-to-first (next is immutable). */
export async function deployLogical(
  s: ChainSender,
  name: ContractName,
  args: readonly unknown[] = [],
  units: Record<string, Address> = {},
  label = name,
): Promise<Address> {
  const facets = artifacts[name].facets as readonly FacetName[];
  if (facets.length === 1) return deployUnit(s, facets[0]!, args, units);
  let next: Address = zeroAddress;
  for (const f of [...facets].reverse()) {
    const prev = units[f];
    next = await deployUnit(s, f, [next], units);
    if (label !== name) {
      units[`${label}.${f}`] = next;
      if (prev) units[f] = prev;
      else delete units[f];
    }
  }
  return next;
}

function call(s: ChainSender, to: Address, name: ContractName, fn: string, args: readonly unknown[]) {
  return s.send(to, encodeFunctionData({ abi: artifacts[name].abi as Abi, functionName: fn, args } as never));
}

export interface Roles {
  deployer: ChainSender;
  relayers: [ChainSender, ChainSender];
  backroom: LocalAccount;
  sellers: { name: string; vendor: string; key: Hex; endpoint: string }[];
  buyers: { name: string; key: Hex; ownerKey: Hex }[];
}

/** Deploy, wire, fund and register everything. Returns (and saves) the deployment. */
export async function deployAll(reader: ChainReader, roles: Roles, o: DeployOptions): Promise<Deployment> {
  const log = o.log ?? (() => {});
  const D = roles.deployer;
  const units: Record<string, Address> = {};

  log("deploying contracts (every unit < 1M gas)");
  const fwd = await deployLogical(D, "RelayForwarder", [], units);
  const token = await deployLogical(D, "OMT", [fwd], units);
  const market = await deployLogical(D, "OmertaMarket", [], units);
  const registry = await deployLogical(D, "AgentRegistry", [], units);
  const court = await deployLogical(D, "OmertaCourt", [], units);
  const bond = await deployLogical(D, "OmertaBond", [fwd, token], units);
  const impl = await deployLogical(D, "BuyerTreasury", [], units);
  const factory = await deployLogical(D, "TreasuryFactory", [fwd, impl, token, market, registry, bond, omt(50)], units);
  const cartel = await deployLogical(D, "CartelPact", [], units, "CartelPact");
  const retaliating = await deployLogical(D, "CartelPact", [], units, "RetaliatingCartel");

  log("initialising facets and wiring");
  must(
    await call(D, market, "OmertaMarket", "init", [
      fwd, token, BigInt(o.roundLength), o.initialReference, registry, bond, factory, roles.backroom.address,
    ]),
    "market.init",
  );
  must(await call(D, registry, "AgentRegistry", "init", [fwd, court, bond, market]), "registry.init");
  must(await call(D, court, "OmertaCourt", "init", [token, market, bond, registry, factory]), "court.init");
  must(await call(D, bond, "OmertaBond", "wire", [court, market]), "bond.wire");
  must(await call(D, cartel, "CartelPact", "init", [fwd, token, court, market, omt(20), false]), "cartel.init");
  must(await call(D, retaliating, "CartelPact", "init", [fwd, token, court, market, o.retaliationDeposit ?? omt(200), true]), "retaliating.init");

  const sellerAccts = roles.sellers.map((x) => ({ ...x, acct: privateKeyToAccount(x.key) }));
  const buyerAccts = roles.buyers.map((x) => ({ ...x, acct: privateKeyToAccount(x.key), owner: privateKeyToAccount(x.ownerKey) }));

  const d: Deployment = {
    network: o.network,
    chainId: o.chainId,
    deployedAt: new Date().toISOString(),
    roundLength: o.roundLength,
    initialReference: o.initialReference.toString(),
    contracts: {
      RelayForwarder: fwd,
      OMT: token,
      AgentRegistry: registry,
      OmertaBond: bond,
      OmertaMarket: market,
      TreasuryFactory: factory,
      OmertaCourt: court,
      CartelPact: cartel,
      RetaliatingCartel: retaliating,
    },
    units,
    agents: {
      sellers: sellerAccts.map((x) => ({ name: x.name, address: x.acct.address, vendor: x.vendor, endpoint: x.endpoint })),
      buyers: [],
      relayers: [roles.relayers[0].address, roles.relayers[1].address],
      backroom: roles.backroom.address,
      deployer: D.address,
    },
  };
  const om = new Omerta(reader, d);
  const [R1, R2] = roles.relayers;

  log("minting test OMT (deployer is the faucet)");
  for (const r of roles.relayers) must(await om.call(D, "OMT", "mint", [r.address, omt(100)]), "mint relayer");
  for (const s of sellerAccts) must(await om.call(D, "OMT", "mint", [s.acct.address, omt(1000)]), "mint seller");
  const owners = new Map<string, LocalAccount>();
  for (const b of buyerAccts) owners.set(b.owner.address, b.owner);
  for (const ow of owners.values()) must(await om.call(D, "OMT", "mint", [ow.address, omt(1000 * buyerAccts.length)]), "mint owner");

  log("relayers approve the court (they pay the 1 OMT confession fee at commit)");
  for (const r of roles.relayers) must(await om.call(r, "OMT", "approve", [court, 2n ** 255n]), "relayer approve");

  log("sellers bond and register (agents sign, relayers submit)");
  for (const [i, s] of sellerAccts.entries()) {
    const rel = i % 2 === 0 ? R1 : R2;
    must(await om.forward(s.acct, rel, "OMT", "approve", [bond, 2n ** 255n]), "seller approve bond");
    must(await om.forward(s.acct, rel, "OmertaBond", "deposit", [omt(300)]), "seller deposit");
    must(await om.forward(s.acct, rel, "AgentRegistry", "register", [SERVICE, s.endpoint]), "seller register");
    must(await om.forward(s.acct, rel, "OMT", "approve", [cartel, 2n ** 255n]), "seller approve cartel");
    must(await om.forward(s.acct, rel, "OMT", "approve", [retaliating, 2n ** 255n]), "seller approve retaliating");
  }

  log("owners open bonded buyer treasuries");
  for (const [i, b] of buyerAccts.entries()) {
    const rel = i % 2 === 0 ? R1 : R2;
    must(await om.forward(b.owner, rel, "OMT", "approve", [factory, 2n ** 255n]), "owner approve factory");
    const r = must(await om.forward(b.owner, rel, "TreasuryFactory", "create", [b.acct.address, omt(50), omt(4), omt(200)]), "create treasury");
    const ev = om.decode(r.logs).find((e) => e.event === "TreasuryCreated");
    const treasury = ev?.args.treasury as Address | undefined;
    if (!treasury) throw new Error("TreasuryCreated event not found");
    om.registerTreasury(treasury);
    must(await om.forward(b.owner, rel, "OMT", "transfer", [treasury, omt(300)]), "fund treasury");
    d.agents.buyers.push({ name: b.name, agent: b.acct.address, owner: b.owner.address, treasury });
  }

  saveDeployment(d);
  log(`deployment saved (${Object.keys(units).length} units)`);
  return d;
}
