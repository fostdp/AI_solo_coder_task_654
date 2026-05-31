import {
  DEFAULT_CONFIG,
  createInitialState,
  simulateStep,
  getAverageTemperature,
  getAverageLiquidFraction,
  type SimulationConfig
} from '../src/utils/phaseChange';

interface TestResult {
  name: string;
  passed: boolean;
  expected: string;
  actual: string;
  detail?: string;
}

const results: TestResult[] = [];

function assert(
  name: string,
  condition: boolean,
  expected: string,
  actual: string,
  detail?: string
) {
  results.push({ name, passed: condition, expected, actual, detail });
}

console.log('='.repeat(70));
console.log('TEST 1: 导热系数对储热速度的影响验证');
console.log('='.repeat(70));

const inletTemp = 80;
const flowRate = 5;
const fixedSteps = 1500;

function runSimulationFixedSteps(conductivityMultiplier: number, steps: number): {
  finalLiquidFraction: number;
  finalTemperature: number;
  totalHeat: number;
} {
  const config: SimulationConfig = {
    ...DEFAULT_CONFIG,
    thermalConductivitySolid: 0.5 * conductivityMultiplier,
    thermalConductivityLiquid: 0.6 * conductivityMultiplier,
    timeStep: 2.0
  };
  
  let state = createInitialState(config);
  
  for (let i = 0; i < steps; i++) {
    state = simulateStep(state, config, inletTemp, flowRate);
  }
  
  return {
    finalLiquidFraction: getAverageLiquidFraction(state),
    finalTemperature: getAverageTemperature(state),
    totalHeat: state.totalHeatStored
  };
}

console.log(`\n固定步数: ${fixedSteps} 步 (${fixedSteps * 2}秒模拟时间)`);
console.log('');

const result_k05 = runSimulationFixedSteps(1, fixedSteps);
const result_k2 = runSimulationFixedSteps(4, fixedSteps);
const result_k5 = runSimulationFixedSteps(10, fixedSteps);

console.log(`k=0.5 W/mK: 液相分数=${(result_k05.finalLiquidFraction * 100).toFixed(2)}%, 温度=${result_k05.finalTemperature.toFixed(1)}°C, 总储热=${result_k05.totalHeat.toFixed(0)} kJ`);
console.log(`k=2.0 W/mK: 液相分数=${(result_k2.finalLiquidFraction * 100).toFixed(2)}%, 温度=${result_k2.finalTemperature.toFixed(1)}°C, 总储热=${result_k2.totalHeat.toFixed(0)} kJ`);
console.log(`k=5.0 W/mK: 液相分数=${(result_k5.finalLiquidFraction * 100).toFixed(2)}%, 温度=${result_k5.finalTemperature.toFixed(1)}°C, 总储热=${result_k5.totalHeat.toFixed(0)} kJ`);

assert(
  '导热系数增加时液相分数应增加 (k=0.5 < k=2)',
  result_k2.finalLiquidFraction > result_k05.finalLiquidFraction,
  `液相分数 > ${(result_k05.finalLiquidFraction * 100).toFixed(2)}%`,
  `液相分数 = ${(result_k2.finalLiquidFraction * 100).toFixed(2)}%`,
  `k=0.5: ${(result_k05.finalLiquidFraction * 100).toFixed(2)}%, k=2: ${(result_k2.finalLiquidFraction * 100).toFixed(2)}%`
);

assert(
  '导热系数增加时液相分数应增加 (k=2 < k=5)',
  result_k5.finalLiquidFraction > result_k2.finalLiquidFraction,
  `液相分数 > ${(result_k2.finalLiquidFraction * 100).toFixed(2)}%`,
  `液相分数 = ${(result_k5.finalLiquidFraction * 100).toFixed(2)}%`,
  `k=2: ${(result_k2.finalLiquidFraction * 100).toFixed(2)}%, k=5: ${(result_k5.finalLiquidFraction * 100).toFixed(2)}%`
);

assert(
  '导热系数与储热速度呈单调正相关',
  result_k5.finalLiquidFraction > result_k2.finalLiquidFraction && 
  result_k2.finalLiquidFraction > result_k05.finalLiquidFraction,
  'k=5 > k=2 > k=0.5 的液相分数',
  `${(result_k5.finalLiquidFraction * 100).toFixed(2)}% > ${(result_k2.finalLiquidFraction * 100).toFixed(2)}% > ${(result_k05.finalLiquidFraction * 100).toFixed(2)}%`,
  '单调性关系验证'
);

const kIncreaseRatio = (result_k5.finalLiquidFraction - result_k05.finalLiquidFraction) / 
                       Math.max(result_k05.finalLiquidFraction, 1e-6) * 100;
assert(
  '导热系数从0.5增加到5时储热速度提升应>20%',
  kIncreaseRatio > 20,
  '提升幅度 > 20%',
  `提升幅度 = ${kIncreaseRatio.toFixed(1)}%`,
  `k=0.5: ${(result_k05.finalLiquidFraction * 100).toFixed(2)}%, k=5: ${(result_k5.finalLiquidFraction * 100).toFixed(2)}%`
);

