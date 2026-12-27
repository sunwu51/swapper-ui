import KotlinPluginStatus from "../KotlinPluginStatus";
import { Button } from "@sunwu51/camel-ui";
import { TabPanelItem } from "@/tabs/Common";
import { KotlinLibraryPicker } from "../KotlinLibrary";
import { libraryPayload } from "../kotlinLibraries";
import { ScriptEnginePicker } from "./ScriptEnginePicker";
import { Editor } from "@monaco-editor/react";
import { useState } from "react";
import { genTraceId } from "../Common";
import { useWebSocketContext } from "../../layout";
import { ReadyState } from "@/layout";
import toast from "react-hot-toast";

const defaultJavaCode = `package w;
import w.Global;
import w.util.SpringUtils;
import org.springframework.context.ApplicationContext;
import java.util.*;

public class Exec{ 
  public void exec() {
    try {
      // use spring ctx if a spring boot project
      ApplicationContext ctx = 
        (ApplicationContext) SpringUtils.getSpringBootApplicationContext();

      Global.info(Arrays.toString(ctx.getBeanDefinitionNames()));
      
      Global.info("--------------");

      // use ognl
      Global.info(Global.ognl("@java.util.Arrays@toString(#root)", 
        ctx.getBeanDefinitionNames()));

    } catch (Exception e) {
      Global.error(e.toString(), e);
    }
  }
}`


export function ExecuteForm() {
    const [libraryNames, setLibraryNames] = useState([]);
    const [engine, setEngine] = useState("janino");
    const [drafts, setDrafts] = useState({
        janino: defaultJavaCode,
        kotlin: `fun exec(): Int {
    return listOf(1, 2, 3).sum()
}`
    });
    const code = drafts[engine];
    const setCode = value => setDrafts(previous => ({ ...previous, [engine]: value ?? "" }));
    const { sendMessage, readyState } = useWebSocketContext();

    const submit = ()=>{
        if (!code.trim()) return toast("Enter source code first");
        const data = {
            id: genTraceId(),
            timestamp: new Date().getTime(),
            type: "EXEC",
            engine,
            body: code,
            ...(engine === "kotlin" ? libraryPayload(libraryNames) : {}),
        }
        if (readyState == ReadyState.OPEN) {
            sendMessage(JSON.stringify(data))
        } else {
            toast('❗ http status invalid')
        }
    }

    return <TabPanelItem title="Execute" open={true}>
        <div className="my-4 mx-2">
            <ScriptEnginePicker exec value={engine} onChange={setEngine} />
            {engine === "kotlin" && <KotlinPluginStatus />}
            <p className="mt-2 text-xs">{engine === "kotlin"
                ? "Write a complete Kotlin file with a top-level fun exec(). Each run is independent. Return a value or use Global.info for logs. Requires the Kotlin plugin."
                : "Write the Java class w.Exec with public void exec(). Use Global.info for output."}</p>
            {engine === "kotlin" && <KotlinLibraryPicker value={libraryNames} onChange={setLibraryNames} />}
            <p className="text-xs">Exec uses the ClassLoader selected above.</p>
        </div>

        <div className="my-4 mx-2">
            <div className="my-2 text-[0.75rem]">
                <Editor height="500px" key={engine} language={engine === "kotlin" ? "kotlin" : "java"}
                    value={code}
                    onChange={setCode}
                    options={{wordWrap:true,fontSize: 12, automaticLayout: true }}
                    theme="vs-dark" />
            </div>
            <Button size="sm" onPress={submit} className="bg-[var(--w-yellow)] hover:bg-[var(--w-yellow-dark)] hover:text-white">Execute</Button>
        </div>
    </TabPanelItem>

}
