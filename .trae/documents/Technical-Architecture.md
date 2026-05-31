## 1. 架构设计

```mermaid
graph TD
    subgraph "前端层"
        A["React 18 + Vite"]
        B["Canvas 2D 渲染"]
        C["UI组件 (Tailwind CSS)"]
        D["数值计算模块"]
    end
    
    subgraph "后端层"
        E["Node.js + Express"]
        F["API控制器"]
        G["数据服务层"]
    end
    
    subgraph "数据层"
        H["SQLite 数据库"]
        I["运行参数表"]
        J["储热快照表"]
    end
    
    A --> B
    A --> C
    A --> D
    E --> F
    F --> G
    G --> H
    H --> I
    H --> J
    A <--> E
```

## 2. 技术描述

- 前端：React@18 + TailwindCSS@3 + Vite
- 构建工具：Vite@5
- 后端：Node.js + Express@4
- 数据库：SQLite3 + better-sqlite3
- 数值计算：自定义简化焓法模型 + 自然对流模型
- 可视化：Canvas 2D API

## 3. 路由定义

### 前端路由

| 路由 | 用途 |
|------|------|
| / | 主模拟页面 |

### 后端API路由

| 路由 | 方法 | 用途 |
|------|------|------|
| /api/snapshots | GET | 获取所有快照列表 |
| /api/snapshots | POST | 保存新快照 |
| /api/snapshots/:id | GET | 获取单个快照详情 |
| /api/snapshots/:id | DELETE | 删除快照 |
| /api/parameters | GET | 获取历史运行参数 |
| /api/parameters | POST | 保存运行参数 |

## 4. API 定义

```typescript
// 运行参数
interface SimulationParams {
  inletTemperature: number;  // 入口温度 (°C)
  flowRate: number;          // 流量 (L/min)
  startTime: number;         // 开始时间戳
}

// 储热快照
interface Snapshot {
  id: number;
  timestamp: number;
  simulationTime: number;    // 模拟时间 (s)
  params: SimulationParams;
  temperatureField: number[][];  // 温度场
  liquidFraction: number[][];    // 液相分数
  heatStorageRate: number;        // 储热率 (W)
  totalHeatStored: number;        // 总储热量 (kJ)
}

// API 响应
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}
```

## 5. 服务器架构图

```mermaid
graph LR
    A["客户端"] --> B["Express Server"]
    B --> C["SnapshotController"]
    B --> D["ParameterController"]
    C --> E["DatabaseService"]
    D --> E
    E --> F["SQLite Database"]
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    SIMULATION_PARAMS {
        INTEGER id PK
        REAL inlet_temperature
        REAL flow_rate
        INTEGER start_time
        INTEGER created_at
    }
    
    STORAGE_SNAPSHOT {
        INTEGER id PK
        INTEGER simulation_time
        REAL heat_storage_rate
        REAL total_heat_stored
        TEXT temperature_field
        TEXT liquid_fraction
        INTEGER params_id FK
        INTEGER created_at
    }
    
    SIMULATION_PARAMS ||--o{ STORAGE_SNAPSHOT : has
```

### 6.2 数据定义语言

```sql
-- 运行参数表
CREATE TABLE IF NOT EXISTS simulation_params (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  inlet_temperature REAL NOT NULL,
  flow_rate REAL NOT NULL,
  start_time INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

-- 储热快照表
CREATE TABLE IF NOT EXISTS storage_snapshot (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  simulation_time INTEGER NOT NULL,
  heat_storage_rate REAL NOT NULL,
  total_heat_stored REAL NOT NULL,
  temperature_field TEXT NOT NULL,
  liquid_fraction TEXT NOT NULL,
  params_id INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (params_id) REFERENCES simulation_params(id)
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_snapshot_params ON storage_snapshot(params_id);
CREATE INDEX IF NOT EXISTS idx_snapshot_time ON storage_snapshot(created_at);
```
