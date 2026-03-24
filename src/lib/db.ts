// FORKREALITY — SQLite Database Layer
// Simplified: one table, tree + analysis stored as JSON.

import Database from 'better-sqlite3';
import path from 'path';
import { Fork, DecisionInput, ForkStatus, TreeNode, TreeAnalysis, ResearchContext } from '@/types';

const DB_PATH = path.join(process.cwd(), 'data', 'forkreality.db');

const globalForDb = globalThis as unknown as { __forkreality_db?: Database.Database };

function getDb(): Database.Database {
  if (!globalForDb.__forkreality_db) {
    globalForDb.__forkreality_db = new Database(DB_PATH);
    globalForDb.__forkreality_db.pragma('journal_mode = WAL');
    initSchema(globalForDb.__forkreality_db);
  }
  return globalForDb.__forkreality_db;
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS forks (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      status TEXT NOT NULL DEFAULT 'generating',
      input TEXT NOT NULL,
      tree TEXT,
      analysis TEXT
    );
  `);
  // Migration: add research column if missing
  const columns = db.pragma('table_info(forks)') as { name: string }[];
  const hasResearch = columns.some(c => c.name === 'research');
  if (!hasResearch) {
    db.exec(`ALTER TABLE forks ADD COLUMN research TEXT`);
  }
}

// ─── Fork CRUD ──────────────────────────────────────────────

export function createFork(id: string, input: DecisionInput): void {
  getDb().prepare(`INSERT INTO forks (id, status, input) VALUES (?, 'generating', ?)`)
    .run(id, JSON.stringify(input));
}

export function getFork(id: string): Fork | null {
  const row = getDb().prepare('SELECT * FROM forks WHERE id = ?').get(id) as any;
  if (!row) return null;

  return {
    id: row.id,
    created_at: row.created_at,
    status: row.status as ForkStatus,
    input: JSON.parse(row.input),
    tree: row.tree ? JSON.parse(row.tree) : null,
    analysis: row.analysis ? JSON.parse(row.analysis) : null,
    research: row.research ? JSON.parse(row.research) : null,
  };
}

export function updateForkStatus(id: string, status: ForkStatus): void {
  getDb().prepare('UPDATE forks SET status = ? WHERE id = ?').run(status, id);
}

export function setTree(id: string, tree: TreeNode): void {
  getDb().prepare('UPDATE forks SET tree = ? WHERE id = ?')
    .run(JSON.stringify(tree), id);
}

export function setAnalysis(id: string, analysis: TreeAnalysis): void {
  getDb().prepare('UPDATE forks SET analysis = ? WHERE id = ?')
    .run(JSON.stringify(analysis), id);
}

export function setResearch(id: string, research: ResearchContext): void {
  getDb().prepare('UPDATE forks SET research = ? WHERE id = ?')
    .run(JSON.stringify(research), id);
}

export function listForks(): Pick<Fork, 'id' | 'created_at' | 'status' | 'input'>[] {
  const rows = getDb().prepare(
    'SELECT id, created_at, status, input FROM forks ORDER BY created_at DESC'
  ).all() as any[];
  return rows.map(row => ({
    id: row.id,
    created_at: row.created_at,
    status: row.status,
    input: JSON.parse(row.input),
  }));
}
