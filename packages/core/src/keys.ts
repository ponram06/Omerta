import { schnorr, secp256k1 } from "@noble/curves/secp256k1";
import { bech32m } from "@scure/base";
import { type Hex, bytesToHex, hexToBytes, toHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

/**
 * Generates a secp256k1 key whose public key has an EVEN y coordinate.
 * BIP-340 (Tachi) identifies keys by x-only pubkey, which implies even y. With an even-y
 * key, the Ethereum address viem derives equals Tachi's msg.sender (evmAddressFromPubKey),
 * so EIP-712 signatures and Tachi transactions agree on one identity.
 */
export function generateEvenYKey(): Hex {
  for (;;) {
    const sk = secp256k1.utils.randomPrivateKey();
    const pub = secp256k1.getPublicKey(sk, true);
    if (pub[0] === 0x02) return toHex(sk);
  }
}

export function isEvenY(pk: Hex): boolean {
  return secp256k1.getPublicKey(hexToBytes(pk), true)[0] === 0x02;
}

export function xOnlyPubKey(pk: Hex): Hex {
  return bytesToHex(schnorr.getPublicKey(hexToBytes(pk)));
}

export function evmAddress(pk: Hex): `0x${string}` {
  return privateKeyToAccount(pk).address;
}

/** BIP-86 key-path taproot address (tb1p... on signet) for an x-only internal key. */
export function taprootAddress(xOnly: Hex, hrp = "tb"): string {
  const P = schnorr.utils.lift_x(BigInt(xOnly));
  const t = schnorr.utils.taggedHash("TapTweak", hexToBytes(xOnly));
  const Q = P.add(secp256k1.ProjectivePoint.BASE.multiply(BigInt(bytesToHex(t)) % secp256k1.CURVE.n));
  const qx = hexToBytes(toHex(Q.toAffine().x, { size: 32 }));
  return bech32m.encode(hrp, [1, ...bech32m.toWords(qx)]);
}

/** BIP-340 Schnorr signer for Tachi transactions. */
export function schnorrSign(pk: Hex, digest: Uint8Array): Uint8Array {
  return schnorr.sign(digest, hexToBytes(pk));
}
