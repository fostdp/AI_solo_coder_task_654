import express, { type Request, type Response } from 'express';
import {
  createSnapshot,
  getAllSnapshots,
  getSnapshotById,
  deleteSnapshot,
  createParams,
  getAllParams
} from '../services/database.js';

const router = express.Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const snapshots = await getAllSnapshots();
    res.json({
      success: true,
      data: snapshots
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch snapshots'
    });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const snapshot = await getSnapshotById(id);
    
    if (!snapshot) {
      return res.status(404).json({
        success: false,
        error: 'Snapshot not found'
      });
    }
    
    res.json({
      success: true,
      data: snapshot
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch snapshot'
    });
  }
});

router.post('/', async (req: Request, res: Response) => {
  try {
    const {
      simulationTime,
      heatStorageRate,
      totalHeatStored,
      temperatureField,
      liquidFraction,
      averageLiquidFraction,
      meltingFrontPosition,
      phaseInterfaceArea,
      storageEfficiency,
      params
    } = req.body;

    let paramsId = params.id;
    
    if (!paramsId) {
      paramsId = await createParams({
        inletTemperature: params.inletTemperature,
        flowRate: params.flowRate,
        startTime: params.startTime
      });
    }

    const snapshotId = await createSnapshot({
      simulationTime,
      heatStorageRate,
      totalHeatStored,
      temperatureField: JSON.stringify(temperatureField),
      liquidFraction: JSON.stringify(liquidFraction),
      averageLiquidFraction: averageLiquidFraction || 0,
      meltingFrontPosition: meltingFrontPosition || 0,
      phaseInterfaceArea: phaseInterfaceArea || 0,
      storageEfficiency: storageEfficiency || 0,
      paramsId
    });

    res.json({
      success: true,
      data: { id: snapshotId }
    });
  } catch (error) {
    console.error('Error creating snapshot:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create snapshot'
    });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    await deleteSnapshot(id);
    
    res.json({
      success: true,
      data: { message: 'Snapshot deleted' }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to delete snapshot'
    });
  }
});

router.get('/params/list', async (req: Request, res: Response) => {
  try {
    const params = await getAllParams();
    res.json({
      success: true,
      data: params
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch parameters'
    });
  }
});

export default router;
