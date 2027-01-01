import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
    change, editText, formatBytes, groupMBeans, isMasked, parseObjectName, shortType, tableColumns, valueKind,
} from './mbeanValues.js'

test('labels start with the type and keep quoted values whole', () => {
    assert.deepEqual(parseObjectName('java.lang:type=Memory'), { domain: 'java.lang', label: 'Memory' })
    assert.deepEqual(parseObjectName('java.lang:name=G1 Eden,type=MemoryPool'), { domain: 'java.lang', label: 'MemoryPool · G1 Eden' })
    assert.equal(parseObjectName('Catalina:type=ThreadPool,name="http-nio-8080"').label, 'ThreadPool · "http-nio-8080"')
    assert.equal(parseObjectName('a:type=T,name="x,y=\\"z\\"",id=3').label, 'T · "x,y=\\"z\\"" · id=3')
    assert.equal(parseObjectName('a:j2eeType=Servlet,WebModule=//localhost/').label, 'Servlet · WebModule=//localhost/')
})

test('the filter matches every word of the full name and servers stay apart', () => {
    const mbeans = [
        { objectName: 'b:type=Pool,name=p10', server: 'platform' },
        { objectName: 'b:type=Pool,name=p2', server: 'platform' },
        { objectName: 'a:type=Other', server: 'platform' },
        { objectName: 'b:type=Pool,name=p2', server: 'jboss' },
    ]
    const groups = groupMBeans(mbeans.slice(0, 3), '')
    assert.deepEqual(groups.map(group => group.title), ['a', 'b'])
    assert.deepEqual(groups[1].items.map(item => item.label), ['Pool · p2', 'Pool · p10'])
    assert.equal(groupMBeans(mbeans.slice(0, 3), 'POOL p10')[0].items.length, 1)
    const servers = groupMBeans(mbeans, 'p2')
    assert.deepEqual(servers.map(group => group.title), ['b', 'b @ jboss'])
    assert.notEqual(servers[0].items[0].id, servers[1].items[0].id)
})

test('values choose a layout by their shape', () => {
    assert.equal(valueKind({ init: 1, used: 2, committed: 3, max: -1 }), 'memory')
    assert.equal(valueKind({ used: 2 }), 'map')
    assert.equal(valueKind([1, 2]), 'list')
    assert.equal(valueKind([]), 'list')
    assert.equal(valueKind([{ a: 1 }, { b: 2 }, '... 5 more']), 'table')
    assert.deepEqual(tableColumns([{ a: 1 }, { b: 2 }, '... 5 more']), ['a', 'b'])
    assert.equal(valueKind(null), 'scalar')
})

test('changes compare with the previous read only', () => {
    assert.equal(change(5, undefined), null)
    assert.equal(change(5, 5), null)
    assert.deepEqual(change(1008, 5), { up: true, text: '▲ +1,003' })
    assert.deepEqual(change(0.1, 0.3), { up: false, text: '▼ -0.2' })
    assert.equal(change(1234567, 0).text, '▲ +1,234,567')
    assert.equal(change(1024, 2048, formatBytes).text, '▼ -1.00 KB')
    assert.deepEqual(change('b', 'a'), { text: 'changed' })
    assert.equal(change([1], [2]), null)
})

test('bytes are readable and -1 means undefined', () => {
    assert.equal(formatBytes(512), '512 B')
    assert.equal(formatBytes(536870912), '512.0 MB')
    assert.equal(formatBytes(-1), 'undefined')
})

test('editing never starts from a masked or shortened value', () => {
    assert.equal(editText(5), '5')
    assert.equal(editText(false), 'false')
    assert.equal(editText(null), '')
    assert.equal(editText([1, 2]), '[1,2]')
    assert.equal(editText([1, '... 5 more']), '')
    assert.equal(editText('jdbc:x?password=******'), '')
    assert.equal(editText('a'.repeat(20001)), '')
    assert.ok(isMasked(['a', '******']))
    assert.ok(!isMasked(undefined))
})

test('JMX type names become Java names', () => {
    assert.equal(shortType('[J'), 'long[]')
    assert.equal(shortType('[[Ljava.lang.String;'), 'String[][]')
    assert.equal(shortType('java.lang.String'), 'String')
    assert.equal(shortType('int'), 'int')
})
