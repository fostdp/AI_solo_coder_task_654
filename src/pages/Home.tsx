import React, { useEffect } from 'react';
import { Flame } from 'lucide-react';
import TankVisualization from '../components/TankVisualization';
import ControlPanel from '../components/ControlPanel';
import DataPanel from '../components/DataPanel';
import { useSimulationStore } from '../store/simulationStore';

const Home: React.FC = () => {
  const { isRunning, stepSimulation } = useSimulationStore();

  useEffect(() => {
    let animationId: number;
    let lastTime = 0;
    const interval = 16;

    const loop = (timestamp: number) => {
      if (timestamp - lastTime >= interval) {
        if (isRunning) {
          stepSimulation();
        }
        lastTime = timestamp;
      }
      animationId = requestAnimationFrame(loop);
    };

    animationId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animationId);
    };
  }, [isRunning, stepSimulation]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <header className="border-b border-slate-700 bg-slate-900/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="p-2 bg-gradient-to-br from-orange-500 to-red-600 rounded-lg">
            <Flame className="text-white" size={28} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">相变蓄热储罐模拟</h1>
            <p className="text-slate-400 text-sm">Phase Change Thermal Storage Simulation</p>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-3">
            <ControlPanel />
          </div>

          <div className="lg:col-span-6 flex flex-col items-center">
            <div className="bg-slate-800/50 rounded-2xl p-6 border border-slate-700 shadow-2xl">
              <h2 className="text-lg font-bold text-white mb-4 text-center">储罐截面温度分布</h2>
              <TankVisualization />
              <div className="mt-4 flex justify-center gap-6 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-gradient-to-r from-blue-900 to-blue-500"></div>
                  <span className="text-slate-400">低温 / 固态</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-gradient-to-r from-orange-500 to-red-500"></div>
                  <span className="text-slate-400">高温 / 液态</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-1 bg-white" style={{ borderStyle: 'dashed' }}></div>
                  <span className="text-slate-400">相变界面</span>
                </div>
              </div>
            </div>

            <div className="mt-6 bg-slate-800/30 rounded-xl p-4 border border-slate-700/50 max-w-lg">
              <h3 className="text-white font-medium mb-2 flex items-center gap-2">
                <span className="text-blue-400">📐</span>
                数学模型说明
              </h3>
              <ul className="text-slate-400 text-sm space-y-1">
                <li>• <span className="text-orange-400">焓法模型</span>：基于焓-温度关系求解相变过程</li>
                <li>• <span className="text-cyan-400">自然对流</span>：液态区域考虑浮力驱动的对流换热</li>
                <li>• <span className="text-green-400">热传导</span>：二维有限差分法求解</li>
              </ul>
            </div>
          </div>

          <div className="lg:col-span-3">
            <DataPanel />
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-700 mt-12 py-6">
        <div className="max-w-7xl mx-auto px-4 text-center text-slate-500 text-sm">
          <p>相变蓄热储罐模拟系统 | 基于焓法与自然对流模型</p>
        </div>
      </footer>
    </div>
  );
};

export default Home;