assert(
  '高导热系数下总储热量应更大',
  result_k5.totalHeat > result_k05.totalHeat,
  `总储热 > ${result_k05.totalHeat.toFixed(0)} kJ`,
  `总储热 = ${result_k5.totalHeat.toFixed(0)} kJ`,
  `k=0.5: ${result_k05.totalHeat.toFixed(0)} kJ, k=5: ${result_k5.totalHeat.toFixed(0)} kJ`
);

console.log('\n' + '='.repeat(70));
console.log('TEST 2: 入口温度对相变速度的影响验证');
console.log('='.repeat(70));

function runSimulationWithInletTempFixedSteps(inletTemperature: number, steps: number): {
  finalLiquidFraction: number;
  finalTemperature: number;
} {
  const config: SimulationConfig = {
    ...DEFAULT_CONFIG,
    timeStep: 2.0
  };
  let state = createInitialState(config);
  
  for (let i = 0; i < steps; i++) {
    state = simulateStep(state, config, inletTemperature, flowRate);
  }
  
  return {
    finalLiquidFraction: getAverageLiquidFraction(state),
    finalTemperature: getAverageTemperature(state)
  };
}

const tempCases = [55, 70, 80, 90];
const tempSteps = 4000;
const tempResults: { temp: number; liquidFraction: number; rate: number }[] = [];

console.log(`\n固定步数: ${tempSteps} 步`);
console.log('');

for (const temp of tempCases) {
  const result = runSimulationWithInletTempFixedSteps(temp, tempSteps);
  const rate = result.finalLiquidFraction / tempSteps;
  tempResults.push({ temp, liquidFraction: result.finalLiquidFraction, rate });
  console.log(`入口温度 ${temp}°C: 液相分数=${(result.finalLiquidFraction * 100).toFixed(2)}%, 速率=${(rate * 10000).toFixed(2)} x1e-4 %/步`);
}

for (let i = 0; i < tempResults.length - 1; i++) {
  const current = tempResults[i];
  const next = tempResults[i + 1];
  
  assert(
    `入口温度 ${current.temp}°C → ${next.temp}°C 相变速率应增加`,
    next.liquidFraction > current.liquidFraction,
    `液相分数 > ${(current.liquidFraction * 100).toFixed(2)}%`,
    `液相分数 = ${(next.liquidFraction * 100).toFixed(2)}%`,
    `温度从 ${current.temp} 升至 ${next.temp}°C, 液相变化: ${(current.liquidFraction * 100).toFixed(2)}% → ${(next.liquidFraction * 100).toFixed(2)}%`
  );
}

const lastIdx = tempResults.length - 1;
const tempIncreaseRatio = (tempResults[lastIdx].liquidFraction - tempResults[0].liquidFraction) /
                          Math.max(tempResults[0].liquidFraction, 1e-6) * 100;
assert(
  '入口温度从55到90°C相变速率应显著提升(>5%)',
  tempIncreaseRatio > 5,
  '提升幅度 > 5%',
  `提升幅度 = ${tempIncreaseRatio.toFixed(1)}%`,
  `55°C: ${(tempResults[0].liquidFraction * 100).toFixed(2)}%, 90°C: ${(tempResults[lastIdx].liquidFraction * 100).toFixed(2)}%`
);

const meltingTemp = DEFAULT_CONFIG.meltingTemperature;
const superheatLow = tempResults[0].temp - meltingTemp;
const superheatHigh = tempResults[lastIdx].temp - meltingTemp;
const theoreticalRatio = superheatHigh / Math.max(superheatLow, 1e-6);
const actualRatio = tempResults[lastIdx].liquidFraction / Math.max(tempResults[0].liquidFraction, 1e-6);

assert(
  '相变速率增加应与过热度正相关',
  actualRatio > theoreticalRatio * 0.05,
  `实际/理论比 > ${(theoreticalRatio * 0.05).toFixed(2)}`,
  `实际/理论比 = ${(actualRatio / theoreticalRatio).toFixed(2)}`,
  `理论比例: ${theoreticalRatio.toFixed(2)}, 实际比例: ${actualRatio.toFixed(2)}`
);

console.log('\n' + '='.repeat(70));
console.log('TEST SUMMARY');
console.log('='.repeat(70));

const passed = results.filter(r => r.passed).length;
const failed = results.filter(r => !r.passed).length;

console.log(`\n总计: ${results.length} 个断言`);
console.log(`✅ 通过: ${passed}`);
console.log(`❌ 失败: ${failed}`);

if (failed > 0) {
  console.log('\n' + '='.repeat(70));
  console.log('FAILED TEST DETAILS');
  console.log('='.repeat(70));
  
  results.filter(r => !r.passed).forEach((r, i) => {
    console.log(`\n❌ 失败用例 ${i + 1}: ${r.name}`);
    console.log(`   期望: ${r.expected}`);
    console.log(`   实际: ${r.actual}`);
    if (r.detail) console.log(`   详情: ${r.detail}`);
  });
  
  process.exit(1);
} else {
  console.log('\n✅ 所有测试通过！');
  process.exit(0);
}
