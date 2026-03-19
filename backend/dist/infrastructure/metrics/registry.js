import { collectDefaultMetrics, Counter, Gauge, Histogram, Registry } from "prom-client";
export const registry = new Registry();
collectDefaultMetrics({ register: registry, prefix: "sitecheck_node_" });
// HTTP metrics
export const httpRequestsTotal = new Counter({
    name: "sitecheck_http_requests_total",
    help: "Total number of HTTP requests",
    labelNames: ["method", "route", "status"],
    registers: [registry],
});
export const httpRequestDuration = new Histogram({
    name: "sitecheck_http_request_duration_seconds",
    help: "HTTP request duration in seconds",
    labelNames: ["method", "route", "status"],
    buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
    registers: [registry],
});
// Queue depth — updated every 15 s by api.ts
export const queueDepth = new Gauge({
    name: "sitecheck_queue_depth",
    help: "Number of jobs in each queue by state",
    labelNames: ["queue", "state"],
    registers: [registry],
});
