import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const migrationDir = new URL('../migrations/', import.meta.url);
export const migrations = readdirSync(migrationDir).filter(name => name.endsWith('.sql')).sort()
  .map(name => readFileSync(new URL(name, migrationDir), 'utf8'));

export function database(schema = migrations.join('\n')) {
  const sql = new DatabaseSync(':memory:');
  sql.exec(schema);
  function prepare(query, args = []) {
    const q = sql.prepare(query);
    return {
      bind: (...values) => prepare(query, values),
      first: async () => q.get(...args) ?? null,
      all: async () => ({ results: q.all(...args) }),
      run: () => q.columns().length ? { results: q.all(...args), meta: {} } : { meta: { changes: q.run(...args).changes } }
    };
  }
  return {
    sql, prepare,
    async batch(queries) {
      sql.exec('BEGIN');
      try {
        const results = [];
        for (const statement of queries) results.push(statement.run());
        sql.exec('COMMIT');
        return results;
      } catch (error) { sql.exec('ROLLBACK'); throw error; }
    }
  };
}
