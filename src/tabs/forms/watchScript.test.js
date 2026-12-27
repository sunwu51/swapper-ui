import { libraryPayload, validLibraryName } from "../kotlinLibraries.js"
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateWatchScript, watchPayload } from './watchScript.js'

test('watch script is optional unless scriptOnly is selected', () => {
    assert.equal(validateWatchScript({ groovy: '', scriptOnly: false }), undefined)
    assert.equal(validateWatchScript({ groovy: 'return null', scriptOnly: true }), undefined)
    assert.match(validateWatchScript({ groovy: ' ', scriptOnly: true }), /script/)
})

test('only submit and validate the active script', () => {
    const draft = { groovy: 'return 4', kotlin: 'args.size', scriptOnly: true }
    assert.deepEqual(watchPayload(draft), { engine: 'groovy', script: 'return 4', scriptOnly: true })
    draft.engine = 'kotlin'
    assert.equal(validateWatchScript(draft), undefined)
    assert.deepEqual(watchPayload(draft), { engine: 'kotlin', script: 'args.size', scriptOnly: true })
    assert.match(validateWatchScript({ ...draft, kotlin: ' ' }), /script/)
})

test('only selected Kotlin files travel with the request', () => {
    const saved = { tenant: 'object tenant', unused: 'object unused' }
    assert.deepEqual(libraryPayload(['tenant', 'removed'], saved), { libraries: { tenant: 'object tenant' } })
    assert.deepEqual(libraryPayload([], saved), {})
    assert.deepEqual(watchPayload({ groovy: '1', libraryNames: ['tenant'] }), { engine: 'groovy', script: '1' })
    assert.equal(validLibraryName('../tenant'), false)
    assert.equal(validLibraryName('tenant_2'), true)
})
