package config

import (
	"github.com/caarlos0/env/v10"
)

type Config struct {
	Application Application
	Database    Database
	Middleware  Middleware
}

func New() (*Config, error) {
	cfg := Config{}
	err := env.Parse(&cfg)
	return &cfg, err
}
