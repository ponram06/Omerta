// pm2 process file for the server: the site, the indexer and the Try It trigger, restarted on
// crash, and on reboot after `pm2 save` + `pm2 startup` (run once; pm2 prints the command).
//   pm2 start deploy/ecosystem.config.cjs && pm2 save
// If pm2 already runs these under other names, keep yours: `pm2 ls` shows them, and
// scripts/server-finish.sh finds the try-it process by its command either way.
// Secrets stay in the repo's .env (read by each app); nothing secret belongs in this file.
const root = require("node:path").join(__dirname, "..");
const common = { cwd: root, interpreter: "none", autorestart: true, max_restarts: 50, restart_delay: 5000, time: true };

module.exports = {
  apps: [
    {
      ...common,
      name: "omerta-site",
      script: "pnpm",
      args: "--filter @omerta/dashboard start", // next start -p 3000, behind nginx
      env: {
        NODE_ENV: "production",
        OMERTA_NETWORK: "tachi",
        OMERTA_INDEXER_URL: "http://127.0.0.1:4400",
        OMERTA_TRY_IT_URL: "http://127.0.0.1:4401",
      },
    },
    {
      ...common,
      name: "omerta-indexer",
      script: "pnpm",
      args: "--filter @omerta/indexer start", // http://127.0.0.1:4400/api/all
      env: { CHAIN: "tachi" },
    },
    {
      ...common,
      name: "omerta-try-it",
      script: "pnpm",
      args: "--filter @omerta/orchestrator try-it", // http://127.0.0.1:4401, sends txs with the relayer keys
      env: { TRY_IT_NETWORK: "tachi" },
    },
  ],
};
