import { useCallback, useEffect, useState } from "react";
import { Editor } from "@monaco-editor/react";
import { Button } from "@sunwu51/camel-ui";
import { ReadyState, useWebSocketContext } from "@/layout";

const examples = {
    demo: {
        namespace: "demo",
        source: "def add(a, b) { a + b }\ndef threadName() { Thread.currentThread().name }\n",
        fields: [{ id: "demo.threadName", label: "Thread name", group: "Runtime", method: "threadName", requires: [] }],
    },
    otel: {
        namespace: "otel",
        source: "import io.opentelemetry.api.trace.Span\n\ndef traceId() {\n    def context = Span.current().spanContext\n    return context.valid ? context.traceId : null\n}\ndef current() { Span.current() }\n",
        fields: [{ id: "otel.traceId", label: "Trace ID", group: "OTEL", method: "traceId", requires: ["io.opentelemetry.api.trace.Span"] }],
    },
    http: {
        namespace: "http",
        source: "import org.springframework.web.context.request.RequestContextHolder\nimport org.springframework.web.context.request.ServletRequestAttributes\n\ndef request() {\n    def attributes = RequestContextHolder.getRequestAttributes()\n    if (!(attributes instanceof ServletRequestAttributes)) return null\n    def req = attributes.request\n    return [method: req.method, uri: req.requestURI]\n}\n",
        fields: [{ id: "http.request", label: "HTTP Request", group: "HTTP", method: "request", requires: ["org.springframework.web.context.request.RequestContextHolder", "org.springframework.web.context.request.ServletRequestAttributes"] }],
    },
};

