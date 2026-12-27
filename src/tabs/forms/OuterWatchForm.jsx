import { buildInspectionModel, invocationLabel, ambiguous } from './inspection.js';
import { validateWatchScript, watchPayload } from "./watchScript";
import { WatchScriptEditor } from "./WatchScriptEditor";
import { Button, Checkbox, Input, Radio, RadioGroup } from "@sunwu51/camel-ui";
import { TabPanelItem, genTraceId } from "@/tabs/Common";
import { useForm } from '@tanstack/react-form'
import { useWebSocketContext } from "@/layout";
import { ReadyState } from "@/layout";
import toast from "react-hot-toast";
import { MaxHitField, maxHitPayload } from "./MaxHitField";
import { InspectClassDialog, InspectPanel, useClassInspector } from "./ClassInspector";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export function OuterWatchForm() {
    const { sendMessage, readyState } = useWebSocketContext();
    const [selectedInvocation, setSelectedInvocation] = useState(null);
    const inspector = useClassInspector(() => setSelectedInvocation(null));
    const decompileResult = inspector.result;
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
            engine: 'groovy',
            groovy: '',
            kotlin: '',
            libraryNames: [],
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
                ...watchPayload(value),
                maxHit: maxHitPayload(value.maxHit),
            }
            if (readyState == ReadyState.OPEN) {
                sendMessage(JSON.stringify(data))
                inspector.close();
            } else {
                toast('❗ http status invalid')
            }
        },
    })
    useEffect(() => {
        decorateInvocations(editorRef.current, selectedInvocation);
    }, [decorateInvocations, selectedInvocation]);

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
            <Button size="sm" type="button" onPress={() => inspector.start()}>Inspect calls</Button>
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
                <WatchScriptEditor form={form} outer />
                <div className="flex gap-2">
                    <Button size="sm" type="submit">watch</Button>
                </div>
            </form>
        </div>
        <InspectClassDialog title="Inspect class calls" dialog={inspector.dialog} />
        {inspector.open && decompileResult && <InspectPanel title="Inspect calls" result={decompileResult} onClose={inspector.close}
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
            }}>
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
        </InspectPanel>}
    </TabPanelItem>

}
