import { create } from 'zustand';
import {
  SimulationState,
  SimulationConfig,
  DEFAULT_CONFIG,
  createInitialState,
  simulateStep,
  getAverageTemperature,
  getAverageLiquidFraction,
  getPhaseChangeMetrics,
  EnthalpyMethod,
  EffectiveConductivity,
  type CellState
} from '../utils/phaseChange';

export interface SnapshotInfo {
  id: number;
  simulationTime: number;
  heatStorageRate: number;
  totalHeatStored: number;
  inletTemperature: number;
  flowRate: number;
  createdAt: number;
  averageLiquidFraction: number;
  meltingFrontPosition: number;
  phaseInterfaceArea: number;
  storageEfficiency: number;
}

interface SimulationStore {
  config: SimulationConfig;
  state: SimulationState;
  inletTemperature: number;
  flowRate: number;
  isRunning: boolean;
  paramsId: number | null;
  startTime: number;
  snapshots: SnapshotInfo[];
  temperatureHistory: { time: number; value: number }[];
  heatRateHistory: { time: number; value: number }[];
  powerHistory: { time: number; value: number }[];
  setInletTemperature: (temp: number) => void;
  setFlowRate: (rate: number) => void;
  startSimulation: () => void;
  pauseSimulation: () => void;
  resetSimulation: () => void;
  stepSimulation: () => void;
  saveSnapshot: () => Promise<void>;
  loadSnapshots: () => Promise<void>;
  deleteSnapshot: (id: number) => Promise<void>;
  loadSnapshot: (id: number) => Promise<void>;
  evaluatePerformance: () => Promise<any>;
  optimizeStrategy: () => Promise<any>;
}

