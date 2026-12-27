import KotlinPluginStatus from "./KotlinPluginStatus";
import { useCallback, useEffect, useRef, useState } from "react";
import { Editor } from "@monaco-editor/react";
import KotlinLibrary from "./KotlinLibrary";
import { Badge, Button, Details, Input, Select, Radio, RadioGroup } from "@sunwu51/camel-ui";
import toast from "react-hot-toast";
import { ReadyState, useWebSocketContext } from "@/layout";
import {
    EXAMPLES, createCopy, describeStatus, findFunctions, ownerOf, readCopies, saveCopies, syncCopies, uniqueName,
} from "./libraryModules";

const EXAMPLE_NAMES = Object.keys(EXAMPLES);

export default function Library() {
    const [engine, setEngine] = useState("groovy");
    return <div className="p-3">
        <RadioGroup variant="segmented" size="sm" label="Engine" value={engine} onChange={setEngine}>
            <Radio value="groovy">Groovy</Radio>
            <Radio value="kotlin">Kotlin</Radio>
        </RadioGroup>
        {engine === "kotlin" && <KotlinPluginStatus />}
        <div className="mt-3" hidden={engine !== "groovy"}><GroovyLibrary /></div>
        <div className="mt-3" hidden={engine !== "kotlin"}><KotlinLibrary /></div>
    </div>;
}

function GroovyLibrary() {
    const { sendMessage, readyState } = useWebSocketContext();
    const [copies, setCopies] = useState(readCopies);
    const [modules, setModules] = useState(null);
    const [selectedId, setSelectedId] = useState(null);
    const [exampleKey, setExampleKey] = useState(0);
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);
    const loadIdRef = useRef(0);

    useEffect(() => { saveCopies(copies); }, [copies]);

    const request = useCallback(async (payload) => {
        const response = await sendMessage({ type: "GROOVY_LIBRARY", ...payload });
        return response?.result?.structuredContent
            ?? { success: false, message: response?.error?.message ?? "Request failed" };
    }, [sendMessage]);

    const load = useCallback(async () => {
        const loadId = ++loadIdRef.current;
        const result = readyState === ReadyState.OPEN ? await request({ action: "list" }) : null;
        if (loadId !== loadIdRef.current) return;
        const registered = result?.success ? result.data ?? [] : null;
        if (registered) setCopies(current => syncCopies(current, registered));
        setModules(registered);
    }, [request, readyState]);

    useEffect(() => { load(); }, [load]);

    const selected = copies.find(it => it.id === selectedId) ?? copies[0];
    const disabled = busy || readyState !== ReadyState.OPEN;

    function update(id, change) {
        setCopies(current => current.map(it => it.id === id ? { ...it, ...change } : it));
    }

    function add(namespace, source) {
        const copy = createCopy(uniqueName(namespace, copies), source);
        setCopies([...copies, copy]);
        setSelectedId(copy.id);
    }

    async function perform(copy, payload, onSuccess) {
        setBusy(true);
        try {
            const result = await request({ namespace: copy.namespace, ...payload });
            setErrors(current => ({ ...current, [copy.id]: result.success ? null : result }));
            if (result.success) {
                onSuccess?.(result.data);
                await load();
            }
        } finally {
            setBusy(false);
        }
    }

    function publish(copy) {
        return perform(copy, { action: "publish", source: copy.source }, module => {
            update(copy.id, { base: copy.source });
            toast(`${module.namespace} v${module.version} registered`);
        });
    }

    function discard(copy, module) {
        update(copy.id, { source: module.source, base: module.source });
        setErrors(current => ({ ...current, [copy.id]: null }));
    }

    function remove(copy, registered) {
        if (registered) {
            // The target refuses while a script uses the module, and this copy can be published again.
            setSelectedId(copy.id);
            perform(copy, { action: "unload" });
        } else if (!copy.source.trim() || window.confirm(`Delete ${copy.namespace || "this module"} from this browser?`)) {
            setCopies(current => current.filter(it => it.id !== copy.id));
        }
    }

    return <div>
        <p className="mb-3 text-sm">
            Define functions once, publish them, then call them by name in Eval, Watch, OuterWatch, LineWatch, and ChangeBody or ChangeResult with the Groovy engine, e.g. <code>demo.add(1, 2)</code>.
        </p>
        <div className="mb-3 flex flex-wrap items-center gap-2">
            <Button size="sm" onPress={() => add("", "")}>New module</Button>
            <Select size="sm" key={exampleKey} className="w-52" aria-label="New module from example"
                placeholder="New from example" items={EXAMPLE_NAMES}
                onSelectedItemChange={({ selectedItem }) => {
                    add(selectedItem, EXAMPLES[selectedItem]);
                    setExampleKey(key => key + 1);
                }} />
            <Button size="sm" variant="neutral" onPress={load}>Refresh</Button>
        </div>
        {!selected && <p className="py-8 text-center text-sm">No modules yet. Create one or start from an example.</p>}
        {selected && <div className="flex flex-wrap items-start gap-4">
            <ul className="w-56 space-y-1" aria-label="Modules">
                {copies.map(copy => <ModuleRow key={copy.id} copy={copy} status={describeStatus(copy, copies, modules)}
                    isSelected={copy === selected} disabled={busy}
                    onSelect={() => setSelectedId(copy.id)}
                    onRemove={registered => remove(copy, registered)} />)}
            </ul>
            <ModuleEditor copy={selected} status={describeStatus(selected, copies, modules)}
                isDuplicate={selected.namespace !== "" && ownerOf(selected.namespace, copies) !== selected}
                error={errors[selected.id]} disabled={disabled} request={request}
                onChange={change => update(selected.id, change)} onPublish={() => publish(selected)}
                onDiscard={module => discard(selected, module)} />
        </div>}
    </div>;
}

