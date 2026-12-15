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

// 将多语句 SQL 拆分为单条语句，正确处理引号内的分号与转义引号。
function splitSqlStatements(sql) {
  const statements = [];
  let current = '';
  let quote = null;
  for (let index = 0; index < sql.length; index += 1) {
    const char = sql[index];
    if (quote) {
      current += char;
      if (char === quote) {
        if (sql[index + 1] === quote) {
          current += sql[index + 1];
          index += 1;
        } else {
          quote = null;
        }
      }
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      current += char;
      continue;
    }
    if (char === ';') {
      statements.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }
  if (current.trim()) statements.push(current.trim());
  return statements.filter((statement) => statement && !statement.startsWith('--'));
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
      // D1 在 Worker 运行时内执行多语句脚本（exec/batch）时可能报
      // "Failed to parse body as JSON / internal error"，改为逐条 prepare().run()。
      const statements = splitSqlStatements(sql);
      for (const statement of statements) {
        await d1.prepare(statement).run();
      }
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
