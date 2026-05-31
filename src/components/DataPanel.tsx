import React, { useEffect, useRef, useState } from 'react';
import { TrendingUp, Zap, Clock, Database, Trash2, Download, Waves, Target, Layers, BarChart3, Settings, Sparkles, AlertTriangle } from 'lucide-react';
import { useSimulationStore } from '../store/simulationStore';
import { getAverageTemperature, getPhaseChangeMetrics } from '../utils/phaseChange';

interface PerformanceMetrics {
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

interface StrategyResult {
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

const DataPanel: React.FC = () => {
  const {
    state,
    snapshots,
    temperatureHistory,
    powerHistory,
    loadSnapshots,
    deleteSnapshot,
    loadSnapshot,
    evaluatePerformance,
    optimizeStrategy
  } = useSimulationStore();

  const tempCanvasRef = useRef<HTMLCanvasElement>(null);
  const powerCanvasRef = useRef<HTMLCanvasElement>(null);
  const [performanceMetrics, setPerformanceMetrics] = useState<PerformanceMetrics | null>(null);
  const [strategyResult, setStrategyResult] = useState<StrategyResult | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isOptimizing, setIsOptimizing] = useState(false);

  useEffect(() => {
    loadSnapshots();
  }, [loadSnapshots]);

  useEffect(() => {
    const canvas = tempCanvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const padding = { top: 20, right: 20, bottom: 30, left: 50 };

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, width, height);

    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = padding.top + (chartHeight / 4) * i;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(width - padding.right, y);
      ctx.stroke();
    }

    const maxTemp = Math.max(100, ...temperatureHistory.map(d => d.value));
    const minTemp = Math.min(0, ...temperatureHistory.map(d => d.value));
    const tempRange = maxTemp - minTemp || 1;

