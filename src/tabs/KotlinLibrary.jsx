import { useEffect, useState } from "react";
import { Button, Checkbox, Input } from "@sunwu51/camel-ui";
import { Editor } from "@monaco-editor/react";
import toast from "react-hot-toast";
import { readLibraries, saveLibraries, subscribeLibraries, validLibraryName } from "./kotlinLibraries";

function useLibraries() {
    const [saved, setSaved] = useState(readLibraries);
    useEffect(() => subscribeLibraries(() => setSaved(readLibraries())), []);
    return saved;
}

export function KotlinLibraryPicker({ value = [], onChange }) {
    const names = Object.keys(useLibraries());
    return <div className="my-2 flex flex-wrap items-center gap-3 text-xs">
        <span>Kotlin libraries</span>
        {names.length === 0 && <span>Save reusable files in Library → Kotlin.</span>}
        {names.map(name => <Checkbox key={name} isSelected={value.includes(name)}
            onChange={checked => onChange(checked ? [...value, name] : value.filter(n => n !== name))}>
            {name}
        </Checkbox>)}
    </div>;
}

const example = `// Call demo.run(42L) { id -> "user $id" } from a Kotlin script.
object demo {
    fun <T> run(userId: Long, block: (Long) -> T): T = block(userId)
}`;

export default function KotlinLibrary() {
    const saved = useLibraries();
    const [selected, select] = useState(null);
    const [name, setName] = useState("");
    const [source, setSource] = useState("");
    const dirty = source !== (saved[selected] ?? "") || name !== (selected ?? "");
    const valid = validLibraryName(name);
    const duplicate = !selected && Object.hasOwn(saved, name);

    function edit(key, template = "") {
        if (dirty && !window.confirm("Discard unsaved Kotlin edits?")) return;
        select(key);
        setName(key ?? (template ? "demo" : ""));
        setSource(key ? saved[key] : template);
    }

    function persist(remove = false) {
        const next = readLibraries();
        if (remove) {
            if (!window.confirm("Delete " + name + " from this browser?")) return;
            delete next[name];
        } else {
            Object.defineProperty(next, name, { value: source, enumerable: true });
        }
        try {
            saveLibraries(next);
        } catch {
            toast.error("Browser storage unavailable. Your edits have not been saved.");
            return;
        }
        select(remove ? null : name);
        if (remove) { setName(""); setSource(""); }
        toast.success(remove ? "Library deleted" : "Saved in this browser");
    }

    return <div className="space-y-3">
        <p className="text-sm">Save complete Kotlin files in this browser. Select files and their dependencies in Watch, OuterWatch, LineWatch or Exec.
            Each request compiles the selected sources together. Reinstall existing watches to apply changes.</p>
        <div className="flex flex-wrap gap-2">
            <Button size="sm" onPress={() => edit(null)}>New file</Button>
            <Button size="sm" variant="neutral" onPress={() => edit(null, example)}>Load example</Button>
            {Object.keys(saved).map(key => <Button key={key} size="sm"
                variant={selected === key ? "success" : "neutral"} onPress={() => edit(key)}>{key}</Button>)}
        </div>
        <div className="flex flex-wrap items-end gap-2">
            <Input size="sm" className="w-52" label="File name (without .kt)" value={name}
                isDisabled={!!selected} onChange={setName} />
            <Button size="sm" variant="success" isDisabled={!dirty || !valid || duplicate || !source.trim()}
                onPress={() => persist()}>Save locally</Button>
            {selected && <Button size="sm" variant="neutral" onPress={() => persist(true)}>Delete</Button>}
        </div>
        {name && (!valid || duplicate) && <p role="alert" className="text-sm text-[var(--w-red-dark)]">
            {duplicate ? "This name is already saved." : "Use up to 100 ASCII letters, digits or underscores. Start with a letter or underscore."}
        </p>}
        <p className="text-xs">Define an object such as <code>object tenant</code> to call <code>tenant.run(...)</code>. The file name does not create a namespace. Pass Watch bindings as arguments.</p>
        <Editor height="320px" language="kotlin" theme="vs-dark" value={source}
            onChange={text => setSource(text ?? "")}
            options={{ ariaLabel: "Kotlin library source", automaticLayout: true, fontSize: 12, minimap: { enabled: false } }} />
    </div>;
}
