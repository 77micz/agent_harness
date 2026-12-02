// client-demo.ts
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { z } from "zod";
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'


const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const serverPath = join(__dirname, './weather-server.js')



async function main() {
    const transport = new StdioClientTransport({
        command: "npx",
        args: ["tsx", serverPath],  // 编译后的 Server 入口
    });

    const client = new Client(
        { name: "demo-client", version: "1.0.0" },
        { capabilities: {} }
    );

    await client.connect(transport);  // 握手：交换能力、拿工具清单

    // 列出 Server 暴露的工具
    const { tools } = await client.listTools();
    for (const tool of tools) {
        // console.log("输入结构：", z.toJSONSchema(tool.inputSchema, {
        //     target: 'draft-7',
        //     io: 'input',
        // }));
        console.log("inputSchema:", tool.inputSchema);

    }
    console.log("可用工具:", tools.map((t) => t.name));

    // 调用 get_weather
    const result = await client.callTool({
        name: "get_weather",
        arguments: { city: "Beijing" },
    });
    console.log("工具返回:", result.content);

    await client.close();  // 关闭连接，stdio 子进程会被依次终止
}



function isZodV4(schema: unknown): boolean {
    return (
        schema != null &&
        typeof schema === 'object' &&
        '_zod' in schema
    )
}

main().catch(console.error);