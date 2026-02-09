---
name: scaffold-backend
description: Initialize the Go backend project with the handler, scanner, and check structure from CLAUDE.md
disable-model-invocation: true
---

Scaffold the Go backend for the Wawai Website QA Tool. Follow CLAUDE.md for all conventions.

## Steps

1. Initialize a Go module inside `backend/`:

   ```bash
   cd backend && go mod init github.com/Aldiwildan77/wawaipartners-site-check
   ```

2. Install dependencies:
   - `github.com/labstack/echo/v5` (echo router)
   - `github.com/labstack/echo/v5/middleware` (echo middleware)
   - `github.com/google/uuid` (scan IDs)
   - `github.com/alitto/pond/v2` (worker pool)

3. Create the project structure from CLAUDE.md:

   ```
   backend/
   ├── .vscode/
   │   └── launch.json
   ├── cmd/
   │   └── worker/
   │   │   └── main.go (worker entrypoint)
   │   └── server/
   │       └── main.go (server entrypoint)
   ├── config/
   │   ├── app.go
   │   ├── cache.go (optional)
   │   ├── config.go
   │   ├── database.go (optional)
   │   └── log.go
   ├── core/
   │   ├── entity/
   │   │   └── page_counter.go (entity definitions)
   │   │   └── link_checker.go (entity definitions)
   │   │   └── content_checker.go (entity definitions)
   │   │   └── ui_advice.go (entity definitions)
   │   └── module/
   │       ├── page_counter.go
   │       ├── link_checker.go
   │       ├── content_checker.go
   │       └── ui_advice.go
   │       └── facade.go (main module facade)
   ├── handler/
   │   └── http/
   │       ├── scan.go
   │       ├── scan_presenter.go
   │       └── response.go
   ├── infrastructure/
   │   ├── ai/
   │   │   └── openrouter.go
   │   ├── email/
   │   │   ├── client.go
   │   │   └── provider.go
   │   ├── logger/
   │   │   ├── console.go
   │   │   ├── file.go
   │   │   └── logger.go
   │   ├── middleware/
   │   │   ├── cors.go
   │   │   ├── rate_limiter.go
   │   │   ├── statistic.go
   │   │   └── timeout.go
   │   ├── persistence/
   │   │   ├── database.go (gorm)
   │   │   └── redis.go (optional)
   │   └── worker/
   │   │   └── pool.go
   │   └── facade.go (main infrastructure facade)
   ├── pkg/
   │   ├── crawler/
   │   │   └── crawler.go
   │   ├── convert/
   │   │   └── convert.go
   │   ├── files/
   │   │   └── files.go
   │   ├── filter/
   │   │   └── filter.go
   │   ├── pagination/
   │   │   └── pagination.go
   │   ├── query/
   │   │   └── query.go
   │   ├── security/
   │   │   └── security.go
   │   └── stringy/
   │       └── string.go

   ├── repository/
   │   ├── cache/
   │   │   └── .gitkeep
   │   └── scan/
   │       ├── dto.go
   │       └── scan.go

   ├── .air.toml
   ├── .env.example
   ├── .gitignore
   ├── go.mod
   ├── go.sum
   ├── main.go
   ├── Makefile
   └── README.md

   ```

4. Implement the API endpoints matching the contract in CLAUDE.md:
   - `POST /api/scan` — accept URL + checks, return scan_id (uuid)
   - `GET /api/scan/{id}/status` — return scan progress
   - `POST /api/scan/{id}/results` — accept email, return results

5. Implement worker logic
   - Crawl the domain (stubbed)
   - Run selected checks concurrently also leverage openrouter for QA using AI
   - Track progress and store results

6. Implement SSRF prevention in `pkg/security/security.go`:
   - Block private IP ranges (10.x, 172.16-31.x, 192.168.x, 127.x, ::1)
   - Validate URL scheme (only http/https)
   - Sanitize input

7. Create a basic in-memory scan store (map of scan_id → scan state/results).

8. Wire up the router in `cmd/server/main.go`.

9. Verify the project compiles with `go build ./cmd/server`.

## How to define facade.go (here is the example):

```infrastructure facade example
package infrastructure

import (
	"github.com/Aldiwildan77/worlder/api/config"
	infradatabase "github.com/Aldiwildan77/worlder/api/infrastructure/database"
	infraredis "github.com/Aldiwildan77/worlder/api/infrastructure/redis"
	"github.com/go-redis/redis"
	"gorm.io/gorm"
)

type InfrastructureFacade struct {
	Database                   *gorm.DB
	DatabaseTransactionManager infradatabase.TransactionManager
	Redis                      *redis.Client
}

func NewInfrastructureFacade(cfg config.Config) (*InfrastructureFacade, error) {
	dbConn := infradatabase.Connection{}.FromConfig(cfg.DatabaseConfig)
	redisConn := infraredis.Connection{}.FromConfig(cfg.CacheConfig)

	dbClient, err := infradatabase.NewDatabase(dbConn)
	if err != nil {
		return nil, err
	}

	redisClient, err := infraredis.NewRedis(redisConn)
	if err != nil {
		return nil, err
	}

	facade := &InfrastructureFacade{
		Database:                   dbClient,
		DatabaseTransactionManager: infradatabase.NewTransactionManager(dbClient),
		Redis:                      redisClient,
	}

	return facade, nil
}
```

