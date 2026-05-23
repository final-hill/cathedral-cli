import { Command } from 'commander'
import { callTool, McpAuthError, McpNetworkError, McpToolError } from '../mcp-client.js'
import { fetchPrDiff } from '../github-client.js'
import { formatSummary, formatPrComment } from '../formatters.js'
import type { CommonOptions, Finding, Diagnostic } from '../types.js'

interface AnalyzePrOptions extends CommonOptions {
    repo: string
    pr: string
    solution: string
    githubToken: string
    postComment: boolean
}

export const analyzePrCommand = new Command('analyze-pr')
    .description('Analyze a GitHub pull request and derive candidate requirements via Cathedral')
    .requiredOption('--repo <owner/repo>', 'GitHub repository in owner/repo format')
    .requiredOption('--pr <number>', 'Pull request number')
    .requiredOption('--solution <slug>', 'Cathedral solution slug (use cathedral list-solutions to find it)')
    .option('--endpoint <url>', 'Cathedral endpoint URL', process.env['CATHEDRAL_ENDPOINT'])
    .option('--token <pat>', 'Cathedral PAT', process.env['CATHEDRAL_TOKEN'])
    .option('--github-token <token>', 'GitHub token for fetching the PR diff', process.env['GITHUB_TOKEN'])
    .option('--format <format>', 'Output format: json or text', 'json')
    .option('--post-comment', 'Post analysis result as a GitHub PR comment (requires --github-token)', false)
    .action(async (opts: AnalyzePrOptions) => {
        if (!opts.endpoint) {
            console.error('Error: --endpoint or CATHEDRAL_ENDPOINT is required')
            process.exit(2)
        }
        if (!opts.token) {
            console.error('Error: --token or CATHEDRAL_TOKEN is required')
            process.exit(2)
        }
        if (!opts.githubToken) {
            console.error('Error: --github-token or GITHUB_TOKEN is required to fetch the PR diff')
            process.exit(2)
        }

        const prNumber = parseInt(opts.pr, 10)
        if (isNaN(prNumber) || prNumber < 1) {
            console.error(`Error: --pr must be a positive integer, got: ${opts.pr}`)
            process.exit(2)
        }

        let diff: string
        let commitRef: string
        try {
            const result = await fetchPrDiff({ repo: opts.repo, prNumber, githubToken: opts.githubToken })
            diff = result.diff
            commitRef = result.commitRef
        } catch (err) {
            if (err instanceof McpAuthError) {
                console.error(err.message)
                process.exit(2)
            }
            if (err instanceof McpNetworkError) {
                console.error(err.message)
                process.exit(2)
            }
            throw err
        }

        let result: { data: unknown; diagnostics: Diagnostic[] }
        try {
            result = await callTool({
                endpoint: opts.endpoint,
                token: opts.token,
                toolName: 'analyze-pull-request',
                args: {
                    repo: opts.repo,
                    prNumber,
                    commitRef,
                    diffText: diff,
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

        if (opts.postComment) {
            const comment = formatPrComment({ repo: opts.repo, prNumber, findings, diagnostics })
            await postGitHubComment({ repo: opts.repo, prNumber, comment, githubToken: opts.githubToken })
        }

        console.log(formatSummary({ findings, diagnostics, format: opts.format }))
    })

async function postGitHubComment(opts: {
    repo: string
    prNumber: number
    comment: string
    githubToken: string
}): Promise<void> {
    const url = `https://api.github.com/repos/${opts.repo}/issues/${opts.prNumber}/comments`
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Accept': 'application/vnd.github+json',
            'Authorization': `Bearer ${opts.githubToken}`,
            'X-GitHub-Api-Version': '2022-11-28',
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ body: opts.comment })
    })

    if (!response.ok) {
        const body = await response.text().catch(() => '')
        throw new Error(`Failed to post PR comment (HTTP ${response.status}): ${body}`)
    }
}
