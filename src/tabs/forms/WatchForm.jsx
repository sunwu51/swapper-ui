import { validateWatchScript, watchPayload } from "./watchScript";
import { WatchScriptEditor } from "./WatchScriptEditor";
import { Button,  Input, Radio, RadioGroup } from "@sunwu51/camel-ui";
import { TabPanelItem, genTraceId } from "@/tabs/Common";
import { useForm } from '@tanstack/react-form'
import { useWebSocketContext } from "@/layout";
import { ReadyState } from "@/layout";
import toast from "react-hot-toast";
import { MaxHitField, maxHitPayload } from "./MaxHitField";

export function WatchForm() {
    const { sendMessage, readyState } = useWebSocketContext();
    const form = useForm({
        defaultValues: {
            signature: '',
            minCost: 0,
            printFormat: 1,
            depthForJson: 3,
            engine: 'groovy',
            groovy: '',
            kotlin: '',
            libraryNames: [],
            scriptOnly: false,
            maxHit: '',
        },
        onSubmit: async ({ value }) => {
            // Do something with form data
            const scriptError = validateWatchScript(value);
            if (scriptError) return toast(scriptError);
            const data = {
                id: genTraceId(),
                timestamp: new Date().getTime(),
                type: "WATCH",
                ...watchPayload(value),
                maxHit: maxHitPayload(value.maxHit),
            }
            if (readyState == ReadyState.OPEN) {
                sendMessage(JSON.stringify(data))
            } else {
                toast('❗ http status invalid')
            }
        },
    })
    return <TabPanelItem title="Watch" open={true}>
        <form
            onSubmit={(e) => {
                e.preventDefault();
                e.stopPropagation();
                form.handleSubmit();
            }}
        >
            <div className="my-4 mx-2">
                <p>watch a specific method, will print the method params and return value</p>
            </div>
            <div className="my-4 mx-2">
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
                                ) : null}</>
                        )}
                    </form.Field>
                </div>
                <div className="my-2">
                    <form.Field name="minCost" validators={{
                        onChange: ({ value }) => isNaN(value) || value<0 ? 'Invalid minCost' : undefined,
                    }}>
                        {(field) => (
                            <>
                                <Input size="sm" className="p-0"
                                    label="Input the min cost(ms) filter"
                                    type="number"
                                    defaultValue="0"
                                    name={field.name}
                                    onBlur={field.handleBlur}
                                    onChange={(v) => field.handleChange(parseInt(v))}

                                ></Input>
{field.state.meta.errors ? (
                                    <em role="alert" className="text-[var(--w-red)]">{field.state.meta.errors.join(', ')}</em>
                                ) : null}
                            </>
                        )}
                    </form.Field>
                </div>
                <div className="my-2">
                    <form.Field name="printFormat">
                        {(field) => (
                            <RadioGroup variant="segmented" size="sm" name={field.name}
                                onBlur={field.handleBlur}
                                onChange={(v) => field.handleChange(parseInt(v))}
                                className="p-0"
                                label="PrintFormat"
                                defaultValue={1}>
                                <Radio value={1}>toString</Radio>
                                <Radio value={2}>toJson</Radio>
                                {/* <Radio value={3}>Pretty</Radio> */}
                            </RadioGroup>)}
                    </form.Field>
                </div>
                <div className="my-2">
                    <form.Field name="depthForJson" validators={{
                        onChange: ({ value }) => isNaN(value) || value <= 0 ? 'Invalid depthForJson' : undefined,
                    }}>
                        {(field) => (
                            <>
                                <Input size="sm" className="p-0"
                                    label="JSON depth"
                                    type="number"
                                    defaultValue="3"
                                    name={field.name}
                                    onBlur={field.handleBlur}
                                    onChange={(v) => field.handleChange(parseInt(v))}
                                ></Input>
                                {field.state.meta.errors ? (
                                    <em role="alert" className="text-[var(--w-red)]">{field.state.meta.errors.join(', ')}</em>
                                ) : null}
                            </>
                        )}
                    </form.Field>
                </div>
                <MaxHitField form={form} />
                <WatchScriptEditor form={form} />
                <Button size="sm" type="submit">watch</Button>
            </div>
        </form>
    </TabPanelItem>
}
