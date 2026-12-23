import { test } from 'node:test'
import assert from 'node:assert/strict'
import { indexSourceLines, lineTarget } from './lineWatch.js'

test('every mapped row selects the same source target and highlights its complete group', () => {
    const group = { declaringClass: 'A', method: 'run', descriptor: '(I)V', originalLine: 4, decompiledLines: [6, 10] }
    const overload = { ...group, descriptor: '()V', decompiledLines: [11] }
    const nested = { ...group, declaringClass: 'A$Nested', decompiledLines: [13] }
    const lambda = { ...group, method: 'lambda$run$1', decompiledLines: [13, 14] }
    const rows = indexSourceLines([group, overload, nested, lambda])
    for (const row of [6, 10]) {
        const [selection] = rows.get(row)
        assert.deepEqual(selection.decompiledLines, [6, 10])
        assert.deepEqual(lineTarget(selection), { signature: 'A#run', descriptor: '(I)V', line: 4 })
    }
    assert.deepEqual(rows.get(13), [nested, lambda])
    assert.deepEqual(rows.get(11), [overload])
    assert.equal(rows.has(9), false)
})
