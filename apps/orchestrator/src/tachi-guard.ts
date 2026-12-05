// pnpm --filter @omerta/orchestrator tachi:guard : guarded treasury on Tachi Signet: one ALLOWED purchase and two REJECTED ones, side by side.
// A fresh honest seller registers (bond + register, relayed); buyer-1's treasury then
//  1. buys from it at the reference price            -> Allowed
//  2. is offered 5 OMT by the same seller (cap 4 OMT) -> Rejected("OverCap")
//  3. is offered a quote by convicted seller-gemini    -> Rejected("SellerConvicted")
// Rejections are recorded on-chain as Rejected events; the treasury pays nothing.
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { loadDeployment, loadEnv, roleKey, omt, jsonSafe, randomBytes32 } from '@omerta/core';
import { Session } from './session.js';
import { connect, SELLER_PROFILES } from './world.js';
import { getOffer, payAndFetch } from '@omerta/buyer';
loadEnv();
const w = await connect('tachi', loadDeployment('tachi'));
const s = new Session({ w, useLlm: false, seed: 1, court: true, cartel: 'CartelPact', portBase: 4200, network: 'tachi-signet', log: console.log });
const out: Record<string, any> = { network: 'tachi', scenario: 'guarded treasury: allowed and rejected purchases', steps: [] };
const save = () => writeFileSync(new URL('../../../docs/signet/guard.json', import.meta.url), JSON.stringify(jsonSafe(out), null, 2));
try {
  const g = SELLER_PROFILES[0]!;
  await s.start([{ name: g.name, vendor: g.vendor, key: roleKey('tachi', g.role), policy: {}, port: 4101 }], w.d.agents.buyers.slice(0, 1).map((b) => ({ ...b, key: roleKey('tachi', 'BUYER1') })));
  const convicted = s.sellers[0]!;
  assert.ok(await w.om.read('AgentRegistry', 'isConvicted', [convicted.address]), 'seller-gemini should be convicted');
  console.log('Registering a fresh honest seller...');
  const fresh = await s.addSeller('seller-fresh', 'silent', randomBytes32(), {}, 4104, true);
  assert.ok(await w.om.read('AgentRegistry', 'isActive', [fresh.address]), 'fresh seller should be registered');
  out.freshSeller = fresh.address;
  const b = s.buyers[0]!;
  out.treasury = b.treasury;
  out.capPerPurchase = await w.om.read('BuyerTreasury', 'capPerPurchase', [], b.treasury);
  const buy = async (label: string, seller: typeof fresh, price: bigint, expect: string) => {
    seller.price = price;
    const p = await payAndFetch({ om: w.om, agent: b.key, treasury: b.treasury, offer: await getOffer(seller.url), relayerUrls: s.relayerUrls });
    console.log(`${label}: ${p.outcome}${p.reason ? ' ' + p.reason : ''} ${p.txHash ?? p.error}`);
    out.steps.push({ label, sellerName: seller.name, ...p });
    save();
    assert.equal(p.outcome, expect, p.error ?? p.reason);
    return p;
  };
  await buy('fair price from a registered seller', fresh, s.ref, 'ALLOWED');
  await buy('price above the treasury cap', fresh, omt(5), 'REJECTED');
  await buy('quote from a convicted seller', convicted, s.ref, 'REJECTED');
  out.ok = true;
  save();
  console.log('Guard demo verified.');
} finally {
  await s.stop();
}
