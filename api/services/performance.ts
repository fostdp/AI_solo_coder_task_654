export interface PerformanceMetrics {
  energyStorageRate: number;
  energyStorageEfficiency: number;
  phaseChangeProgress: number;
  meltingFrontVelocity: number;
  powerConsumption: number;
  energyDensity: number;
  thermalResponseTime: number;
  overallScore: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'E';
  recommendations: string[];
}

export interface StrategyOptimizationResult {
  optimalInletTemperature: number;
  optimalFlowRate: number;
  estimatedTimeToTarget: number;
  energySavingsPotential: number;
  strategyExplanation: string;
  riskAssessment: {
    thermalStress: 'low' | 'medium' | 'high';
    flowInstability: 'low' | 'medium' | 'high';
    overallRisk: 'low' | 'medium' | 'high';
  };
}

export namespace PerformanceEvaluator {
  const REFERENCE_TOTAL_HEAT = 50000;
  const REFERENCE_TIME = 3600;

  export function calculateEnergyStorageRate(
    totalHeatStored: number,
    time: number
  ): number {
    if (time <= 0) return 0;
    return (totalHeatStored / 1000) / (time / 3600);
  }

  export function calculateEnergyStorageEfficiency(
    totalHeatStored: number,
    heatStorageRate: number,
    time: number
  ): number {
    const theoreticalMax = REFERENCE_TOTAL_HEAT * (time / REFERENCE_TIME);
    if (theoreticalMax <= 0) return 0;
    return Math.min(100, (totalHeatStored / theoreticalMax) * 100);
  }

  export function calculateMeltingFrontVelocity(
    meltingFrontPosition: number,
    time: number
  ): number {
    if (time <= 0) return 0;
    return (meltingFrontPosition * 1000) / time;
  }

  export function calculatePowerConsumption(
    heatStorageRate: number,
    flowRate: number
  ): number {
    const pumpPower = flowRate * 0.1;
    const heatingPower = Math.abs(heatStorageRate) / 1000;
    return pumpPower + heatingPower;
  }

  export function calculateEnergyDensity(
    totalHeatStored: number,
    tankVolume: number = 1.57
  ): number {
    if (tankVolume <= 0) return 0;
    return (totalHeatStored / 1000) / tankVolume;
  }

  export function calculateOverallScore(metrics: {
    energyStorageRate: number;
    energyStorageEfficiency: number;
    phaseChangeProgress: number;
  }): number {
    const weights = {
      rate: 0.35,
      efficiency: 0.35,
      progress: 0.30
    };

    const normalizedRate = Math.min(100, metrics.energyStorageRate / 50);
    const normalizedEfficiency = metrics.energyStorageEfficiency;
    const normalizedProgress = metrics.phaseChangeProgress * 100;

    return (
      normalizedRate * weights.rate +
      normalizedEfficiency * weights.efficiency +
      normalizedProgress * weights.progress
    );
  }

  export function getGrade(score: number): 'A' | 'B' | 'C' | 'D' | 'E' {
    if (score >= 85) return 'A';
    if (score >= 70) return 'B';
    if (score >= 55) return 'C';
    if (score >= 40) return 'D';
    return 'E';
  }

  export function generateRecommendations(
    metrics: PerformanceMetrics,
    inletTemperature: number,
    flowRate: number
  ): string[] {
    const recommendations: string[] = [];

    if (metrics.energyStorageEfficiency < 50) {
      recommendations.push('储热效率偏低，建议检查保温层或增加入口温度');
    }

    if (metrics.phaseChangeProgress < 0.3) {
      recommendations.push('相变进展缓慢，建议提高入口温度5-10°C');
    }

    if (flowRate < 3) {
      recommendations.push('流量较低，建议增加流量可加速相变速度');
    }

    if (inletTemperature < 65) {
      recommendations.push('入口温度接近熔点，建议提高至70°C以上可显著加速');
    }

    if (metrics.meltingFrontVelocity < 0.01) {
      recommendations.push('熔化前沿推进缓慢，检查导热系数或对流效果');
    }

    if (recommendations.length === 0) {
      recommendations.push('当前运行状态良好，继续保持');
    }

    return recommendations;
  }

