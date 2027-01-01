/** Splits an ObjectName into its domain and a short label: the type first, then the remaining keys. */
export function parseObjectName(objectName) {
    const colon = objectName.indexOf(':')
    const keys = (objectName.slice(colon + 1).match(/[^=,]+=(?:"(?:\\.|[^"\\])*"|[^,]*)/g) ?? [])
        .map(pair => [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)])
    const type = keys.find(([key]) => key === 'type') ?? keys[0]
    const rest = keys.filter(pair => pair !== type)
        .map(([key, value]) => key === 'name' ? value : `${key}=${value}`)
    return { domain: objectName.slice(0, colon), label: [type?.[1] ?? objectName, ...rest].join(' · ') }
}

/** Groups the MBeans containing every word of the filter by domain. Domains of an extra MBeanServer stay separate. */
export function groupMBeans(mbeans, filter) {
    const words = filter.toLowerCase().split(/\s+/).filter(Boolean)
    const groups = new Map()
    for (const mbean of mbeans) {
        const text = mbean.objectName.toLowerCase()
        if (!words.every(word => text.includes(word))) continue
        const { domain, label } = parseObjectName(mbean.objectName)
        const title = mbean.server === 'platform' ? domain : `${domain} @ ${mbean.server}`
        if (!groups.has(title)) groups.set(title, [])
        groups.get(title).push({ ...mbean, label, id: mbeanId(mbean) })
    }
    return [...groups].map(([title, items]) => ({
        title,
        items: items.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })),
    })).sort((a, b) => a.title.localeCompare(b.title))
}

function mbeanId({ server, objectName }) {
    return `${server} ${objectName}`
}

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)

/** How a value is drawn. A list may end with a "... N more" text added by the server. */
export function valueKind(value) {
    if (isObject(value)) return isMemoryUsage(value) ? 'memory' : 'map'
    if (!Array.isArray(value)) return 'scalar'
    const rows = value.filter(isObject)
    return rows.length > 0 && rows.length >= value.length - 1 ? 'table' : 'list'
}

function isMemoryUsage(value) {
    return Object.keys(value).sort().join() === 'committed,init,max,used'
}

export function tableColumns(rows) {
    return [...new Set(rows.filter(isObject).flatMap(row => Object.keys(row)))]
}

/** Change since the previous read, or null when nothing changed or there is nothing to compare. */
export function change(value, previous, format = number => number.toLocaleString('en-US')) {
    if (previous === undefined || Object.is(value, previous)) return null
    if (typeof value === 'number' && typeof previous === 'number') {
        const difference = value - previous
        // Hides floating point noise. Counters stay exact.
        const amount = Math.abs(Number.isInteger(difference) ? difference : Number(difference.toPrecision(6)))
        return { up: difference > 0, text: `${difference > 0 ? '▲ +' : '▼ -'}${format(amount)}` }
    }
    if (value !== null && typeof value === 'object') return null
    return { text: 'changed' }
}

export function formatBytes(value) {
    const bytes = Number(value)
    if (!Number.isFinite(bytes) || bytes < 0) return 'undefined'
    const units = ['B', 'KB', 'MB', 'GB', 'TB']
    let index = 0
    let amount = bytes
    while (amount >= 1024 && index < units.length - 1) {
        amount /= 1024
        index++
    }
    return `${index === 0 ? amount : amount.toFixed(amount < 10 ? 2 : 1)} ${units[index]}`
}

const MASK = '******'

export function isMasked(value) {
    return value !== null && value !== undefined && JSON.stringify(value).includes(MASK)
}

/** Text to start editing with. Empty when the value shown is masked or cut, so neither can be written back. */
export function editText(value) {
    if (value === null || value === undefined || isMasked(value)) return ''
    if (Array.isArray(value)) return /^\.\.\. \d+ more$/.test(value.at(-1)) ? '' : JSON.stringify(value)
    if (typeof value === 'object') return ''
    const text = String(value)
    return text.length > 20000 ? '' : text
}

const PRIMITIVES = { Z: 'boolean', B: 'byte', C: 'char', S: 'short', I: 'int', J: 'long', F: 'float', D: 'double' }

/** [J is long[] and java.lang.String is String. */
export function shortType(type) {
    const depth = type.match(/^\[*/)[0].length
    const element = depth ? type.slice(depth).replace(/^L(.*);$/, '$1') : type
    return (depth && PRIMITIVES[element] || element.split('.').at(-1)) + '[]'.repeat(depth)
}
