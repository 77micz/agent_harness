import 'dotenv/config'
// 读取.env文件中的变量


/**
 * Agent loop
 */


// ====================== 导入 ======================
import type { ChatCompletionChunk } from "openai/resources/chat/completions";
import { callTool } from "../tools/tool.js";
import type { Model } from "./models.js";
import { UserMessage } from "./models.js";
import { Context } from "./context.js";
import type { Tool } from "../tools/tool.js"











// ====================== 全局变量 ======================


// 提取出流式 tool_call 的官方类型
type DeltaToolCall = ChatCompletionChunk.Choice.Delta.ToolCall;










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
 *  client: 
 *      模型客户端实例
 *  tools: 
 *      统一规范的tool数组
 *  context: 
 *      上下文实例
 */
export class ToolCallingAgent implements Agent {

    private client: Model
    private tools: Tool[]
    private context: Context





    private constructor(
        client: Model,
        tools?: Tool[]
    ) {
        this.client = client
        this.tools = tools || []
        this.context = new Context()
    }




    /**
     * 创建代理循环实例
     * @param {Model} client 模型客户端实例
     * @param {Tool[]} tools 工具数组
     * @param {string} root 上下文根目录
     * @returns {ToolCallingAgent} 代理循环实例
     */
    static async create(
        client: Model,
        tools?: Tool[],
        root?: string
    ): Promise<ToolCallingAgent> {

        const agent = new ToolCallingAgent(client, tools)
        agent.context = await Context.create(root)

        return agent
    }



    /**
     * 运行代理循环
     * @param {string} task 任务描述
     * @returns {Promise<string>} 任务结果
     */
    async run(task: string): Promise<string> {
        this.context.messages.push(new UserMessage(task));
        let final_res = ''
        // 开始处理任务
        while (!final_res) {
            const res = await this.client.callStream(this.context.toMessages(), this.tools)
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
                throw new Error(`unexpected error: unknown finish_reason '${finish_reason}'`)
            }
        }
        return final_res
    }



    print() {
        console.log(this.context)
    }


}








