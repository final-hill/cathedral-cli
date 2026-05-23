import { McpAuthError, McpNetworkError } from './mcp-client.js'

/**
 * Fetches the unified diff for a GitHub pull request via the GitHub REST API.
 *
 * @throws McpAuthError    on 401/403 (bad or missing token)
 * @throws McpNetworkError on other failures
 */
export async function fetchPrDiff(opts: {
    repo: string
    prNumber: number
    githubToken: string
}): Promise<{ diff: string; commitRef: string }> {
    const { repo, prNumber, githubToken } = opts

    // First fetch the PR metadata to get the head SHA
    const metaUrl = `https://api.github.com/repos/${repo}/pulls/${prNumber}`
    let metaResponse: Response
    try {
        metaResponse = await fetch(metaUrl, {
            headers: {
                'Accept': 'application/vnd.github+json',
                'Authorization': `Bearer ${githubToken}`,
                'X-GitHub-Api-Version': '2022-11-28'
            }
        })
    } catch (err) {
        throw new McpNetworkError(`Failed to reach GitHub API: ${err instanceof Error ? err.message : String(err)}`)
    }

    if (metaResponse.status === 401 || metaResponse.status === 403) {
        throw new McpAuthError(`GitHub authentication failed (HTTP ${metaResponse.status}). Check your --github-token / GITHUB_TOKEN value.`)
    }

    if (metaResponse.status === 404) {
        throw new McpNetworkError(`Pull request #${prNumber} not found in ${repo}.`)
    }

    if (!metaResponse.ok) {
        const body = await metaResponse.text().catch(() => '')
        throw new McpNetworkError(`GitHub API error (HTTP ${metaResponse.status}): ${body}`)
    }

    const meta = await metaResponse.json() as { head: { sha: string } }
    const commitRef = meta.head.sha

    // Fetch the diff
    const diffUrl = `https://api.github.com/repos/${repo}/pulls/${prNumber}`
    let diffResponse: Response
    try {
        diffResponse = await fetch(diffUrl, {
            headers: {
                'Accept': 'application/vnd.github.v3.diff',
                'Authorization': `Bearer ${githubToken}`,
                'X-GitHub-Api-Version': '2022-11-28'
            }
        })
    } catch (err) {
        throw new McpNetworkError(`Failed to fetch PR diff from GitHub: ${err instanceof Error ? err.message : String(err)}`)
    }

    if (!diffResponse.ok) {
        const body = await diffResponse.text().catch(() => '')
        throw new McpNetworkError(`Failed to fetch PR diff (HTTP ${diffResponse.status}): ${body}`)
    }

    const diff = await diffResponse.text()
    return { diff, commitRef }
}
