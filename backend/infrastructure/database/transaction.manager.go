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
