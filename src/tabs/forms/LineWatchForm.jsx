import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@sunwu51/camel-ui'
import toast from 'react-hot-toast'
import { useWebSocketContext } from '@/layout'
import { genTraceId, TabPanelItem } from '@/tabs/Common'
import { indexSourceLines, lineTarget } from './lineWatch.js'

const inputStyle = 'mt-1 block w-full rounded border border-gray-400 bg-white px-2 py-1 font-mono text-sm'
const describe = group => `${group.declaringClass}#${group.method}${group.descriptor} · source ${group.originalLine}`

export function LineWatchForm() {
    const { classLoaderHash, apiBaseUrl } = useWebSocketContext()
    return <TabPanelItem title="LineWatch">
        <LineWatchFields key={apiBaseUrl + '/' + classLoaderHash} />
    </TabPanelItem>
}

function LineWatchFields() {
    const { sendMessage, classLoaderHash } = useWebSocketContext()
    const [signature, setSignature] = useState('')
    const [descriptor, setDescriptor] = useState('')
    const [line, setLine] = useState('')
    const [loader, setLoader] = useState('')
    const [hits, setHits] = useState('')
    const [format, setFormat] = useState('1')
    const [depth, setDepth] = useState('3')
    const [result, setResult] = useState(null)
    const [busy, setBusy] = useState(false)
    const [choices, setChoices] = useState([])
    const selected = choices.length === 1 ? choices[0] : null
    const rows = useMemo(() => indexSourceLines(result?.sourceLines), [result])
    const highlighted = useMemo(() => new Set(selected?.decompiledLines), [selected])
    const classLoader = loader.trim() || classLoaderHash || undefined

    async function inspect() {
        if (hits && (!Number.isInteger(Number(hits)) || Number(hits) < 1 || Number(hits) > 2147483647)) {
            return toast('Max hits must be a positive integer up to 2147483647')
        }
        if (format === '2' && !/^[1-5]$/.test(depth)) return toast('JSON depth must be 1–5')
        const className = signature.split('#')[0].trim()
        if (!className) return toast('Enter a class name first')
        setBusy(true)
        try {
            const response = await sendMessage({ type: 'DECOMPILE', id: genTraceId(), className, classLoaderHash: classLoader })
            const data = response?.result?.structuredContent?.data?.data
            if (data?.source) {
                setChoices([])
                setResult(data)
            }
        } finally {
            setBusy(false)
        }
    }

    async function install(target) {
        setBusy(true)
        try {
            const response = await sendMessage({
                type: 'LINE_WATCH', id: genTraceId(), classLoaderHash: classLoader,
                ...target, printFormat: Number(format), depthForJson: format === '2' ? Number(depth) : 3,
                maxHit: hits ? Number(hits) : undefined,
            })
            if (response?.result?.structuredContent?.success) {
                setSignature(target.signature)
                setDescriptor(target.descriptor)
                setLine(String(target.line))
                setResult(null)
                toast.success('LineWatch installed')
            }
        } finally {
            setBusy(false)
        }
    }

    return <form className="m-2 space-y-3 text-sm" onSubmit={event => {
        event.preventDefault()
        if (!/^[^#]+#[^#]+$/.test(signature.trim())) return toast('Enter Class#method')
        install({ signature: signature.trim(), descriptor: descriptor.trim(), line: Number(line) })
    }}>
        <p>Capture live variables before a source line. Requires line and variable debug tables.
            Agent code may run on the first line. Kotlin inline line numbers can be synthetic.</p>
        <label className="block">Class or Class#method
            <input className={inputStyle} required value={signature} placeholder="pkg.Service#run"
                onChange={e => setSignature(e.target.value)} />
        </label>
        <label className="block">ClassLoader hash
            <input className={inputStyle} value={loader} placeholder={classLoaderHash || 'auto-detect'}
                onChange={e => setLoader(e.target.value)} />
        </label>
        <div className="grid grid-cols-2 gap-3">
            <label>Max hits
                <input className={inputStyle} type="number" min="1" max="2147483647" placeholder="JVM default"
                    value={hits} onChange={e => setHits(e.target.value)} />
            </label>
            <label>Format
                <select className={inputStyle} value={format} onChange={e => setFormat(e.target.value)}>
                    <option value="1">Text · object IDs</option>
                    <option value="2">JSON · fields</option>
                </select>
            </label>
            {format === '2' && <label>JSON depth
                <input className={inputStyle} required type="number" min="1" max="5"
                    value={depth} onChange={e => setDepth(e.target.value)} />
            </label>}
        </div>
        <Button type="button" size="sm" isDisabled={busy} onPress={inspect}>Inspect lines</Button>
        <div className="grid grid-cols-[2fr_1fr] gap-3">
            <label>JVM descriptor
                <input className={inputStyle} required value={descriptor} placeholder="(I)V"
                    onChange={e => setDescriptor(e.target.value)} />
            </label>
            <label>Source line
                <input className={inputStyle} required type="number" min="1" max="65535" value={line}
                    onChange={e => setLine(e.target.value)} />
            </label>
        </div>
        <Button type="submit" size="sm" isDisabled={busy}>Install LineWatch</Button>
        {result && createPortal(<div className="fixed inset-0 z-[10000] flex bg-black/50 p-5">
            <section role="dialog" aria-modal="true" aria-label="Inspect lines"
                className="mx-auto flex w-full max-w-6xl flex-col rounded bg-white shadow-xl">
                <header className="flex items-center justify-between gap-4 p-4">
                    <div className="min-w-0 break-all"><strong>Inspect lines · {result.className}</strong>
                        <p className="text-sm">Source / decompiled · Select a row to highlight all rows for that source line.</p>
                        {(result.mappingWarning || !rows.size) && <p role="alert">{result.mappingWarning ||
                            'No mapped source lines. Check LineNumberTable debug information.'}</p>}
                    </div>
                    <Button type="button" size="sm" onPress={() => setResult(null)}>Close</Button>
                </header>
                <div className="flex-1 overflow-auto bg-slate-950 font-mono text-sm text-slate-100">
                    <div className="w-max min-w-full">
                        {result.source.split(/\r?\n/).map((text, index) => {
                            const row = index + 1
                            const targets = rows.get(row)
                            const active = highlighted.has(row)
                            return <button key={row} type="button" disabled={!targets} aria-pressed={active}
                                onClick={() => setChoices(targets)}
                                className={`flex w-full whitespace-pre text-left leading-6 disabled:text-slate-400 ${active ? 'bg-amber-200 text-black' : 'enabled:hover:bg-slate-700'}`}>
                                <span className="sticky left-0 mr-3 inline-block min-w-32 bg-slate-800 px-2 text-right text-cyan-200">
                                    {targets?.map(t => t.originalLine).join(',') || '–'} / {row}
                                </span>{text}
                            </button>
                        })}
                    </div>
                </div>
                <footer className="flex items-center justify-between gap-4 p-4">
                    <div className="max-h-40 overflow-auto break-all">
                        {choices.length > 1 ? <>Choose the exact method and source line
                            {choices.map((group, i) => <button type="button" key={i}
                                className="block p-1 text-left text-blue-800 underline"
                                onClick={() => setChoices([group])}>{describe(group)}</button>)}
                        </> : selected ? describe(selected) : 'Select a mapped source line'}
                        <p className="text-xs">Max hits {hits || 'default'} · {format === '2' ? 'JSON' : 'Text'} · Loader {classLoader || 'auto'}</p>
                    </div>
                    <Button type="button" size="sm" isDisabled={busy || !selected}
                        onPress={() => install(lineTarget(selected))}>Confirm LineWatch</Button>
                </footer>
            </section>
        </div>, document.body)}
    </form>
}
