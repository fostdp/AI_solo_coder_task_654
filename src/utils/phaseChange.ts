export interface MaterialProperties {
  density: number;
  specificHeatSolid: number;
  specificHeatLiquid: number;
  latentHeat: number;
  thermalConductivitySolid: number;
  thermalConductivityLiquid: number;
  thermalExpansionCoeff: number;
  kinematicViscosity: number;
  meltingTemperature: number;
  initialTemperature: number;
  gravity: number;
}

export interface GeometricConfig {
  tankHeight: number;
  tankRadius: number;
  gridSize: number;
}

export interface NumericalConfig {
  timeStep: number;
  conductivityEnhancementFactor: number;
}

export interface SimulationConfig extends MaterialProperties, GeometricConfig, NumericalConfig {}

export interface CellState {
  temperature: number;
  liquidFraction: number;
  enthalpy: number;
  effectiveConductivity: number;
}

export interface LiquidFractionHistory {
  time: number;
  averageLiquidFraction: number;
  spatialDistribution: number[][];
}

export interface SimulationState {
  cells: CellState[][];
  time: number;
  totalHeatStored: number;
  heatStorageRate: number;
  meltingFrontPosition: number;
  averageLiquidFraction: number;
  phaseInterfaceArea: number;
  liquidFractionHistory: LiquidFractionHistory[];
  temperature: number[][];
  liquidFraction: number[][];
  enthalpy: number[][];
}

export const DEFAULT_MATERIAL_PROPERTIES: MaterialProperties = {
  density: 800,
  specificHeatSolid: 2000,
  specificHeatLiquid: 2500,
  latentHeat: 200000,
  thermalConductivitySolid: 0.5,
  thermalConductivityLiquid: 0.6,
  thermalExpansionCoeff: 0.0007,
  kinematicViscosity: 5e-6,
  meltingTemperature: 50,
  initialTemperature: 20,
  gravity: 9.81
};

export const DEFAULT_GEOMETRIC_CONFIG: GeometricConfig = {
  tankHeight: 2.0,
  tankRadius: 0.5,
  gridSize: 30
};

export const DEFAULT_NUMERICAL_CONFIG: NumericalConfig = {
  timeStep: 0.5,
  conductivityEnhancementFactor: 1.0
};

export const DEFAULT_CONFIG: SimulationConfig = {
  ...DEFAULT_MATERIAL_PROPERTIES,
  ...DEFAULT_GEOMETRIC_CONFIG,
  ...DEFAULT_NUMERICAL_CONFIG
};

export namespace EnthalpyMethod {
  export function calculateSolidEnthalpy(temperature: number, config: MaterialProperties): number {
    return config.specificHeatSolid * (temperature - config.initialTemperature);
  }

  export function calculateLiquidEnthalpy(temperature: number, config: MaterialProperties): number {
    const hSolid = config.specificHeatSolid * (config.meltingTemperature - config.initialTemperature);
    return hSolid + config.latentHeat + config.specificHeatLiquid * (temperature - config.meltingTemperature);
  }

  export function calculateMushyEnthalpy(liquidFraction: number, config: MaterialProperties): number {
    const hSolid = config.specificHeatSolid * (config.meltingTemperature - config.initialTemperature);
    return hSolid + liquidFraction * config.latentHeat;
  }

  export function calculateEnthalpy(
    temperature: number,
    liquidFraction: number,
    config: MaterialProperties
  ): number {
    if (temperature < config.meltingTemperature - 1e-6) {
      return calculateSolidEnthalpy(temperature, config);
    } else if (temperature > config.meltingTemperature + 1e-6) {
      return calculateLiquidEnthalpy(temperature, config);
    } else {
      return calculateMushyEnthalpy(liquidFraction, config);
    }
  }

