const key = 'swapper.kotlin.libraries.v1'
const changed = 'swapper-kotlin-libraries'
export const validLibraryName = name => /^[A-Za-z_][A-Za-z0-9_]{0,99}$/.test(name)

export function readLibraries() {
    try {
        const saved = JSON.parse(window.localStorage.getItem(key) || '{}')
        return Object.fromEntries(Object.entries(saved).filter(([name, source]) =>
            validLibraryName(name) && typeof source === 'string' && source.trim()))
    } catch {
        return {}
    }
}

export function saveLibraries(libraries) {
    window.localStorage.setItem(key, JSON.stringify(libraries))
    window.dispatchEvent(new Event(changed))
}

export function subscribeLibraries(refresh) {
    window.addEventListener(changed, refresh)
    window.addEventListener('storage', refresh)
    return () => {
        window.removeEventListener(changed, refresh)
        window.removeEventListener('storage', refresh)
    }
}

export function libraryPayload(names = [], saved = readLibraries()) {
    const selected = Object.entries(saved).filter(([name]) => names.includes(name))
    return selected.length ? { libraries: Object.fromEntries(selected) } : {}
}
