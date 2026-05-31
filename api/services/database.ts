import db from '../db/init.js';

export interface SimulationParams {
  id?: number;
  inletTemperature: number;
  flowRate: number;
  startTime: number;
  createdAt?: number;
}

export interface StorageSnapshot {
  id?: number;
  simulationTime: number;
  heatStorageRate: number;
  totalHeatStored: number;
  temperatureField: string;
  liquidFraction: string;
  averageLiquidFraction: number;
  meltingFrontPosition: number;
  phaseInterfaceArea: number;
  storageEfficiency: number;
  paramsId: number;
  createdAt?: number;
}

export function createParams(params: Omit<SimulationParams, 'id' | 'createdAt'>): Promise<number> {
  return new Promise((resolve, reject) => {
    const createdAt = Date.now();
    db.run(
      `INSERT INTO simulation_params (inlet_temperature, flow_rate, start_time, created_at)
       VALUES (?, ?, ?, ?)`,
      [params.inletTemperature, params.flowRate, params.startTime, createdAt],
      function (err) {
        if (err) reject(err);
        else resolve(this.lastID as number);
      }
    );
  });
}

export function getAllParams(): Promise<SimulationParams[]> {
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT id, inlet_temperature as inletTemperature, flow_rate as flowRate,
              start_time as startTime, created_at as createdAt
       FROM simulation_params ORDER BY created_at DESC LIMIT 50`,
      [],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows as SimulationParams[]);
      }
    );
  });
}

export function createSnapshot(snapshot: Omit<StorageSnapshot, 'id' | 'createdAt'>): Promise<number> {
  return new Promise((resolve, reject) => {
    const createdAt = Date.now();
    db.run(
      `INSERT INTO storage_snapshot 
       (simulation_time, heat_storage_rate, total_heat_stored, temperature_field, liquid_fraction,
        average_liquid_fraction, melting_front_position, phase_interface_area, storage_efficiency,
        params_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        snapshot.simulationTime,
        snapshot.heatStorageRate,
        snapshot.totalHeatStored,
        snapshot.temperatureField,
        snapshot.liquidFraction,
        snapshot.averageLiquidFraction,
        snapshot.meltingFrontPosition,
        snapshot.phaseInterfaceArea,
        snapshot.storageEfficiency,
        snapshot.paramsId,
        createdAt
      ],
      function (err) {
        if (err) reject(err);
        else resolve(this.lastID as number);
      }
    );
  });
}

export function getAllSnapshots(): Promise<any[]> {
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT s.id, s.simulation_time as simulationTime, s.heat_storage_rate as heatStorageRate,
              s.total_heat_stored as totalHeatStored, s.created_at as createdAt,
              s.average_liquid_fraction as averageLiquidFraction,
              s.melting_front_position as meltingFrontPosition,
              s.phase_interface_area as phaseInterfaceArea,
              s.storage_efficiency as storageEfficiency,
              p.inlet_temperature as inletTemperature, p.flow_rate as flowRate
       FROM storage_snapshot s
       JOIN simulation_params p ON s.params_id = p.id
       ORDER BY s.created_at DESC LIMIT 50`,
      [],
      (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      }
    );
  });
}

export function getSnapshotById(id: number): Promise<any> {
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT s.*, p.inlet_temperature as inletTemperature, p.flow_rate as flowRate
       FROM storage_snapshot s
       JOIN simulation_params p ON s.params_id = p.id
       WHERE s.id = ?`,
      [id],
      (err, row) => {
        if (err) reject(err);
        else resolve(row);
      }
    );
  });
}

export function deleteSnapshot(id: number): Promise<void> {
  return new Promise((resolve, reject) => {
    db.run(`DELETE FROM storage_snapshot WHERE id = ?`, [id], (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}
