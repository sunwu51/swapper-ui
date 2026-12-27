import { Button, Input } from "@sunwu51/camel-ui";
import { TabPanelItem, genTraceId } from "@/tabs/Common";
import { useForm } from '@tanstack/react-form'
import { useWebSocketContext } from "@/layout";
import { ReadyState } from "@/layout";
import { ChangeEditor } from "./ChangeEditor";
import toast from "react-hot-toast";

const defaultChangeBodyCode = `{
    return java.util.UUID.randomUUID().toString();
}`

export function ChangeBodyForm() {
    const { sendMessage, readyState } = useWebSocketContext();
    const form = useForm({
        defaultValues: {
            engine: "groovy",
            javaBody: defaultChangeBodyCode,
            groovyBody: 'return UUID.randomUUID().toString()',
            signature: '',
            paramTypes: '',
        },
        onSubmit: async ({ value }) => {
            const data = {
                id: genTraceId(),
                timestamp: new Date().getTime(),
                type: "CHANGE_BODY",
                className: value.signature.split("#")[0],
                method: value.signature.split("#")[1],
                body: value.engine === "groovy" ? value.groovyBody : value.javaBody,
                engine: value.engine,
                paramTypes: value.paramTypes.split(",").map(it => it.trim())
                    .filter(it => it.length !== 0)
            }
            if (readyState == ReadyState.OPEN) {
                sendMessage(JSON.stringify(data))
            } else {
                toast('❗ http status invalid')
            }
        },
    })
    return <TabPanelItem title="ChangeBody" open={true}>
        <div className="my-4 mx-2">
            <p>Replace the entire method body.</p>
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
                    <form.Field name="paramTypes">
                        {(field) => (
                            <>
                                <Input size="sm" className="p-0"
                                    name={field.name}
                                    onBlur={field.handleBlur}
                                    onChange={(v) => field.handleChange(v)}
                                    label="Param types split by comma"
                                    placeholder="e.g java.lang.String,java.util.List,int,..."
                                ></Input>
                                {field.state.meta.errors ? (
                                    <em role="alert" className="text-[var(--w-red)]">{field.state.meta.errors.join(', ')}</em>
                                ) : null}
                            </>
                        )}
                    </form.Field>

                </div>

                <ChangeEditor form={form} />

                <Button size="sm" type="submit">ChangeBody</Button>
            </form>
        </div>

    </TabPanelItem>
}