  export function updateFromEnthalpy(
    enthalpy: number,
    config: MaterialProperties
  ): { temperature: number; liquidFraction: number; dHdT: number } {
    const hSolid = config.specificHeatSolid * (config.meltingTemperature - config.initialTemperature);
    const hLiquid = hSolid + config.latentHeat;

    if (enthalpy <= hSolid) {
      return {
        temperature: config.initialTemperature + enthalpy / config.specificHeatSolid,
        liquidFraction: 0,
        dHdT: config.specificHeatSolid
      };
    } else if (enthalpy >= hLiquid) {
      return {
        temperature: config.meltingTemperature + (enthalpy - hLiquid) / config.specificHeatLiquid,
        liquidFraction: 1,
        dHdT: config.specificHeatLiquid
      };
    } else {
      const liquidFraction = (enthalpy - hSolid) / config.latentHeat;
      return {
        temperature: config.meltingTemperature,
        liquidFraction: liquidFraction,
        dHdT: config.latentHeat * 10
      };
    }
  }

  export function calculateEquivalentCp(
    liquidFraction: number,
    dHdT: number,
    config: MaterialProperties
  ): number {
    const cpSolid = config.specificHeatSolid;
    const cpLiquid = config.specificHeatLiquid;
    const cp = (1 - liquidFraction) * cpSolid + liquidFraction * cpLiquid;
    return Math.max(cp, dHdT);
  }
}

export namespace EffectiveConductivity {
  export function seriesModel(liquidFraction: number, kSolid: number, kLiquid: number): number {
    return 1 / ((1 - liquidFraction) / kSolid + liquidFraction / kLiquid);
  }

  export function parallelModel(liquidFraction: number, kSolid: number, kLiquid: number): number {
    return (1 - liquidFraction) * kSolid + liquidFraction * kLiquid;
  }

  export function maxwellEuckenModel(liquidFraction: number, kSolid: number, kLiquid: number): number {
    const numerator = kLiquid * (2 * kLiquid + kSolid - 2 * liquidFraction * (kLiquid - kSolid));
    const denominator = 2 * kLiquid + kSolid + liquidFraction * (kLiquid - kSolid);
    return kSolid * numerator / denominator;
  }

  export function calculateEffectiveConductivity(
    liquidFraction: number,
    config: SimulationConfig,
    model: 'series' | 'parallel' | 'maxwell-eucken' | 'mixed' = 'mixed'
  ): number {
    const kSolid = config.thermalConductivitySolid * config.conductivityEnhancementFactor;
    const kLiquid = config.thermalConductivityLiquid * config.conductivityEnhancementFactor;

    let kEff: number;
    switch (model) {
      case 'series':
        kEff = seriesModel(liquidFraction, kSolid, kLiquid);
        break;
      case 'parallel':
        kEff = parallelModel(liquidFraction, kSolid, kLiquid);
        break;
      case 'maxwell-eucken':
        kEff = maxwellEuckenModel(liquidFraction, kSolid, kLiquid);
        break;
      case 'mixed':
      default:
        const series = seriesModel(liquidFraction, kSolid, kLiquid);
        const parallel = parallelModel(liquidFraction, kSolid, kLiquid);
        kEff = 0.5 * (series + parallel);
        break;
    }

    return kEff;
  }

  export function calculateConductivityEnhancement(
    liquidFraction: number,
    baseEnhancement: number,
    porousMediumFactor: number = 1.0
  ): number {
    return baseEnhancement * porousMediumFactor * (1 + 0.5 * liquidFraction);
  }
}

export namespace NaturalConvection {
  export function calculateThermalDiffusivity(config: MaterialProperties): number {
    return config.thermalConductivityLiquid / (config.density * config.specificHeatLiquid);
  }

  export function calculateRayleighNumber(
    deltaT: number,
    characteristicLength: number,
    config: MaterialProperties
  ): number {
    const alpha = calculateThermalDiffusivity(config);
    const Ra = (config.gravity * config.thermalExpansionCoeff * deltaT *
                Math.pow(characteristicLength, 3)) / (config.kinematicViscosity * alpha);
    return Math.min(Ra, 1e10);
  }

  export function calculateNusseltNumber(Ra: number, geometry: 'vertical' | 'horizontal' = 'vertical'): number {
    if (Ra < 1e3) return 1.0;
    
    if (geometry === 'vertical') {
      if (Ra < 1e6) return 0.59 * Math.pow(Ra, 0.25);
      return 0.1 * Math.pow(Ra, 0.333);
    } else {
      if (Ra < 1e7) return 0.54 * Math.pow(Ra, 0.25);
      return 0.15 * Math.pow(Ra, 0.333);
    }
  }