function ModuleRow({ copy, status, isSelected, disabled, onSelect, onRemove }) {
    const name = copy.namespace || "(unnamed)";
    const removeLabel = status.module ? `Unregister ${name}` : `Delete ${name}`;
    return <li className={`flex items-center gap-2 rounded border-2 px-2 py-1 ${isSelected ? "border-[var(--w-blue-dark)]" : "border-transparent"}`}>
        <button type="button" className="min-w-0 flex-1 text-left" aria-current={isSelected || undefined} onClick={onSelect}>
            <span className="block truncate text-sm font-semibold">{name}</span>
            <span className="block text-xs">{status.label}</span>
        </button>
        <button type="button" className="px-1" aria-label={removeLabel} title={removeLabel} disabled={disabled}
            onClick={() => onRemove(Boolean(status.module))}>✕</button>
    </li>;
}

function ModuleEditor({ copy, status, isDuplicate, error, disabled, request, onChange, onPublish, onDiscard }) {
    const { module, modified } = status;
    const upToDate = module?.available && !modified;
    const canPublish = !disabled && !upToDate && !isDuplicate && copy.namespace.trim() !== "" && copy.source.trim() !== "";
    const functions = module?.methods?.length && !modified ? module.methods : findFunctions(copy.source);

    return <div className="min-w-[300px] flex-1 space-y-3">
        <div className="flex flex-wrap items-end gap-2">
            <Input size="sm" className="w-48" label="Module name" value={copy.namespace} isDisabled={Boolean(module)}
                onChange={namespace => onChange({ namespace, base: null })} />
            <Button size="sm" variant="success" isDisabled={!canPublish} onPress={onPublish}>Publish</Button>
            {modified && <Button size="sm" variant="neutral" onPress={() => onDiscard(module)}>Discard edits</Button>}
            <Badge variant={status.variant}>{status.label}</Badge>
        </div>
        {isDuplicate && <p role="alert" className="text-sm text-[var(--w-red-dark)]">Another module already uses this name.</p>}
        <Editor height="260px" path={`library/${copy.id}.groovy`} defaultLanguage="java" theme="vs-dark" value={copy.source}
            onChange={source => onChange({ source: source ?? "" })}
            options={{ ariaLabel: "Module code", automaticLayout: true, fontSize: 12, minimap: { enabled: false }, scrollBeyondLastLine: false }} />
        {error && <ErrorMessage result={error} />}
        {!error && module && !module.available && <ErrorMessage
            result={{ message: `Cannot be used with the selected ClassLoader. ${module.error ?? ""}` }} />}
        {upToDate && module.methods.length > 0 && <p className="text-sm">
            Call from scripts: <code>{module.methods.map(name => `${copy.namespace}.${name}(...)`).join(", ")}</code>
        </p>}
        <RunPanel key={copy.id} copy={copy} functions={functions} disabled={disabled} request={request} />
    </div>;
}

function RunPanel({ copy, functions, disabled, request }) {
    const [chosen, setChosen] = useState(null);
    const [argsText, setArgsText] = useState("[]");
    const [result, setResult] = useState(null);
    const [running, setRunning] = useState(false);
    const func = functions.includes(chosen) ? chosen : functions[0];

    async function run() {
        let args;
        try { args = JSON.parse(argsText); } catch { /* reported below */ }
        if (!Array.isArray(args)) {
            setResult({ success: false, message: 'Arguments must be a JSON array, e.g. [1, "a"]' });
            return;
        }
        setRunning(true);
        try {
            setResult(await request({ action: "run", namespace: copy.namespace, source: copy.source, function: func, args }));
        } finally {
            setRunning(false);
        }
    }

    return <div className="space-y-2 border-t-2 pt-3">
        <p className="text-sm"><strong>Try a function.</strong> Executes the code above in the target JVM, published or not, but not on a business thread.</p>
        {functions.length === 0 ? <p className="text-sm">No functions found in the code.</p> : <>
            <div className="flex flex-wrap items-end gap-2">
                <Select size="sm" key={functions.join()} className="w-44" label="Function" items={functions}
                    defaultIndex={functions.indexOf(func)} onSelectedItemChange={({ selectedItem }) => setChosen(selectedItem)} />
                <Input size="sm" className="w-52" label="Arguments (JSON array)" value={argsText} onChange={setArgsText} />
                <Button size="sm" isDisabled={disabled || running || copy.namespace.trim() === ""} onPress={run}>{running ? "Running" : "Run"}</Button>
            </div>
            {result && (result.success ? <div role="status" className="text-sm">
                <pre className="whitespace-pre-wrap break-all rounded border p-2">{String(result.data.value)}</pre>
                <p className="mt-1 text-xs">{result.data.type ?? "null"}, {result.data.elapsedMs.toFixed(2)} ms</p>
            </div> : <ErrorMessage result={result} />)}
        </>}
    </div>;
}

function ErrorMessage({ result }) {
    return <div role="alert" className="text-sm">
        <pre className="whitespace-pre-wrap break-all rounded border-2 border-[var(--w-red-dark)] p-2 text-xs">{result.message}</pre>
        {typeof result.data === "string" && <Details title="Stack trace">
            <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-all text-xs">{result.data}</pre>
        </Details>}
    </div>;
}
