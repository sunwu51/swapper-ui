export function kotlinProgress({ state, totalBytes, downloadedBytes }) {
    const active = ['downloading', 'verifying', 'installing'].includes(state)
    const mib = bytes => (bytes / 1048576).toFixed(1)
    const total = totalBytes > 0 ? mib(totalBytes) + ' MiB' : ''
    const percent = totalBytes > 0 ? Math.min(100, Math.floor(downloadedBytes * 100 / totalBytes)) : undefined
    const label = {
        downloading: total ? `Downloading · ${mib(downloadedBytes)} / ${total} · ${percent}%` : `Downloading · ${mib(downloadedBytes)} MiB`,
        verifying: 'Verifying SHA-256…',
        installing: 'Installing on target…',
        ready: 'Ready',
        local: 'Local support jar found',
        missing: 'Not installed',
        failed: 'Installation failed',
    }[state]
    return { active, label, total, percent: state === 'downloading' ? percent : undefined }
}
