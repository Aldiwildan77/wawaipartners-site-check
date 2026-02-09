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
