// Shared by tree-seeds.test.ts and tree-looks.test.ts: the real tree records and a canvas stub for node.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

// forest() paints its leaf atlas and winter crowns on a canvas; no matrix or colour depends on them.
const pen = new Proxy({}, { get: () => () => {} })
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen }) } })

const open = (name: string) => Uint8Array.from(gunzipSync(readFileSync('public/scene/' + name)))
export const map = new Int16Array(open('trees.bin.gz').buffer)
export const valley = new Int16Array(open('valley.bin.gz').buffer, 3072 * 3072 * 1.25)
export const valleyLow = new Int16Array(open('valley-low.bin.gz').buffer, 1536 * 1536 * 1.25)
