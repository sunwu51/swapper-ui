import { Checkbox, Input } from "@sunwu51/camel-ui";
import { Editor } from "@monaco-editor/react";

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
            <details className="mt-3 text-sm">
                <summary className="cursor-pointer">OGNL options</summary>
                <div className="mt-2 space-y-2">
                    <form.Field name="ognl">
                        {field => (
                            <Input size="sm" className="p-0" name={field.name}
                                onBlur={field.handleBlur} onChange={value => field.handleChange(value)}
                                label="OGNL expression (instead of Groovy)"
                                placeholder='@w.util.SpringUtils@getSpringBootApplicationContext().getBean("userController").getUserById(1)' />
                        )}
                    </form.Field>
                    <form.Field name="variables" validators={{
                        onChange: ({ value }) => validateVariables(value),
                    }}>
                        {field => (
                            <>
                                <Input size="sm" className="p-0" name={field.name}
                                    onBlur={field.handleBlur} onChange={value => field.handleChange(value)}
                                    label="Custom OGNL variables (JSON)"
                                    placeholder={outer ? '{"result":"#res"}' : '{"user":"#req[0]"}'} />
                                {field.state.meta.errors?.length > 0 && (
                                    <em role="alert" className="text-[var(--w-red)]">{field.state.meta.errors.join(', ')}</em>
                                )}
                            </>
                        )}
                    </form.Field>
                </div>
            </details>
        </div>
    )
}

function validateVariables(value) {
    if (!value || !value.trim()) {
        return undefined;
    }
    try {
        const parsed = JSON.parse(value);
        return parsed && !Array.isArray(parsed) && typeof parsed === 'object'
            ? undefined
            : 'variables should be a JSON object';
    } catch (e) {
        return 'Invalid JSON object';
    }
}
