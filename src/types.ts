/**
 * Lightweight type definitions for the Cathedral CLI.
 * These mirror the shapes returned by Cathedral's MCP tools over the wire —
 * no runtime dependency on the main app's shared/ directory is required.
 */

export type DiagnosticSeverity = 'error' | 'warning' | 'info'

export interface Diagnostic {
    code: string
    severity: DiagnosticSeverity
    ruleId: string
    target: {
        entity: string
        id: string
        version: number
    }
    message: string
    suggestedFix?: string
    autoFixToolCall?: {
        toolName: string
        suggestedArgs?: Record<string, unknown>
    }
}

export type FindingType = 'Observation' | 'CandidateRequirement' | 'Conflict' | 'Assumption' | 'Question'

export interface Finding {
    id: string
    text: string
    type: FindingType
    source: Record<string, unknown>
    theme?: string
    promotedTo?: string
    createdAt: string
}

export type EnforcementLevel = 'Exploratory' | 'Developing' | 'Production'

export interface ToolResult {
    data: unknown
    diagnostics: Diagnostic[]
    nextActions: Array<{ toolName: string; description: string; suggestedArgs?: Record<string, unknown> }>
}

/** Parsed response from the MCP server's JSON-RPC `tools/call` method. */
export interface McpToolCallResult {
    content: Array<{ type: string; text: string }>
    structuredContent?: unknown
}

export type OutputFormat = 'json' | 'text'

export interface CommonOptions {
    endpoint: string
    token: string
    format: OutputFormat
}
