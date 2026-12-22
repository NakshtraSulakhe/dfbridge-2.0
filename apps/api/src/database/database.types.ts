export interface DatabaseModuleConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  connectionLimit: number;
  maxIdle: number;
  queueLimit: number;
  slowQueryMs: number;
  queryTimeoutMs: number;
}

export interface QueryResultMeta {
  affectedRows: number;
  insertId: number;
}