export default function Library() {
    const { sendMessage, readyState } = useWebSocketContext();
    const [modules, setModules] = useState([]);
    const [namespace, setNamespace] = useState("");
    const [source, setSource] = useState("");
    const [fieldsText, setFieldsText] = useState("[]");
    const [func, setFunc] = useState("");
    const [argsText, setArgsText] = useState("[]");
    const [result, setResult] = useState(null);
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        if (readyState !== ReadyState.OPEN) { setModules([]); return; }
        const response = await sendMessage({ type: "GROOVY_LIBRARY", action: "list" });
        const data = response?.result?.structuredContent;
        if (data?.success) setModules(data.data ?? []);
        else setModules([]);
    }, [sendMessage, readyState]);

    useEffect(() => { load(); }, [load]);

    function select(module) {
        setNamespace(module.namespace);
        setSource(module.source);
        setFieldsText(JSON.stringify((module.fields || []).map(({id,label,group,method,requires}) => ({id,label,group,method,requires})), null, 2));
        setFunc(module.methods?.[0] ?? module.fields?.[0]?.method ?? "");
        setArgsText("[]");
        setResult(null);
    }

    async function action(name) {
        setBusy(true);
        try {
            const payload = { type: "GROOVY_LIBRARY", action: name, namespace };
            if (["validate", "run", "publish"].includes(name)) {
                const fields = JSON.parse(fieldsText);
                if (!Array.isArray(fields)) throw new Error("Fields must be a JSON array");
                Object.assign(payload, {source, fields});
            }
            if (name === "run") {
                const args = JSON.parse(argsText);
                if (!Array.isArray(args)) throw new Error("Arguments must be a JSON array");
                Object.assign(payload, {function: func, args});
            }
            const response = await sendMessage(payload);
            const data = response?.result?.structuredContent;
            setResult(data ?? {success:false,message:response?.error?.message ?? "Request failed"});
            if (data?.success && ["publish", "disable", "enable", "unload"].includes(name)) await load();
        } catch (error) {
            setResult({success:false,message:error.message});
        } finally { setBusy(false); }
    }

    function exportDraft() {
        try {
            const fields = JSON.parse(fieldsText);
            const blob = new Blob([JSON.stringify({namespace,source,fields},null,2)], {type:"application/json"});
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = (namespace || "library") + ".json";
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (error) { setResult({success:false,message:error.message}); }
    }

    async function importDraft(event) {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        try {
            const content = await file.text();
            if (file.name.endsWith(".groovy")) select({namespace:file.name.slice(0,-7),source:content,fields:[]});
            else {
                const draft = JSON.parse(content);
                if (typeof draft.namespace !== "string" || typeof draft.source !== "string" || !Array.isArray(draft.fields ?? [])) throw new Error("Invalid module file");
                select(draft);
            }
        } catch (error) { setResult({success:false,message:error.message}); }
    }

    const active = modules.find(module => module.namespace === namespace);
    const disabled = busy || readyState !== ReadyState.OPEN;
    return <div className="p-3 space-y-3">
        <div className="flex flex-wrap gap-2 items-center">
            <strong>Groovy Library</strong>
            <Button size="sm" onPress={load}>Refresh</Button>
            <Button size="sm" onPress={() => select({namespace:"",source:"",fields:[]})}>New</Button>
            <select aria-label="Load library example" value="" onChange={e => { if (examples[e.target.value]) select(examples[e.target.value]); }}>
                <option value="">Examples...</option><option value="demo">Demo</option><option value="otel">OTEL</option><option value="http">HTTP Request</option>
            </select>
        </div>
        <p className="text-xs">Trusted function definitions are compiled in the selected target ClassLoader. Validate does not call functions. Run executes a draft on the request thread; Watch uses the actual application thread. Publish hot-swaps the registered module. Registration is in memory.</p>
        <div className="flex flex-wrap gap-2">
            {modules.map(module => <button key={module.namespace} type="button"
                className="border rounded px-2 py-1 text-sm"
                onClick={() => select(module)} title={module.error ?? ""}>
                {module.namespace} · v{module.version} · {!module.enabled ? "disabled" : module.available ? "ready" : "unavailable"}
            </button>)}
            {modules.length === 0 && <span className="text-sm">No registered modules</span>}
        </div>
        <label className="block text-sm">Namespace <input className="border rounded px-2 py-1 ml-2" value={namespace} onChange={e => setNamespace(e.target.value)} /></label>
        <label className="block text-sm font-medium">Groovy source</label>
        <Editor height="220px" defaultLanguage="java" theme="vs-dark" value={source} onChange={v => setSource(v ?? "")}
            options={{ariaLabel:"Library source",automaticLayout:true,fontSize:12,minimap:{enabled:false},scrollBeyondLastLine:false}} />
        <label className="block text-sm font-medium">Optional fields (JSON) <textarea aria-label="Optional fields JSON" rows={5} className="block w-full border rounded p-2 font-mono text-xs" value={fieldsText} onChange={e => setFieldsText(e.target.value)} /></label>
        <div className="flex flex-wrap gap-2 items-center">
            <Button size="sm" isDisabled={disabled} onPress={() => action("validate")}>Validate</Button>
            <Button size="sm" isDisabled={disabled} onPress={() => action("publish")}>Publish</Button>
            {active && <><Button size="sm" isDisabled={disabled} onPress={() => action(active.enabled ? "disable" : "enable")}>{active.enabled ? "Disable" : "Enable"}</Button>
            <Button size="sm" isDisabled={disabled} onPress={() => { if (window.confirm("Unload " + namespace + "?")) action("unload"); }}>Unload</Button></>}
            <Button size="sm" onPress={exportDraft}>Export draft</Button>
            <label className="text-xs">Import draft <input aria-label="Import library" type="file" accept=".json,.groovy" onChange={importDraft} /></label>
        </div>
        <div className="border rounded p-2 space-y-2">
            <strong className="text-sm">Run draft function</strong>
            <label className="block text-sm">Function <input className="border rounded px-2 py-1" value={func} onChange={e => setFunc(e.target.value)} /></label>
            <label className="block text-sm">Arguments (JSON array) <input className="border rounded px-2 py-1 w-full" value={argsText} onChange={e => setArgsText(e.target.value)} /></label>
            <Button size="sm" isDisabled={disabled || !func.trim()} onPress={() => action("run")}>Run</Button>
        </div>
        {result && <pre role="status" className="border rounded p-2 text-xs whitespace-pre-wrap break-all">{JSON.stringify(result,null,2)}</pre>}
    </div>;
}

