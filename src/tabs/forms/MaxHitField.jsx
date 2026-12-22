import { Input } from "@sunwu51/camel-ui";

const MAX_INT = 2147483647;

function validateMaxHit({ value }) {
    if (value === '') return undefined;
    const hits = Number(value);
    return Number.isInteger(hits) && hits >= 1 && hits <= MAX_INT ? undefined : 'Invalid max hits';
}

// An empty value is omitted from the request, so the server default applies.
export function maxHitPayload(value) {
    return value === '' ? undefined : Number(value);
}

export function MaxHitField({ form }) {
    return <div className="my-2">
        <form.Field name="maxHit" validators={{ onChange: validateMaxHit }}>
            {(field) => (
                <>
                    <Input size="sm" className="p-0"
                        label="Max hits before auto uninstall"
                        type="number"
                        placeholder="empty: default (100, or -DmaxHit)"
                        name={field.name}
                        onBlur={field.handleBlur}
                        onChange={(v) => field.handleChange(v)}
                    ></Input>
                    {field.state.meta.errors ? (
                        <em role="alert" className="text-[var(--w-red)]">{field.state.meta.errors.join(', ')}</em>
                    ) : null}
                </>
            )}
        </form.Field>
    </div>
}
