

/**
 * 注册工具函数
 */

// ====================== 导入 ======================
import { z } from "zod";
import type { Tool } from './tool.js'
import { MCPTool, FnTool } from './tool.js'



// ====================== 注册 ======================

export const TOOLS: Tool[] = [
    new FnTool(getWeather, z.object({
        city: z.string().describe("The city to get the weather in"),
    }), "Get the weather in a city",),
]






// ====================== 工具函数 ======================

async function getWeather(args: Record<string, any>) {
    const { city } = args as { city: string };
    return `${city}天气晴朗，温度25℃`;
}
















