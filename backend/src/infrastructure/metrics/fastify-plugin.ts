import type { FastifyInstance, FastifyRequest } from "fastify";
import { httpRequestDuration, httpRequestsTotal } from "./registry.js";

// WeakMap avoids polluting the request object with a non-standard property
const startTimes = new WeakMap<FastifyRequest, bigint>();

export function registerMetricsHooks(app: FastifyInstance): void {
  app.addHook("onRequest", (req, _reply, done) => {
    startTimes.set(req, process.hrtime.bigint());
    done();
  });

  app.addHook("onResponse", (req, reply, done) => {
    const start = startTimes.get(req);
    if (start !== undefined) {
      const duration = Number(process.hrtime.bigint() - start) / 1e9;
      // req.routeOptions.url is the route pattern (e.g. /api/scan/:id/status)
      const route = (req.routeOptions as { url?: string })?.url ?? "unknown";
      const labels = {
        method: req.method,
        route,
        status: String(reply.statusCode),
      };
      httpRequestsTotal.inc(labels);
      httpRequestDuration.observe(labels, duration);
      startTimes.delete(req);
    }
    done();
  });
}