export const useSimulationStore = create<SimulationStore>((set, get) => ({
  config: DEFAULT_CONFIG,
  state: createInitialState(DEFAULT_CONFIG),
  inletTemperature: 80,
  flowRate: 5,
  isRunning: false,
  paramsId: null,
  startTime: 0,
  snapshots: [],
  temperatureHistory: [],
  heatRateHistory: [],
  powerHistory: [],

  setInletTemperature: (temp) => set({ inletTemperature: temp }),
  setFlowRate: (rate) => set({ flowRate: rate }),

  startSimulation: () => {
    const { startTime } = get();
    if (startTime === 0) {
      set({ startTime: Date.now() });
    }
    set({ isRunning: true });
  },

  pauseSimulation: () => set({ isRunning: false }),

  resetSimulation: () => {
    const { config } = get();
    set({
      state: createInitialState(config),
      isRunning: false,
      paramsId: null,
      startTime: 0,
      temperatureHistory: [],
      heatRateHistory: []
    });
  },

  stepSimulation: () => {
    const { state, config, inletTemperature, flowRate, temperatureHistory, heatRateHistory, powerHistory } = get();
    const newState = simulateStep(state, config, inletTemperature, flowRate);
    
    const avgTemp = getAverageTemperature(newState);
    const powerKW = Math.abs(newState.heatStorageRate) / 1000;
    
    set({
      state: newState,
      temperatureHistory: [...temperatureHistory.slice(-200), { time: newState.time, value: avgTemp }],
      heatRateHistory: [...heatRateHistory.slice(-200), { time: newState.time, value: newState.heatStorageRate }],
      powerHistory: [...powerHistory.slice(-200), { time: newState.time, value: powerKW }]
    });
  },

  saveSnapshot: async () => {
    const { state, inletTemperature, flowRate, startTime, paramsId } = get();
    const phaseMetrics = getPhaseChangeMetrics(state);
    
    try {
      const response = await fetch('http://localhost:3001/api/snapshots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          simulationTime: Math.round(state.time),
          heatStorageRate: state.heatStorageRate,
          totalHeatStored: state.totalHeatStored,
          temperatureField: state.temperature,
          liquidFraction: state.liquidFraction,
          averageLiquidFraction: state.averageLiquidFraction,
          meltingFrontPosition: state.meltingFrontPosition,
          phaseInterfaceArea: phaseMetrics.phaseInterfaceArea,
          storageEfficiency: phaseMetrics.storageEfficiency,
          params: {
            id: paramsId,
            inletTemperature,
            flowRate,
            startTime
          }
        })
      });
      const result = await response.json();
      if (result.success) {
        await get().loadSnapshots();
      }
    } catch (error) {
      console.error('Failed to save snapshot:', error);
    }
  },

  loadSnapshots: async () => {
    try {
      const response = await fetch('http://localhost:3001/api/snapshots');
      const result = await response.json();
      if (result.success) {
        set({ snapshots: result.data });
      }
    } catch (error) {
      console.error('Failed to load snapshots:', error);
    }
  },

  deleteSnapshot: async (id: number) => {
    try {
      await fetch(`http://localhost:3001/api/snapshots/${id}`, { method: 'DELETE' });
      await get().loadSnapshots();
    } catch (error) {
      console.error('Failed to delete snapshot:', error);
    }
  },

  loadSnapshot: async (id: number) => {
    try {
      const response = await fetch(`http://localhost:3001/api/snapshots/${id}`);
      const result = await response.json();
      if (result.success && result.data) {
        const data = result.data;
        const temp = JSON.parse(data.temperature_field);
        const liq = JSON.parse(data.liquid_fraction);
        const size = temp.length;
        const enthalpy: number[][] = [];
        const cells: CellState[][] = [];
        for (let i = 0; i < size; i++) {
          enthalpy[i] = [];
          cells[i] = [];
          for (let j = 0; j < size; j++) {
            enthalpy[i][j] = EnthalpyMethod.calculateEnthalpy(temp[i][j], liq[i][j], DEFAULT_CONFIG);
            cells[i][j] = {
              temperature: temp[i][j],
              liquidFraction: liq[i][j],
              enthalpy: enthalpy[i][j],
              effectiveConductivity: EffectiveConductivity.calculateEffectiveConductivity(liq[i][j], DEFAULT_CONFIG)
            };
          }
        }
        set({
          state: {
            cells,
            temperature: temp,
            liquidFraction: liq,
            enthalpy,
            time: data.simulation_time,
            totalHeatStored: data.total_heat_stored,
            heatStorageRate: data.heat_storage_rate,
            meltingFrontPosition: data.melting_front_position || 0,
            averageLiquidFraction: data.average_liquid_fraction || 0,
            phaseInterfaceArea: data.phase_interface_area || 0,
            liquidFractionHistory: []
          },
          inletTemperature: data.inletTemperature,
          flowRate: data.flowRate,
          isRunning: false
        });
      }
    } catch (error) {
      console.error('Failed to load snapshot:', error);
    }
  },

  evaluatePerformance: async () => {
    const { state, inletTemperature, flowRate, snapshots } = get();
    try {
      const response = await fetch('http://localhost:3001/api/performance/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentState: {
            time: state.time,
            totalHeatStored: state.totalHeatStored,
            averageLiquidFraction: state.averageLiquidFraction,
            meltingFrontPosition: state.meltingFrontPosition,
            heatStorageRate: state.heatStorageRate
          },
          operatingParams: {
            inletTemperature,
            flowRate
          },
          historyCount: snapshots.length
        })
      });
      return await response.json();
    } catch (error) {
      console.error('Failed to evaluate performance:', error);
      return { success: false, error: 'Network error' };
    }
  },

  optimizeStrategy: async () => {
    const { state, inletTemperature, flowRate } = get();
    try {
      const response = await fetch('http://localhost:3001/api/strategy/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentState: {
            time: state.time,
            totalHeatStored: state.totalHeatStored,
            averageLiquidFraction: state.averageLiquidFraction,
            heatStorageRate: state.heatStorageRate
          },
          currentParams: {
            inletTemperature,
            flowRate
          },
          targetLiquidFraction: 0.9,
          maxInletTemperature: 120,
          maxFlowRate: 20
        })
      });
      return await response.json();
    } catch (error) {
      console.error('Failed to optimize strategy:', error);
      return { success: false, error: 'Network error' };
    }
  }
}));