    if (temperatureHistory.length > 1) {
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2;
      ctx.beginPath();

      temperatureHistory.forEach((point, index) => {
        const x = padding.left + (index / (temperatureHistory.length - 1)) * chartWidth;
        const y = padding.top + chartHeight - ((point.value - minTemp) / tempRange) * chartHeight;
        
        if (index === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.stroke();
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px monospace';
    ctx.fillText(`${maxTemp.toFixed(0)}°C`, 5, padding.top);
    ctx.fillText(`${minTemp.toFixed(0)}°C`, 5, height - padding.bottom);

    ctx.fillStyle = '#f97316';
    ctx.fillText('平均温度', padding.left + 5, padding.top + 15);

  }, [temperatureHistory]);

  useEffect(() => {
    const canvas = powerCanvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const padding = { top: 20, right: 20, bottom: 30, left: 50 };

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, width, height);

    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = padding.top + (chartHeight / 4) * i;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(width - padding.right, y);
      ctx.stroke();
    }

    const maxPower = Math.max(10, ...powerHistory.map(d => d.value));
    const minPower = 0;
    const powerRange = maxPower - minPower || 1;

    if (powerHistory.length > 1) {
      const gradient = ctx.createLinearGradient(0, padding.top, 0, height - padding.bottom);
      gradient.addColorStop(0, 'rgba(34, 197, 94, 0.8)');
      gradient.addColorStop(1, 'rgba(34, 197, 94, 0.1)');

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(padding.left, height - padding.bottom);

      powerHistory.forEach((point, index) => {
        const x = padding.left + (index / (powerHistory.length - 1)) * chartWidth;
        const y = padding.top + chartHeight - ((point.value - minPower) / powerRange) * chartHeight;
        ctx.lineTo(x, y);
      });
      ctx.lineTo(width - padding.right, height - padding.bottom);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      powerHistory.forEach((point, index) => {
        const x = padding.left + (index / (powerHistory.length - 1)) * chartWidth;
        const y = padding.top + chartHeight - ((point.value - minPower) / powerRange) * chartHeight;
        
        if (index === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.stroke();
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px monospace';
    ctx.fillText(`${maxPower.toFixed(1)}kW`, 5, padding.top);
    ctx.fillText('0kW', 5, height - padding.bottom);

    ctx.fillStyle = '#22c55e';
    ctx.fillText('功率曲线', padding.left + 5, padding.top + 15);

  }, [powerHistory]);

  const avgTemp = getAverageTemperature(state);
  const phaseMetrics = getPhaseChangeMetrics(state);

  const stats = [
    { label: '平均温度', value: `${avgTemp.toFixed(1)}°C`, icon: TrendingUp, color: 'text-orange-400' },
    { label: '液相率', value: `${(state.averageLiquidFraction * 100).toFixed(1)}%`, icon: Waves, color: 'text-cyan-400' },
    { label: '熔化前沿', value: `${(state.meltingFrontPosition * 100).toFixed(1)}%`, icon: Target, color: 'text-pink-400' },
    { label: '相界面数', value: `${phaseMetrics.phaseInterfaceArea}`, icon: Layers, color: 'text-purple-400' },
    { label: '储热效率', value: `${(phaseMetrics.storageEfficiency * 100).toFixed(1)}%`, icon: Zap, color: 'text-yellow-400' },
    { label: '储热率', value: `${(state.heatStorageRate / 1000).toFixed(2)} kW`, icon: Zap, color: 'text-green-400' },
    { label: '总储热', value: `${state.totalHeatStored.toFixed(1)} kJ`, icon: Database, color: 'text-blue-400' },
    { label: '模拟时间', value: `${state.time.toFixed(1)} s`, icon: Clock, color: 'text-slate-400' }
  ];

  const handleEvaluatePerformance = async () => {
    setIsEvaluating(true);
    try {
      const result = await evaluatePerformance();
      if (result.success) {
        setPerformanceMetrics(result.data);
      }
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleOptimizeStrategy = async () => {
    setIsOptimizing(true);
    try {
      const result = await optimizeStrategy();
      if (result.success) {
        setStrategyResult(result.data);
      }
    } finally {
      setIsOptimizing(false);
    }
  };

  const getGradeColor = (grade: string) => {
    switch (grade) {
      case 'A': return 'text-green-400';
      case 'B': return 'text-lime-400';
      case 'C': return 'text-yellow-400';
      case 'D': return 'text-orange-400';
      case 'E': return 'text-red-400';
      default: return 'text-slate-400';
    }
  };

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case 'low': return 'text-green-400';
      case 'medium': return 'text-yellow-400';
      case 'high': return 'text-red-400';
      default: return 'text-slate-400';
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-800 rounded-xl p-4 shadow-xl border border-slate-700">
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <TrendingUp className="text-orange-400" size={20} />
          实时数据
        </h3>
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {stats.map((stat, index) => (
            <div key={index} className="flex items-center justify-between bg-slate-900/50 rounded-lg p-2.5">
              <div className="flex items-center gap-2">
                <stat.icon className={stat.color} size={16} />
                <span className="text-slate-400 text-xs">{stat.label}</span>
              </div>
              <span className={`font-mono font-bold text-sm ${stat.color}`}>
                {stat.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-slate-800 rounded-xl p-4 shadow-xl border border-slate-700">
        <h3 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
          <TrendingUp className="text-blue-400" size={20} />
          温度曲线
        </h3>
        <canvas
          ref={tempCanvasRef}
          width={280}
          height={150}
          className="rounded-lg border border-slate-700"
        />
      </div>

      <div className="bg-slate-800 rounded-xl p-4 shadow-xl border border-slate-700">
        <h3 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
          <Zap className="text-green-400" size={20} />
          功率曲线
        </h3>
        <canvas
          ref={powerCanvasRef}
          width={280}
          height={150}
          className="rounded-lg border border-slate-700"
        />
      </div>

      <div className="bg-slate-800 rounded-xl p-4 shadow-xl border border-slate-700">
        <h3 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
          <BarChart3 className="text-purple-400" size={20} />
          性能评估
        </h3>
        <button
          onClick={handleEvaluatePerformance}
          disabled={isEvaluating}
          className="w-full mb-3 px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-purple-800 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          {isEvaluating ? (
            <><Sparkles className="animate-spin" size={16} /> 评估中...</>
          ) : (
            <><Sparkles size={16} /> 运行性能评估</>
          )}
        </button>
        
        {performanceMetrics && (
          <div className="space-y-3">
            <div className="flex items-center justify-between bg-slate-900/50 rounded-lg p-3">
              <span className="text-slate-400 text-sm">综合评分</span>
              <div className="text-right">
                <span className={`text-2xl font-bold ${getGradeColor(performanceMetrics.grade)}`}>
                  {performanceMetrics.grade}
                </span>
                <span className="text-slate-500 text-xs ml-2">
                  {performanceMetrics.overallScore.toFixed(1)}分
                </span>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-900/30 rounded p-2">
                <span className="text-slate-500">储热速率</span>
                <p className="text-white font-mono">{performanceMetrics.energyStorageRate.toFixed(2)} MJ/h</p>
              </div>
              <div className="bg-slate-900/30 rounded p-2">
                <span className="text-slate-500">储热效率</span>
                <p className="text-white font-mono">{performanceMetrics.energyStorageEfficiency.toFixed(1)}%</p>
              </div>
              <div className="bg-slate-900/30 rounded p-2">
                <span className="text-slate-500">能耗</span>
                <p className="text-white font-mono">{performanceMetrics.powerConsumption.toFixed(2)} kW</p>
              </div>
              <div className="bg-slate-900/30 rounded p-2">
                <span className="text-slate-500">能量密度</span>
                <p className="text-white font-mono">{performanceMetrics.energyDensity.toFixed(2)} MJ/m³</p>
              </div>
            </div>

            <div className="bg-slate-900/30 rounded-lg p-3">
              <p className="text-slate-400 text-xs mb-2">优化建议：</p>
              <ul className="space-y-1">
                {performanceMetrics.recommendations.map((rec, i) => (
                  <li key={i} className="text-slate-300 text-xs flex items-start gap-1">
                    <span className="text-purple-400">•</span>
                    {rec}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      <div className="bg-slate-800 rounded-xl p-4 shadow-xl border border-slate-700">
        <h3 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
          <Settings className="text-cyan-400" size={20} />
          策略优化
        </h3>
        <button
          onClick={handleOptimizeStrategy}
          disabled={isOptimizing}
          className="w-full mb-3 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 disabled:bg-cyan-800 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          {isOptimizing ? (
            <><Sparkles className="animate-spin" size={16} /> 优化中...</>
          ) : (
            <><Settings size={16} /> 生成优化策略</>
          )}
        </button>
        
        {strategyResult && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-900/30 rounded p-2">
                <span className="text-slate-500">最佳入口温度</span>
                <p className="text-cyan-400 font-mono font-bold">{strategyResult.optimalInletTemperature.toFixed(1)}°C</p>
              </div>
              <div className="bg-slate-900/30 rounded p-2">
                <span className="text-slate-500">最佳流量</span>
                <p className="text-cyan-400 font-mono font-bold">{strategyResult.optimalFlowRate.toFixed(1)} L/min</p>
              </div>
              <div className="bg-slate-900/30 rounded p-2">
                <span className="text-slate-500">预计完成时间</span>
                <p className="text-white font-mono">{(strategyResult.estimatedTimeToTarget / 60).toFixed(1)} min</p>
              </div>
              <div className="bg-slate-900/30 rounded p-2">
                <span className="text-slate-500">节能潜力</span>
                <p className="text-green-400 font-mono">{strategyResult.energySavingsPotential.toFixed(1)}%</p>
              </div>
            </div>

            <div className="bg-slate-900/30 rounded-lg p-3">
              <p className="text-cyan-400 text-xs mb-1">策略说明：</p>
              <p className="text-slate-300 text-xs">{strategyResult.strategyExplanation}</p>
            </div>

            <div className="bg-slate-900/30 rounded-lg p-3">
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle size={14} className="text-yellow-400" />
                <span className="text-slate-400 text-xs">风险评估</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="text-slate-500">热应力</span>
                  <p className={`font-bold ${getRiskColor(strategyResult.riskAssessment.thermalStress)}`}>
                    {strategyResult.riskAssessment.thermalStress === 'low' ? '低' : 
                     strategyResult.riskAssessment.thermalStress === 'medium' ? '中' : '高'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">流量不稳</span>
                  <p className={`font-bold ${getRiskColor(strategyResult.riskAssessment.flowInstability)}`}>
                    {strategyResult.riskAssessment.flowInstability === 'low' ? '低' : 
                     strategyResult.riskAssessment.flowInstability === 'medium' ? '中' : '高'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">综合风险</span>
                  <p className={`font-bold ${getRiskColor(strategyResult.riskAssessment.overallRisk)}`}>
                    {strategyResult.riskAssessment.overallRisk === 'low' ? '低' : 
                     strategyResult.riskAssessment.overallRisk === 'medium' ? '中' : '高'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="bg-slate-800 rounded-xl p-4 shadow-xl border border-slate-700">
        <h3 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
          <Database className="text-purple-400" size={20} />
          历史快照
        </h3>
        <div className="space-y-2 max-h-48 overflow-y-auto">
          {snapshots.length === 0 ? (
            <p className="text-slate-500 text-sm text-center py-4">暂无快照</p>
          ) : (
            snapshots.map((snapshot) => (
              <div
                key={snapshot.id}
                className="bg-slate-900/50 rounded-lg p-3 hover:bg-slate-700/50 transition-colors"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-slate-300 font-mono text-sm">
                    #{snapshot.id} - {snapshot.simulationTime}s
                  </span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => loadSnapshot(snapshot.id)}
                      className="p-1.5 rounded bg-blue-600 hover:bg-blue-500 transition-colors"
                      title="加载快照"
                    >
                      <Download size={14} className="text-white" />
                    </button>
                    <button
                      onClick={() => deleteSnapshot(snapshot.id)}
                      className="p-1.5 rounded bg-red-600 hover:bg-red-500 transition-colors"
                      title="删除快照"
                    >
                      <Trash2 size={14} className="text-white" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1 text-xs">
                  <span className="text-orange-400">{snapshot.inletTemperature.toFixed(0)}°C</span>
                  <span className="text-cyan-400">{snapshot.flowRate.toFixed(1)}L/min</span>
                  <span className="text-green-400">{(snapshot.totalHeatStored / 1000).toFixed(1)} MJ</span>
                  <span className="text-yellow-400">{(snapshot.heatStorageRate / 1000).toFixed(2)} kW</span>
                  <span className="text-pink-400">液相: {(snapshot.averageLiquidFraction * 100).toFixed(1)}%</span>
                  <span className="text-purple-400">效率: {(snapshot.storageEfficiency * 100).toFixed(1)}%</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default DataPanel;
