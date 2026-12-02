import 'dotenv/config'
// 读取.env文件中的变量


/**
 * Agent loop
 */


// ====================== 导入 ======================
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'
import { showError } from '../utils/utils.js'
import type { ChatCompletionChunk } from "openai/resources/chat/completions";
import type { Model } from "./models.js";
import { UserMessage } from "./models.js";
import { Context } from "./context.js";
import { Tool, loadClient, getToolType, toolFactory, callTool } from "./tools.js"
import type { Client } from '@modelcontextprotocol/sdk/client';











// ====================== 全局变量 ======================


// 提取出流式 tool_call 的官方类型
type DeltaToolCall = ChatCompletionChunk.Choice.Delta.ToolCall;

// 提取出当前文件所在路径
const __filename = fileURLToPath(import.meta.url)










// ====================== agent类 ======================



/**
 * 代理循环接口
 * 
 * 方法：
 *  run: 
 *      运行代理循环，返回任务结果
 */
interface Agent {
    /**
     * 运行代理循环，返回任务结果
     * @param task 任务描述
     * @returns {Promise<any>} 任务结果
     */
    run(task: string): Promise<any>
}



class CodeAgent implements Agent {
    async run(task: string): Promise<any> {
        return undefined
    }
}






/**
 * 工具调用代理循环
 * 
 * 属性：
 *  model: 
 *      模型客户端实例
 *  tools: 
 *      统一规范的tool数组
 *  context: 
 *      上下文实例
 */
export class ToolCallingAgent implements Agent {

    private model: Model
    private tools: Tool[]
    private clients: Client[]
    private context: Context





    private constructor(
        client: Model,
        tools?: Tool[],
        clients?: Client[]
    ) {
        this.model = client
        this.tools = tools || []
        this.clients = clients || []
        this.context = new Context()
    }




    /**
     * 创建代理循环实例
     * @param {Model} client 模型客户端实例
     * @param {string} mcpConfig MCP配置文件路径
     * @param {string} modelConfig 模型配置文件路径
     * @param {string} root Agents.md文件所在目录
     * @returns {ToolCallingAgent} 代理循环实例
     */
    static async create(
        client: Model,
        mcpConfig?: string,
        modelConfig?: string,
        root?: string
    ): Promise<ToolCallingAgent> {

        const connections = await loadClient(mcpConfig)
        let tools: Tool[]
        if (connections.length === 0) {
            tools = []
        } else {
            const type = await getToolType(client.model, modelConfig)
            tools = await toolFactory(type, connections)
        }

        const agent = new ToolCallingAgent(client, tools, connections)
        agent.context = await Context.create(root)

        return agent
    }



    /**
     * 运行代理循环
     * @param {string} task 任务描述
     * @returns {Promise<string>} 任务结果
     */
    async run(task: string): Promise<string> {
        try {
            this.context.messages.push(new UserMessage(task));
            let final_res = ''
            // 开始处理任务
            while (!final_res) {
                const res = await this.model.callStream(this.context.toMessages(), this.tools)
                this.context.messages.push(res);
                const finish_reason = res.finish_reason || ''
                const result = res.content || ''
                const tool_calls = res.tool_calls || []
                if (finish_reason === "stop" || finish_reason === '') {
                    final_res = result
                } else if (finish_reason === "tool_calls") {
                    const tool_call_result = await callTool(tool_calls, this.tools);
                    this.context.messages = [...this.context.messages, ...tool_call_result];
                } else {
                    const error = new Error(`unexpected error: unknown finish_reason '${finish_reason}'`)
                    showError(__filename, 'ToolCallingAgent.run', error);
                    throw error
                }
            }
            return final_res
        } catch (error) {
            showError(__filename, 'ToolCallingAgent.run', error)
            throw error
        } finally {
            this.clients.forEach(client => client.close())
        }
    }






    // ===================== 测试函数 =====================
    print() {
        console.log(JSON.stringify(this.context, null, 2))
    }


    getTools() {
        return this.tools
    }


}