  export function evaluate(
    currentState: {
      time: number;
      totalHeatStored: number;
      averageLiquidFraction: number;
      meltingFrontPosition: number;
      heatStorageRate: number;
    },
    operatingParams: {
      inletTemperature: number;
      flowRate: number;
    }
  ): PerformanceMetrics {
    const energyStorageRate = calculateEnergyStorageRate(
      currentState.totalHeatStored, currentState.time
    );

    const energyStorageEfficiency = calculateEnergyStorageEfficiency(
      currentState.totalHeatStored,
      currentState.heatStorageRate,
      currentState.time
    );

    const meltingFrontVelocity = calculateMeltingFrontVelocity(
      currentState.meltingFrontPosition,
      currentState.time
    );

    const powerConsumption = calculatePowerConsumption(
      currentState.heatStorageRate,
      operatingParams.flowRate
    );

    const energyDensity = calculateEnergyDensity(currentState.totalHeatStored);

    const overallScore = calculateOverallScore({
      energyStorageRate,
      energyStorageEfficiency,
      phaseChangeProgress: currentState.averageLiquidFraction
    });

    const grade = getGrade(overallScore);

    const recommendations = generateRecommendations(
      {
        energyStorageRate,
        energyStorageEfficiency,
        phaseChangeProgress: currentState.averageLiquidFraction,
        meltingFrontVelocity,
        powerConsumption,
        energyDensity,
        thermalResponseTime: 0,
        overallScore,
        grade,
        recommendations: []
      },
      operatingParams.inletTemperature,
      operatingParams.flowRate
    );

    return {
      energyStorageRate,
      energyStorageEfficiency,
      phaseChangeProgress: currentState.averageLiquidFraction,
      meltingFrontVelocity,
      powerConsumption,
      energyDensity,
      thermalResponseTime: currentState.time > 0 ? 300 / currentState.time : 0,
      overallScore,
      grade,
      recommendations
    };
  }
}

export namespace StrategyOptimizer {
  export function calculateOptimalInletTemperature(
    currentLiquidFraction: number,
    currentTemp: number,
    maxTemp: number,
    targetLiquidFraction: number
  ): number {
    const remainingFraction = targetLiquidFraction - currentLiquidFraction;
    if (remainingFraction <= 0) return currentTemp;

    const tempBoost = Math.min(remainingFraction * 100, 30);
    return Math.min(maxTemp, currentTemp + tempBoost);
  }

  export function calculateOptimalFlowRate(
    currentFlowRate: number,
    currentLiquidFraction: number,
    maxFlowRate: number,
    targetLiquidFraction: number
  ): number {
    const remainingFraction = targetLiquidFraction - currentLiquidFraction;
    if (remainingFraction <= 0) return currentFlowRate;

    const flowBoost = Math.min(remainingFraction * 20, 5);
    return Math.min(maxFlowRate, currentFlowRate + flowBoost);
  }

  export function estimateTimeToTarget(
    currentLiquidFraction: number,
    targetLiquidFraction: number,
    currentRate: number,
    optimalTemp: number,
    optimalFlow: number
  ): number {
    const remaining = targetLiquidFraction - currentLiquidFraction;
    if (remaining <= 0) return 0;

    const currentProgressPerSecond = Math.max(currentRate, 0.0001);
    const efficiencyFactor = (optimalTemp / 80) * (optimalFlow / 10);
    const estimatedSeconds = (remaining / currentProgressPerSecond) / efficiencyFactor;

    return Math.max(0, estimatedSeconds);
  }

  export function calculateEnergySavingsPotential(
    currentTemp: number,
    optimalTemp: number,
    currentFlow: number,
    optimalFlow: number
  ): number {
    const currentEnergy = currentTemp * currentFlow;
    const optimalEnergy = optimalTemp * optimalFlow;
    
    if (currentEnergy <= 0) return 0;
    return Math.max(0, ((currentEnergy - optimalEnergy) / currentEnergy) * 100);
  }

