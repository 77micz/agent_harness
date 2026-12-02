



/**
 * 管理agent上下文
 */


// ===================== 导入 =====================
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'
import { showError } from '../utils/utils.js'
import type { Message } from "./models.js";
import { SystemMessage } from "./models.js";
import { randomUUID as createUuid } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";





// ===================== 全局变量 =====================
// 提取出当前文件所在路径
const __filename = fileURLToPath(import.meta.url)






// ===================== 上下文类 =====================


/**
 * 上下文类
 * 
 * 属性：
 *  session_id: 
 *      会话ID
 *  system_prompt: 
 *      系统提示
 *  messages: 
 *      消息列表
 */
export class Context {
    session_id: string
    system_prompt: SystemMessage
    messages: Message[]
    constructor(system_prompt?: SystemMessage, messages?: Message[], session_id?: string) {
        this.session_id = session_id || ""
        this.system_prompt = system_prompt || new SystemMessage("")
        this.messages = messages || []
    }


    /**
     * 创建上下文
     * @param {string} root 上下文根目录
     * @returns {Promise<Context>} 上下文实例
     */
    static async create(root?: string): Promise<Context> {
        try {
            if (root) {
                const system_prompt = await fs.readFile(path.join(root, "Agents.md"), "utf-8");
                return new Context(
                    new SystemMessage(system_prompt),
                    [new SystemMessage(system_prompt)],
                    createUuid()
                )
            } else {
                return new Context(
                    new SystemMessage(""),
                    [],
                    createUuid()
                )
            }
        } catch (error) {
            showError(__filename, 'Context.create', error);
            return new Context(
                new SystemMessage(""),
                []
            )
        }
    }


    /**
     * 将Message列表转换为openai兼容消息列表
     * @returns {any[]} openai兼容消息列表
     */
    toMessages(): any[] {
        return this.messages.map(item => item.toObject())
    }
}










