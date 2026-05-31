import {
  DEFAULT_CONFIG,
  createInitialState,
  simulateStep,
  getAverageTemperature,
  getAverageLiquidFraction,
  type SimulationConfig
} from '../src/utils/phaseChange';

console.log('='.repeat(70));
console.log('SIMULATION DEBUG');
console.log('='.repeat(70));

const config: SimulationConfig = {
  ...DEFAULT_CONFIG,
  timeStep: 1.0
};

let state = createInitialState(config);
const inletTemp = 80;
const flowRate = 5;

console.log('\n初始状态:');
console.log(`  平均温度: ${getAverageTemperature(state).toFixed(2)}°C`);
console.log(`  平均液相: ${getAverageLiquidFraction(state).toFixed(4)}`);
console.log(`  入口区域(0-3行, 中间1/3)温度: ${state.temperature[1][15].toFixed(2)}°C`);
console.log(`  中心区域(15行, 15列)温度: ${state.temperature[15][15].toFixed(2)}°C`);

for (let step = 1; step <= 10; step++) {
  state = simulateStep(state, config, inletTemp, flowRate);
  
  if (step % 1 === 0) {
    console.log(`\nStep ${step} (t=${state.time.toFixed(1)}s):`);
    console.log(`  平均温度: ${getAverageTemperature(state).toFixed(2)}°C`);
    console.log(`  平均液相: ${getAverageLiquidFraction(state).toFixed(4)}`);
    console.log(`  入口区域温度: ${state.temperature[1][15].toFixed(2)}°C`);
    console.log(`  中心区域温度: ${state.temperature[15][15].toFixed(2)}°C`);
    console.log(`  底部区域温度: ${state.temperature[28][15].toFixed(2)}°C`);
    console.log(`  储热率: ${(state.heatStorageRate / 1000).toFixed(2)} kW`);
    console.log(`  总储热: ${state.totalHeatStored.toFixed(1)} kJ`);
  }
}

console.log('\n' + '='.repeat(70));
console.log('Temperature field at step 10:');
console.log('='.repeat(70));

for (let i = 0; i < 30; i += 5) {
  let rowStr = `Row ${i.toString().padStart(2)}: `;
  for (let j = 0; j < 30; j += 5) {
    rowStr += `${state.temperature[i][j].toFixed(0).padStart(4)} `;
  }
  console.log(rowStr);
}

console.log('\n' + '='.repeat(70));
console.log('Liquid fraction field at step 10:');
console.log('='.repeat(70));

for (let i = 0; i < 30; i += 5) {
  let rowStr = `Row ${i.toString().padStart(2)}: `;
  for (let j = 0; j < 30; j += 5) {
    rowStr += `${state.liquidFraction[i][j].toFixed(2).padStart(4)} `;
  }
  console.log(rowStr);
}
