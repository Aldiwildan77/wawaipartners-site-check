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
const mode = process.env.RUN_MODE || "all";
console.log(`[Main] Starting in ${mode.toUpperCase()} mode...`);
switch (mode) {
    case "api":
        // Import and run API only
        import("./cmd/api.js").catch((err) => {
            console.error("[Main] Error starting API:", err);
            process.exit(1);
        });
        break;
    case "worker":
        // Import and run workers only
        import("./cmd/worker.js").catch((err) => {
            console.error("[Main] Error starting workers:", err);
            process.exit(1);
        });
        break;
    case "all":
    default:
        // Run both API and workers (backward compatibility)
        console.log("[Main] Running both API and workers in single process");
        console.log("[Main] For production, consider running separately:");
        console.log("[Main]   API:    pnpm start");
        console.log("[Main]   Worker: pnpm start:worker");
        // Start both
        Promise.all([import("./cmd/api.js"), import("./cmd/worker.js")]).catch((err) => {
            console.error("[Main] Error starting processes:", err);
            process.exit(1);
        });
        break;
}
export {};
