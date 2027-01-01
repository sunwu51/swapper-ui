import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Input, TabBar } from "@sunwu51/camel-ui";
import toast from "react-hot-toast";
import { ReadyState, useWebSocketContext } from "@/layout";
import { AttributeEditor, ConfirmDialog, OperationForm } from "./MBeanWrite";
import ValueView from "./ValueView";
import { groupMBeans } from "./mbeanValues";

const LIST_LIMIT = 10000;
const VISIBLE_PER_DOMAIN = 300;
const INTERVALS = [0, 2, 5, 10];

export default function MBean() {
    const { apiBaseUrl } = useWebSocketContext();
    return <MBeanBrowser key={apiBaseUrl} />;
}

function MBeanBrowser() {
    const { sendMessage, readyState } = useWebSocketContext();
    const connected = readyState === ReadyState.OPEN;
    const root = useRef(null);
    const visible = useVisible(root);
    const [listing, setListing] = useState(null);
    const [listLoading, setListLoading] = useState(false);
    const [filter, setFilter] = useState('');
    const [selected, setSelected] = useState(null);
    const [snapshot, setSnapshot] = useState(null);
    const [error, setError] = useState(null);
    const [interval, setRefreshInterval] = useState(0);
    const latestRead = useRef(0);
    const selectedId = useRef(null);

    const loadList = useCallback(async () => {
        setListLoading(true);
        const json = await sendMessage({ type: 'MBEAN', action: 'list', limit: LIST_LIMIT });
        const result = json?.result?.structuredContent;
        if (result?.success) setListing(result.data);
        setListLoading(false);
    }, [sendMessage]);

    // Resolves to true or false for a finished read, and to null when a newer one replaced it.
    const read = useCallback(async (mbean) => {
        if (mbean.id !== selectedId.current) return null; // a write finished after another MBean was selected
        const ticket = ++latestRead.current;
        const json = await sendMessage({
            type: 'MBEAN', action: 'read', objectName: mbean.objectName, server: mbean.server,
        });
        if (ticket !== latestRead.current) return null;
        const result = json?.result?.structuredContent;
        const data = result?.data?.mbeans?.[0];
        const failure = data ? data.error : result?.message ?? 'Request failed';
        setError(failure ?? null);
        if (failure) return false;
        setSnapshot(old => ({
            id: mbean.id,
            data,
            time: new Date().toLocaleTimeString(),
            previous: old?.id === mbean.id
                ? Object.fromEntries(old.data.attributes.map(item => [item.name, item.value])) : {},
        }));
        return true;
    }, [sendMessage]);

    async function write(mbean, payload) {
        const json = await sendMessage({
            type: 'MBEAN_WRITE', objectName: mbean.objectName, server: mbean.server, ...payload,
        });
        read(mbean);
        return json?.result?.structuredContent
            ?? { success: false, message: 'No response. The change may still have been applied.' };
    }

    // Nothing is requested before the tab is opened for the first time.
    const needsList = visible && connected && !listing;
    useEffect(() => {
        if (needsList) loadList();
    }, [needsList, loadList]);

    useEffect(() => {
        if (!interval || !visible || !connected || !selected) return undefined;
        let timer;
        let active = true;
        const schedule = () => { timer = setTimeout(tick, interval * 1000); };
        const tick = async () => {
            const done = document.hidden ? null : await read(selected);
            if (!active) return;
            if (done === false) setRefreshInterval(0);
            else schedule();
        };
        schedule();
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [interval, visible, connected, selected, read]);

    const groups = useMemo(() => groupMBeans(listing?.mbeans ?? [], filter), [listing, filter]);
    const shown = groups.reduce((count, group) => count + group.items.length, 0);

    function select(mbean) {
        selectedId.current = mbean.id;
        setSelected(mbean);
        setSnapshot(null);
        setError(null);
        read(mbean);
    }

    return <div ref={root} className="mbean flex h-full min-h-[420px] flex-col gap-2 pr-1">
        <div className="flex items-center gap-3 pb-1">
            <Input size="sm" className="min-w-0 flex-1" aria-label="Search MBeans" value={filter} onChange={setFilter}
                placeholder="Search by name, e.g. hikari or memory pool" />
            <span className="whitespace-nowrap text-sm tabular-nums">{shown} / {listing?.matched ?? 0}</span>
            <Button size="sm" isDisabled={!connected || listLoading} onPress={loadList}>
                {listLoading ? 'Loading...' : 'Reload list'}
            </Button>
        </div>
        {listing?.truncated && <p className="text-xs">Only the first {LIST_LIMIT} MBeans are listed.</p>}
        <MBeanTree key={filter ? 'filtered' : 'all'} groups={groups} expanded={!!filter} selectedId={selected?.id} onSelect={select}
            empty={listing ? 'No MBean matches.' : connected ? 'Loading MBeans...' : 'Connect to a JVM to list its MBeans.'} />
        {/* A scroll area clips its edge. Reach into the right padding so button shadows stay visible. */}
        <div className="-mr-1 min-h-0 flex-1 overflow-y-auto pr-1">
            {!selected && <p className="p-2 text-sm">Select an MBean to see its attributes and operations. Changes always ask for confirmation.</p>}
            {selected && <MBeanDetail mbean={selected} error={error}
                snapshot={snapshot?.id === selected.id ? snapshot : null}
                interval={interval} onIntervalChange={setRefreshInterval} onRefresh={() => read(selected)}
                onWrite={payload => write(selected, payload)} />}
        </div>
    </div>;
}

/** Tab panels stay mounted while hidden, so polling has to follow the real visibility. */
function useVisible(ref) {
    const [visible, setVisible] = useState(false);
    useEffect(() => {
        const observer = new IntersectionObserver(entries => setVisible(entries.at(-1).isIntersecting));
        observer.observe(ref.current);
        return () => observer.disconnect();
    }, [ref]);
    return visible;
}

function MBeanTree({ groups, expanded, selectedId, onSelect, empty }) {
    const [toggled, setToggled] = useState(() => new Set());

    function toggle(title) {
        setToggled(old => {
            const next = new Set(old);
            if (!next.delete(title)) next.add(title);
            return next;
        });
    }

    return <div className="mbean-tree" aria-label="MBeans">
        {groups.length === 0 && <p className="p-2 text-sm">{empty}</p>}
        {groups.map(({ title, items }) => {
            const open = expanded !== toggled.has(title);
            return <div key={title}>
                <button type="button" className="mbean-row font-semibold" aria-expanded={open} onClick={() => toggle(title)}>
                    <span className="inline-block w-4" aria-hidden="true">{open ? '▾' : '▸'}</span>
                    {title} <span className="mbean-muted font-normal">({items.length})</span>
                </button>
                {open && items.slice(0, VISIBLE_PER_DOMAIN).map(item => <button type="button" key={item.id}
                    className="mbean-row pl-7" title={item.objectName} aria-current={item.id === selectedId}
                    onClick={() => onSelect(item)}>{item.label}</button>)}
                {open && items.length > VISIBLE_PER_DOMAIN && <p className="mbean-muted pl-7 text-xs">
                    {items.length - VISIBLE_PER_DOMAIN} more, search to narrow the list</p>}
            </div>;
        })}
    </div>;
}

function MBeanDetail({ mbean, snapshot, error, interval, onIntervalChange, onRefresh, onWrite }) {
    const [tab, setTab] = useState('attributes');
    const [filter, setFilter] = useState('');
    const [pending, setPending] = useState(null);
    const data = snapshot?.data;
    const attributes = (data?.attributes ?? []).filter(item => item.name.toLowerCase().includes(filter.trim().toLowerCase()));

    async function copy() {
        try {
            await navigator.clipboard.writeText(mbean.objectName);
            toast('ObjectName copied');
        } catch {
            toast('Clipboard unavailable, select the name to copy it'); // plain HTTP on another host
        }
    }

    return <div>
        <div className="flex items-start justify-between gap-3 py-1">
            <code className="min-w-0 select-all break-all text-sm font-semibold">{mbean.objectName}</code>
            <Button size="sm" onPress={copy}>Copy</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3 pb-2">
            <TabBar variant="line" aria-label="MBean details" selectedKey={tab} onChange={setTab} items={[
                { key: 'attributes', title: 'Attributes', count: data?.attributes.length },
                { key: 'operations', title: 'Operations', count: data?.operations.length },
                { key: 'info', title: 'Info' },
            ]} />
            <div className="ml-auto flex items-center gap-2 text-sm">
                {snapshot && <span className="tabular-nums">{snapshot.time}</span>}
                <label className="flex items-center gap-1">Auto refresh
                    <select className="mbean-select" value={interval}
                        onChange={event => onIntervalChange(Number(event.target.value))}>
                        {INTERVALS.map(seconds => <option key={seconds} value={seconds}>{seconds ? `${seconds}s` : 'off'}</option>)}
                    </select>
                </label>
                <Button size="sm" onPress={onRefresh}>Refresh</Button>
            </div>
        </div>
        {error && <p role="alert" className="mbean-error pb-2 text-sm">{error}{snapshot && '. Showing the last values.'}</p>}
        {!data && !error && <p className="text-sm">Reading...</p>}
        {data && tab === 'attributes' && <>
            <Input size="sm" className="mb-3" aria-label="Filter attributes" placeholder="Filter attributes"
                value={filter} onChange={setFilter} />
            {attributes.length === 0 && <p className="text-sm">No attributes.</p>}
            <dl key={mbean.id} className="mbean-attributes">
                {attributes.map(item => <div key={item.name} className="mbean-attribute">
                    <dt title={[item.type + (item.writable ? ' (writable)' : ''), item.description].filter(Boolean).join('\n')}>
                        {item.name}</dt>
                    <dd>
                        {item.readable === false ? <span className="mbean-muted italic">write-only</span>
                            : item.error ? <span className="mbean-error">⚠ {item.error}</span>
                                : <ValueView value={item.value} previous={snapshot.previous[item.name]} />}
                        {item.editable && <AttributeEditor item={item} confirm={setPending} onWrite={onWrite} />}
                    </dd>
                </div>)}
            </dl>
        </>}
        {data && tab === 'operations' && <div key={mbean.id}>
            {data.operations.length === 0 && <p className="text-sm">No operations.</p>}
            {data.operations.map(operation => <OperationForm key={operation.signature} operation={operation}
                confirm={setPending} onWrite={onWrite} />)}
        </div>}
        {data && tab === 'info' && <dl className="mbean-attributes">
            {[['Class', data.className], ['Description', data.description], ['MBeanServer', data.server]].map(([name, text]) =>
                <div key={name} className="mbean-attribute"><dt>{name}</dt><dd>{text}</dd></div>)}
        </dl>}
        {pending && <ConfirmDialog {...pending} objectName={mbean.objectName} onClose={() => setPending(null)} />}
    </div>;
}
