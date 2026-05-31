import http from 'http';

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

function httpRequest(options: http.RequestOptions, body?: any): Promise<any> {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          resolve({ statusCode: res.statusCode, body: JSON.parse(data) });
        } catch (e) {
          resolve({ statusCode: res.statusCode, body: data });
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTests() {
  console.log('='.repeat(70));
  console.log('TEST 3: 后端储热数据液相分数字体验证');
  console.log('='.repeat(70));

  const baseOptions = {
    hostname: 'localhost',
    port: 3001,
    headers: {
      'Content-Type': 'application/json'
    }
  };

  let snapshotId: number | null = null;

  try {
    console.log('\n📝 Step 1: 创建测试快照...');
    
    const temperatureField = Array(30).fill(null).map(() => 
      Array(30).fill(null).map((_, j) => 20 + j * 2)
    );
    const liquidFraction = Array(30).fill(null).map((_, i) => 
      Array(30).fill(null).map((_, j) => Math.min(1, Math.max(0, (i + j) / 60)))
    );

    const testSnapshot = {
      simulationTime: 100,
      heatStorageRate: 15000,
      totalHeatStored: 500000,
      temperatureField,
      liquidFraction,
      averageLiquidFraction: 0.456,
      meltingFrontPosition: 0.678,
      phaseInterfaceArea: 125,
      storageEfficiency: 0.789,
      params: {
        inletTemperature: 80,
        flowRate: 5,
        startTime: Date.now()
      }
    };

    const createResponse = await httpRequest({
      ...baseOptions,
      path: '/api/snapshots',
      method: 'POST'
    }, testSnapshot);

    console.log(`   响应状态: ${createResponse.statusCode}`);
    console.log(`   响应数据:`, JSON.stringify(createResponse.body, null, 2));

    assert(
      '快照创建API应返回200状态码',
      createResponse.statusCode === 200,
      '状态码 = 200',
      `状态码 = ${createResponse.statusCode}`,
      '创建快照API响应验证'
    );

    assert(
      '快照创建成功应返回success=true',
      createResponse.body.success === true,
      'success = true',
      `success = ${createResponse.body.success}`,
      '返回状态验证'
    );

    assert(
      '创建成功应返回快照ID',
      createResponse.body.data && typeof createResponse.body.data.id === 'number',
      '存在数字类型的id字段',
      `返回数据: ${JSON.stringify(createResponse.body.data)}`,
      '返回ID验证'
    );

    snapshotId = createResponse.body.data?.id;

    console.log('\n📋 Step 2: 查询快照列表，验证液相分数字段...');
    
    const listResponse = await httpRequest({
      ...baseOptions,
      path: '/api/snapshots',
      method: 'GET'
    });

    console.log(`   响应状态: ${listResponse.statusCode}`);
    console.log(`   快照数量: ${listResponse.body.data?.length || 0}`);

    assert(
      '快照列表API应返回200状态码',
      listResponse.statusCode === 200,
      '状态码 = 200',
      `状态码 = ${listResponse.statusCode}`,
      '查询快照列表API响应验证'
    );

    assert(
      '快照列表应包含数据数组',
      Array.isArray(listResponse.body.data),
      'data为数组类型',
      `data类型: ${typeof listResponse.body.data}`,
      '返回数据结构验证'
    );

    if (listResponse.body.data && listResponse.body.data.length > 0) {
      const latestSnapshot = listResponse.body.data[0];
      const fields = [
        'averageLiquidFraction',
        'meltingFrontPosition', 
        'phaseInterfaceArea',
        'storageEfficiency'
      ];

      console.log('\n   字段验证:');
      for (const field of fields) {
        const value = latestSnapshot[field];
        const exists = value !== undefined && value !== null;
        console.log(`   - ${field}: ${value} (${exists ? '✅' : '❌'})`);
        
        assert(
          `快照列表应包含 ${field} 字段`,
          exists,
          `${field} 字段存在且不为null`,
          `${field} = ${value}`,
          `字段类型: ${typeof value}`
        );
      }

      const avgLiquidValue = latestSnapshot.averageLiquidFraction;
      assert(
        'averageLiquidFraction应为0-1之间的合理数值',
        typeof avgLiquidValue === 'number' && avgLiquidValue >= 0 && avgLiquidValue <= 1,
        '0 ≤ averageLiquidFraction ≤ 1',
        `averageLiquidFraction = ${avgLiquidValue}`,
        '液相分数数值范围验证'
      );

      const efficiencyValue = latestSnapshot.storageEfficiency;
      assert(
        'storageEfficiency应为0-1之间的合理数值',
        typeof efficiencyValue === 'number' && efficiencyValue >= 0 && efficiencyValue <= 1,
        '0 ≤ storageEfficiency ≤ 1',
        `storageEfficiency = ${efficiencyValue}`,
        '储热效率数值范围验证'
      );

      const interfaceValue = latestSnapshot.phaseInterfaceArea;
      assert(
        'phaseInterfaceArea应为非负整数',
        typeof interfaceValue === 'number' && interfaceValue >= 0,
        'phaseInterfaceArea ≥ 0',
        `phaseInterfaceArea = ${interfaceValue}`,
        '相界面面积数值验证'
      );

      const frontValue = latestSnapshot.meltingFrontPosition;
      assert(
        'meltingFrontPosition应为0-1之间的合理数值',
        typeof frontValue === 'number' && frontValue >= 0 && frontValue <= 1,
        '0 ≤ meltingFrontPosition ≤ 1',
        `meltingFrontPosition = ${frontValue}`,
        '熔化前沿位置数值范围验证'
      );
    }

    if (snapshotId) {
      console.log(`\n🔍 Step 3: 查询单个快照详情 (ID=${snapshotId})...`);
      
      const detailResponse = await httpRequest({
        ...baseOptions,
        path: `/api/snapshots/${snapshotId}`,
        method: 'GET'
      });

      console.log(`   响应状态: ${detailResponse.statusCode}`);

      assert(
        '单个快照查询应返回200状态码',
        detailResponse.statusCode === 200,
        '状态码 = 200',
        `状态码 = ${detailResponse.statusCode}`,
        '查询单个快照API响应验证'
      );

      const snapshotDetail = detailResponse.body.data;
      if (snapshotDetail) {
        const dbFields = [
          'average_liquid_fraction',
          'melting_front_position',
          'phase_interface_area',
          'storage_efficiency'
        ];

        console.log('\n   数据库原始字段验证:');
        for (const field of dbFields) {
          const value = snapshotDetail[field];
          const exists = value !== undefined && value !== null;
          console.log(`   - ${field}: ${value} (${exists ? '✅' : '❌'})`);
          
          assert(
            `数据库快照详情应包含 ${field} 字段`,
            exists,
            `${field} 字段存在且不为null`,
            `${field} = ${value}`,
            '数据库原始字体验证'
          );
        }

        assert(
          '快照详情应包含完整temperature_field数据',
          typeof snapshotDetail.temperature_field === 'string',
          'temperature_field为JSON字符串',
          `类型: ${typeof snapshotDetail.temperature_field}`,
          '温度场数据存储验证'
        );

        assert(
          '快照详情应包含完整liquid_fraction数据',
          typeof snapshotDetail.liquid_fraction === 'string',
          'liquid_fraction为JSON字符串',
          `类型: ${typeof snapshotDetail.liquid_fraction}`,
          '液相分数场数据存储验证'
        );

        try {
          const parsedLiquid = JSON.parse(snapshotDetail.liquid_fraction);
          assert(
            'liquid_fraction应能解析为二维数组',
            Array.isArray(parsedLiquid) && Array.isArray(parsedLiquid[0]),
            '可解析为 number[][]',
            `维度: ${parsedLiquid.length}x${parsedLiquid[0]?.length}`,
            '液相分数场数据完整性验证'
          );
        } catch (e) {
          assert(
            'liquid_fraction应能解析为二维数组',
            false,
            '可解析为 number[][]',
            `解析失败: ${(e as Error).message}`,
            '液相分数场数据完整性验证'
          );
        }
      }

      console.log(`\n🗑️ Step 4: 清理测试快照 (ID=${snapshotId})...`);
      
      const deleteResponse = await httpRequest({
        ...baseOptions,
        path: `/api/snapshots/${snapshotId}`,
        method: 'DELETE'
      });

      console.log(`   删除响应状态: ${deleteResponse.statusCode}`);

      assert(
        '删除快照应返回200状态码',
        deleteResponse.statusCode === 200,
        '状态码 = 200',
        `状态码 = ${deleteResponse.statusCode}`,
        '删除快照API响应验证'
      );
    }

  } catch (error) {
    console.error('\n❌ 测试执行错误:', error);
    assert(
      'API测试执行无异常',
      false,
      '无异常抛出',
      `异常: ${(error as Error).message}`,
      '测试执行异常'
    );
  }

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
}

runTests();
