import { Button, Input } from "@sunwu51/camel-ui";
import { Editor } from "@monaco-editor/react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import { useWebSocketContext } from "@/layout";
import { genTraceId } from "@/tabs/Common";

/** Decompiles a class asked for in a dialog and keeps the result for an InspectPanel. */
export function useClassInspector(onLoaded) {
    const { sendMessage } = useWebSocketContext();
    const [dialogOpen, setDialogOpen] = useState(false);
    const [className, setClassName] = useState('');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [open, setOpen] = useState(false);

    const inspect = async () => {
        const target = className.trim();
        if (!target) {
            toast('enter a class name first');
            return;
        }
        setLoading(true);
        try {
            const json = await sendMessage({
                id: genTraceId(),
                timestamp: new Date().getTime(),
                type: 'DECOMPILE',
                className: target,
            });
            const data = json?.result?.structuredContent?.data?.data;
            if (data?.source) {
                setResult(data);
                onLoaded?.();
                setDialogOpen(false);
                setOpen(true);
            } else {
                toast('decompile did not return source');
            }
        } finally {
            setLoading(false);
        }
    };

    return {
        result,
        open,
        close: () => setOpen(false),
        // Keeps the last class name unless the form already names another one.
        start: (suggested) => {
            if (suggested) setClassName(suggested);
            setDialogOpen(true);
        },
        dialog: { open: dialogOpen, close: () => setDialogOpen(false), className, setClassName, loading, inspect },
    };
}

export function InspectClassDialog({ title, dialog }) {
    if (!dialog.open) return null;
    return createPortal(<div className="fixed inset-0 z-[11000] flex items-center justify-center bg-black/45 p-4"
        role="dialog" aria-modal="true" aria-labelledby="inspect-class-title">
        <div className="w-full max-w-lg rounded border border-gray-300 bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between gap-4">
                <h2 id="inspect-class-title" className="text-lg font-semibold">{title}</h2>
                <button type="button" className="text-2xl leading-none text-gray-500 hover:text-black"
                    aria-label="Close" onClick={dialog.close}>&times;</button>
            </div>
            <Input size="sm" className="p-0" label="Class name" value={dialog.className}
                onChange={dialog.setClassName}
                placeholder="package.name.ClassName"
                onKeyDown={(event) => {
                    if (event.key === 'Enter') dialog.inspect();
                }} />
            <div className="mt-5 flex justify-end gap-2">
                <Button size="sm" type="button" onPress={dialog.close}>Cancel</Button>
                <Button size="sm" type="button" isDisabled={dialog.loading} onPress={dialog.inspect}>
                    {dialog.loading ? 'Inspecting...' : 'Inspect'}
                </Button>
            </div>
        </div>
    </div>, document.body);
}

/** Resizable panel: decompiled source on the left, selectable entries (children) on the right. */
export function InspectPanel({ title, hint, result, onClose, onMount, editorOptions, children }) {
    const [width, setWidth] = useState(null);
    const [resizing, setResizing] = useState(false);
    useEffect(() => {
        if (!resizing) return undefined;
        const previousCursor = document.body.style.cursor;
        const previousUserSelect = document.body.style.userSelect;
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
        const resize = (event) => {
            const viewportPadding = 16;
            const maximumWidth = window.innerWidth - (viewportPadding * 2);
            const minimumWidth = Math.min(720, maximumWidth);
            setWidth(Math.max(minimumWidth, Math.min(maximumWidth, window.innerWidth - viewportPadding - event.clientX)));
        };
        const stopResizing = () => setResizing(false);
        window.addEventListener('pointermove', resize);
        window.addEventListener('pointerup', stopResizing, { once: true });
        window.addEventListener('pointercancel', stopResizing, { once: true });
        return () => {
            window.removeEventListener('pointermove', resize);
            window.removeEventListener('pointerup', stopResizing);
            window.removeEventListener('pointercancel', stopResizing);
            document.body.style.cursor = previousCursor;
            document.body.style.userSelect = previousUserSelect;
        };
    }, [resizing]);

    return createPortal(<div className="fixed bottom-4 right-4 top-4 z-[10000] min-w-[min(720px,calc(100vw-2rem))] max-w-[calc(100vw-2rem)] overflow-hidden border border-gray-400 bg-white shadow-2xl"
        style={{ width: width ? `${width}px` : 'min(68.4vw, 1152px)' }}
        role="dialog" aria-modal="false" aria-labelledby="inspect-panel-title">
        <div className="absolute bottom-0 left-0 top-0 z-10 w-2 -translate-x-1/2 cursor-col-resize touch-none"
            role="separator" aria-label="Resize inspect panel" aria-orientation="vertical"
            title="Drag to resize" onPointerDown={(event) => {
                event.preventDefault();
                setResizing(true);
            }} />
        <div className="flex h-14 items-center justify-between gap-4 border-b border-gray-300 bg-white px-4">
            <div className="min-w-0">
                <h2 id="inspect-panel-title" className="font-semibold">{title}</h2>
                <div className="truncate text-xs text-gray-500">{result.className}{hint && ` · ${hint}`}</div>
            </div>
            <div className="flex shrink-0 gap-2">
                <Button size="sm" type="button" onPress={onClose}>Close</Button>
            </div>
        </div>
        <div className="grid h-[calc(100%-3.5rem)] grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
            <Editor value={result.source} language="java" theme="vs-dark"
                options={{ readOnly: true, minimap: { enabled: false }, lineNumbersMinChars: 3, ...editorOptions }}
                onMount={onMount} />
            <div className="overflow-auto border-l border-[var(--w-black)] bg-white">
                {children}
            </div>
        </div>
    </div>, document.body);
}
