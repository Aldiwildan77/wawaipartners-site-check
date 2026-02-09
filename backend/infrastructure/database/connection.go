package infradatabase

import "github.com/Aldiwildan77/wawaipartners-site-check/config"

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

func (Connection) FromConfig(cfg config.Database) Connection {
	return Connection{
		Host:     cfg.Host,
		Port:     cfg.Port,
		Username: cfg.User,
		Password: cfg.Password,
		Schema:   cfg.Schema,
		Debug:    cfg.Debug,
		Dialect:  DatabaseDialect(cfg.Dialect),
		TimeZone: cfg.TimeZone,
	}
}