  export function calculateConvectionHeatTransferCoefficient(
    Nu: number,
    kEff: number,
    characteristicLength: number
  ): number {
    return Nu * kEff / characteristicLength;
  }

  export function calculateConvectionEnhancementFactor(
    liquidFraction: number,
    Ra: number,
    Nu: number
  ): number {
    if (liquidFraction < 0.1) return 1.0;
    const baseEnhancement = 1 + (Nu - 1) * Math.min(liquidFraction, 1.0);
    return Math.min(baseEnhancement, 5.0);
  }
}

export namespace PhaseChangeMetrics {
  export function calculateAverageLiquidFraction(liquidFraction: number[][]): number {
    const size = liquidFraction.length;
    let total = 0;
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        total += liquidFraction[i][j];
      }
    }
    return total / (size * size);
  }

  export function calculateMeltingFrontPosition(
    liquidFraction: number[][],
    config: GeometricConfig
  ): number {
    const size = config.gridSize;
    for (let i = size - 1; i >= 0; i--) {
      let rowAvg = 0;
      for (let j = 0; j < size; j++) {
        rowAvg += liquidFraction[i][j];
      }
      rowAvg /= size;
      if (rowAvg > 0.5) {
        return 1 - (i / size);
      }
    }
    return 0;
  }

  export function calculatePhaseInterfaceArea(liquidFraction: number[][]): number {
    const size = liquidFraction.length;
    let interfaceCells = 0;

    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        if (liquidFraction[i][j] > 0.1 && liquidFraction[i][j] < 0.9) {
          let isInterface = false;
          const neighbors = [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]];
          for (const [ni, nj] of neighbors) {
            if (ni >= 0 && ni < size && nj >= 0 && nj < size) {
              if (Math.abs(liquidFraction[ni][nj] - liquidFraction[i][j]) > 0.3) {
                isInterface = true;
                break;
              }
            }
          }
          if (isInterface) interfaceCells++;
        }
      }
    }
    return interfaceCells;
  }

  export function calculateTotalHeatStored(
    enthalpy: number[][],
    config: SimulationConfig
  ): number {
    const size = config.gridSize;
    let totalEnthalpy = 0;
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        totalEnthalpy += enthalpy[i][j];
      }
    }
    const volumePerCell = (config.tankHeight / size) * (config.tankRadius * 2 / size) * 1;
    return totalEnthalpy * config.density * volumePerCell / 1000;
  }

  export function calculateStorageEfficiency(averageLiquidFraction: number): number {
    return averageLiquidFraction;
  }
}

export namespace PhaseChangeHeatTransferFramework {
  export interface BoundaryConditions {
    inletTemperature: number;
    flowRate: number;
  }

  export interface SimulationStepData {
    temperature: number[][];
    liquidFraction: number[][];
    enthalpy: number[][];
    effectiveConductivity: number[][];
  }

  export function initializeCellStates(config: SimulationConfig): SimulationStepData {
    const size = config.gridSize;
    const temperature: number[][] = [];
    const liquidFraction: number[][] = [];
    const enthalpy: number[][] = [];
    const effectiveConductivity: number[][] = [];

    for (let i = 0; i < size; i++) {
      temperature[i] = [];
      liquidFraction[i] = [];
      enthalpy[i] = [];
      effectiveConductivity[i] = [];
      for (let j = 0; j < size; j++) {
        temperature[i][j] = config.initialTemperature;
        liquidFraction[i][j] = 0;
        enthalpy[i][j] = EnthalpyMethod.calculateSolidEnthalpy(config.initialTemperature, config);
        effectiveConductivity[i][j] = EffectiveConductivity.calculateEffectiveConductivity(0, config);
      }
    }

    return { temperature, liquidFraction, enthalpy, effectiveConductivity };
  }

