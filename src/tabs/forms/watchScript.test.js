import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateWatchScript } from './watchScript.js'

test('legacy and Groovy watch options', () => {
    assert.equal(validateWatchScript({ ognl: 'name' }), undefined)
    assert.equal(validateWatchScript({ groovy: 'return null', scriptOnly: true }), undefined)
    assert.match(validateWatchScript({ groovy: ' ', scriptOnly: true }), /script/)
    assert.match(validateWatchScript({ groovy: 'result', ognl: '#res' }), /OGNL/)
})
