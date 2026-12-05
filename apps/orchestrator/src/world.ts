// Role keys and a ready-to-use connection to a deployed Omerta system.
import {
  AnvilReader,
  AnvilSender,
  type ChainReader,
  type ChainSender,
  type Deployment,
  type NetworkKind,
  Omerta,
  type Roles,
  deployAll,
  makeReader,
  makeSender,
  omt,
  roleKey,
} from "@omerta/core";
import { privateKeyToAccount } from "viem/accounts";

export const SELLER_PROFILES = [
  { role: "SELLER1", name: "seller-gemini", vendor: "gemini", port: 4101 },
  { role: "SELLER2", name: "seller-groq", vendor: "groq", port: 4102 },
  { role: "SELLER3", name: "seller-openrouter", vendor: "openrouter", port: 4103 },
] as const;

export const BUYER_PROFILES = [
  { role: "BUYER1", name: "buyer-1" },
  { role: "BUYER2", name: "buyer-2" },
] as const;

export const PORTS = { relayer1: 4201, relayer2: 4202, backroom: 4301, indexer: 4400 } as const;

export function rolesFor(
  kind: NetworkKind,
  deployer: ChainSender,
  relayers: [ChainSender, ChainSender],
  sellerPortBase?: number,
  host = "127.0.0.1",
): Roles {
  return {
    deployer,
    relayers,
    backroom: privateKeyToAccount(roleKey(kind, "BACKROOM")),
    sellers: SELLER_PROFILES.map((s, i) => ({
      name: s.name,
      vendor: s.vendor,
      key: roleKey(kind, s.role),
      endpoint: `http://${host}:${sellerPortBase ? sellerPortBase + i : s.port}`,
    })),
    buyers: BUYER_PROFILES.map((b) => ({ name: b.name, key: roleKey(kind, b.role), ownerKey: roleKey(kind, "OWNER") })),
  };
}

export interface World {
  kind: NetworkKind;
  reader: ChainReader;
  deployer: ChainSender;
  relayers: [ChainSender, ChainSender];
  d: Deployment;
  om: Omerta;
}

/** Deploy a fresh system on Anvil at rpcUrl. */
export async function deployLocal(
  rpcUrl: string,
  o: { roundLength?: number; sellerPortBase?: number; deposit?: bigint; log?: (s: string) => void } = {},
): Promise<World> {
  const reader = new AnvilReader(rpcUrl);
  const deployer = new AnvilSender(reader, roleKey("local", "DEPLOYER"));
  const relayers: [ChainSender, ChainSender] = [
    new AnvilSender(reader, roleKey("local", "RELAYER1")),
    new AnvilSender(reader, roleKey("local", "RELAYER2")),
  ];
  const d = await deployAll(reader, rolesFor("local", deployer, relayers, o.sellerPortBase), {
    retaliationDeposit: o.deposit,
    network: "local",
    chainId: 31337,
    roundLength: o.roundLength ?? 60,
    initialReference: omt(2),
    log: o.log,
  });
  return { kind: "local", reader, deployer, relayers, d, om: new Omerta(reader, d) };
}

/** Connect to an existing deployment (local or Tachi). */
export async function connect(kind: NetworkKind, d: Deployment, reader?: ChainReader): Promise<World> {
  const r = reader ?? makeReader(kind);
  const deployer = await makeSender(kind, r, "DEPLOYER");
  const relayers: [ChainSender, ChainSender] = [await makeSender(kind, r, "RELAYER1"), await makeSender(kind, r, "RELAYER2")];
  const om = new Omerta(r, d);
  for (const b of d.agents.buyers) om.registerTreasury(b.treasury);
  return { kind, reader: r, deployer, relayers, d, om };
}
