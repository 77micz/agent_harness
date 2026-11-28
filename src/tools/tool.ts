



/**
 * 工具
 */



// ======================= 导入 =======================
import type { Client } from '@modelcontextprotocol/sdk/client';
import { z } from 'zod'
import { ToolMessage } from '../agents/models.js'






// ======================= 工具 =======================

/**
 * 工具接口
 * 
 * 属性：
 *  tool: 
 *      工具函数
 *  description: 
 *      工具描述
 *  paramters: 
 *      工具参数
 *  execute: 
 *      执行工具函数
 *  toObject: 
 *      转换模型可以接收的对象格式
 */
export interface Tool {
    tool: any,
    description: string
    paramters: any
    /**
     * 执行工具函数
     * @param {any} args 工具参数
     * @returns {Promise<any>} 工具函数执行结果 Promise
     */
    execute(args: any): Promise<any>
    /**
     * 转换模型可以接收的对象格式
     * @returns {any} 模型可以接收的对象格式
     */
    toObject(): any
}



export class FnTool implements Tool {
    tool: (args: Record<string, any>) => Promise<any>;
    description: string;
    paramters: z.ZodObject;
    constructor(tool: (args: Record<string, any>) => Promise<any>, parameters: z.ZodObject, description?: string) {
        this.tool = tool;
        this.description = description || '';
        this.paramters = parameters;
    }
    execute(args: Record<string, any>): Promise<any> {
        return this.tool(args);
    }

    toObject(): any {
        return {
            type: "function",
            function: {
                name: this.tool.name,
                description: this.description,
                parameters: z.toJSONSchema(this.paramters),
            },
        }
    }
}




/**
 * MCP工具类
 * 
 * 属性：
 *  client: 
 *      MCP客户端
 */
export class MCPTool implements Tool {
    tool: any;
    description: string;
    paramters: any;
    client: Client;
    constructor(tool: any, client: Client) {
        this.tool = tool
        this.description = tool.description;
        this.paramters = tool.inputSchema;
        this.client = client;
    }
    execute(args: any): Promise<any> {
        return this.client.callTool(
            this.tool.name,
            args,
        );
    }

    toObject(): any {
        return {
            type: "function",
            function: {
                name: this.tool.name,
                description: this.description,
                parameters: this.paramters,
            },
        }
    }
}






// ====================== 函数 ======================


/**
 * 执行工具函数
 * @param {any[]} tool_calls 要执行的工具函数调用数组
 * @param {Tool[]} tools 工具数组
 * @returns {ToolMessage[]} 函数执行结果数组
 */
export async function callTool(tool_calls: any[], tools: Tool[]): Promise<ToolMessage[]> {
    const tool_map = new Map(tools.map(tool => [tool.tool.name, tool]));
    const results: ToolMessage[] = [];
    // 调用工具
    for (const item of tool_calls) {
        try {
            const func = item.function;
            const tool = tool_map.get(func.name);
            if (!tool) {
                results.push(new ToolMessage(`can not find tool: ${func.name}`, item.id));
                continue;
            }
            const arg_obj = JSON.parse(func.arguments);
            const result = await tool.execute(arg_obj);
            results.push(new ToolMessage(result, item.id));
        } catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            results.push(new ToolMessage(msg, item.id));
        }
    }
    return results;
}















