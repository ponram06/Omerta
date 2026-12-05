# Showing the Signet demo

Open the local dashboard with the bundled Signet snapshot. The walkthrough uses a scripted pact and actual testnet transactions. OMT is the project test token.

1. Show sale 0. Three sellers agreed on 2.20 OMT when the reference price was 2 OMT. Two buyers each bought once from every seller.
2. Show the court. One seller reported the signed agreement. The court checked sales against the pact and slashed 300 OMT from each of the three sellers in block 2077210.
3. Show the payout. The reporter collected 674 OMT in block 2077211.
4. Show the buyer receipt. After the challenge period the first buyer recovered the 0.20 OMT overcharge on sale 0 in block 2077247. The run exercised one refund.

The [settlement record](settlement.json) contains the sale, claim and withdrawal transaction IDs. The [deployment](deployment.json) lists the initial deployment and setup receipts. To connect the indexer from a fresh checkout, copy [network.json](network.json) to data/deployments/tachi.json and follow SETUP.md for the Tachi reader.

The [separate local model experiment](local-model-experiment.md) measures seller choices. A separate model-driven walkthrough passed 37 of 38 checks. Its all-three-sellers-join check failed.
