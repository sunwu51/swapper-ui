import KotlinPluginStatus from "../KotlinPluginStatus";
import { Checkbox } from "@sunwu51/camel-ui";
import { Editor } from "@monaco-editor/react";
import { KotlinLibraryPicker } from "../KotlinLibrary";
import { ScriptEnginePicker } from "./ScriptEnginePicker";

export function WatchScriptEditor({ form, outer = false, line = false }) {
    return (
        <form.Field name="engine">
            {engine => {
                const language = engine.state.value;
                const kotlin = language === 'kotlin';
                return (
                    <div className="my-3">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <ScriptEnginePicker value={language} onChange={engine.handleChange} />
                            {!line && <form.Field name="scriptOnly">
                                {field => (
                                    <Checkbox name={field.name} isSelected={field.state.value}
                                        onBlur={field.handleBlur} onChange={field.handleChange}>
                                        Only show script output
                                    </Checkbox>
                                )}
                            </form.Field>}
                        </div>
                        {kotlin && <KotlinPluginStatus />}
                        <p className="mb-2 text-xs">
                            {line && 'A script replaces the variable dump. '}
                            Runs on the application thread. Use {line
                                ? 'locals, target, line, ctx and mdc'
                                : 'target, args, result, error, cost (ms), ctx and mdc'}{outer && ', plus line and locals with LVT enabled'}.
                            {' '}Return skip() to suppress output without using a hit. {kotlin
                                ? 'Requires the Kotlin plugin. With Spring, use ctx?.getBean("myBean"). Otherwise ctx is Any?. Use safe casts such as ' + (line ? 'locals["name"] as? String.' : 'args.firstOrNull() as? String.')
                                : 'Published Library modules are available by name, e.g. demo.add(1, 2).'}
                        </p>
                        {kotlin && <form.Field name="libraryNames">
                            {field => <KotlinLibraryPicker value={field.state.value} onChange={field.handleChange} />}
                        </form.Field>}
                        <form.Field key={language} name={language}>
                            {field => (
                                <Editor height="180px" language={kotlin ? 'kotlin' : 'java'} theme="vs-dark"
                                    value={field.state.value}
                                    onChange={value => field.handleChange(value ?? '')}
                                    options={{
                                        ariaLabel: kotlin ? 'Kotlin script' : 'Groovy script',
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
            }}
        </form.Field>
    )
}
