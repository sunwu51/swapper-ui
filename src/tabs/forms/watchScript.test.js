import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateWatchScript } from './watchScript.js'

test('watch script is optional unless scriptOnly is selected', () => {
    assert.equal(validateWatchScript({ groovy: '', scriptOnly: false }), undefined)
    assert.equal(validateWatchScript({ groovy: 'return null', scriptOnly: true }), undefined)
    assert.match(validateWatchScript({ groovy: ' ', scriptOnly: true }), /script/)
})
