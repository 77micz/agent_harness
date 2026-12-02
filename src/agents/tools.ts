



/**
 * 工具类
 */


// ====================== 导入 ======================
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'
import { showError } from '../utils/utils.js'
import { Client } from "@modelcontextprotocol/sdk/client";
import { z } from 'zod'
import { readFile } from 'node:fs/promises'
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { ToolMessage } from './models.js'







// ====================== 常量 ======================
const Anthropic = ["claude"]
const Google = ["gemini"]


// 提取出当前文件所在路径
const __filename = fileURLToPath(import.meta.url)







// ======================== 工具类 ========================



/**
 * 工具类
 * 
 * 属性：
 *  name: 
 *      工具名称
 *  description: 
 *      工具描述
 *  schema: 
 *      工具参数结构，用于校验参数是否符合要求
 */
export abstract class Tool {
    name: string;
    description: string;
    schema: z.ZodType;
    constructor(
        name: string,
        description: string,
        schema: z.ZodType,
    ) {
        this.name = name;
        this.description = description;
        this.schema = schema;
    }
    /**
     * 运行工具函数
     * @param {*} args 工具参数
     * @returns {Promise<any>} 工具函数返回值
     * @throws {Error} 如果工具函数运行时出错
     */
    abstract run(args: { [key: string]: any }): Promise<any>;
    /**
     * 将工具类转换为模型api接受的工具格式
     * @returns {any} 模型api接受的工具格式
     */
    abstract toJsonSchema(): any;
}





/**
 * 接收由MCP server暴露的工具
 * 
 * 属性：
 *  client: 
 *      MCP客户端
 */
abstract class MCPTool extends Tool {
    client: Client;
    constructor(
        name: string,
        description: string,
        zodSchema: z.ZodType,
        client: Client,
    ) {
        super(name, description, zodSchema);
        this.client = client;
    }
}




class OpenAITool extends MCPTool {
    constructor(
        name: string,
        description: string,
        zodSchema: z.ZodType,
        client: Client,
    ) {
        super(name, description, zodSchema, client);
    }
    async run(args: z.infer<typeof this.schema>): Promise<any> {
        try {
            const result = this.schema.safeParse(args);
            if (!result.success) {
                showError(__filename, 'OpenAITool.run', result.error);
                return {
                    isError: true,
                    content: [{ type: 'text', text: `参数校验失败: ${result.error.message}` }],
                }
            }
            const res = await this.client.callTool(
                {
                    name: this.name,
                    arguments: result.data as { [key: string]: any },
                }
            );
            return res;
        } catch (error) {
            showError(__filename, 'OpenAITool.run', error);
            const msg = error instanceof Error ? error.message : String(error);
            return {
                isError: true,
                content: [{ type: 'text', text: msg }],
            }
        }
    }
    toJsonSchema(): any {
        return {
            type: "function",
            function: {
                name: this.name,
                description: this.description,
                parameters: this.schema,
            },
        }
    }
}








// ======================= 函数 =======================

// mcp.config.json

// {
//     "mcpServers": {
//         "github-remote": {
//             "type": "http",
//             "url": "https://api.githubcopilot.com/mcp/",
//             "headers": {
//                 "Authorization": "Bearer ${GITHUB_PAT}"
//             },
//             "expose": {
//                 "mode": "lazy",
//                 "toolsets": [
//                     "repos",
//                     "issues"
//                 ]
//             }
//         },
//         "weather": {
//             "type": "stdio",
//             "command": "npx tsx",
//             "args": [
//                 "test/weather-server.ts"
//             ],
//             "expose": {
//                 "mode": "eager"
//             }
//         }
//     }
// }




/**
 * 加载配置文件并创建MCP客户端
 * 
 * @param {string} configPath MCP配置文件路径
 * @returns {Promise<Client[]>} MCP客户端
 */
