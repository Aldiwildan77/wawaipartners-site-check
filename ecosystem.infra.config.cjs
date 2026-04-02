/**
 * Infrastructure-only PM2 ecosystem — for environments where systemd is unavailable (e.g. Cloudways)
 *
 * Start:   pm2 start ecosystem.infra.config.cjs
 * Reload:  pm2 reload ecosystem.infra.config.cjs
 * Stop:    pm2 stop ecosystem.infra.config.cjs
 * Save:    pm2 save   (persist across reboots via pm2 startup)
 *
 * Grafana Cloud remote-write (optional)
 * ─────────────────────────────────────────────────────────────────────────────
 * Set these env vars on the server BEFORE starting/restarting vmagent.
 * They are read at PM2 config-parse time, so a plain "pm2 reload" is not
 * enough — use "pm2 restart --update-env vmagent" after changing them.
 *
 *   export GRAFANA_REMOTE_WRITE_URL=https://prometheus-prod-XX.grafana.net/api/prom/push
 *   export GRAFANA_USERNAME=123456
 *   export GRAFANA_PASSWORD=glc_eyJ...
 */

const BASE = '/home/master/applications/ncjgwbxanu';

module.exports = {
  apps: [
    {
      // VictoriaMetrics — time-series storage, listens on 127.0.0.1:8428
      // Pre-requisite: mkdir -p <BASE>/private_html/victoria-metrics-data
      //                mkdir -p <BASE>/private_html/logs
      // Dashboard JSON files live in <BASE>/private_html/victoriametrics/dashboards/
      name: 'victoria-metrics',
      script: `${BASE}/private_html/victoria-metrics`,
      args: [
        `-storageDataPath=${BASE}/private_html/victoria-metrics-data`,
        '-httpListenAddr=127.0.0.1:8428',
        '-retentionPeriod=14d',
        `-vmui.customDashboardsPath=${BASE}/private_html/victoriametrics/dashboards`,
      ],
      cwd: BASE,
      out_file: `${BASE}/private_html/logs/victoria-metrics.log`,
      error_file: `${BASE}/private_html/logs/victoria-metrics.log`,
      namespace: 'infra',
      instances: 1,
      exec_mode: 'fork',
      kill_timeout: 10000,
      max_memory_restart: '200M',
      autorestart: true,
      merge_logs: true,
      time: true,
    },
    {
      // vmagent — scrapes metrics targets and remote-writes to VictoriaMetrics + Grafana Cloud
      // NOTE: GRAFANA_* vars are evaluated at config-parse time.
      //       Use "pm2 restart --update-env vmagent" after changing them.
      name: 'vmagent',
      script: `${BASE}/private_html/vmagent`,
      args: [
        `-promscrape.config=${BASE}/private_html/victoriametrics/scrape.yml`,
        `-remoteWrite.tmpDataPath=${BASE}/private_html/vmagent-remotewrite-data`,
        '-remoteWrite.url=http://localhost:8428/api/v1/write',
        ...(process.env.GRAFANA_REMOTE_WRITE_URL ? [
          `-remoteWrite.url=${process.env.GRAFANA_REMOTE_WRITE_URL}`,
          `-remoteWrite.basicAuth.username=${process.env.GRAFANA_USERNAME}`,
          `-remoteWrite.basicAuth.password=${process.env.GRAFANA_PASSWORD}`,
        ] : []),
      ],
      cwd: BASE,
      out_file: `${BASE}/private_html/logs/vmagent.log`,
      error_file: `${BASE}/private_html/logs/vmagent.log`,
      namespace: 'infra',
      instances: 1,
      exec_mode: 'fork',
      kill_timeout: 10000,
      max_memory_restart: '100M',
      autorestart: true,
      merge_logs: true,
      time: true,
    },
  ],
};
