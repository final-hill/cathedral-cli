import type { McpToolCallResult, ToolResult } from './types.js'

let _requestId = 0

function nextId(): number {
    return ++_requestId
}

export class McpAuthError extends Error {
    constructor(message: string) {
        super(message)
        this.name = 'McpAuthError'
    }
}

export class McpNetworkError extends Error {
    constructor(message: string) {
        super(message)
        this.name = 'McpNetworkError'
    }
}

export class McpToolError extends Error {
    constructor(message: string) {
        super(message)
        this.name = 'McpToolError'
    }
}

/**
 * Calls a Cathedral MCP tool via HTTP JSON-RPC 2.0.
 *
 * @throws McpAuthError       on 401/403 responses (caller should exit 2)
 * @throws McpNetworkError    on network failures (caller should exit 2)
 * @throws McpToolError       on JSON-RPC error responses (caller should exit 1)
 */
export async function callTool(opts: {
    endpoint: string
    token: string
    toolName: string
    args: Record<string, unknown>
}): Promise<ToolResult> {
    const { endpoint, token, toolName, args } = opts
    const url = `${endpoint.replace(/\/$/, '')}/mcp`

    let response: Response
    try {
        response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                jsonrpc: '2.0',
                id: nextId(),
                method: 'tools/call',
                params: {
                    name: toolName,
                    arguments: args
                }
            })
        })
    } catch (err) {
        throw new McpNetworkError(`Failed to connect to Cathedral at ${url}: ${err instanceof Error ? err.message : String(err)}`)
    }

    if (response.status === 401 || response.status === 403) {
        throw new McpAuthError(`Authentication failed (HTTP ${response.status}). Check your --token / CATHEDRAL_TOKEN value.`)
    }

    if (!response.ok) {
        const body = await response.text().catch(() => '')
        throw new McpNetworkError(`Unexpected HTTP ${response.status} from ${url}: ${body}`)
    }

    let json: { result?: McpToolCallResult; error?: { code: number; message: string } }
    try {
        json = await response.json() as typeof json
    } catch {
        throw new McpNetworkError(`Received non-JSON response from ${url}`)
    }

    if (json.error) {
        throw new McpToolError(`MCP tool error: ${json.error.message} (code ${json.error.code})`)
    }

    if (!json.result?.content?.length) {
        throw new McpToolError(`Empty response from tool "${toolName}"`)
    }

    const textContent = json.result.content.find(c => c.type === 'text')
    if (!textContent) {
        throw new McpToolError(`No text content in response from tool "${toolName}"`)
    }

    let data: ToolResult
    try {
        data = JSON.parse(textContent.text) as ToolResult
    } catch {
        throw new McpToolError(`Could not parse tool response as JSON: ${textContent.text}`)
    }

    return data
}