  export function assessRisk(
    optimalTemp: number,
    optimalFlow: number,
    maxTemp: number,
    maxFlow: number
  ): StrategyOptimizationResult['riskAssessment'] {
    const tempRatio = optimalTemp / maxTemp;
    const flowRatio = optimalFlow / maxFlow;

    let thermalStress: 'low' | 'medium' | 'high' = 'low';
    if (tempRatio > 0.9) thermalStress = 'high';
    else if (tempRatio > 0.7) thermalStress = 'medium';

    let flowInstability: 'low' | 'medium' | 'high' = 'low';
    if (flowRatio > 0.85) flowInstability = 'high';
    else if (flowRatio > 0.6) flowInstability = 'medium';

    let overallRisk: 'low' | 'medium' | 'high' = 'low';
    if (thermalStress === 'high' || flowInstability === 'high') overallRisk = 'high';
    else if (thermalStress === 'medium' || flowInstability === 'medium') overallRisk = 'medium';

    return { thermalStress, flowInstability, overallRisk };
  }

  export function generateStrategyExplanation(
    optimalTemp: number,
    optimalFlow: number,
    currentTemp: number,
    currentFlow: number,
    riskLevel: string
  ): string {
    const explanations: string[] = [];

    if (optimalTemp > currentTemp) {
      explanations.push(`将入口温度从${currentTemp.toFixed(0)}°C提高至${optimalTemp.toFixed(0)}°C以加速相变`);
    }

    if (optimalFlow > currentFlow) {
      explanations.push(`将流量从${currentFlow.toFixed(1)}L/min增加至${optimalFlow.toFixed(1)}L/min增强对流`);
    }

    if (riskLevel !== 'low') {
      explanations.push('注意监控设备运行状态，防止过热或流量不稳');
    }

    return explanations.join('；') || '当前参数已优化，建议保持现状';
  }

  export function optimize(
    currentState: {
      time: number;
      totalHeatStored: number;
      averageLiquidFraction: number;
      heatStorageRate: number;
    },
    currentParams: {
      inletTemperature: number;
      flowRate: number;
    },
    constraints: {
      targetLiquidFraction: number;
      maxInletTemperature: number;
      maxFlowRate: number;
    }
  ): StrategyOptimizationResult {
    const optimalInletTemperature = calculateOptimalInletTemperature(
      currentState.averageLiquidFraction,
      currentParams.inletTemperature,
      constraints.maxInletTemperature,
      constraints.targetLiquidFraction
    );

    const optimalFlowRate = calculateOptimalFlowRate(
      currentParams.flowRate,
      currentState.averageLiquidFraction,
      constraints.maxFlowRate,
      constraints.targetLiquidFraction
    );

    const currentProgressRate = currentState.time > 0
      ? currentState.averageLiquidFraction / currentState.time
      : 0.001;

    const estimatedTimeToTarget = estimateTimeToTarget(
      currentState.averageLiquidFraction,
      constraints.targetLiquidFraction,
      currentProgressRate,
      optimalInletTemperature,
      optimalFlowRate
    );

    const energySavingsPotential = calculateEnergySavingsPotential(
      currentParams.inletTemperature,
      optimalInletTemperature,
      currentParams.flowRate,
      optimalFlowRate
    );

    const riskAssessment = assessRisk(
      optimalInletTemperature,
      optimalFlowRate,
      constraints.maxInletTemperature,
      constraints.maxFlowRate
    );

    const strategyExplanation = generateStrategyExplanation(
      optimalInletTemperature,
      optimalFlowRate,
      currentParams.inletTemperature,
      currentParams.flowRate,
      riskAssessment.overallRisk
    );

    return {
      optimalInletTemperature,
      optimalFlowRate,
      estimatedTimeToTarget,
      energySavingsPotential,
      strategyExplanation,
      riskAssessment
    };
  }
}

export default {
  PerformanceEvaluator,
  StrategyOptimizer
};
