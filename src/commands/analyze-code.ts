import { Command } from 'commander'
import { readFileSync } from 'fs'
import { callTool, McpAuthError, McpNetworkError, McpToolError } from '../mcp-client.js'
import { formatSummary } from '../formatters.js'
import type { CommonOptions, Finding, Diagnostic } from '../types.js'

interface AnalyzeCodeOptions extends CommonOptions {
    product: string
    solution: string
}

export const analyzeCodeCommand = new Command('analyze-code')
    .description('Analyze source files and derive candidate requirements via Cathedral')
    .requiredOption('--product <id>', 'Cathedral product ID (UUID)')
    .requiredOption('--solution <slug>', 'Cathedral solution slug')
    .option('--endpoint <url>', 'Cathedral endpoint URL', process.env['CATHEDRAL_ENDPOINT'])
    .option('--token <pat>', 'Cathedral PAT', process.env['CATHEDRAL_TOKEN'])
    .option('--format <format>', 'Output format: json or text', 'json')
    .argument('[files...]', 'Source files to analyze')
    .action(async (files: string[], opts: AnalyzeCodeOptions) => {
        if (!opts.endpoint) {
            console.error('Error: --endpoint or CATHEDRAL_ENDPOINT is required')
            process.exit(2)
        }
        if (!opts.token) {
            console.error('Error: --token or CATHEDRAL_TOKEN is required')
            process.exit(2)
        }
        if (files.length === 0) {
            console.error('Error: at least one source file must be provided')
            process.exit(2)
        }

        let codeContent: string
        const filePaths: string[] = []
        try {
            const parts: string[] = []
            for (const filePath of files) {
                const content = readFileSync(filePath, 'utf8')
                parts.push(`// File: ${filePath}\n${content}`)
                filePaths.push(filePath)
            }
            codeContent = parts.join('\n\n')
        } catch (err) {
            console.error(`Error reading source files: ${err instanceof Error ? err.message : String(err)}`)
            process.exit(2)
        }

        let result: { data: unknown; diagnostics: Diagnostic[] }
        try {
            result = await callTool({
                endpoint: opts.endpoint,
                token: opts.token,
                toolName: 'analyze-code',
                args: {
                    productId: opts.product,
                    codeContent,
                    filePaths,
                    solutionSlug: opts.solution
                }
            })
        } catch (err) {
            if (err instanceof McpAuthError) {
                console.error(err.message)
                process.exit(2)
            }
            if (err instanceof McpNetworkError) {
                console.error(err.message)
                process.exit(2)
            }
            if (err instanceof McpToolError) {
                console.error(err.message)
                process.exit(1)
            }
            throw err
        }

        const data = result.data as { findings?: Finding[] }
        const findings: Finding[] = data?.findings ?? []
        const diagnostics: Diagnostic[] = result.diagnostics ?? []

        console.log(formatSummary({ findings, diagnostics, format: opts.format }))
    })
