import { buildInspectionModel, invocationLabel, ambiguous } from './inspection.js';
import { validateWatchScript } from "./watchScript";
import { WatchGroovy } from "./WatchGroovy";
import { Button, Checkbox, Input, Radio, RadioGroup } from "@sunwu51/camel-ui";
import { TabPanelItem, genTraceId } from "@/tabs/Common";
import { useForm } from '@tanstack/react-form'
import { useWebSocketContext } from "@/layout";
import { ReadyState } from "@/layout";
import toast from "react-hot-toast";
import { MaxHitField, maxHitPayload } from "./MaxHitField";
import { Editor } from "@monaco-editor/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

export function OuterWatchForm() {
    const { sendMessage, readyState } = useWebSocketContext();
    const [classNameDialogOpen, setClassNameDialogOpen] = useState(false);
    const [inspectClassName, setInspectClassName] = useState('');
    const [inspectOpen, setInspectOpen] = useState(false);
    const [inspectLoading, setInspectLoading] = useState(false);
    const [decompileResult, setDecompileResult] = useState(null);
    const [selectedInvocation, setSelectedInvocation] = useState(null);
    const [inspectWidth, setInspectWidth] = useState(null);
    const [inspectResizing, setInspectResizing] = useState(false);
    const editorRef = useRef(null);
    const decorationsRef = useRef([]);
    const invocationTargetsRef = useRef([]);
    const outerSignatureFieldRef = useRef(null);
    const innerSignatureFieldRef = useRef(null);
    const inspectionModel = useMemo(
        () => buildInspectionModel(decompileResult),
        [decompileResult],
    );
    const { visibleInvocations, invocationTargets } = inspectionModel;
    invocationTargetsRef.current = invocationTargets;
    const decorateInvocations = useCallback((editor, selected) => {
        if (!editor || !decompileResult) return;
        const decorations = invocationTargets.map(({ range }) => ({
            range,
            options: { inlineClassName: 'outer-watch-invocation-token' },
        }));
        for (const invocation of visibleInvocations) {
            if (!invocation.decompiledLine || invocation !== selected) continue;
            decorations.push({
                range: {
                    startLineNumber: invocation.decompiledLine,
                    startColumn: 1,
                    endLineNumber: invocation.decompiledLine,
                    endColumn: 1,
                },
                options: { isWholeLine: true, className: 'outer-watch-invocation-line' },
            });
            break;
        }
        decorationsRef.current = editor.deltaDecorations(decorationsRef.current, decorations);
    }, [decompileResult, invocationTargets, visibleInvocations]);
    const form = useForm({
        defaultValues: {
            printFormat: 1,
            depthForJson: 3,
            signature: '',
            innerSignature: '',
            includeNested: true,
            printLvt: false,
            groovy: '',
            scriptOnly: false,
            maxHit: '',
        },
        onSubmit: async ({ value }) => {
            const scriptError = validateWatchScript(value);
            if (scriptError) return toast(scriptError);
            const data = {
                id: genTraceId(),
                timestamp: new Date().getTime(),
                type: "OUTER_WATCH",
                ...value,
                maxHit: maxHitPayload(value.maxHit),
            }
            if (readyState == ReadyState.OPEN) {
                sendMessage(JSON.stringify(data))
                setInspectOpen(false);
            } else {
                toast('❗ http status invalid')
            }
        },
    })
    useEffect(() => {
        decorateInvocations(editorRef.current, selectedInvocation);
    }, [decorateInvocations, selectedInvocation]);
    useEffect(() => {
        if (!inspectResizing) return undefined;
        const previousCursor = document.body.style.cursor;
        const previousUserSelect = document.body.style.userSelect;
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
        const resize = (event) => {
            const viewportPadding = 16;
            const maximumWidth = window.innerWidth - (viewportPadding * 2);
            const minimumWidth = Math.min(720, maximumWidth);
            setInspectWidth(Math.max(minimumWidth, Math.min(maximumWidth, window.innerWidth - viewportPadding - event.clientX)));
        };
        const stopResizing = () => setInspectResizing(false);
        window.addEventListener('pointermove', resize);
        window.addEventListener('pointerup', stopResizing, { once: true });
        window.addEventListener('pointercancel', stopResizing, { once: true });
        return () => {
            window.removeEventListener('pointermove', resize);
            window.removeEventListener('pointerup', stopResizing);
            window.removeEventListener('pointercancel', stopResizing);
            document.body.style.cursor = previousCursor;
            document.body.style.userSelect = previousUserSelect;
        };
    }, [inspectResizing]);

    const decompileClass = async () => {
        const className = inspectClassName.trim();
        if (!className) {
            toast('enter a class name first');
            return;
        }
        setInspectLoading(true);
        try {
            const json = await sendMessage({
                id: genTraceId(),
                timestamp: new Date().getTime(),
                type: 'DECOMPILE',
                className,
            });
            const result = json?.result?.structuredContent?.data?.data;
            if (result?.source) {
                setDecompileResult(result);
                setSelectedInvocation(null);
                setClassNameDialogOpen(false);
                setInspectOpen(true);
            } else {
                toast('decompile did not return source');
            }
        } finally {
            setInspectLoading(false);
        }
    };

    const selectInvocation = (invocation) => {
        const outerSignature = invocation.outerSignature
            || `${invocation.declaringClass}#${invocation.outerMethod}`;
        const innerSignature = invocation.innerSignature
            || `${invocation.owner}#${invocation.name}`;
        outerSignatureFieldRef.current?.handleChange(outerSignature);
        innerSignatureFieldRef.current?.handleChange(innerSignature);
        setSelectedInvocation(invocation);
        if (editorRef.current && invocation.decompiledLine) {
            editorRef.current.revealLineInCenter(invocation.decompiledLine);
        }
    };

    const selectInvocationTarget = (target) => {
        if (ambiguous(target.invocations)) {
            toast('Multiple call signatures here. Select the call from the list. OuterWatch matches by name across overloads.', {
                position: 'top-left',
                style: {
                    minWidth: '220px',
                    maxWidth: '220px',
                },
            });
            return;
        }
        selectInvocation(target.invocations[0]);
    };
    return <TabPanelItem title="OuterWatch">
        <div className="mx-2 mt-4 flex flex-wrap items-center gap-3">
            <Button size="sm" type="button" onPress={() => setClassNameDialogOpen(true)}>Inspect calls</Button>
            <span className="text-sm text-gray-600">
                Click a call or list entry to fill both methods. OuterWatch matches overloads by name.
            </span>
        </div>
        <div className="my-4 mx-2">
            <p>outer-watch is similar with watch, the focus of this is the innerMethod in the outerMethod</p>
        </div>
        <div className="my-4 mx-2">
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    form.handleSubmit();
                }}
            >
                <div className="my-2">
                    <form.Field name="signature" validators={{
                        onChange: ({ value }) => value.split('#').length != 2 || value.split('#').filter(it => it.length > 0).length != 2 ? 'Invalid signature' : undefined,
                    }}>
                        {(field) => {
                            outerSignatureFieldRef.current = field;
                            return <>
                                <Input size="sm" className="p-0"
                                    name={field.name}
                                    value={field.state.value}
                                    onBlur={field.handleBlur}
                                    onChange={(v) => field.handleChange(v)}
                                    label="Input the outer method signature"
                                    placeholder="package.name.ClassName#methodName"
                                ></Input>
                                {field.state.meta.errors ? (
                                    <em role="alert" className="text-[var(--w-red)]">{field.state.meta.errors.join(', ')}</em>
                                ) : null}
                            </>;
                        }}
                    </form.Field>
                </div>
                <div className="my-2">
                    <form.Field name="innerSignature" validators={{
                        onChange: ({ value }) => value.split('#').length != 2 || value.split('#').filter(it => it.length > 0).length != 2 ? 'Invalid signature' : undefined,
                    }}>
                        {(field) => {
                            innerSignatureFieldRef.current = field;
                            return <>
                                <Input size="sm" className="p-0"
                                    name={field.name}
                                    value={field.state.value}
                                    onBlur={field.handleBlur}
                                    onChange={(v) => field.handleChange(v)}
                                    label="Input the inner method signature"
                                    placeholder="package.name.ClassName#methodName"
                                ></Input>
                                {field.state.meta.errors ? (
                                    <em role="alert" className="text-[var(--w-red)]">{field.state.meta.errors.join(', ')}</em>
                                ) : null}
                            </>;
                        }}</form.Field>
                </div>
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
                                {/* <Radio value={3}>Pretty</Radio> */}
                        </RadioGroup>)}</form.Field>
                </div>
                <div className="my-2">
                    <form.Field name="depthForJson" validators={{
                        onChange: ({ value }) => isNaN(value) || value <= 0 ? 'Invalid depthForJson' : undefined,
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
                <div className="my-2">
                    <form.Field name="includeNested">
                        {(field) => <Checkbox name={field.name}
                            isSelected={field.state.value}
                            onBlur={field.handleBlur}
                            onChange={(v) => field.handleChange(v)}
                        >include synchronous lambdas and anonymous inner classes</Checkbox>}
                    </form.Field>
                </div>
                <div className="my-2">
                    <form.Field name="printLvt">
                        {(field) => <Checkbox name={field.name}
                            isSelected={field.state.value}
                            onBlur={field.handleBlur}
                            onChange={(v) => field.handleChange(v)}
                        >capture local variables from LVT</Checkbox>}
                    </form.Field>
                </div>
                <MaxHitField form={form} />
                <WatchGroovy form={form} outer />
                <div className="flex gap-2">
                    <Button size="sm" type="submit">watch</Button>
                </div>
            </form>
        </div>
        {classNameDialogOpen && createPortal(<div className="fixed inset-0 z-[11000] flex items-center justify-center bg-black/45 p-4"
            role="dialog" aria-modal="true" aria-labelledby="inspect-class-title">
            <div className="w-full max-w-lg rounded border border-gray-300 bg-white p-5 shadow-xl">
                <div className="mb-4 flex items-center justify-between gap-4">
                    <h2 id="inspect-class-title" className="text-lg font-semibold">Inspect class calls</h2>
                    <button type="button" className="text-2xl leading-none text-gray-500 hover:text-black"
                        aria-label="Close" onClick={() => setClassNameDialogOpen(false)}>&times;</button>
                </div>
                <Input size="sm" className="p-0" label="Class name" value={inspectClassName}
                    onChange={setInspectClassName}
                    placeholder="package.name.ClassName"
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') decompileClass();
                    }} />
                <div className="mt-5 flex justify-end gap-2">
                    <Button size="sm" type="button" onPress={() => setClassNameDialogOpen(false)}>Cancel</Button>
                    <Button size="sm" type="button" isDisabled={inspectLoading} onPress={decompileClass}>
                        {inspectLoading ? 'Inspecting...' : 'Inspect'}
                    </Button>
                </div>
            </div>
        </div>, document.body)}
        {inspectOpen && decompileResult && createPortal(<div className="fixed bottom-4 right-4 top-4 z-[10000] min-w-[min(720px,calc(100vw-2rem))] max-w-[calc(100vw-2rem)] overflow-hidden border border-gray-400 bg-white shadow-2xl"
            style={{ width: inspectWidth ? `${inspectWidth}px` : 'min(68.4vw, 1152px)' }}
            role="dialog" aria-modal="false" aria-labelledby="inspect-calls-title">
            <div className="absolute bottom-0 left-0 top-0 z-10 w-2 -translate-x-1/2 cursor-col-resize touch-none"
                role="separator" aria-label="Resize inspect calls panel" aria-orientation="vertical"
                title="Drag to resize" onPointerDown={(event) => {
                    event.preventDefault();
                    setInspectResizing(true);
                }} />
            <div className="flex h-14 items-center justify-between gap-4 border-b border-gray-300 bg-white px-4">
                <div className="min-w-0">
                    <h2 id="inspect-calls-title" className="font-semibold">Inspect calls</h2>
                    <div className="truncate text-xs text-gray-500">{decompileResult.className}</div>
                </div>
                <div className="flex shrink-0 gap-2">
                    <Button size="sm" type="button" onPress={() => setInspectOpen(false)}>Close</Button>
                </div>
            </div>
            <div className="grid h-[calc(100%-3.5rem)] grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
                <Editor value={decompileResult.source} language="java" theme="vs-dark"
                    options={{ readOnly: true, minimap: { enabled: false }, lineNumbersMinChars: 3 }}
                    onMount={(editor) => {
                        editorRef.current = editor;
                        decorateInvocations(editor, selectedInvocation);
                        editor.onMouseDown((event) => {
                            const position = event.target.position;
                            if (!position) return;
                            const match = invocationTargetsRef.current.find(({ range }) =>
                                range.startLineNumber === position.lineNumber
                                && position.column >= range.startColumn
                                && position.column < range.endColumn);
                            if (match) selectInvocationTarget(match);
                        });
                    }} />
                <div className="overflow-auto border-l border-[var(--w-black)] bg-white">
                    {visibleInvocations.map((invocation, index) =>
                        <button key={`${invocation.declaringClass}-${invocation.outerMethod}-${index}`}
                            type="button" onClick={() => selectInvocation(invocation)}
                            className={`block w-full border-b border-gray-200 p-3 text-left hover:bg-yellow-50 ${selectedInvocation === invocation ? 'bg-yellow-100' : ''}`}>
                            <div className="font-semibold break-all">{invocation.owner}#{invocation.name}</div>
                            <div className="mt-1 text-xs text-gray-600 break-all">{invocation.descriptor}</div>
                            <div className="mt-1 break-all text-xs text-gray-500">
                                {invocation.opcode} · {invocation.declaringClass}#{invocation.outerMethod}{invocation.outerDescriptor} · {invocationLabel(invocation)}
                            </div>
                        </button>)}
                    {visibleInvocations.length === 0 &&
                        <div className="p-4 text-sm text-gray-500">No method invocation found.</div>}
                </div>
            </div>
        </div>, document.body)}
    </TabPanelItem>

}