export async function loadClient(configPath?: string): Promise<Client[]> {
    try {
        if (!configPath) {
            return [];
        }
        const configData = await readFile(configPath, 'utf-8');
        const config = JSON.parse(configData);
        const clients: Client[] = [];
        const entries: [string, any][] = Object.entries(config.mcpServers);
        const servers = entries.map(
            ([serverName, server]) => {
                return {
                    ...server,
                    name: serverName,
                }
            }
        );
        for (const server of servers) {
            let transport
            if (server.type === "http") {
                const rawString: string = server.headers.Authorization
                const resolvedString = rawString.replace(/\$\{([A-Z0-9_]+)\}/g, (_, varName) => {
                    return process.env[varName] || '';
                });
                transport = new StreamableHTTPClientTransport(
                    new URL(server.url), // 👈 必填：远程端点地址
                    {
                        // 👇 可选：认证头与自定义 Header 都放这里
                        requestInit: {
                            headers: new Headers({
                                // Authorization: `Bearer ${server.token}`,
                                Authorization: resolvedString,
                                ...server.extraHeaders, // 如果配置里预留了额外头字段
                            }),
                        },
                        // 👇 可选：按需开启 OAuth、自定义重连等
                        // authProvider: server.oauthProvider,
                        // reconnectionOptions: { maxRetries: 10 },
                    }
                );
            } else {
                transport = new StdioClientTransport({
                    command: server.command,
                    args: server.args,  // 编译后的 Server 入口
                });
            }
            const client = new Client(
                { name: "agent-harness", version: "1.0.0" },  // 👈 客户端（你的 Agent）的身份
                { capabilities: {} }                           // 👈 不声明客户端能力，最小配置
            );
            await client.connect(transport);
            clients.push(client);
        }
        return clients;
    } catch (error) {
        showError(__filename, 'loadClient', error);
        throw error;
    }
}



// const ToolType = {
//     Anthropic: ["claude"],
//     Google: ["gemini"],
// }






/**
 * 获取模型工具类型
 * 
 * @param {string} model 模型名称
 * @returns {string} 工具类型
 */
export async function getToolType(model: string, configPath?: string): Promise<string> {
    model = model.toLowerCase();
    let anthropicTools = [];
    let googleTools = [];
    try {
        if (!configPath) {
            anthropicTools = Anthropic;
            googleTools = Google;
        } else {
            const config = JSON.parse(await readFile(configPath, 'utf-8'));
            anthropicTools = config.anthropicTools?.map((tool: any) => tool.toLowerCase()) || Anthropic;
            googleTools = config.googleTools?.map((tool: any) => tool.toLowerCase()) || Google;
        }
    } catch (error) {
        showError(__filename, 'getToolType', error);
        anthropicTools = Anthropic;
        googleTools = Google;
    }
    const total = [...anthropicTools, ...googleTools];
    for (const tool of total) {
        if (model.startsWith(tool) && tool in anthropicTools) {
            return "Anthropic";
        }
        if (model.startsWith(tool) && tool in googleTools) {
            return "Google";
        }
    }
    // 默认使用OpenAI工具
    return "OpenAI";
}







/**
 * 工具工厂函数
 * 
 * @param {string} toolType 工具类型
 * @param {Client[]} connections 连接信息
 * @returns {Promise<Tool[]>} 工具数组
 */
export async function toolFactory(toolType: string, connections: Client[]): Promise<Tool[]> {
    const tools: Tool[] = [];
    try {
        if (toolType === "Anthropic") {
            const error = new Error("Anthropic工具类型不支持");
            showError(__filename, 'toolFactory', error);
            throw error;
        } else if (toolType === "Google") {
            const error = new Error("Google工具类型不支持");
            showError(__filename, 'toolFactory', error);
            throw error;
        } else {
            for (const connection of connections) {
                const toolsResult: any = await connection.listTools();
                for (const tool of toolsResult.tools) {
                    tools.push(new OpenAITool(
                        tool.name,
                        tool.description,
                        z.fromJSONSchema(tool.inputSchema), // MCP会把ZodObject转为json，这里再转换为Zod对象
                        connection,
                    ));
                }
            }
        }
    } catch (error) {
        showError(__filename, 'toolFactory', error);
        throw error;
    }
    return tools;
}







/**
 * 执行工具函数
 * @param {any[]} tool_calls 要执行的工具函数调用数组
 * @param {Tool[]} tools 工具数组
 * @returns {ToolMessage[]} 函数执行结果数组
 */
export async function callTool(tool_calls: any[], tools: Tool[]): Promise<ToolMessage[]> {
    const tool_map = new Map(tools.map(tool => [tool.name, tool]));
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
            const result = await tool.run(arg_obj);
            results.push(new ToolMessage(result, item.id));
        } catch (error) {
            showError(__filename, 'callTool', error);
            const msg = error instanceof Error ? error.message : String(error);
            results.push(new ToolMessage(msg, item.id));
        }
    }
    return results;
}











