import { Radio, RadioGroup } from "@sunwu51/camel-ui";

export function ScriptEnginePicker({ value, onChange, exec = false }) {
    return (
        <RadioGroup variant="segmented" size="sm" label="Engine"
            value={value} onChange={onChange}>
            {exec ? <Radio value="janino">Java</Radio> : <Radio value="groovy">Groovy</Radio>}
            <Radio value="kotlin">Kotlin</Radio>
        </RadioGroup>
    )
}