  export function updateThermophysicalProperties(
    enthalpy: number[][],
    config: SimulationConfig
  ): Omit<SimulationStepData, 'enthalpy'> & { dHdT: number[][] } {
    const size = config.gridSize;
    const temperature: number[][] = [];
    const liquidFraction: number[][] = [];
    const effectiveConductivity: number[][] = [];
    const dHdT: number[][] = [];

    for (let i = 0; i < size; i++) {
      temperature[i] = [];
      liquidFraction[i] = [];
      effectiveConductivity[i] = [];
      dHdT[i] = [];
      for (let j = 0; j < size; j++) {
        const update = EnthalpyMethod.updateFromEnthalpy(enthalpy[i][j], config);
        temperature[i][j] = update.temperature;
        liquidFraction[i][j] = update.liquidFraction;
        dHdT[i][j] = update.dHdT;
        effectiveConductivity[i][j] = EffectiveConductivity.calculateEffectiveConductivity(
          update.liquidFraction,
          config
        );
      }
    }

    return { temperature, liquidFraction, effectiveConductivity, dHdT };
  }

  export function calculateHeatConduction(
    data: SimulationStepData,
    config: SimulationConfig
  ): number[][] {
    const size = config.gridSize;
    const dx = config.tankHeight / size;
    const dy = (config.tankRadius * 2) / size;
    const dHdt: number[][] = Array(size).fill(null).map(() => Array(size).fill(0));

    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        let laplacian = 0;

        if (i > 0) {
          const k_inter = 0.5 * (data.effectiveConductivity[i][j] + data.effectiveConductivity[i - 1][j]);
          laplacian += k_inter * (data.temperature[i - 1][j] - data.temperature[i][j]) / (dx * dx);
        } else {
          laplacian += data.effectiveConductivity[i][j] * (data.temperature[i + 1][j] - data.temperature[i][j]) / (dx * dx);
        }
        if (i < size - 1) {
          const k_inter = 0.5 * (data.effectiveConductivity[i][j] + data.effectiveConductivity[i + 1][j]);
          laplacian += k_inter * (data.temperature[i + 1][j] - data.temperature[i][j]) / (dx * dx);
        } else {
          laplacian += data.effectiveConductivity[i][j] * (data.temperature[i - 1][j] - data.temperature[i][j]) / (dx * dx);
        }

        if (j > 0) {
          const k_inter = 0.5 * (data.effectiveConductivity[i][j] + data.effectiveConductivity[i][j - 1]);
          laplacian += k_inter * (data.temperature[i][j - 1] - data.temperature[i][j]) / (dy * dy);
        } else {
          laplacian += data.effectiveConductivity[i][j] * (data.temperature[i][j + 1] - data.temperature[i][j]) / (dy * dy);
        }
        if (j < size - 1) {
          const k_inter = 0.5 * (data.effectiveConductivity[i][j] + data.effectiveConductivity[i][j + 1]);
          laplacian += k_inter * (data.temperature[i][j + 1] - data.temperature[i][j]) / (dy * dy);
        } else {
          laplacian += data.effectiveConductivity[i][j] * (data.temperature[i][j - 1] - data.temperature[i][j]) / (dy * dy);
        }

        dHdt[i][j] = laplacian / config.density;
      }
    }

    return dHdt;
  }

  export function applyNaturalConvection(
    data: SimulationStepData,
    enthalpy: number[][],
    config: SimulationConfig
  ): number[][] {
    const size = config.gridSize;
    const dx = config.tankHeight / size;
    const dHdt_conv: number[][] = Array(size).fill(null).map(() => Array(size).fill(0));

    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        const lf = data.liquidFraction[i][j];
        if (lf > 0.1 && lf < 0.95) {
          const localTemp = data.temperature[i][j];
          const deltaT = Math.abs(localTemp - config.meltingTemperature) + 1e-6;
          const charLength = config.tankHeight / 10;

          const Ra = NaturalConvection.calculateRayleighNumber(deltaT, charLength, config);
          const Nu = NaturalConvection.calculateNusseltNumber(Ra);
          const enhancement = NaturalConvection.calculateConvectionEnhancementFactor(lf, Ra, Nu);
          const buoyancyEffect = Math.min((enhancement - 1) * 0.3, 2.0);

          if (i > 0 && data.liquidFraction[i - 1][j] > 0.05) {
            const flux = (data.effectiveConductivity[i][j] / config.specificHeatLiquid) * buoyancyEffect * config.timeStep * 0.1;
            const h_transfer = flux * (enthalpy[i][j] - enthalpy[i - 1][j]) / dx;
            dHdt_conv[i - 1][j] += h_transfer;
            dHdt_conv[i][j] -= h_transfer * 0.5;
          }

          if (i < size - 1 && data.liquidFraction[i + 1][j] > 0.05) {
            const flux = (data.effectiveConductivity[i][j] / config.specificHeatLiquid) * buoyancyEffect * config.timeStep * 0.05;
            const h_transfer = flux * (enthalpy[i][j] - enthalpy[i + 1][j]) / dx;
            dHdt_conv[i + 1][j] -= h_transfer * 0.3;
          }
        }
      }
    }

    return dHdt_conv;
  }

  export function applyBoundaryConditions(
    enthalpy: number[][],
    bc: BoundaryConditions,
    config: SimulationConfig
  ): number[][] {
    const size = config.gridSize;
    const dHdt_bc: number[][] = Array(size).fill(null).map(() => Array(size).fill(0));
    const flowEffect = bc.flowRate * 0.05;

    for (let i = 0; i < Math.min(3, size); i++) {
      for (let j = Math.floor(size / 3); j < Math.floor(size * 2 / 3); j++) {
        const inletEnthalpy = EnthalpyMethod.calculateEnthalpy(bc.inletTemperature, 1, config);
        dHdt_bc[i][j] = (inletEnthalpy - enthalpy[i][j]) * flowEffect;
      }
    }

    return dHdt_bc;
  }

  export function step(
    state: SimulationState,
    config: SimulationConfig,
    bc: BoundaryConditions
  ): {
    newEnthalpy: number[][];
    stepData: SimulationStepData;
  } {
    const size = config.gridSize;
    const dt = config.timeStep;

    const stepData: SimulationStepData = {
      temperature: state.temperature,
      liquidFraction: state.liquidFraction,
      enthalpy: state.enthalpy,
      effectiveConductivity: state.cells.map(row => row.map(c => c.effectiveConductivity))
    };

    const props = updateThermophysicalProperties(stepData.enthalpy, config);
    stepData.temperature = props.temperature;
    stepData.liquidFraction = props.liquidFraction;
    stepData.effectiveConductivity = props.effectiveConductivity;

    const dHdt_conduction = calculateHeatConduction(stepData, config);
    const dHdt_convection = applyNaturalConvection(stepData, stepData.enthalpy, config);
    const dHdt_bc = applyBoundaryConditions(stepData.enthalpy, bc, config);

    const newEnthalpy: number[][] = [];
    for (let i = 0; i < size; i++) {
      newEnthalpy[i] = [];
      for (let j = 0; j < size; j++) {
        newEnthalpy[i][j] = stepData.enthalpy[i][j] +
          (dHdt_conduction[i][j] + dHdt_convection[i][j] + dHdt_bc[i][j]) * dt;
      }
    }

    return { newEnthalpy, stepData };
  }
}

