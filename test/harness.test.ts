

/**
 * 测试harness
 * */

// ======================= 导入 =======================
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { ToolCallingAgent } from '../src/agents/agent.js'
// 导入 test 模块，用于测试
import { test, mock } from 'node:test';
// 导入 assert 模块，用于断言
import assert from 'node:assert';
import { fakeModel } from '../src/agents/models.js';





// ======================= 测试环境 =======================
const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
export const mcpPath = join(__dirname, './mcp.config.json')











// ======================= 集成测试 =======================




test('测试 Agent，不发真实请求 (依赖注入方案)', async () => {
    // 1. 手搓一个假的 Client（Mock 对象）
    const fakeClient = new fakeModel('claude');
    // const fakeClient = {
    //     chat: {
    //         completions: {
    //             // 这个 create 方法必须返回一个异步生成器（流）
    //             create: async () => {
    //                 return (async function* () {
    //                     yield { choices: [{ delta: { content: '深圳' } }] };
    //                     yield { choices: [{ delta: { content: '天气晴朗，' } }] };
    //                     yield { choices: [{ delta: { content: '温度25℃' } }] };
    //                 })();
    //             }
    //         }
    //     }
    // };
    let err
    try {
        // 2. 把假 Client 注入给 AgentLoop
        const agent = await ToolCallingAgent.create(fakeClient, mcpPath);
        // 3. 运行测试
        const result = await agent.run('深圳今天的天气如何');
        // 结果是字符串
        assert.strictEqual(typeof result, 'string');
        // 结果是正确的
        assert.strictEqual(result, '深圳天气晴朗，温度25℃');
        const tools = agent.getTools();
        // 工具数组中包含 get_weather 工具
        assert.ok(tools.some(tool => tool.name === 'get_weather'));
    } catch (error) {
        err = error
    }
    // 没有报错
    assert.strictEqual(err, undefined);
});












