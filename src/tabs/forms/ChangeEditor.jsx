import { Radio, RadioGroup } from "@sunwu51/camel-ui";
import { Editor } from "@monaco-editor/react";

export function ChangeEditor({ form, inner = false }) {
    return (
        <form.Field name="mode">
            {mode => {
                const groovy = mode.state.value === 2;
                return (
                    <div className="my-2">
                        <RadioGroup variant="segmented" size="sm" label="Engine"
                            name={mode.name} defaultValue={2} onBlur={mode.handleBlur}
                            onChange={value => mode.handleChange(Number(value))}>
                            <Radio value={2}>Groovy</Radio>
                            <Radio value={1}>ASM</Radio>
                            <Radio value={0}>Javassist</Radio>
                        </RadioGroup>
                        {groovy ? (
                            <p className="my-2 text-xs">
                                Use target, args, ctx and mdc. {inner
                                    ? 'target is the callee. Call proceed() to run the original with the current args (repeated calls repeat execution), or return a replacement to skip it. For void methods the returned value is ignored.'
                                    : 'Return the new value directly. The original body will not run.'}
                                {' '}Script errors propagate to the caller. Published Library modules can be called by name, e.g. demo.add(1, 2).
                            </p>
                        ) : (
                            <p className="my-2 text-xs">
                                {inner
                                    ? `Use $1, $2, ... for callee arguments; assign $_ for the result. ${mode.state.value === 0
                                        ? 'Call $proceed($$) to run the original with all current arguments.'
                                        : 'Call $proceed() or $proceed($$) to run the original with all current arguments.'}`
                                    : 'Use $1, $2, ... for the method arguments and return the new value. The original body will not run, so $_ and $proceed() are not available.'}
                            </p>
                        )}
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
