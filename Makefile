.PHONY: dev backend frontend

dev:
	@trap 'kill %1 %2 %3 2>/dev/null; exit 0' INT; \
	(cd backend && pnpm dev:api) & \
	(cd backend && pnpm dev:worker) & \
	(cd frontend && pnpm dev) & \
	wait

backend:
	@trap 'kill %1 %2 2>/dev/null; exit 0' INT; \
	(cd backend && pnpm dev:api) & \
	(cd backend && pnpm dev:worker) & \
	wait

frontend:
	cd frontend && pnpm dev