export function createInitialState(config: SimulationConfig): SimulationState {
  const size = config.gridSize;
  const initData = PhaseChangeHeatTransferFramework.initializeCellStates(config);
  const cells: CellState[][] = [];

  for (let i = 0; i < size; i++) {
    cells[i] = [];
    for (let j = 0; j < size; j++) {
      cells[i][j] = {
        temperature: initData.temperature[i][j],
        liquidFraction: initData.liquidFraction[i][j],
        enthalpy: initData.enthalpy[i][j],
        effectiveConductivity: initData.effectiveConductivity[i][j]
      };
    }
  }

  return {
    cells,
    time: 0,
    totalHeatStored: 0,
    heatStorageRate: 0,
    meltingFrontPosition: 0,
    averageLiquidFraction: 0,
    phaseInterfaceArea: 0,
    liquidFractionHistory: [],
    temperature: initData.temperature,
    liquidFraction: initData.liquidFraction,
    enthalpy: initData.enthalpy
  };
}

export function simulateStep(
  state: SimulationState,
  config: SimulationConfig,
  inletTemperature: number,
  flowRate: number
): SimulationState {
  const size = config.gridSize;
  const dt = config.timeStep;

  const bc: PhaseChangeHeatTransferFramework.BoundaryConditions = {
    inletTemperature,
    flowRate
  };

  const { newEnthalpy, stepData } = PhaseChangeHeatTransferFramework.step(state, config, bc);
  const newProps = PhaseChangeHeatTransferFramework.updateThermophysicalProperties(newEnthalpy, config);

  const newCells: CellState[][] = [];
  for (let i = 0; i < size; i++) {
    newCells[i] = [];
    for (let j = 0; j < size; j++) {
      newCells[i][j] = {
        temperature: newProps.temperature[i][j],
        liquidFraction: newProps.liquidFraction[i][j],
        enthalpy: newEnthalpy[i][j],
        effectiveConductivity: newProps.effectiveConductivity[i][j]
      };
    }
  }

  const avgLiquidFraction = PhaseChangeMetrics.calculateAverageLiquidFraction(newProps.liquidFraction);
  const totalHeat = PhaseChangeMetrics.calculateTotalHeatStored(newEnthalpy, config);
  const heatRate = (totalHeat - state.totalHeatStored) / dt * 1000;
  const meltingFront = PhaseChangeMetrics.calculateMeltingFrontPosition(newProps.liquidFraction, config);
  const interfaceArea = PhaseChangeMetrics.calculatePhaseInterfaceArea(newProps.liquidFraction);

  const newHistory: LiquidFractionHistory[] = [...state.liquidFractionHistory];
  if (newHistory.length === 0 || state.time - newHistory[newHistory.length - 1].time >= 10) {
    newHistory.push({
      time: state.time + dt,
      averageLiquidFraction: avgLiquidFraction,
      spatialDistribution: newProps.liquidFraction.map(row => [...row])
    });
  }

  const clampedTemperature: number[][] = [];
  const clampedLiquidFraction: number[][] = [];
  for (let i = 0; i < size; i++) {
    clampedTemperature[i] = [];
    clampedLiquidFraction[i] = [];
    for (let j = 0; j < size; j++) {
      clampedTemperature[i][j] = Math.max(config.initialTemperature, Math.min(inletTemperature + 20, newProps.temperature[i][j]));
      clampedLiquidFraction[i][j] = Math.max(0, Math.min(1, newProps.liquidFraction[i][j]));
    }
  }

  return {
    cells: newCells,
    time: state.time + dt,
    totalHeatStored: totalHeat,
    heatStorageRate: heatRate,
    meltingFrontPosition: meltingFront,
    averageLiquidFraction: avgLiquidFraction,
    phaseInterfaceArea: interfaceArea,
    liquidFractionHistory: newHistory,
    temperature: clampedTemperature,
    liquidFraction: clampedLiquidFraction,
    enthalpy: newEnthalpy
  };
}

export function getAverageTemperature(state: SimulationState): number {
  let sum = 0;
  let count = 0;
  for (const row of state.temperature) {
    for (const t of row) {
      sum += t;
      count++;
    }
  }
  return sum / count;
}

export function getAverageLiquidFraction(state: SimulationState): number {
  return state.averageLiquidFraction;
}

export function getPhaseChangeMetrics(state: SimulationState): {
  totalLiquidVolume: number;
  phaseInterfaceArea: number;
  storageEfficiency: number;
} {
  const size = state.temperature.length;
  let totalLiquid = 0;

  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size; j++) {
      totalLiquid += state.liquidFraction[i][j];
    }
  }

  const maxLiquid = size * size;
  const storageEfficiency = totalLiquid / maxLiquid;

  return {
    totalLiquidVolume: totalLiquid / maxLiquid,
    phaseInterfaceArea: state.phaseInterfaceArea,
    storageEfficiency: storageEfficiency
  };
}

export {
  calculateEffectiveConductivity,
  calculateEnthalpy,
  updateFromEnthalpy,
  calculateMeltingFrontPosition
} from './phaseChangeLegacy';
