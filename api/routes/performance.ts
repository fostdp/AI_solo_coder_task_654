import express from 'express';
import { PerformanceEvaluator, StrategyOptimizer } from '../services/performance';

const router = express.Router();

router.post('/evaluate', (req, res) => {
  try {
    const { currentState, operatingParams } = req.body;

    if (!currentState || !operatingParams) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: currentState and operatingParams'
      });
    }

    const metrics = PerformanceEvaluator.evaluate(currentState, operatingParams);

    res.json({
      success: true,
      data: metrics
    });
  } catch (error) {
    console.error('Performance evaluation error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

router.post('/optimize', (req, res) => {
  try {
    const { currentState, currentParams, targetLiquidFraction, maxInletTemperature, maxFlowRate } = req.body;

    if (!currentState || !currentParams) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: currentState and currentParams'
      });
    }

    const result = StrategyOptimizer.optimize(
      currentState,
      currentParams,
      {
        targetLiquidFraction: targetLiquidFraction || 0.9,
        maxInletTemperature: maxInletTemperature || 120,
        maxFlowRate: maxFlowRate || 20
      }
    );

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Strategy optimization error:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

export default router;
