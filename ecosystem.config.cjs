/**
 * PM2 Application Ecosystem — Production (Cloudways)
 *
 * Infrastructure (vmagent + VictoriaMetrics) is managed separately:
 *   → see ecosystem.infra.config.cjs
 *
 * Common commands
 * ─────────────────────────────────────────────────────────────────────────────
 *  pm2 start ecosystem.config.cjs                        # first start
 *  pm2 reload ecosystem.config.cjs                       # zero-downtime reload (all)
 *  pm2 reload ecosystem.config.cjs --only sitecheck-api  # API only
 *  pm2 restart --update-env sitecheck-worker              # worker (picks up new env)
 *  pm2 save                                               # persist process list across reboots
 *  pm2 monit                                              # live CPU/RAM monitor
 *  pm2 logs                                               # tail all logs
 *
 * Log rotation — run ONCE on the server after first deploy (uses pm2-logrotate)
 * ─────────────────────────────────────────────────────────────────────────────
 *  pm2 install pm2-logrotate
 *  pm2 set pm2-logrotate:max_size 100M   # rotate when a log file hits 100 MB
 *  pm2 set pm2-logrotate:retain 3        # keep last 3 rotated files (~3 days)
 *  pm2 set pm2-logrotate:compress true   # gzip old files — saves ~70% disk space
 *  pm2 set pm2-logrotate:dateFormat YYYY-MM-DD_HH-mm-ss
 *  pm2 set pm2-logrotate:rotateInterval '0 0 * * *'  # also rotate daily at midnight
 *  pm2 set pm2-logrotate:workerInterval 3600          # check every hour
 *
 * RAM budget at full load (~2.5 GB / 4 GB)
 * ─────────────────────────────────────────────────────────────────────────────
 *  OS + Redis            ~700 MB
 *  sitecheck-api  ×1    ~300 MB
 *  sitecheck-worker ×1  ~1500 MB  (Puppeteer peak)
 *  Headroom             ~1500 MB
 */

const BASE = '/home/master/applications/ncjgwbxanu';

module.exports = {
  apps: [
    {
      // cluster mode with instances:1 still gives zero-downtime reload —
      // PM2 starts the new worker, waits for 'ready', then kills the old one.
      // Switch to instances:2 if RAM allows and throughput demands it.
      name: 'sitecheck-api',
      script: 'dist/cmd/api.js',
      cwd: `${BASE}/public_html/backend`,
      out_file: `${BASE}/private_html/logs/sitecheck-api.log`,
      error_file: `${BASE}/private_html/logs/sitecheck-api.log`,
      namespace: 'app',
      instances: 1,
      exec_mode: 'cluster',
      wait_ready: true,
      listen_timeout: 15000,
      kill_timeout: 10000,
      max_memory_restart: '300M',
      exp_backoff_restart_delay: 1000, // slow down restart loops on repeated crashes
      env: { NODE_ENV: 'production' },
      autorestart: true,
      merge_logs: true,
      time: true,
    },
    {
      // Always restart with --update-env to pick up new env vars:
      //   pm2 restart --update-env sitecheck-worker
      // Never use "pm2 reload" here — fork mode doesn't support zero-downtime
      // reload and duplicate job processing could occur.
      name: 'sitecheck-worker',
      script: 'dist/cmd/worker.js',
      cwd: `${BASE}/public_html/backend`,
      out_file: `${BASE}/private_html/logs/sitecheck-worker.log`,
      error_file: `${BASE}/private_html/logs/sitecheck-worker.log`,
      namespace: 'app',
      instances: 1,          // keep at 1 — 4 GB RAM can't safely run 2 workers with Puppeteer
      exec_mode: 'fork',     // explicit fork — worker is a queue consumer, not an HTTP server
      wait_ready: true,
      listen_timeout: 15000,
      // crawl jobs with AI checks can run up to 10 min (lockDuration in crawl-worker.ts);
      // give PM2 extra headroom before SIGKILL so in-flight jobs can finish gracefully.
      kill_timeout: 12 * 60 * 1000,
      max_memory_restart: '1500M',
      exp_backoff_restart_delay: 2000, // slow down restart loops on repeated OOM crashes
      env: { NODE_ENV: 'production' },
      autorestart: true,
      merge_logs: true,
      time: true,
    },
  ],
};
