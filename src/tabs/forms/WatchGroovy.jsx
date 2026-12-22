import { Checkbox } from "@sunwu51/camel-ui";
import { Editor } from "@monaco-editor/react";
import { useCallback, useEffect, useState } from "react";
import { ReadyState, useWebSocketContext } from "@/layout";

function LibraryFields({ form }) {
    const { sendMessage, readyState } = useWebSocketContext();
    const [modules, setModules] = useState([]);
    const refresh = useCallback(async () => {
        if (readyState !== ReadyState.OPEN) { setModules([]); return; }
        const response = await sendMessage({type:"GROOVY_LIBRARY",action:"list"});
        const result = response?.result?.structuredContent;
        setModules(result?.success ? result.data ?? [] : []);
    }, [sendMessage,readyState]);
    useEffect(() => {
        refresh();
        const changed = event => {
            if (event.detail.toolName === "groovy_library" && ["publish","enable","disable","unload"].includes(event.detail.payload.action) && event.detail.structuredContent?.success) refresh();
        };
        window.addEventListener("swapper-mcp-response",changed);
        return () => window.removeEventListener("swapper-mcp-response",changed);
    }, [refresh]);
    const fields = modules.flatMap(module => module.fields || []);
    return <form.Field name="libraryFields">{field => <div className="my-2 flex flex-wrap gap-2 items-center text-xs">
        <span>Library fields:</span>
        {fields.length === 0 && <span>No optional fields registered</span>}
        {fields.map(item => <label key={item.id} title={item.error || item.id} className="flex gap-1 items-center">
            <input type="checkbox" disabled={!item.available && !(field.state.value || []).includes(item.id)} checked={(field.state.value || []).includes(item.id)}
                onChange={e => field.handleChange(e.target.checked ? [...(field.state.value || []),item.id] : (field.state.value || []).filter(id => id !== item.id))}/>
            {item.group ? item.group + " / " : ""}{item.label}{!item.available && " (unavailable)"}
        </label>)}
    </div>}</form.Field>;
}

export function WatchGroovy({ form, outer = false }) {
    return (
        <div className="my-3">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium">Groovy script</span>
                <form.Field name="scriptOnly">
                    {field => (
                        <Checkbox name={field.name} isSelected={field.state.value}
                            onBlur={field.handleBlur} onChange={value => field.handleChange(value)}>
                            Only show script output
                        </Checkbox>
                    )}
                </form.Field>
            </div>
            <p className="mb-2 text-xs">
                Runs on the application thread. Use target, args, result, error, cost (ms), ctx (Spring or null), mdc{outer && ', line, and locals with LVT enabled'}.
                Return skip() to suppress a hit.
            </p>
            <LibraryFields form={form} />
            <form.Field name="groovy">
                {field => (
                    <Editor height="180px" defaultLanguage="java" theme="vs-dark"
                        value={field.state.value}
                        onChange={value => field.handleChange(value ?? '')}
                        options={{
                            ariaLabel: 'Groovy script',
                            automaticLayout: true,
                            fontSize: 12,
                            minimap: { enabled: false },
                            scrollBeyondLastLine: false,
                            wordWrap: 'on',
                        }} />
                )}
            </form.Field>
        </div>
    )
}
