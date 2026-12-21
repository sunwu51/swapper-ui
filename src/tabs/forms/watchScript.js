export function validateWatchScript({ groovy, ognl, scriptOnly }) {
    if (groovy?.trim() && ognl?.trim()) return 'Choose either Groovy or OGNL'
    if (scriptOnly && !groovy?.trim()) return 'Enter a Groovy script first'
}
