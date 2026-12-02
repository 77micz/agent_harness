


/**
 * 工具
 */



// ====================== 函数 ======================

/**
 * 显示错误信息
 * @param {string} modulePath 模块路径
 * @param {string} functionName 函数名
 * @param {any} error 错误信息
 */
export function showError(modulePath: string, functionName: string, error: any) {
    const err = {
        module: modulePath,
        function: functionName,
    }
    console.error(`发生错误，路径信息：`, JSON.stringify(err), error)
}







