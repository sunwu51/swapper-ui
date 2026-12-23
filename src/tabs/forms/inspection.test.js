import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ambiguous, buildInspectionModel, invocationLabel } from './inspection.js'

const site = { name: 'save', owner: 'A', outerSignature: 'B#f', innerSignature: 'A#save', decompiledLine: 1 }

test('unmapped, missing token and split calls retain selectable signatures without highlights', () => {
    const { visibleInvocations, invocationTargets } = buildInspectionModel({
        source: 'touch();\nsave\n();',
        invocations: [site, { ...site, decompiledLine: null }, { ...site, decompiledLine: 2 }],
    })
    assert.equal(invocationTargets.length, 0)
    assert.equal(visibleInvocations.length, 3)
    for (const s of visibleInvocations) {
        assert.match(invocationLabel(s), /未定位/)
        assert.deepEqual([s.outerSignature, s.innerSignature], ['B#f', 'A#save'])
        assert.equal(s.decompiledLine, null)
    }
})

test('preserve repeats and require disambiguation for different signatures', () => {
    const model = buildInspectionModel({ source: 'save(); save();', invocations: [site, site] })
    assert.equal(model.invocationTargets.length, 2)
    assert.equal(model.visibleInvocations.length, 2)
    assert.equal(ambiguous(model.invocationTargets[0].invocations), false)
    for (const key of ['descriptor', 'owner', 'outerMethod', 'declaringClass', 'outerDescriptor']) {
        assert.equal(ambiguous([site, { ...site, [key]: 'different' }]), true)
    }
})
