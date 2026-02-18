/**
 * Main entry point - delegates to API or Worker based on RUN_MODE env variable
 *
 * RUN_MODE values:
 * - "api" - Run API server only
 * - "worker" - Run workers only
 * - "all" (default) - Run both API and workers in same process
 *
 * Examples:
 *   RUN_MODE=api node dist/main.js      # API only
 *   RUN_MODE=worker node dist/main.js   # Workers only
 *   node dist/main.js                   # Both (default: all)
 */
import { logger } from "./infrastructure/logger/index.js";
const mode = process.env.RUN_MODE || "all";
logger.info(`[Main] Starting in ${mode.toUpperCase()} mode...`);
switch (mode) {
    case "api":
        import("./cmd/api.js").catch((err) => {
            logger.error("[Main] Error starting API", err);
            process.exit(1);
        });
        break;
    case "worker":
        import("./cmd/worker.js").catch((err) => {
            logger.error("[Main] Error starting workers", err);
            process.exit(1);
        });
        break;
    case "all":
    default:
        logger.info("[Main] Running both API and workers in single process");
        logger.info("[Main] For production, consider running separately:");
        logger.info("[Main]   API:    pnpm start:api  |  Worker: pnpm start:worker");
        Promise.all([import("./cmd/api.js"), import("./cmd/worker.js")]).catch((err) => {
            logger.error("[Main] Error starting processes", err);
            process.exit(1);
        });
        break;
}
