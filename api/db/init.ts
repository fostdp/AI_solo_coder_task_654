import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbDir = path.join(__dirname, '../../data');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const dbPath = path.join(dbDir, 'storage.db');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database');
    initializeTables();
  }
});

function initializeTables() {
  db.serialize(() => {
    db.run(`
      CREATE TABLE IF NOT EXISTS simulation_params (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        inlet_temperature REAL NOT NULL,
        flow_rate REAL NOT NULL,
        start_time INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      )
    `, (err) => {
      if (err) console.error('Error creating simulation_params table:', err.message);
      else console.log('simulation_params table ready');
    });

    db.run(`
      CREATE TABLE IF NOT EXISTS storage_snapshot (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        simulation_time INTEGER NOT NULL,
        heat_storage_rate REAL NOT NULL,
        total_heat_stored REAL NOT NULL,
        temperature_field TEXT NOT NULL,
        liquid_fraction TEXT NOT NULL,
        average_liquid_fraction REAL DEFAULT 0,
        melting_front_position REAL DEFAULT 0,
        phase_interface_area INTEGER DEFAULT 0,
        storage_efficiency REAL DEFAULT 0,
        params_id INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (params_id) REFERENCES simulation_params(id)
      )
    `, (err) => {
      if (err) {
        console.error('Error creating storage_snapshot table:', err.message);
      } else {
        console.log('storage_snapshot table ready');
        migrateExistingTable();
      }
    });

    db.run(`CREATE INDEX IF NOT EXISTS idx_snapshot_params ON storage_snapshot(params_id)`, (err) => {
      if (err) console.error('Error creating index:', err.message);
    });
    
    db.run(`CREATE INDEX IF NOT EXISTS idx_snapshot_time ON storage_snapshot(created_at)`, (err) => {
      if (err) console.error('Error creating index:', err.message);
    });
  });
}

function migrateExistingTable() {
  db.all("PRAGMA table_info(storage_snapshot)", [], (err, columns: any[]) => {
    if (err) {
      console.error('Error checking table columns:', err.message);
      return;
    }
    
    const columnNames = columns.map(c => c.name);
    const newColumns = [
      'average_liquid_fraction',
      'melting_front_position',
      'phase_interface_area',
      'storage_efficiency'
    ];
    
    newColumns.forEach(col => {
      if (!columnNames.includes(col)) {
        db.run(`ALTER TABLE storage_snapshot ADD COLUMN ${col} REAL DEFAULT 0`, (alterErr) => {
          if (alterErr) {
            console.error(`Error adding column ${col}:`, alterErr.message);
          } else {
            console.log(`Added column ${col} to storage_snapshot`);
          }
        });
      }
    });
  });
}

export default db;
