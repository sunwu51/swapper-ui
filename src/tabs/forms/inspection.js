export function invocationLabel(site) {
    return site.decompiledLine ? `decompiled line ${site.decompiledLine}` : '未定位 (unlocated)'
}

export function ambiguous(sites) {
    return new Set(sites.map(s => JSON.stringify([
        s.declaringClass, s.outerMethod, s.outerDescriptor, s.owner, s.name, s.descriptor,
    ]))).size > 1
}

export function buildInspectionModel(result) {
    const lines = result?.source?.split(/\r?\n/) || []
    const groups = new Map()
    const visibleInvocations = []
    const invocationTargets = []
    for (const site of result?.invocations || []) {
        // Constructors are not supported call targets for OuterWatch.
        if (site.name === '<init>' || site.name === '<clinit>') continue
        const { name, decompiledLine } = site
        const key = JSON.stringify([decompiledLine, name])
        if (!groups.has(key)) {
            const columns = findCallTokenColumns(lines[decompiledLine - 1] || '', name)
            const invocations = []
            groups.set(key, { columns, invocations })
            for (const column of columns) {
                invocationTargets.push({
                    invocations,
                    range: {
                        startLineNumber: decompiledLine,
                        startColumn: column + 1,
                        endLineNumber: decompiledLine,
                        endColumn: column + 1 + name.length,
                    },
                })
            }
        }
        const group = groups.get(key)
        group.invocations.push(site)
        visibleInvocations.push(group.columns.length ? site : { ...site, decompiledLine: null })
    }
    return { visibleInvocations, invocationTargets }
}

function findCallTokenColumns(line, methodName) {
    const columns = [];
    let fromIndex = 0;
    while (fromIndex < line.length) {
        const index = line.indexOf(methodName, fromIndex);
        if (index < 0) break;
        const before = index > 0 ? line[index - 1] : '';
        let afterIndex = index + methodName.length;
        while (afterIndex < line.length && /\s/.test(line[afterIndex])) afterIndex++;
        const identifierBefore = before && /[\w$]/.test(before);
        if (!identifierBefore && line[afterIndex] === '(') columns.push(index);
        fromIndex = index + methodName.length;
    }
    return columns;
}
