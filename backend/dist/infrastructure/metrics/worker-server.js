import { createServer } from "http";
import { workerRegistry } from "./worker-registry.js";
/**
 * Starts a minimal HTTP server on 127.0.0.1:<port> that serves prom-client
 * metrics for the worker process. Returns a close function for graceful shutdown.
 *
 * Bind to 127.0.0.1 so only vmagent (same host) can scrape it.
 */
export function startWorkerMetricsServer(port) {
    const server = createServer(async (req, res) => {
        if (req.url === "/metrics") {
            const body = await workerRegistry.metrics();
            res.writeHead(200, { "Content-Type": workerRegistry.contentType });
            res.end(body);
        }
        else {
            res.writeHead(404);
            res.end();
        }
    });
    server.listen(port, "127.0.0.1");
    return {
        close: () => new Promise((resolve, reject) => {
            server.close((err) => (err ? reject(err) : resolve()));
        }),
    };
}
