import { Checkbox } from "@sunwu51/camel-ui";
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
                Return skip() to suppress a hit. Published Library modules can be called by name, e.g. demo.add(1, 2).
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
        </div>
    )
}
