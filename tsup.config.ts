import { defineConfig } from 'tsup'

export default defineConfig({
    entry: {
        'bin/cathedral': 'bin/cathedral.ts',
        'index': 'src/index.ts'
    },
    format: ['esm'],
    target: 'node24',
    clean: true,
    splitting: false,
    bundle: true,
    banner: {
        js: '#!/usr/bin/env node'
    }
})
