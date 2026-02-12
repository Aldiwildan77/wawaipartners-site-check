import { Kysely, MysqlDialect } from "kysely";
import { createPool } from "mysql2";
import { env } from "../../config/index.js";
import { Database } from "./types.js";

const dialect = new MysqlDialect({
  pool: createPool({
    database: env.DATABASE_NAME,
    host: env.DATABASE_HOST,
    user: env.DATABASE_USER,
    password: env.DATABASE_PASSWORD,
    port: env.DATABASE_PORT,
    connectionLimit: env.DATABASE_CONNECTION_LIMIT,
    debug: env.DATABASE_DEBUG,
  }),
});

const db = new Kysely<Database>({
  dialect,
});

export { db };
