export function validateWatchScript({ groovy, scriptOnly }) {
    if (scriptOnly && !groovy?.trim()) return 'Enter a Groovy script first'
}
