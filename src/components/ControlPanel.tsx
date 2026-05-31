import React from 'react';
import { Play, Pause, RotateCcw, Save, Thermometer, Droplets } from 'lucide-react';
import { useSimulationStore } from '../store/simulationStore';

const ControlPanel: React.FC = () => {
  const {
    inletTemperature,
    flowRate,
    isRunning,
    setInletTemperature,
    setFlowRate,
    startSimulation,
    pauseSimulation,
    resetSimulation,
    saveSnapshot
  } = useSimulationStore();

  return (
    <div className="bg-slate-800 rounded-xl p-6 shadow-xl border border-slate-700">
      <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
        <Thermometer className="text-blue-400" size={24} />
        模拟控制台
      </h2>

      <div className="space-y-6">
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <label className="text-slate-300 font-medium flex items-center gap-2">
              <Thermometer size={18} className="text-orange-400" />
              入口温度
            </label>
            <span className="text-orange-400 font-mono text-lg font-bold">
              {inletTemperature.toFixed(0)}°C
            </span>
          </div>
          <input
            type="range"
            min="50"
            max="120"
            value={inletTemperature}
            onChange={(e) => setInletTemperature(Number(e.target.value))}
            className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-orange-500"
            disabled={isRunning}
          />
          <div className="flex justify-between text-xs text-slate-500">
            <span>50°C</span>
            <span>120°C</span>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <label className="text-slate-300 font-medium flex items-center gap-2">
              <Droplets size={18} className="text-cyan-400" />
              流量
            </label>
            <span className="text-cyan-400 font-mono text-lg font-bold">
              {flowRate.toFixed(1)} L/min
            </span>
          </div>
          <input
            type="range"
            min="1"
            max="20"
            step="0.5"
            value={flowRate}
            onChange={(e) => setFlowRate(Number(e.target.value))}
            className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
            disabled={isRunning}
          />
          <div className="flex justify-between text-xs text-slate-500">
            <span>1 L/min</span>
            <span>20 L/min</span>
          </div>
        </div>

        <div className="border-t border-slate-700 pt-6">
          <h3 className="text-slate-400 text-sm font-medium mb-4">模拟控制</h3>
          <div className="grid grid-cols-2 gap-3">
            {!isRunning ? (
              <button
                onClick={startSimulation}
                className="flex items-center justify-center gap-2 bg-green-600 hover:bg-green-500 text-white py-3 px-4 rounded-lg font-medium transition-all hover:shadow-lg hover:shadow-green-500/30"
              >
                <Play size={18} />
                开始
              </button>
            ) : (
              <button
                onClick={pauseSimulation}
                className="flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-500 text-white py-3 px-4 rounded-lg font-medium transition-all hover:shadow-lg hover:shadow-amber-500/30"
              >
                <Pause size={18} />
                暂停
              </button>
            )}
            <button
              onClick={resetSimulation}
              className="flex items-center justify-center gap-2 bg-slate-600 hover:bg-slate-500 text-white py-3 px-4 rounded-lg font-medium transition-all"
            >
              <RotateCcw size={18} />
              重置
            </button>
          </div>
        </div>

        <button
          onClick={saveSnapshot}
          className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white py-3 px-4 rounded-lg font-medium transition-all hover:shadow-lg hover:shadow-blue-500/30"
        >
          <Save size={18} />
          保存快照
        </button>
      </div>
    </div>
  );
};

export default ControlPanel;
