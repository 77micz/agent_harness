



/**
 * 模型基类
 */

// ======================= 导入 =======================
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'
import { showError } from '../utils/utils.js'
import { OpenAI } from 'openai';
import { Tool } from './tools.js'






// ===================== 全局变量 =====================
// 提取出当前文件所在路径
const __filename = fileURLToPath(import.meta.url)







// =========================== 模型类 ===========================

/**
 * 模型接口
 */
export interface Model {
    model: string;

    /**
     * 调用模型
     * @param {any[]} messages 消息列表
     * @param {Tool[]} tools 工具列表
     * @returns {Promise<any>} 模型回复消息
     */
    call(messages: any[], tools?: Tool[]): Promise<any>
    /**
     * 流式调用模型
     * @param {any[]} messages 消息列表
     * @param {Tool[]} tools 工具列表
     * @returns {Promise<any>} 流式模型回复消息流
     */
    callStream(messages: any[], tools?: Tool[]): Promise<any>
}




/**
 * API模型基类
 */
export abstract class ApiModel implements Model {
    model: string;
    constructor(model: string) {
        this.model = model;
    }
    async call(messages: any[], tools?: Tool[]): Promise<any> {
    }
    async callStream(messages: any[], tools?: Tool[]): Promise<any> {
    }
}





/**
 * openai兼容模型
 * 
 * 属性：
 *  model: 
 *      模型名称
 *  client: 
 *      openai客户端
 */
export class OpenAIModel extends ApiModel {
    client: OpenAI;

    constructor(model: string, { api_key, base_url, timeout, max_retries }: {
        api_key?: string | undefined,
        base_url?: string | undefined,
        timeout?: number | undefined,
        max_retries?: number | undefined
    }) {
        super(model);
        try {
            this.client = new OpenAI({
                apiKey: api_key,
                baseURL: base_url,
                timeout: timeout || 10000,
                maxRetries: max_retries || 3,
            });
        } catch (error) {
            showError(__filename, 'OpenAIModel.constructor', error);
            throw error;
        }
    }


    async call(messages: any[], tools?: Tool[]): Promise<any> {
        const result = await this.client.chat.completions.create({
            model: this.model,
            messages: messages,
            tools: tools?.map(tool => tool.toJsonSchema()) || [],
        });
        return new AssistantMessage(
            result?.choices?.[0]?.message?.content || '',
            result?.choices?.[0]?.finish_reason || '',
            result?.choices?.[0]?.message?.tool_calls || [],
        )
    }


    async callStream(messages: any[], tools?: Tool[]): Promise<any> {
        const result = await this.client.chat.completions.create({
            model: this.model,
            messages: messages,
            tools: tools?.map(tool => tool.toJsonSchema()) || [],
            stream: true,
        });
        const content = [];
        const tool_dict: Record<string, any> = {}
        let finish_reason = '';
        // 解析流式结果
        for await (const chunk of result) {
            content.push(chunk?.choices?.[0]?.delta?.content || '');
            process.stdout.write(chunk?.choices?.[0]?.delta?.content || '');
            const tool_calls = chunk?.choices?.[0]?.delta?.tool_calls || [];
            tool_calls.map(tool_call => {
                if (tool_call.index in tool_dict) {
                    tool_dict[tool_call.index].function.arguments += tool_call.function?.arguments || '';
                }
                else {
                    tool_dict[tool_call.index] = tool_call;
                }
            })
            if (chunk?.choices?.[0]?.finish_reason) {
                finish_reason = chunk?.choices?.[0]?.finish_reason;
            }
        }
        process.stdout.write('\n');
        return new AssistantMessage(
            content.join(''),
            finish_reason,
            Object.values(tool_dict),
        )
    }
}




// ========================= mock模型 =========================
export class fakeModel implements Model {
    model: string;
    constructor(model: string) {
        this.model = model;
    }
    async call(messages: any[], tools?: Tool[]): Promise<any> {
        return new AssistantMessage(
            '深圳天气晴朗，温度25℃',
            'stop',
            [],
        )
    }
    async callStream(messages: any[], tools?: Tool[]): Promise<any> {
        return new AssistantMessage(
            '深圳天气晴朗，温度25℃',
            'stop',
            [],
        )
    }
}













// =========================== 消息类 ===========================



/**
 * 消息基类
 * 
 * 属性：
 *  role: 
 *      消息角色
 *  content: 
 *      消息内容
 */
export abstract class Message {
    role: string
    content: any
    constructor(role: string, content: any) {
        this.role = role;
        this.content = content;
    }
    /**
     * 将Message转换为openai兼容对象
     * @returns {Record<string, any>} openai兼容消息对象
     */
    toObject(): Record<string, any> {
        return {
            role: this.role,
            content: convert(this.content),
        }
    }
}



export class SystemMessage extends Message {
    constructor(content: string) {
        super("system", content);
    }
}



export class UserMessage extends Message {
    constructor(content: string) {
        super("user", content);
    }
}


/**
 * 模型消息
 * 
 * 属性：
 *  finish_reason: 
 *      此次调用完成原因
 *  tool_calls: 
 *      工具调用列表
 * */
export class AssistantMessage extends Message {
    finish_reason: string;
    tool_calls: any[];
    constructor(content: string, finish_reason?: string, tool_calls?: any[]) {
        super("assistant", content);
        this.finish_reason = finish_reason || '';
        this.tool_calls = tool_calls || [];
    }
    toObject(): Record<string, any> {
        const base = super.toObject();
        return {
            ...base,
            tool_calls: this.tool_calls,
            finish_reason: this.finish_reason,
        }
    }
}



/**
 * 工具调用消息
 * 
 * 属性：
 *  tool_call_id: 
 *      工具调用ID
 */
export class ToolMessage extends Message {
    tool_call_id: string;
    constructor(content: string, tool_call_id: string) {
        super("tool", content);
        this.tool_call_id = tool_call_id;
    }
    toObject(): Record<string, any> {
        const base = super.toObject()
        return {
            ...base,
            tool_call_id: this.tool_call_id,
        }
    }
}






// ======================= 函数 =======================

/**
 * 将工具调用结果转换为 字符串 格式
 * @param {any} result 工具调用结果
 * @returns {string} 字符串结果
 */
function convert(result: any): string {
    if (result === null || result === undefined) {
        return "";
    }
    if (typeof result === "string") {
        return result;
    }
    if (typeof result === "number" || typeof result === "boolean") {
        return String(result);
    }
    try {
        return JSON.stringify(result);
    } catch (error) {
        showError(__filename, 'convert', error);
        throw error;
    }

}










