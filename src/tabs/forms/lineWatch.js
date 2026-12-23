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

export function lineTarget(group) {
    return {
        signature: `${group.declaringClass}#${group.method}`,
        descriptor: group.descriptor,
        line: group.originalLine,
    }
}
