import { Command } from 'commander'
import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { analyzePrCommand } from './commands/analyze-pr.js'
import { analyzeCodeCommand } from './commands/analyze-code.js'
import { checkCommand } from './commands/check.js'

function readVersion(): string {
    try {
        const __dir = dirname(fileURLToPath(import.meta.url))
        const pkgPath = resolve(__dir, '../../package.json')
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as { version: string }
        return pkg.version
    } catch {
        return '0.0.0'
    }
}

export class Program {
    private readonly program: Command

    constructor() {
        this.program = new Command()
            .name('cathedral')
            .description('Cathedral CLI — derive and validate requirements from code, PRs, and sessions')
            .version(readVersion())
            .addCommand(analyzePrCommand)
            .addCommand(analyzeCodeCommand)
            .addCommand(checkCommand)
    }

    async run(argv: string[] = process.argv): Promise<void> {
        await this.program.parseAsync(argv)
    }
}
