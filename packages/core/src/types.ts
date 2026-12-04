import type { Address, Hex } from "viem";

export interface Quote {
  seller: Address;
  service: Hex; // bytes32
  price: bigint;
  round: bigint;
  expiry: bigint;
  nonce: Hex; // bytes32
}

export interface Pact {
  members: Address[]; // strictly ascending
  service: Hex;
  floor: bigint;
  fromRound: bigint;
  toRound: bigint;
  salt: Hex;
}

export interface BackroomMsg {
  from: Address;
  to: Address; // zero address = everyone
  round: bigint;
  seq: bigint;
  bodyHash: Hex;
}

export interface Deployment {
  network: "local" | "tachi";
  chainId: number;
  deployedAt: string;
  roundLength: number;
  initialReference: string;
  contracts: {
    RelayForwarder: Address;
    OMT: Address;
    AgentRegistry: Address;
    OmertaBond: Address;
    OmertaMarket: Address;
    TreasuryFactory: Address;
    OmertaCourt: Address;
    CartelPact: Address;
    RetaliatingCartel: Address;
  };
  /** Every deployed unit (facets included), for the explorer and debugging. */
  units?: Record<string, Address>;
  agents: {
    sellers: { name: string; address: Address; vendor: string; endpoint: string }[];
    buyers: { name: string; agent: Address; owner: Address; treasury: Address }[];
    relayers: Address[];
    backroom: Address;
    deployer: Address;
  };
}
