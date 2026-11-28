


/**
 * 接口和类定义
 */

// ==================== 导入 ====================
import { z } from "zod";
// 导入openai规范tool类型
import type { ChatCompletionTool } from "openai/resources/chat/completions";




// 注意：listTools 返回的是 { tools: [...], nextCursor?: "..." } 结构
// 假设 tool 来自 MCP SDK 的 listTools() 返回
// tool 结构大致为: { name: string; description?: string; inputSchema: any }



// ====================== 类型定义 ======================
// mcp服务暴露的工具结构
interface MCPTool {
    name: string;
    description?: string;
    inputSchema: {
        type: "object";
        properties?: Record<string, unknown>;
        required?: string[];
        [key: string]: unknown;
    };
};


// 模型返回的tool_call结构
interface ToolCall {
    "index": number,                    // 工具调用序号，用于并行调用时区分
    "id?": string,           // 本次调用的唯一 ID
    "type?": "function",
    "function?": {
        "name?": string,       // 工具名称
        "arguments?": string              // 一个json字符串
    }
}



// 告诉模型有哪些工具的json schema
// ChatCompletionTool结构
interface ToolJsonSchema {
    type: "function",
    function: {
        name: string,
        description: string,
        parameters: {
            type: "object",
            properties: Record<string, unknown>,
            required: string[],
        },
    },
}




















