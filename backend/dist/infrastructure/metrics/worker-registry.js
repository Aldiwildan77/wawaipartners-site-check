import { collectDefaultMetrics, Counter, Gauge, Histogram, Registry } from "prom-client";
// Separate registry for the worker process — API and worker run as separate OS processes
export const workerRegistry = new Registry();
collectDefaultMetrics({ register: workerRegistry, prefix: "sitecheck_node_" });
// Total jobs processed, labelled by queue and outcome
export const workerJobsTotal = new Counter({
    name: "sitecheck_worker_jobs_total",
    help: "Total jobs processed by workers",
    labelNames: ["queue", "result"], // result: completed | failed | stalled
    registers: [workerRegistry],
});
// How long each job took from active → completed/failed
export const workerJobDuration = new Histogram({
    name: "sitecheck_worker_job_duration_seconds",
    help: "Job processing duration in seconds",
    labelNames: ["queue"],
    buckets: [1, 5, 10, 30, 60, 90, 120, 180, 300],
    registers: [workerRegistry],
});
// Currently in-flight jobs
export const workerActiveJobs = new Gauge({
    name: "sitecheck_worker_active_jobs",
    help: "Number of currently active jobs per queue",
    labelNames: ["queue"],
    registers: [workerRegistry],
});
