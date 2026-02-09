package infrastructure

import (
	"github.com/Aldiwildan77/wawaipartners-site-check/config"
	infradatabase "github.com/Aldiwildan77/wawaipartners-site-check/infrastructure/database"
	"gorm.io/gorm"
)

type InfrastructureFacade struct {
	Database                   *gorm.DB
	DatabaseTransactionManager infradatabase.TransactionManager
}

func NewInfrastructureFacade(cfg config.Config) (*InfrastructureFacade, error) {
	dbConn := infradatabase.Connection{}.FromConfig(cfg.Database)

	dbClient, err := infradatabase.NewDatabase(dbConn)
	if err != nil {
		return nil, err
	}

	facade := &InfrastructureFacade{
		Database:                   dbClient,
		DatabaseTransactionManager: infradatabase.NewTransactionManager(dbClient),
	}

	return facade, nil
}
