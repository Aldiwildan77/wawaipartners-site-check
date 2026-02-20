module.exports = {
  apps: [
    {
      // Zero-downtime reload: pm2 reload ecosystem.config.cjs --only sitecheck-api
      name: 'sitecheck-api',
      script: 'dist/cmd/api.js',
      cwd: '/home/master/applications/cvgzhcgjfh/public_html/backend',
      instances: 2,
      exec_mode: 'cluster',
      wait_ready: true,
      listen_timeout: 15000,
      kill_timeout: 10000,
      env: { NODE_ENV: 'production' },
    },
    {
      // Sequential restart to prevent duplicate job processing: pm2 restart --update-env sitecheck-worker
      name: 'sitecheck-worker',
      script: 'dist/cmd/worker.js',
      cwd: '/home/master/applications/cvgzhcgjfh/public_html/backend',
      instances: 1,          // scale up if needed — BullMQ Redis locking prevents duplicate job processing
      wait_ready: true,
      listen_timeout: 15000,
      kill_timeout: 10000,
      env: { NODE_ENV: 'production' },
    },
  ],
};
