// Tipo de columna de fecha/hora compatible con ambos motores.
// Postgres usa "timestamp"; SQLite (sql.js) usa "datetime".
export const DATETIME_TYPE = process.env.DB_TYPE === 'postgres' ? 'timestamp' : 'datetime';
