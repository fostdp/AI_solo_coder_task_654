import {
  EnthalpyMethod,
  EffectiveConductivity,
  PhaseChangeMetrics,
  type SimulationConfig,
  type GeometricConfig
} from './phaseChange';

export function calculateEffectiveConductivity(
  liquidFraction: number,
  config: SimulationConfig
): number {
  return EffectiveConductivity.calculateEffectiveConductivity(liquidFraction, config);
}

export function calculateEnthalpy(
  temperature: number,
  liquidFraction: number,
  config: SimulationConfig
): number {
  return EnthalpyMethod.calculateEnthalpy(temperature, liquidFraction, config);
}

export function updateFromEnthalpy(
  enthalpy: number,
  config: SimulationConfig
): { temperature: number; liquidFraction: number; dHdT: number } {
  return EnthalpyMethod.updateFromEnthalpy(enthalpy, config);
}

export function calculateMeltingFrontPosition(
  liquidFraction: number[][],
  config: GeometricConfig
): number {
  return PhaseChangeMetrics.calculateMeltingFrontPosition(liquidFraction, config);
}
