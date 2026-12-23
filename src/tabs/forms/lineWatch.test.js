import { test } from 'node:test'
import assert from 'node:assert/strict'
import { indexSourceLines, lineNumberLabels, lineTarget, selectedDescriptor, sortSourceLines } from './lineWatch.js'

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

test('list entries follow the decompiled source without changing the response', () => {
    const groups = [{ originalLine: 9, decompiledLines: [7] }, { originalLine: 3, decompiledLines: [2, 8] }, { originalLine: 1, decompiledLines: [7] }]
    assert.deepEqual(sortSourceLines(groups).map(g => g.originalLine), [3, 1, 9])
    assert.equal(groups[0].originalLine, 9)
    assert.deepEqual(sortSourceLines(undefined), [])
})

test('the descriptor is sent only while the form still matches the picked entry', () => {
    const group = { declaringClass: 'A', method: 'run', descriptor: '(I)V', originalLine: 4, decompiledLines: [6] }
    assert.equal(selectedDescriptor(group, { signature: 'A#run', line: '4' }), '(I)V')
    assert.equal(selectedDescriptor(group, { signature: 'A#run', line: '5' }), undefined)
    assert.equal(selectedDescriptor(group, { signature: 'A#stop', line: '4' }), undefined)
    assert.equal(selectedDescriptor(null, { signature: 'A#run', line: '4' }), undefined)
})

test('the gutter shows the source line next to every decompiled row', () => {
    const at = (originalLine, ...decompiledLines) => ({ originalLine, decompiledLines })
    const rows = indexSourceLines([at(21, 2, 3), at(14, 4), at(14, 4), at(15, 4), at(1, 5), at(2, 5), at(3, 5), at(4, 5)])
    const labels = lineNumberLabels(rows, 10)
    assert.deepEqual(labels.map(label => label.replaceAll('\u00a0', ' ')).slice(0, 5),
        ['– /  1', '21 /  2', '21 /  3', '14,15 /  4', '1,2,3… /  5'])
    assert.equal(labels[9], '– / 10')
})
