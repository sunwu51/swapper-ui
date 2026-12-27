import { test } from 'node:test'
import assert from 'node:assert/strict'
import { kotlinProgress } from './kotlinProgress.js'

test('progress uses bytes, never treats 100% transferred as installed', () => {
    const transfer = kotlinProgress({state:'downloading', downloadedBytes: 1048576, totalBytes: 2097152})
    assert.equal(transfer.percent, 50)
    assert.match(transfer.label, /1.0 \/ 2.0 MiB/)
    for (const state of ['verifying', 'installing']) {
        const result = kotlinProgress({state, downloadedBytes: 100, totalBytes: 100})
        assert.equal(result.active, true)
        assert.equal(result.percent, undefined)
    }
    for (const state of ['missing','failed','local','ready']) assert.equal(kotlinProgress({state}).active, false)
})
