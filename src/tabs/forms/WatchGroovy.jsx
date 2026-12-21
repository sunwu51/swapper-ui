export function WatchGroovy({ form, outer = false }) {
    return (
        <details className="my-2">
            <summary className="cursor-pointer text-sm">Groovy (instead of OGNL)</summary>
            <p className="my-1 text-xs">
                Runs on the application thread. Use target, args, result, error, cost (ms){outer && ', line'}.
                Return skip() to suppress a hit.
            </p>
            <form.Field name="groovy">
                {field => (
                    <textarea aria-label="Groovy script" rows={4}
                        className="w-full rounded border bg-transparent p-2 font-mono text-sm"
                        placeholder="return [value: result, costMs: cost]"
                        value={field.state.value} onBlur={field.handleBlur}
                        onChange={event => field.handleChange(event.target.value)} />
                )}
            </form.Field>
            <form.Field name="scriptOnly">
                {field => (
                    <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={field.state.value}
                            onChange={event => field.handleChange(event.target.checked)} />
                        Only show script output
                    </label>
                )}
            </form.Field>
        </details>
    )
}
