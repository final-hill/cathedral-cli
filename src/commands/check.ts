import { Command } from 'commander'
import { callTool, McpAuthError, McpNetworkError, McpToolError } from '../mcp-client.js'
import { formatSummary } from '../formatters.js'
import type { CommonOptions, Diagnostic, EnforcementLevel } from '../types.js'

interface CheckOptions extends CommonOptions {
    solution: string
}

export const checkCommand = new Command('check')
    .description('Run Cathedral checks for a solution and exit non-zero if error-severity diagnostics are present (Production enforcement mode)')
    .requiredOption('--solution <slug>', 'Cathedral solution slug')
    .option('--endpoint <url>', 'Cathedral endpoint URL', process.env['CATHEDRAL_ENDPOINT'])
    .option('--token <pat>', 'Cathedral PAT', process.env['CATHEDRAL_TOKEN'])
    .option('--format <format>', 'Output format: json or text', 'json')
    .action(async (opts: CheckOptions) => {
        if (!opts.endpoint) {
            console.error('Error: --endpoint or CATHEDRAL_ENDPOINT is required')
            process.exit(2)
        }
        if (!opts.token) {
            console.error('Error: --token or CATHEDRAL_TOKEN is required')
            process.exit(2)
        }

        let result: { data: unknown; diagnostics: Diagnostic[] }
        try {
            result = await callTool({
                endpoint: opts.endpoint,
                token: opts.token,
                toolName: 'run-checks',
                args: {
                    description: 'CI gate check',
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

        const data = result.data as { enforcementLevel?: EnforcementLevel }
        const diagnostics: Diagnostic[] = result.diagnostics ?? []
        const enforcementLevel: EnforcementLevel = data?.enforcementLevel ?? 'Exploratory'

        const errorDiagnostics = diagnostics.filter(d => d.severity === 'error')
        const shouldFail = enforcementLevel === 'Production' && errorDiagnostics.length > 0

        console.log(formatSummary({ findings: [], diagnostics, format: opts.format }))

        if (shouldFail) {
            if (opts.format === 'text') {
                console.error(`\n✖ ${errorDiagnostics.length} error-severity diagnostic${errorDiagnostics.length !== 1 ? 's' : ''} must be resolved before merge (enforcement: ${enforcementLevel})`)
            }
            process.exit(1)
        }
    })
