import { watchPayload } from "./watchScript";
import { Button, Input, Radio, RadioGroup } from "@sunwu51/camel-ui";
import { TabPanelItem, genTraceId } from "@/tabs/Common";
import { useForm } from '@tanstack/react-form'
import { useWebSocketContext } from "@/layout";
import { ReadyState } from "@/layout";
import toast from "react-hot-toast";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MaxHitField, maxHitPayload } from "./MaxHitField";
import { WatchScriptEditor } from "./WatchScriptEditor";
import { InspectClassDialog, InspectPanel, useClassInspector } from "./ClassInspector";
import { indexSourceLines, lineNumberLabels, lineTarget, selectedDescriptor, sortSourceLines } from './lineWatch.js'

export function LineWatchForm() {
    const { sendMessage, readyState, classLoaderHash, apiBaseUrl } = useWebSocketContext();
    const [selected, setSelected] = useState(null);
    // Set when the clicked row belongs to several source lines or methods.
    const [candidates, setCandidates] = useState(null);
    const inspector = useClassInspector(() => {
        setSelected(null);
        setCandidates(null);
    });
    const { result, close } = inspector;
    const editorRef = useRef(null);
    const decorationsRef = useRef([]);
    const fieldsRef = useRef({});
    const selectedEntryRef = useRef(null);
    const groups = useMemo(() => sortSourceLines(result?.sourceLines), [result]);
    const rows = useMemo(() => indexSourceLines(groups), [groups]);
    const editorOptions = useMemo(() => {
        const labels = lineNumberLabels(rows, result?.source?.split(/\r?\n/).length || 0);
        return {
            lineNumbers: row => labels[row - 1] ?? String(row),
            lineNumbersMinChars: 1 + Math.max(3, ...labels.map(label => label.length)),
        };
    }, [rows, result]);
    const rowsRef = useRef(rows);
    rowsRef.current = rows;
    const form = useForm({
        defaultValues: {
            signature: '',
            line: '',
            printFormat: 1,
            depthForJson: 3,
            maxHit: '',
            engine: 'groovy',
            groovy: '',
            kotlin: '',
            libraryNames: [],
        },
        onSubmit: async ({ value }) => {
            const data = {
                id: genTraceId(),
                timestamp: new Date().getTime(),
                type: "LINE_WATCH",
                ...watchPayload(value),
                line: Number(value.line),
                descriptor: selectedDescriptor(selected, value),
                maxHit: maxHitPayload(value.maxHit),
            }
            if (readyState == ReadyState.OPEN) {
                sendMessage(JSON.stringify(data))
                close();
            } else {
                toast('❗ http status invalid')
            }
        },
    })

    const decorate = useCallback((editor) => {
        if (!editor) return;
        const wholeLine = (row, options) => ({
            range: { startLineNumber: row, startColumn: 1, endLineNumber: row, endColumn: 1 },
            options: { isWholeLine: true, ...options },
        });
        decorationsRef.current = editor.deltaDecorations(decorationsRef.current, [
            ...[...rows.keys()].map(row => wholeLine(row, { linesDecorationsClassName: 'line-watch-target' })),
            ...(selected?.decompiledLines || []).map(row => wholeLine(row, { className: 'outer-watch-invocation-line' })),
        ]);
    }, [rows, selected]);
    useEffect(() => {
        decorate(editorRef.current);
        selectedEntryRef.current?.scrollIntoView({ block: 'nearest' });
    }, [decorate, selected]);
    // Another JVM or ClassLoader can hold a different version of the class.
    useEffect(() => () => {
        setSelected(null);
        close();
    }, [classLoaderHash, apiBaseUrl]); // eslint-disable-line react-hooks/exhaustive-deps

    const select = (group, reveal) => {
        for (const [name, value] of Object.entries(lineTarget(group))) {
            fieldsRef.current[name]?.handleChange(String(value));
        }
        setSelected(group);
        if (reveal) editorRef.current?.revealLineInCenter(group.decompiledLines[0]);
    };
    const selectRow = (row) => {
        const targets = rowsRef.current.get(row);
        if (!targets) return;
        if (targets.length > 1) {
            setSelected(null);
            setCandidates(targets);
        } else {
            setCandidates(null);
            select(targets[0]);
        }
    };
    const selectRowRef = useRef(selectRow);
    selectRowRef.current = selectRow;

    const textField = (name, label, placeholder, validate, type) =>
        <div className="my-2">
            <form.Field name={name} validators={{ onChange: validate }}>
                {(field) => {
                    fieldsRef.current[name] = field;
                    return <>
                        <Input size="sm" className="p-0"
                            name={field.name}
                            type={type}
                            value={field.state.value}
                            onBlur={field.handleBlur}
                            onChange={(v) => field.handleChange(v)}
                            label={label}
                            placeholder={placeholder}
                        ></Input>
                        {field.state.meta.errors ? (
                            <em role="alert" className="text-[var(--w-red)]">{field.state.meta.errors.join(', ')}</em>
                        ) : null}
                    </>;
                }}
            </form.Field>
        </div>;

    return <TabPanelItem title="LineWatch">
        <div className="mx-2 mt-4 flex flex-wrap items-center gap-3">
            <Button size="sm" type="button"
                onPress={() => inspector.start(form.state.values.signature.split('#')[0].trim())}>Inspect lines</Button>
            <span className="text-sm text-gray-600">
                Click a code line or list entry to fill the method and source line.
            </span>
        </div>
        <div className="my-4 mx-2">
            <p>line-watch prints the live local variables right before a source line runs, the class must be compiled with -g</p>
        </div>
        <div className="my-4 mx-2">
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    form.handleSubmit();
                }}
            >
                {textField('signature', 'Input the method signature', 'package.name.ClassName#methodName',
                    ({ value }) => value.split('#').length != 2 || value.split('#').filter(it => it.length > 0).length != 2 ? 'Invalid signature' : undefined)}
                {textField('line', 'Input the source line (original, not decompiled)', 'e.g. 42',
                    ({ value }) => /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 65535 ? undefined : 'Source line must be 1 to 65535', 'number')}
                <div className="my-2">
                    <form.Field name="printFormat">
                        {(field) => (
                            <RadioGroup variant="segmented" size="sm" className="p-0"
                                name={field.name}
                                onBlur={field.handleBlur}
                                onChange={(v) => field.handleChange(parseInt(v))}
                                label="PrintFormat" defaultValue={1}>
                                <Radio value={1}>toString</Radio>
                                <Radio value={2}>toJson</Radio>
                            </RadioGroup>)}
                    </form.Field>
                </div>
                <div className="my-2">
                    <form.Field name="depthForJson" validators={{
                        onChange: ({ value }) => value >= 1 && value <= 5 ? undefined : 'JSON depth must be 1 to 5',
                    }}>
                        {(field) => (
                            <>
                                <Input size="sm" className="p-0"
                                    label="JSON depth"
                                    type="number"
                                    defaultValue="3"
                                    name={field.name}
                                    onBlur={field.handleBlur}
                                    onChange={(v) => field.handleChange(parseInt(v))}
                                ></Input>
                                {field.state.meta.errors ? (
                                    <em role="alert" className="text-[var(--w-red)]">{field.state.meta.errors.join(', ')}</em>
                                ) : null}
                            </>
                        )}
                    </form.Field>
                </div>
                <MaxHitField form={form} />
                <WatchScriptEditor form={form} line />
                <Button size="sm" type="submit">watch</Button>
            </form>
        </div>
        <InspectClassDialog title="Inspect class lines" dialog={inspector.dialog} />
        {inspector.open && result && <InspectPanel title="Inspect lines" hint="source line / decompiled line, rows of one source line are selected together"
            result={result} onClose={close} editorOptions={editorOptions}
            onMount={(editor) => {
                editorRef.current = editor;
                decorationsRef.current = [];
                decorate(editor);
                editor.onMouseDown((event) => {
                    if (event.target.position) selectRowRef.current(event.target.position.lineNumber);
                });
            }}>
            {result.mappingWarning && <div role="alert" className="border-b border-gray-200 p-3 text-sm text-[var(--w-red)]">{result.mappingWarning}</div>}
            {candidates && <div className="flex items-center justify-between gap-2 border-b border-gray-200 p-3 text-sm">
                <span>This row has {candidates.length} sources, pick one.</span>
                <Button size="sm" type="button" onPress={() => setCandidates(null)}>Show all</Button>
            </div>}
            {(candidates || groups).map((group) =>
                <button key={`${group.declaringClass}#${group.method}${group.descriptor}:${group.originalLine}`}
                    ref={selected === group ? selectedEntryRef : undefined}
                    type="button" onClick={() => select(group, true)}
                    className={`block w-full border-b border-gray-200 p-3 text-left hover:bg-yellow-50 ${selected === group ? 'bg-yellow-100' : ''}`}>
                    <div className="font-semibold break-all">source line {group.originalLine} · {group.method}</div>
                    <div className="mt-1 text-xs text-gray-600 break-all">{group.descriptor}</div>
                    <div className="mt-1 break-all text-xs text-gray-500">
                        {group.declaringClass} · decompiled line {group.decompiledLines.join(', ')}
                    </div>
                </button>)}
            {groups.length === 0 &&
                <div className="p-4 text-sm text-gray-500">No mapped source line found. The class may be compiled without line numbers.</div>}
        </InspectPanel>}
    </TabPanelItem>
}
