/**
 * Every module has a local copy in this browser, so code survives a restart of the target JVM
 * (the registry itself is in memory). A copy is {id, namespace, source, base}, where base is the
 * registered source it was last in sync with, or null if it was never registered.
 */
const STORAGE_KEY = "swapper-library-modules";

export const EXAMPLES = {
    demo: "def add(a, b) { a + b }\n\ndef threadName() { Thread.currentThread().name }\n",
    otel: "import io.opentelemetry.api.trace.Span\n\ndef traceId() {\n    def context = Span.current().spanContext\n    return context.valid ? context.traceId : null\n}\n\ndef current() { Span.current() }\n",
    http: "import org.springframework.web.context.request.RequestContextHolder\nimport org.springframework.web.context.request.ServletRequestAttributes\n\ndef request() {\n    def attributes = RequestContextHolder.getRequestAttributes()\n    if (!(attributes instanceof ServletRequestAttributes)) return null\n    def req = attributes.request\n    return [method: req.method, uri: req.requestURI]\n}\n",
};

export function readCopies() {
    try {
        const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
        if (!Array.isArray(saved)) return [];
        return saved.filter(it => typeof it?.id === "string" && typeof it.namespace === "string" && typeof it.source === "string");
    } catch {
        return [];
    }
}

export function saveCopies(copies) {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(copies)); } catch { /* private window or quota */ }
}

export function createCopy(namespace, source, base = null) {
    return { id: "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), namespace, source, base };
}

export function uniqueName(name, copies) {
    let candidate = name;
    for (let i = 2; copies.some(it => it.namespace === candidate); i++) candidate = name + "_" + i;
    return candidate;
}

/** The copy that stands for a registered module; other copies with that name are conflicts. */
export function ownerOf(namespace, copies) {
    const sameName = copies.filter(it => it.namespace === namespace);
    return sameName.find(it => it.base != null) ?? sameName[0];
}

/** Adds registered modules missing locally and refreshes copies that have no local edits. */
export function syncCopies(copies, modules) {
    let next = copies;
    for (const module of modules) {
        const copy = ownerOf(module.namespace, next);
        if (!copy) {
            next = [...next, createCopy(module.namespace, module.source, module.source)];
        } else if (copy.source === copy.base && copy.base !== module.source) {
            next = next.map(it => it === copy ? { ...it, source: module.source, base: module.source } : it);
        }
    }
    return next;
}

/** modules is null while the target cannot be queried. */
export function describeStatus(copy, copies, modules) {
    if (modules == null) return { label: "Not connected", variant: "neutral" };
    const module = ownerOf(copy.namespace, copies) === copy
        ? modules.find(it => it.namespace === copy.namespace) : undefined;
    if (!module) return { label: "Not registered", variant: "neutral" };
    const modified = copy.source !== module.source;
    const version = "v" + module.version;
    if (!module.available) return { module, modified, label: version + " unavailable", variant: "danger" };
    if (modified) return { module, modified, label: version + ", unpublished edits", variant: "warning" };
    return { module, modified, label: version + " registered", variant: "success" };
}

const NOT_FUNCTIONS = new Set(["if", "while", "for", "switch", "catch", "synchronized"]);
// Only public instance methods are callable.
const NOT_CALLABLE = new Set(["private", "protected", "static"]);
const NOT_DECLARATIONS = new Set(["return", "new", "else", "throw", "assert", "case"]);

/** Good enough to offer names for a draft; the target validates the name when it runs. */
export function findFunctions(source) {
    const names = new Set();
    const declaration = /(?:^|;)[ \t]*((?:[A-Za-z_][\w.]*(?:<[^>\n(]*>)?(?:\[\])*\s+)+)([A-Za-z_]\w*)\s*\([^)]*\)\s*(?:throws\s[^{;]*)?\{/gm;
    for (const [, prefix, name] of source.matchAll(declaration)) {
        const words = prefix.trim().split(/\s+/);
        if (!NOT_FUNCTIONS.has(name) && !NOT_DECLARATIONS.has(words[0]) && !words.some(it => NOT_CALLABLE.has(it))) names.add(name);
    }
    return [...names];
}