```module/usecase facade example
package core

import (
	"github.com/Aldiwildan77/worlder/api/core/module"
)

type CoreFacade struct {
	APIKeyModule            module.APIKeyModule
	RoomModule              module.RoomModule
	UserModule              module.UserModule
	ConnectionManagerModule module.ConnectionManagerModule
}

func NewCoreFacade(
	apiKeyModule module.APIKeyModule,
	roomModule module.RoomModule,
	userModule module.UserModule,
	connectionManagerModule module.ConnectionManagerModule,
) *CoreFacade {
	return &CoreFacade{
		APIKeyModule:            apiKeyModule,
		RoomModule:              roomModule,
		UserModule:              userModule,
		ConnectionManagerModule: connectionManagerModule,
	}
}
```

## Define database directory (here is the example):

```database.go
package infradatabase

import (
	"fmt"
	"log"
	"os"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func NewDatabase(conf Connection) (*gorm.DB, error) {
	gormConf := new(gorm.Config)
	gormConf.TranslateError = true

	if conf.Debug {
		gormConf.Logger = logger.New(
			log.New(os.Stdout, "\r\n", log.LstdFlags),
			logger.Config{
				SlowThreshold: time.Second,
				LogLevel:      logger.Silent,
				Colorful:      true,
			},
		)
	}

	dialector := conf.GetDialector()
	if dialector == nil {
		return nil, fmt.Errorf("unsupported database dialect, %s", conf.Dialect)
	}

	instance, err := gorm.Open(dialector, gormConf)
	if err != nil {
		return nil, err
	}

	if conf.Debug {
		return instance.Debug(), nil
	}

	return instance, nil
}
```

```context.go
package infradatabase

import "context"

type TransactionKey struct{}

func WithTransaction(ctx context.Context, tx any) context.Context {
	return context.WithValue(ctx, TransactionKey{}, tx)
}

func TransactionFromContext(ctx context.Context, defaultTx any) any {
	if tx := ctx.Value(TransactionKey{}); tx != nil {
		return tx
	}
	return defaultTx
}

func HasTransaction(ctx context.Context) bool {
	return ctx.Value(TransactionKey{}) != nil
}
```

```connection.go
package infradatabase

import "github.com/Aldiwildan77/worlder/api/config"

type DatabaseDialect string

const (
	DialectMySQL    DatabaseDialect = "mysql"
	DialectPostgres DatabaseDialect = "postgres"
)

type Connection struct {
	Host     string
	Port     int
	Username string
	Password string
	Schema   string
	Debug    bool
	Dialect  DatabaseDialect
	TimeZone string
}

func (Connection) FromConfig(cfg config.DatabaseConfig) Connection {
	return Connection{
		Host:     cfg.Host,
		Port:     cfg.Port,
		Username: cfg.Username,
		Password: cfg.Password,
		Schema:   cfg.Schema,
		Debug:    cfg.Debug,
		Dialect:  DatabaseDialect(cfg.Dialect),
		TimeZone: cfg.TimeZone,
	}
}
```

```dialect.go
package infradatabase

import (
	"fmt"

	"gorm.io/driver/mysql"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func (d Connection) GetDialector() gorm.Dialector {
	switch d.Dialect {
	case DialectMySQL:
		dsn := fmt.Sprintf(
			"%s:%s@tcp(%s:%d)/%s?charset=utf8&parseTime=True&loc=Local",
			d.Username,
			d.Password,
			d.Host,
			d.Port,
			d.Schema,
		)
		return mysql.Open(dsn)
	case DialectPostgres:
		dsn := fmt.Sprintf("host=%s user=%s password=%s dbname=%s port=%d sslmode=disable TimeZone=%s",
			d.Host,
			d.Username,
			d.Password,
			d.Schema,
			d.Port,
			d.TimeZone,
		)
		return postgres.Open(dsn)
	default:
		return nil
	}
}
```

```transaction.manager.go
package infradatabase

import (
	"context"

	"gorm.io/gorm"
)

type TransactionFunc func(ctx context.Context) error

type TransactionManager interface {
	WithTransaction(ctx context.Context, fn TransactionFunc) error
	GetDB() *gorm.DB
}

type transactionManager struct {
	db *gorm.DB
}

func NewTransactionManager(db *gorm.DB) TransactionManager {
	return &transactionManager{db: db}
}

func (t *transactionManager) GetDB() *gorm.DB {
	return t.db
}

func (t *transactionManager) WithTransaction(ctx context.Context, fn TransactionFunc) error {
	return t.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		return fn(WithTransaction(ctx, tx))
	})
}
```
