/**
 * PM2 Application Ecosystem — Production (Cloudways)
 *
 * Infrastructure (vmagent + VictoriaMetrics) is managed separately:
 *   → see ecosystem.infra.config.cjs
 *
 * Common commands
 * ─────────────────────────────────────────────────────────────────────────────
 *  pm2 start ecosystem.config.cjs           # first start
 *  pm2 reload ecosystem.config.cjs          # zero-downtime reload (all)
 *  pm2 reload ecosystem.config.cjs --only sitecheck-api     # API only
 *  pm2 restart --update-env sitecheck-worker                # worker (picks up new env)
 *  pm2 save                                 # persist process list across reboots
 *  pm2 monit                                # live CPU/RAM monitor
 *  pm2 logs                                 # tail all logs
 *
 * RAM budget at full load (~2.5 GB / 4 GB)
 * ─────────────────────────────────────────────────────────────────────────────
 *  OS + Redis            ~700 MB
 *  sitecheck-api  ×2    ~300 MB
 *  sitecheck-worker ×1  ~1500 MB  (Puppeteer peak)
 *  Headroom             ~1500 MB
 */

module.exports = {
  apps: [
    {
      // Zero-downtime reload: pm2 reload ecosystem.config.cjs --only sitecheck-api
      name: 'sitecheck-api',
      script: 'dist/cmd/api.js',
      cwd: '/home/master/applications/cvgzhcgjfh/public_html/backend',
      namespace: 'app',
      instances: 2,
      exec_mode: 'cluster',
      wait_ready: true,
      listen_timeout: 15000,
      kill_timeout: 10000,
      max_memory_restart: '300M',
      env: { NODE_ENV: 'production' },
    },
    {
      // Sequential restart to prevent duplicate job processing: pm2 restart --update-env sitecheck-worker
      name: 'sitecheck-worker',
      script: 'dist/cmd/worker.js',
      cwd: '/home/master/applications/cvgzhcgjfh/public_html/backend',
      namespace: 'app',
      instances: 1,          // keep at 1 — 4 GB RAM can't safely run 2 workers with Puppeteer
      exec_mode: 'fork',     // explicit fork — worker is a queue consumer, not an HTTP server
      wait_ready: true,
      listen_timeout: 15000,
      kill_timeout: 90000,   // allow in-flight crawls (up to 90 s) to finish before SIGKILL
      max_memory_restart: '1500M',
      env: { NODE_ENV: 'production' },
    },
  ],
};
