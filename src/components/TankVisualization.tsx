import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useSimulationStore } from '../store/simulationStore';
import { getAverageLiquidFraction } from '../utils/phaseChange';

type DisplayMode = 'temperature' | 'liquidFraction' | 'composite';

function interpolateColor(value: number, min: number, max: number): string {
  const ratio = Math.max(0, Math.min(1, (value - min) / (max - min)));
  
  const r = Math.round(20 + ratio * 235);
  const g = Math.round(100 * (1 - ratio * 0.8));
  const b = Math.round(200 * (1 - ratio));
  
  return `rgb(${r}, ${g}, ${b})`;
}

function liquidFractionColor(fraction: number): string {
  const r = Math.round(50 + fraction * 180);
  const g = Math.round(100 + fraction * 155);
  const b = Math.round(200 - fraction * 120);
  return `rgb(${r}, ${g}, ${b})`;
}

function compositeColor(temperature: number, liquidFraction: number, minTemp: number, maxTemp: number): string {
  const tempRatio = Math.max(0, Math.min(1, (temperature - minTemp) / (maxTemp - minTemp)));
  const hue = 200 - tempRatio * 180;
  const saturation = 60 + liquidFraction * 30;
  const lightness = 30 + tempRatio * 30;
  return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
}

const TankVisualization: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [displayMode, setDisplayMode] = useState<DisplayMode>('composite');
  const [showStreamlines, setShowStreamlines] = useState(true);
  const [showCrossSection, setShowCrossSection] = useState(false);
  const { state, config, inletTemperature } = useSimulationStore();
  const animationRef = useRef<number>(0);

  const drawHeatmap = useCallback((
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    padding: number
  ) => {
    const tankWidth = width - padding * 2;
    const tankHeight = height - padding * 2;
    const gridSize = config.gridSize;
    const cellWidth = tankWidth / gridSize;
    const cellHeight = tankHeight / gridSize;

    for (let i = 0; i < gridSize; i++) {
      for (let j = 0; j < gridSize; j++) {
        const temp = state.temperature[i][j];
        const liquid = state.liquidFraction[i][j];
        
        let color: string;
        if (displayMode === 'temperature') {
          color = interpolateColor(temp, 20, inletTemperature);
        } else if (displayMode === 'liquidFraction') {
          color = liquidFractionColor(liquid);
        } else {
          color = compositeColor(temp, liquid, 20, inletTemperature);
        }
        
        ctx.fillStyle = color;
        ctx.fillRect(
          padding + j * cellWidth,
          padding + i * cellHeight,
          cellWidth + 1,
          cellHeight + 1
        );
      }
    }
  }, [state, config, inletTemperature, displayMode]);

  const drawPhaseInterface = useCallback((
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    padding: number
  ) => {
    const tankWidth = width - padding * 2;
    const tankHeight = height - padding * 2;
    const gridSize = config.gridSize;
    const cellWidth = tankWidth / gridSize;
    const cellHeight = tankHeight / gridSize;

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    
    for (let i = 0; i < gridSize; i++) {
      for (let j = 0; j < gridSize; j++) {
        const liquid = state.liquidFraction[i][j];
        if (liquid > 0.3 && liquid < 0.7) {
          ctx.strokeRect(
            padding + j * cellWidth,
            padding + i * cellHeight,
            cellWidth,
            cellHeight
          );
        }
      }
    }
    ctx.setLineDash([]);
  }, [state, config]);

  const drawStreamlines = useCallback((
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    padding: number
  ) => {
    if (!showStreamlines) return;

    const tankWidth = width - padding * 2;
    const tankHeight = height - padding * 2;
    const gridSize = config.gridSize;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1;

    for (let i = 0; i < 10; i++) {
      const startX = padding + (i + 0.5) * (tankWidth / 10);
      const startY = padding + 10;
      
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      
      let x = startX;
      let y = startY;
      
      for (let step = 0; step < 30; step++) {
        const gridI = Math.floor((y - padding) / (tankHeight / gridSize));
        const gridJ = Math.floor((x - padding) / (tankWidth / gridSize));
        
        if (gridI >= 0 && gridI < gridSize && gridJ >= 0 && gridJ < gridSize) {
          const liquid = state.liquidFraction[gridI][gridJ];
          const drift = (Math.sin(step * 0.3 + i) * liquid * 20);
          
          x += drift * 0.5;
          y += tankHeight / 30;
          
          if (y > padding + tankHeight - 10) break;
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    }
  }, [state, config, showStreamlines]);

  const drawCrossSection = useCallback((
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    padding: number
  ) => {
    if (!showCrossSection) return;

    const tankWidth = width - padding * 2;
    const tankHeight = height - padding * 2;
    const gridSize = config.gridSize;
    const midRow = Math.floor(gridSize / 2);

    const sectionHeight = 60;
    const sectionY = padding + tankHeight + 10;

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(padding, sectionY, tankWidth, sectionHeight);

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.strokeRect(padding, sectionY, tankWidth, sectionHeight);

    const maxLiquid = Math.max(...state.liquidFraction[midRow]);
    for (let j = 0; j < gridSize; j++) {
      const liquid = state.liquidFraction[midRow][j];
      const barHeight = (liquid / Math.max(maxLiquid, 0.01)) * (sectionHeight - 10);
      
      ctx.fillStyle = liquidFractionColor(liquid);
      ctx.fillRect(
        padding + j * (tankWidth / gridSize),
        sectionY + sectionHeight - barHeight - 5,
        tankWidth / gridSize - 1,
        barHeight
      );
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px monospace';
    ctx.fillText('中部剖面液相分布', padding + 5, sectionY + 15);
  }, [state, config, showCrossSection]);

  const drawLegend = useCallback((
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    padding: number
  ) => {
    const legendWidth = 180;
    const legendHeight = 15;
    const legendX = width - padding - legendWidth;
    const legendY = padding - 8;

    if (displayMode === 'temperature' || displayMode === 'composite') {
      const gradient = ctx.createLinearGradient(legendX, legendY, legendX + legendWidth, legendY);
      gradient.addColorStop(0, interpolateColor(20, 20, inletTemperature));
      gradient.addColorStop(1, interpolateColor(inletTemperature, 20, inletTemperature));
      
      ctx.fillStyle = gradient;
      ctx.fillRect(legendX, legendY, legendWidth, legendHeight);
      
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1;
      ctx.strokeRect(legendX, legendY, legendWidth, legendHeight);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '9px monospace';
      ctx.fillText('20°C', legendX, legendY + legendHeight + 12);
      ctx.fillText(`${inletTemperature.toFixed(0)}°C`, legendX + legendWidth - 30, legendY + legendHeight + 12);
      ctx.fillText(displayMode === 'composite' ? '温度/液相' : '温度', legendX + legendWidth / 2 - 30, legendY - 5);
    } else {
      const gradient = ctx.createLinearGradient(legendX, legendY, legendX + legendWidth, legendY);
      gradient.addColorStop(0, liquidFractionColor(0));
      gradient.addColorStop(1, liquidFractionColor(1));
      
      ctx.fillStyle = gradient;
      ctx.fillRect(legendX, legendY, legendWidth, legendHeight);
      
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1;
      ctx.strokeRect(legendX, legendY, legendWidth, legendHeight);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '9px monospace';
      ctx.fillText('0%', legendX, legendY + legendHeight + 12);
      ctx.fillText('100%', legendX + legendWidth - 30, legendY + legendHeight + 12);
      ctx.fillText('液相分数', legendX + legendWidth / 2 - 25, legendY - 5);
    }
  }, [inletTemperature, displayMode]);

  const drawTankFrame = useCallback((
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    padding: number
  ) => {
    const tankWidth = width - padding * 2;
    const tankHeight = height - padding * 2;

    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 4;
    ctx.strokeRect(padding, padding, tankWidth, tankHeight);

    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(padding + tankWidth * 0.4, padding - 10);
    ctx.lineTo(padding + tankWidth * 0.5, padding - 25);
    ctx.lineTo(padding + tankWidth * 0.6, padding - 10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(padding + tankWidth * 0.4, padding + tankHeight + 10);
    ctx.lineTo(padding + tankWidth * 0.5, padding + tankHeight + 25);
    ctx.lineTo(padding + tankWidth * 0.6, padding + tankHeight + 10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f97316';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`入口: ${inletTemperature.toFixed(0)}°C`, padding + tankWidth * 0.35, padding - 30);
  }, [inletTemperature]);

  const drawStats = useCallback((
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    padding: number
  ) => {
    const avgLiquid = getAverageLiquidFraction(state);
    const powerKW = Math.abs(state.heatStorageRate) / 1000;

    ctx.fillStyle = '#f8fafc';
    ctx.font = '11px monospace';
    ctx.fillText(`液相率: ${(avgLiquid * 100).toFixed(1)}%`, padding, padding + 15);
    ctx.fillText(`功率: ${powerKW.toFixed(2)} kW`, padding + 100, padding + 15);
    ctx.fillText(`时间: ${state.time.toFixed(0)}s`, padding + 200, padding + 15);
  }, [state]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      const width = canvas.width;
      const height = canvas.height;
      const padding = 50;
      
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, width, height);

      drawHeatmap(ctx, width, height, padding);
      drawStreamlines(ctx, width, height, padding);
      drawPhaseInterface(ctx, width, height, padding);
      drawTankFrame(ctx, width, height, padding);
      drawStats(ctx, width, height, padding);
      drawLegend(ctx, width, height, padding);
      drawCrossSection(ctx, width, height, padding);

      animationRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationRef.current);
    };
  }, [
    state, 
    config, 
    inletTemperature, 
    drawHeatmap, 
    drawStreamlines, 
    drawPhaseInterface, 
    drawTankFrame, 
    drawStats, 
    drawLegend,
    drawCrossSection
  ]);

  return (
    <div className="space-y-3">
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => setDisplayMode('temperature')}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
            displayMode === 'temperature' 
              ? 'bg-orange-500 text-white' 
              : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
          }`}
        >
          温度场
        </button>
        <button
          onClick={() => setDisplayMode('liquidFraction')}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
            displayMode === 'liquidFraction' 
              ? 'bg-cyan-500 text-white' 
              : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
          }`}
        >
          液相分数
        </button>
        <button
          onClick={() => setDisplayMode('composite')}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
            displayMode === 'composite' 
              ? 'bg-purple-500 text-white' 
              : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
          }`}
        >
          复合视图
        </button>
        <button
          onClick={() => setShowStreamlines(!showStreamlines)}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
            showStreamlines 
              ? 'bg-green-500 text-white' 
              : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
          }`}
        >
          流线 {showStreamlines ? '开' : '关'}
        </button>
        <button
          onClick={() => setShowCrossSection(!showCrossSection)}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
            showCrossSection 
              ? 'bg-pink-500 text-white' 
              : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
          }`}
        >
          剖面图 {showCrossSection ? '开' : '关'}
        </button>
      </div>
      <canvas
        ref={canvasRef}
        width={650}
        height={showCrossSection ? 580 : 500}
        className="rounded-lg shadow-2xl border border-slate-700"
      />
    </div>
  );
};

export default TankVisualization;
