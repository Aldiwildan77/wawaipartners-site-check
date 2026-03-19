/**
 * Infrastructure-only PM2 ecosystem — for environments where systemd is unavailable (e.g. Cloudways)
 *
 * Start:   pm2 start ecosystem.infra.config.cjs
 * Reload:  pm2 reload ecosystem.infra.config.cjs
 * Stop:    pm2 stop ecosystem.infra.config.cjs
 * Save:    pm2 save   (persist across reboots via pm2 startup)
 */

const BASE = '/home/master/applications/cvgzhcgjfh/private_html';

module.exports = {
  apps: [
    {
      // VictoriaMetrics — time-series storage, listens on 127.0.0.1:8428
      // Pre-requisite: mkdir -p <BASE>/victoria-metrics-data
      name: 'victoria-metrics',
      script: `${BASE}/victoria-metrics`,
      args: [
        `-storageDataPath=${BASE}/victoria-metrics-data`,
        '-httpListenAddr=127.0.0.1:8428',
        '-retentionPeriod=14d',
      ],
      cwd: BASE,
      namespace: 'infra',
      instances: 1,
      exec_mode: 'fork',
      kill_timeout: 10000,
      max_memory_restart: '200M',
      autorestart: true,
    },
    {
      // vmagent — scrapes metrics targets and remote-writes to VictoriaMetrics + Grafana Cloud
      name: 'vmagent',
      script: `${BASE}/vmagent`,
      args: [
        `-promscrape.config=${BASE}/victoriametrics/scrape.yml`,
        '-remoteWrite.url=http://localhost:8428/api/v1/write',
        // Grafana Cloud (optional — set credentials via env below)
        // '-remoteWrite.url=https://prometheus-prod-XX.grafana.net/api/prom/push',
        // '-remoteWrite.basicAuth.username[1]=<grafana-user-id>',
        // '-remoteWrite.basicAuth.password[1]=<grafana-api-key>',
      ],
      cwd: BASE,
      namespace: 'infra',
      instances: 1,
      exec_mode: 'fork',
      kill_timeout: 10000,
      max_memory_restart: '100M',
      autorestart: true,
    },
  ],
};
