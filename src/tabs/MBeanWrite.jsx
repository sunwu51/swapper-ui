import { useEffect, useRef, useState } from "react";
import { Button, Input } from "@sunwu51/camel-ui";
import toast from "react-hot-toast";
import ValueView from "./ValueView";
import { editText, isMasked, shortType } from "./mbeanValues";

/** A native modal: it keeps the focus inside and closes with Escape. */
export function ConfirmDialog({ title, objectName, details, action, run, onClose }) {
    const dialog = useRef(null);
    useEffect(() => dialog.current.showModal(), []);

    return <dialog ref={dialog} className="mbean-dialog" aria-labelledby="mbean-confirm-title" onClose={onClose}>
        <h2 id="mbean-confirm-title" className="text-lg font-semibold">{title}</h2>
        <dl className="my-3 text-sm">
            {[['MBean', objectName], ...details].map(([name, text]) => <div key={name} className="mbean-attribute">
                <dt>{name}</dt><dd className="mbean-text">{text}</dd>
            </div>)}
        </dl>
        <p className="mbean-error text-sm">This changes the running application. The reset button cannot undo it.</p>
        <div className="mt-4 flex justify-end gap-3">
            <Button size="sm" autoFocus onPress={onClose}>Cancel</Button>
            <Button size="sm" variant="danger" onPress={() => { onClose(); run(); }}>{action}</Button>
        </div>
    </dialog>;
}

function ValueInput({ label, type, options, secret, value, onChange }) {
    if (options) {
        return <select className="mbean-select" aria-label={label} value={value} onChange={event => onChange(event.target.value)}>
            <option value="" disabled>Select</option>
            {options.map(option => <option key={option}>{option}</option>)}
        </select>;
    }
    return <Input size="sm" className="min-w-0 flex-1" aria-label={label} type={secret ? 'password' : 'text'}
        placeholder={type.startsWith('[') ? `${shortType(type)} as a JSON array` : shortType(type)} value={value} onChange={onChange} />;
}

export function AttributeEditor({ item, confirm, onWrite }) {
    const [draft, setDraft] = useState(null);
    const [state, setState] = useState({});
    const writeOnly = item.readable === false;

    async function save() {
        setState({ busy: true });
        const result = await onWrite({ action: 'set', attribute: item.name, value: draft });
        setState(result.success ? {} : { error: result.message });
        if (!result.success) return;
        setDraft(null);
        const now = result.data.attribute;
        toast(now.error ? `${item.name} set` : `${item.name} is now ${editText(now.value) || 'updated'}`);
    }

    if (draft === null) {
        return <button type="button" className="mbean-edit" aria-label={`Edit ${item.name}`}
            onClick={() => { setState({}); setDraft(editText(item.value)); }}>Edit</button>;
    }
    return <form className="mt-1" onSubmit={event => {
        event.preventDefault();
        confirm({
            title: 'Set attribute', action: 'Set', run: save,
            details: [[item.name, writeOnly ? '(hidden)' : `${editText(item.value) || '(current value)'} → ${draft || '(empty text)'}`]],
        });
    }}>
        <div className="flex items-center gap-3 pb-2">
            <ValueInput label={`New value of ${item.name}`} type={item.rawType} options={item.options} secret={writeOnly}
                value={draft} onChange={setDraft} />
            <Button size="sm" type="submit" isDisabled={state.busy}>{state.busy ? 'Setting...' : 'Set'}</Button>
            <Button size="sm" variant="neutral" onPress={() => setDraft(null)}>Cancel</Button>
        </div>
        {isMasked(item.value) && <p className="mbean-muted text-xs">Credentials are masked. Enter the complete real value.</p>}
        {state.error && <p role="alert" className="mbean-error">{state.error}</p>}
    </form>;
}

export function OperationForm({ operation, confirm, onWrite }) {
    const { name, parameters, invokable } = operation;
    const [values, setValues] = useState(() => parameters.map(() => ''));
    const [state, setState] = useState({});

    async function invoke() {
        setState({ busy: true });
        const response = await onWrite({
            action: 'invoke', operation: name, args: values, signature: parameters.map(parameter => parameter.type),
        });
        setState({ response, time: new Date().toLocaleTimeString() });
    }

    const { response } = state;
    return <form className="border-b border-[var(--c-muted)] py-2 text-sm" onSubmit={event => {
        event.preventDefault();
        confirm({
            title: 'Invoke operation', action: 'Invoke', run: invoke,
            details: [['Operation', operation.signature],
                ...parameters.map((parameter, index) => [parameter.name, values[index] || '(empty text)'])],
        });
    }}>
        <div className="flex items-start justify-between gap-3 pb-1 pr-1">
            <div className="min-w-0">
                <code className="break-all font-semibold">{operation.signature}</code>
                {operation.description && <div className="mbean-muted text-xs">{operation.description}</div>}
            </div>
            {invokable ? <Button size="sm" type="submit" isDisabled={state.busy}>{state.busy ? 'Running...' : 'Invoke'}</Button>
                : <span className="mbean-muted whitespace-nowrap text-xs">Complex types, use Exec → Eval</span>}
        </div>
        {invokable && parameters.map((parameter, index) => <div key={index} className="flex items-center gap-3 py-1 pr-1">
            <span className="w-28 flex-none break-all" title={parameter.description}>{parameter.name}</span>
            <ValueInput label={`${name} ${parameter.name}`} type={parameter.type} options={parameter.options} value={values[index]}
                onChange={value => setValues(old => old.map((item, i) => i === index ? value : item))} />
        </div>)}
        {response && <div role="status" className="mbean-result">
            <span className="mbean-muted text-xs">{state.time} {response.success ? `finished in ${response.data.elapsedMs} ms` : 'failed'}</span>
            {!response.success && <div className="mbean-error">{response.message}</div>}
            {response.success && !response.data.void && <div><ValueView value={response.data.result} /></div>}
        </div>}
    </form>;
}
