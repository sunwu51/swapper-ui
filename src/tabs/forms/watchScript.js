import { libraryPayload } from "../kotlinLibraries.js"

export function validateWatchScript({ engine = 'groovy', groovy, kotlin, scriptOnly }) {
    const source = engine === 'kotlin' ? kotlin : groovy
    if (scriptOnly && !source?.trim()) return 'Enter a script first'
}

export function watchPayload({ engine, groovy, kotlin, libraryNames, ...options }) {
    if (engine === 'kotlin') return { ...options, engine, script: kotlin, ...libraryPayload(libraryNames) }
    return { ...options, engine: 'groovy', script: groovy }
}
