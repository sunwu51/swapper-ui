import { useState } from "react";
import { useWebSocketContext } from "@/layout";
import { Button, Radio, RadioGroup } from "@sunwu51/camel-ui";
import { Editor } from "@monaco-editor/react";

function ReturnPreview({ values, inner }) {
    const { sendMessage } = useWebSocketContext();
    const [result, setResult] = useState("");
    const [className, method] = values.signature.split("#");
    const [innerClassName, innerMethod] = (values.innerSignature || "").split("#");
    async function preview() {
        setResult("Checking…");
        const response = await sendMessage({
            type: "CHANGE_RETURN_TYPES", className, method,
            paramTypes: values.paramTypes.split(",").map(s => s.trim()).filter(Boolean),
            ...(inner && { innerClassName, innerMethod, includeNested: values.includeNested })
        });
        const data = response?.result?.structuredContent;
        setResult(data?.success && Array.isArray(data.data) ? data.data.join(", ") || "No matching signature" : data?.message || "Preview unavailable");
    }
    return <div className="my-2 flex items-center gap-2 text-xs">
        <Button size="sm" type="button" onPress={preview}
            isDisabled={!className || !method || (inner && (!innerClassName || !innerMethod))}>
            {inner ? "Check callee return type" : "Check return type"}
        </Button>
        <code aria-live="polite">{result}</code>
    </div>;
}

export function ChangeEditor({ form, inner = false }) {
    const { classLoaderHash, apiBaseUrl } = useWebSocketContext();
    return (
        <form.Field name="engine">
            {engine => {
                const groovy = engine.state.value === "groovy";
                return (
                    <div className="my-2">
                        <RadioGroup variant="segmented" size="sm" label="Engine"
                            name={engine.name} defaultValue="groovy" onBlur={engine.handleBlur}
                            onChange={value => engine.handleChange(value)}>
                            <Radio value="groovy">Groovy</Radio>
                            <Radio value="asm">ASM</Radio>
                            <Radio value="javassist">Javassist</Radio>
                        </RadioGroup>
                        {groovy ? (
                            <p className="my-2 text-xs">
                                Use target, args, ctx and mdc. {inner
                                    ? 'target is the callee. Call proceed() to run the original with the current args (repeated calls repeat execution), or return a replacement to skip it.'
                                    : 'Return the new value directly. The original body will not run.'}
                                {' '}Void methods ignore the result. Published Library modules can be called by name, e.g. demo.add(1, 2).
                                <strong className="mt-2 block border-l-2 border-[var(--w-orange)] pl-2 font-bold">
                                    Groovy is dynamically typed and converts return values at runtime. If conversion fails or a primitive receives null, the caller gets an exception. Test before using in production. For stricter type checking, choose ASM or Javassist.
                                </strong>
                            </p>
                        ) : (
                            <p className="my-2 text-xs">
                                {inner
                                    ? `Use $1, $2, ... for callee arguments; assign $_ for the result. ${engine.state.value === "javassist"
                                        ? 'Call $proceed($$) to run the original with all current arguments.'
                                        : 'Call $proceed() or $proceed($$) to run the original with all current arguments.'}`
                                    : 'Use $1, $2, ... for the method arguments and return the new value. The original body will not run, so $_ and $proceed() are not available.'}
                            </p>
                        )}
                        <form.Subscribe selector={state => state.values}>
                            {values => <ReturnPreview inner={inner} values={values}
                                key={JSON.stringify([apiBaseUrl, classLoaderHash, values.signature, values.paramTypes,
                                    values.innerSignature, values.includeNested])} />}
                        </form.Subscribe>
                        <form.Field key={groovy ? 'groovy' : 'java'} name={groovy ? 'groovyBody' : 'javaBody'}>
                            {field => (
                                <Editor height={groovy || inner ? '200px' : '100px'} defaultLanguage="java"
                                    value={field.state.value} onChange={value => field.handleChange(value ?? '')}
                                    theme="vs-dark" options={{ automaticLayout: true, minimap: { enabled: false },
                                        ariaLabel: groovy ? 'Groovy replacement' : 'Java replacement' }} />
                            )}
                        </form.Field>
                    </div>
                );
            }}
        </form.Field>
    );
}
