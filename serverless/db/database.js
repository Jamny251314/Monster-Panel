// 数据库适配层：本地 SQLite、Cloudflare D1、Vercel Postgres 共用同一套异步接口。
// 业务代码只依赖 db.all / db.run / db.exec，不直接接触具体驱动。
function normalizeSqliteRun(result) {
  return {
    changes: Number(result?.changes ?? 0),
    lastInsertRowid: result?.lastInsertRowid,
  };
}

export function createSqliteDatabase(database) {
  return {
    dialect: 'sqlite',
    async all(sql, params = []) {
      return database.prepare(sql).all(...params);
    },
    async run(sql, params = []) {
      return normalizeSqliteRun(database.prepare(sql).run(...params));
    },
    async exec(sql) {
      database.exec(sql);
    },
    async close() {
      database.close();
    },
    raw: database,
  };
}

export function createD1Database(d1) {
  return {
    dialect: 'sqlite',
    async all(sql, params = []) {
      const statement = d1.prepare(sql);
      const bound = params.length ? statement.bind(...params) : statement;
      const result = await bound.all();
      return result?.results || [];
    },
    async run(sql, params = []) {
      const statement = d1.prepare(sql);
      const bound = params.length ? statement.bind(...params) : statement;
      const result = await bound.run();
      return {
        changes: Number(result?.meta?.changes ?? 0),
        lastInsertRowid: result?.meta?.last_row_id,
      };
    },
    async exec(sql) {
      await d1.exec(sql);
    },
    raw: d1,
  };
}

function toPostgresPlaceholders(sql) {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

export function createPgDatabase(pool) {
  return {
    dialect: 'postgres',
    async all(sql, params = []) {
      const result = await pool.query(toPostgresPlaceholders(sql), params);
      return result.rows;
    },
    async run(sql, params = []) {
      const result = await pool.query(toPostgresPlaceholders(sql), params);
      return { changes: Number(result.rowCount ?? 0) };
    },
    async exec(sql) {
      await pool.query(sql);
    },
    async close() {
      await pool.end();
    },
    raw: pool,
  };
}
