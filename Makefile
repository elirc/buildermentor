.PHONY: dev db migrate seed backup restore test

db:
	docker compose up -d db

dev: db
	pnpm install
	pnpm db:migrate
	pnpm db:seed
	pnpm dev

migrate:
	pnpm db:migrate

seed:
	pnpm db:seed

test:
	pnpm test

backup:
	mkdir -p backups
	docker compose exec -T db pg_dump -U shipshape shipshape > backups/shipshape-$$(date +%Y%m%d-%H%M%S).sql
	tar -czf backups/data-$$(date +%Y%m%d-%H%M%S).tar.gz data 2>/dev/null || true
	ls -t backups/shipshape-*.sql | tail -n +8 | xargs -r rm
	ls -t backups/data-*.tar.gz | tail -n +8 | xargs -r rm

restore:
	@test -n "$(FILE)" || (echo "usage: make restore FILE=backups/shipshape-....sql" && exit 1)
	docker compose exec -T db psql -U shipshape shipshape < $(FILE)
