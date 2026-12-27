import { Button, Checkbox, Input } from "@sunwu51/camel-ui";
import { TabPanelItem, genTraceId } from "@/tabs/Common";
import { useForm } from '@tanstack/react-form'
import { useWebSocketContext } from "@/layout";
import { ReadyState } from "@/layout";
import { ChangeEditor } from "./ChangeEditor";
import toast from "react-hot-toast";

const defaultChangeResultCode = `{
    // args: $1 $2 $3, returnVal: $_ 
    // $_ = java.util.UUID.randomUUID().toString();
}`

export function ChangeResultForm() {
    const { sendMessage, readyState } = useWebSocketContext();
    const form = useForm({
        defaultValues: {
            engine: "groovy",
            javaBody: defaultChangeResultCode,
            groovyBody: 'return proceed()',
            signature: '',
            innerSignature: '',
            paramTypes: '',
            includeNested: true,
        },
        onSubmit: async ({ value }) => {
            const data = {
                id: genTraceId(),
                timestamp: new Date().getTime(),
                type: "CHANGE_RESULT",
                className: value.signature.split("#")[0],
                method: value.signature.split("#")[1],
                paramTypes: value.paramTypes.split(",").map(it => it.trim())
                    .filter(it => it.length !== 0),
                innerClassName: value.innerSignature.split("#")[0],
                innerMethod: value.innerSignature.split("#")[1],
                engine: value.engine,
                includeNested: value.includeNested,
                body: value.engine === "groovy" ? value.groovyBody : value.javaBody,

            }
            if (readyState == ReadyState.OPEN) {
                sendMessage(JSON.stringify(data))
            } else {
                toast('❗ http status invalid')
            }
        },
    })
    return <TabPanelItem title="OuterChange">
        <div className="my-4 mx-2">
            <p>Replace matching calls inside the outer method.</p>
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
                                    label="Input the outer method signature"
                                    placeholder="package.name.ClassName#methodName"
                                ></Input>
                                {field.state.meta.errors ? (
                                    <em role="alert" className="text-[var(--w-red)]">{field.state.meta.errors.join(', ')}</em>
                                ) : null}
                            </>
                        )}</form.Field>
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
                            </>)}</form.Field>
                </div>
                <div className="my-2">
                    <form.Field name="innerSignature" validators={{
                        onChange: ({ value }) => value.split('#').length != 2 || value.split('#').filter(it => it.length > 0).length != 2 ? 'Invalid signature' : undefined,
                    }}>
                        {(field) => (
                            <>
                                <Input size="sm" className="p-0"
                                    name={field.name}
                                    onBlur={field.handleBlur}
                                    onChange={(v) => field.handleChange(v)}
                                    label="Input the inner method signature"
                                    placeholder="package.name.ClassName#methodName"
                                ></Input>
                                {field.state.meta.errors ? (
                                    <em role="alert" className="text-[var(--w-red)]">{field.state.meta.errors.join(', ')}</em>
                                ) : null}
                            </>)}</form.Field>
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
                <ChangeEditor form={form} inner />

                <Button size="sm" type="submit">ChangeResult</Button>
            </form>
        </div>
    </TabPanelItem>
}
