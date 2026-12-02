// weather-server.ts (McpServer 版本)
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

// 1. 初始化 McpServer，不再需要声明 capabilities
const server = new McpServer({
  name: "weather-server",
  version: "1.0.0",
});

// 2. 用 registerTool 直接注册工具，无需手动处理 ListTools/CallTool 请求
server.registerTool(
  "get_weather",
  {
    title: "Get Weather",
    description: "Get fake weather for a city",
    // 3. 直接用 Zod 定义参数 schema，SDK 会自动进行运行时校验
    inputSchema: z.object(
      {
        city: z.string().describe("City name"),
      }
    ),
  },
  // 4. 处理函数直接接收已校验的参数，返回 content 格式
  async ({ city }) => {
    const mockWeather = { city, temperature: 22, condition: "sunny" };
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(mockWeather),
        },
      ],
    };
  }
);




// 5. 启动方式不变
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Weather MCP Server running on stdio (McpServer)");
}
main().catch(console.error);