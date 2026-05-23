import type { Diagnostic, Finding, OutputFormat } from './types.js'

const SEVERITY_ICON: Record<string, string> = {
    error: '✖',
    warning: '⚠',
    info: 'ℹ'
}

const FINDING_TYPE_LABEL: Record<string, string> = {
    CandidateRequirement: 'Candidate Requirement',
    Observation: 'Observation',
    Conflict: 'Conflict',
    Assumption: 'Assumption',
    Question: 'Question'
}

export function formatDiagnostics(diagnostics: Diagnostic[], format: OutputFormat): string {
    if (format === 'json')
        return JSON.stringify(diagnostics, null, 2)

    if (diagnostics.length === 0)
        return '  No diagnostics.'

    return diagnostics.map(d => {
        const icon = SEVERITY_ICON[d.severity] ?? '?'
        const lines = [
            `  ${icon} [${d.severity.toUpperCase()}] ${d.code} — ${d.message}`,
            `    Entity: ${d.target.entity} (${d.target.id})`
        ]
        if (d.suggestedFix)
            lines.push(`    Fix: ${d.suggestedFix}`)
        return lines.join('\n')
    }).join('\n')
}

export function formatFindings(findings: Finding[], format: OutputFormat): string {
    if (format === 'json')
        return JSON.stringify(findings, null, 2)

    if (findings.length === 0)
        return '  No findings.'

    return findings.map((f, i) => {
        const typeLabel = FINDING_TYPE_LABEL[f.type] ?? f.type
        const lines = [
            `  [${i + 1}] ${typeLabel}`,
            `    ${f.text}`
        ]
        if (f.theme)
            lines.push(`    Theme: ${f.theme}`)
        return lines.join('\n')
    }).join('\n\n')
}

export function formatSummary(opts: {
    findings: Finding[]
    diagnostics: Diagnostic[]
    format: OutputFormat
}): string {
    const { findings, diagnostics, format } = opts

    if (format === 'json') {
        return JSON.stringify({ findings, diagnostics }, null, 2)
    }

    const errorCount = diagnostics.filter(d => d.severity === 'error').length
    const warnCount = diagnostics.filter(d => d.severity === 'warning').length
    const parts: string[] = []

    if (findings.length > 0) {
        parts.push(`Findings (${findings.length}):`)
        parts.push(formatFindings(findings, 'text'))
    }

    if (diagnostics.length > 0) {
        parts.push('')
        parts.push(`Diagnostics (${errorCount} error${errorCount !== 1 ? 's' : ''}, ${warnCount} warning${warnCount !== 1 ? 's' : ''}):`)
        parts.push(formatDiagnostics(diagnostics, 'text'))
    }

    return parts.join('\n')
}

/**
 * Renders findings and diagnostics as a GitHub-flavoured Markdown comment
 * suitable for posting as a PR comment.
 */
export function formatPrComment(opts: {
    repo: string
    prNumber: number
    findings: Finding[]
    diagnostics: Diagnostic[]
}): string {
    const { repo, prNumber, findings, diagnostics } = opts
    const errorCount = diagnostics.filter(d => d.severity === 'error').length
    const warnCount = diagnostics.filter(d => d.severity === 'warning').length

    const lines: string[] = [
        '## Cathedral Requirements Analysis',
        '',
        `Analyzed PR [${repo}#${prNumber}](https://github.com/${repo}/pull/${prNumber}).`,
        ''
    ]

    if (findings.length > 0) {
        lines.push(`### Findings (${findings.length})`)
        lines.push('')
        for (const [i, f] of findings.entries()) {
            const typeLabel = FINDING_TYPE_LABEL[f.type] ?? f.type
            lines.push(`**${i + 1}. ${typeLabel}**`)
            lines.push(`> ${f.text}`)
            if (f.theme)
                lines.push(`_Theme: ${f.theme}_`)
            lines.push('')
        }
    } else {
        lines.push('_No candidate requirements identified in this PR._')
        lines.push('')
    }

    if (diagnostics.length > 0) {
        lines.push(`### Diagnostics (${errorCount} error${errorCount !== 1 ? 's' : ''}, ${warnCount} warning${warnCount !== 1 ? 's' : ''})`)
        lines.push('')
        lines.push('| Severity | Code | Message | Entity |')
        lines.push('|----------|------|---------|--------|')
        for (const d of diagnostics) {
            const icon = SEVERITY_ICON[d.severity] ?? '?'
            const msg = d.suggestedFix ? `${d.message} _(Fix: ${d.suggestedFix})_` : d.message
            lines.push(`| ${icon} ${d.severity} | \`${d.code}\` | ${msg} | ${d.target.entity} |`)
        }
        lines.push('')
    }

    lines.push('---')
    lines.push('_Posted by [Cathedral](https://github.com/final-hill/cathedral)_')

    return lines.join('\n')
}
