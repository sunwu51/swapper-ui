import { Button, Input } from "@sunwu51/camel-ui";
import { TabPanelItem, genTraceId } from "@/tabs/Common";
import { useForm } from '@tanstack/react-form'
import { useWebSocketContext } from "@/layout";
import { ReadyState } from "@/layout";
import toast from "react-hot-toast";

export function MonitorForm() {
    const { sendMessage, readyState } = useWebSocketContext();
    const form = useForm({
        defaultValues: {
            signature: '',
            duration: 60
        },
        onSubmit: async ({ value }) => {
            const data = {
                id: genTraceId(),
                timestamp: new Date().getTime(),
                type: "MONITOR",
                ...value
            }
            if (readyState == ReadyState.OPEN) {
                sendMessage(JSON.stringify(data))
            } else {
                toast('❗ http status invalid')
            }
        },
    })
    return <TabPanelItem title="Monitor">
        <div className="my-4 mx-2">
            <p>monitor counts calls, exceptions and latency of a method for a fixed time from now, then logs one summary and uninstalls itself</p>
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
                        {(field) => (
                            <>
                                <Input size="sm" className="p-0"
                                    name={field.name}
                                    onBlur={field.handleBlur}
                                    onChange={(v) => field.handleChange(v)}
                                    label="Input the method signature"
                                    placeholder="package.name.ClassName#methodName"
                                ></Input>
                                {field.state.meta.errors ? (
                                    <em role="alert" className="text-[var(--w-red)]">{field.state.meta.errors.join(', ')}</em>
                                ) : null}
                            </>
                        )}
                    </form.Field>
                </div>
                <div className="my-2">
                    <form.Field name="duration" validators={{
                        onChange: ({ value }) => Number.isInteger(value) && value >= 1 && value <= 3600 ? undefined : 'Duration must be 1 to 3600 seconds',
                    }}>
                        {(field) => (
                            <>
                                <Input size="sm" className="p-0"
                                    name={field.name}
                                    onBlur={field.handleBlur}
                                    onChange={(v) => field.handleChange(Number(v))}
                                    label="Input the duration(s)"
                                    type="number"
                                    defaultValue="60"
                                ></Input>
                                {field.state.meta.errors ? (
                                    <em role="alert" className="text-[var(--w-red)]">{field.state.meta.errors.join(', ')}</em>
                                ) : null}
                            </>
                        )}</form.Field>
                </div>
                <Button size="sm" type="submit" isDisabled={!form.state.isValid}>monitor</Button>
            </form>
        </div>
    </TabPanelItem>
}
