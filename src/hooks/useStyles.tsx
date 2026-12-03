import React from "react";

export interface UseStylesOptions {
    id: string;
    nonce: string;
    prefix: string;
    enabled: boolean;
    selector: string;
    target: HTMLElement | ShadowRoot | null;
}

export interface UseStylesResult {
    css: string;
    className: string;
    selector: string;
}

interface StyleRecord {
    count: number;
    element: HTMLStyleElement;
}

const registry = new Map<string, StyleRecord>();
const useIsomorphicInsertionEffect: typeof React.useLayoutEffect = typeof document === "undefined"
    ? React.useEffect
    : ((React as any).useInsertionEffect ?? React.useLayoutEffect);

function hashString(value: string) {
    let hash = 5381;
    for (let index = 0; index < value.length; index++) hash = ((hash << 5) + hash) ^ value.charCodeAt(index);
    return (hash >>> 0).toString(36);
}

function mountStyle(key: string, css: string, options: Partial<UseStylesOptions>) {
    const existing = registry.get(key);
    if (existing) {
        existing.count++;
        return;
    }
    const element = document.createElement("style");
    element.setAttribute("data-noseur-style", key);
    if (options.id) element.id = options.id;
    if (options.nonce) element.nonce = options.nonce;
    element.textContent = css;
    (options.target ?? document.head).appendChild(element);
    registry.set(key, { count: 1, element });
}

function unmountStyle(key: string) {
    const record = registry.get(key);
    if (!record) return;
    if (--record.count > 0) return;
    record.element.remove();
    registry.delete(key);
}

export function useStyles(styles: string | null | undefined, options: Partial<UseStylesOptions> = {}): UseStylesResult {
    const generatedId = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
    const className = options.selector ? "" : `${options.prefix ?? "noseur-s"}-${generatedId}`;
    const selector = options.selector ?? `.${className}`;
    const css = React.useMemo(() => (styles ?? "").replace(/&/g, selector).trim(), [styles, selector]);
    const enabled = options.enabled !== false && !!css;
    const key = `${hashString(css)}${options.target ? `-${generatedId}` : ""}`;

    useIsomorphicInsertionEffect(() => {
        if (!enabled || typeof document === "undefined") return;
        mountStyle(key, css, options);
        return () => unmountStyle(key);
    }, [enabled, key, css, options.target, options.nonce, options.id]);

    return { css, className, selector };
}
