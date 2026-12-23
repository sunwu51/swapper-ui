export function indexSourceLines(groups = []) {
    const rows = new Map()
    for (const group of groups) {
        for (const row of group.decompiledLines) {
            if (!rows.has(row)) rows.set(row, [])
            rows.get(row).push(group)
        }
    }
    return rows
}

// Gutter text per decompiled row: "source / decompiled", padded so the columns line up.
export function lineNumberLabels(rows, count) {
    const width = String(count).length
    return Array.from({ length: count }, (_, index) => {
        const row = index + 1
        const sources = [...new Set(rows.get(row)?.map(group => group.originalLine))]
        const shown = sources.length > 3 ? `${sources.slice(0, 3).join(',')}…` : sources.join(',')
        return `${shown || '–'} / ${String(row).padStart(width, '\u00a0')}`
    })
}

export function lineTarget(group) {
    return {
        signature: `${group.declaringClass}#${group.method}`,
        descriptor: group.descriptor,
        line: group.originalLine,
    }
}

// Overloads can share a line. Honour the picked entry, unless the form was edited afterwards.
export function selectedDescriptor(group, { signature, line }) {
    if (!group) return undefined
    const target = lineTarget(group)
    return target.signature === signature && target.line === Number(line) ? target.descriptor : undefined
}

// Decompiled order, so the list reads like the source next to it.
export function sortSourceLines(groups = []) {
    return [...groups].sort((a, b) => a.decompiledLines[0] - b.decompiledLines[0] || a.originalLine - b.originalLine)
}
