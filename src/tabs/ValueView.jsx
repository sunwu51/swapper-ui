import { change, formatBytes, tableColumns, valueKind } from "./mbeanValues";

const INLINE_ITEMS = 10;

/** Draws a value returned by the mbean tool. Numbers are compared with the previous read. */
export default function ValueView({ value, previous }) {
    switch (valueKind(value)) {
        case 'memory': {
            const used = change(value.used, previous?.used, formatBytes);
            const max = Number(value.max) < 0 ? '' : ` / max ${formatBytes(value.max)}`;
            return <details>
                <summary>used {formatBytes(value.used)} / committed {formatBytes(value.committed)}{max} <Change value={used} /></summary>
                <Entries value={value} previous={previous} />
            </details>;
        }
        case 'map': {
            const count = Object.keys(value).length;
            return <details open={count <= INLINE_ITEMS}>
                <summary>{count} {count === 1 ? 'entry' : 'entries'}</summary>
                <Entries value={value} previous={previous} />
            </details>;
        }
        case 'table': {
            const columns = tableColumns(value);
            const rest = value.filter(row => typeof row === 'string');
            return <details open={value.length <= INLINE_ITEMS}>
                <summary>{value.length - rest.length} rows</summary>
                <div className="overflow-x-auto">
                    <table className="mbean-table">
                        <thead><tr>{columns.map(column => <th key={column}>{column}</th>)}</tr></thead>
                        <tbody>{value.slice(0, value.length - rest.length).map((row, index) => <tr key={index}>
                            {columns.map(column => <td key={column}><ValueView value={row?.[column]} /></td>)}
                        </tr>)}</tbody>
                    </table>
                </div>
                {rest}
            </details>;
        }
        case 'list': {
            const plain = value.every(item => item === null || typeof item !== 'object');
            const items = plain ? `[${value.join(', ')}]`
                : value.map((item, index) => <div key={index}><ValueView value={item} /></div>);
            return value.length <= INLINE_ITEMS ? <span>{items}</span>
                : <details><summary>{value.length} items</summary>{items}</details>;
        }
        default:
            return value === null || value === undefined ? <span className="mbean-muted italic">null</span>
                : <span><span className="mbean-text">{String(value)}</span> <Change value={change(value, previous)} /></span>;
    }
}

function Entries({ value, previous }) {
    return <div className="mbean-entries">
        {Object.entries(value).map(([key, item]) => <div key={key} className="contents">
            <span className="mbean-muted break-all">{key}</span>
            <div className="min-w-0"><ValueView value={item} previous={previous?.[key]} /></div>
        </div>)}
    </div>;
}

function Change({ value }) {
    return value && <span className="mbean-change" data-up={value.up}>{value.text}</span>;
}
