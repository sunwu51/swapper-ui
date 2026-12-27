import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Button, Details } from "@sunwu51/camel-ui";
import { ReadyState, useWebSocketContext } from "@/layout";
import { kotlinProgress } from "./kotlinProgress";

export default function KotlinPluginStatus() {
    const { sendMessage, readyState } = useWebSocketContext();
    const [info, setInfo] = useState(null);
    const [pending, setPending] = useState(false);
    const request = useRef(0);
    const connected = readyState === ReadyState.OPEN;
    const check = useCallback(async (action = "status") => {
        const id = ++request.current;
        setPending(true);
        const response = await sendMessage({ type: "KOTLIN_PLUGIN", action });
        if (request.current !== id) return;
        const result = response?.result?.structuredContent;
        setInfo(result?.data?.state ? result.data : {
            state: "unavailable", error: result?.message || "Cannot read Kotlin support status. Check the target agent version."
        });
        setPending(false);
    }, [sendMessage]);

    useEffect(() => {
        setInfo(null);
        if (connected) check();
        return () => { request.current++; };
    }, [check, connected]);

    const { active, label, total, percent } = kotlinProgress(info || {});
    useEffect(() => {
        if (!connected || !active || pending) return;
        const timer = setTimeout(() => check(), 500);
        return () => clearTimeout(timer);
    }, [check, connected, active, pending]);

    if (!connected) return <p className="text-xs">Connect to a target to check Kotlin support.</p>;
    if (!info) return <p className="text-xs">Checking Kotlin support…</p>;
    if (info.state === "ready") return <Badge variant="success">Kotlin {info.version} ready</Badge>;

    return <div className="my-2 space-y-2 rounded border border-current/20 p-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
            <strong>Kotlin {info.version}</strong>
            <span role="status" className="tabular-nums">{label}</span>
            {!active && info.canDownload && <Button size="sm" isDisabled={pending}
                onPress={() => check("install")}>
                {info.state === "local" ? "Install local jar" : info.state === "failed"
                    ? "Retry download" : "Download Kotlin support"} {total && `(${total})`}
            </Button>}
            {!active && <Button variant="neutral" size="sm" isDisabled={pending} onPress={() => check()}>Refresh</Button>}
        </div>
        {active && <progress className="w-full accent-[var(--w-blue-dark)]" aria-label="Kotlin installation"
            max={100} value={percent} />}
        {info.error && <p role="alert" className="break-words text-[var(--w-red-dark)]">{info.error}</p>}
        {info.canDownload && info.state !== "local" && !active &&
            <p>The target JVM downloads this release from GitHub and verifies it before installation.</p>}
        {info.instructions && <Details title="Manual or offline installation">
            <pre className="whitespace-pre-wrap break-all select-text">{info.instructions}</pre>
        </Details>}
    </div>;
}
