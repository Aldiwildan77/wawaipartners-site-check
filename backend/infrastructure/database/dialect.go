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
