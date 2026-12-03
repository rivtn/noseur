
import React from "react";
import { NoseurObject } from "../constants/Types";
import * as ReactRouterDom from "react-router-dom";
import { DOMHelper, URLSearchParamsValue } from "../utils/DOMUtils";

type ActionMapper<T> = {
    [K in keyof T & string]: T[K];
} & {
    [K in keyof T & string as `set${Capitalize<K>}`]: (val: T[K] | undefined, cb?: Function) => void;
} & {
    [K in keyof T & string as `clear${Capitalize<K>}`]: (cb?: Function) => void;
};

export interface UseSearchParamsOptions<T> {

    params?: T;
    defaultInit?: string;

}

export function useSearchParams<T extends Record<string, URLSearchParamsValue>>(options?: UseSearchParamsOptions<T>) {

    const actionMapper = {} as any;
    const pendingCallbacks = React.useRef<{ values: NoseurObject<URLSearchParamsValue>; cb: Function; }[]>([]);
    const [searchParams, setSearchParams] = ReactRouterDom.useSearchParams(options?.defaultInit);

    React.useEffect(() => {
        if (!pendingCallbacks.current.length) return;
        const ready = pendingCallbacks.current.filter((pending) => DOMHelper.searchParamsMatch(searchParams, pending.values));
        if (!ready.length) return;
        pendingCallbacks.current = pendingCallbacks.current.filter((pending) => !ready.includes(pending));
        ready.forEach((pending) => pending.cb());
    }, [searchParams]);

    if (options?.params) {
        Object.keys(options?.params).forEach((key) => {
            actionMapper[key] = searchParams.get(key) ?? options?.params?.[key];

            const setterName = `set${key.charAt(0).toUpperCase()}${key.slice(1)}`;
            const clearerName = `clear${key.charAt(0).toUpperCase()}${key.slice(1)}`;
            actionMapper[setterName] = ((newVal: T[typeof key] | undefined, cb?: Function) => {
                actionMapper[key] = newVal;
                updateSearchParam(key, newVal, cb);
            }).bind(searchParams);
            actionMapper[clearerName] = ((cb?: Function) => {
                delete actionMapper[key];
                deleteSearchParam(key, cb);
            }).bind(searchParams);
        });
    };

    return {
        actionMapper,
        searchParams,
        setSearchParams,
        deleteSearchParam,
        updateSearchParam,
        updateSearchParams,
        ...actionMapper as ActionMapper<T>,
    };

    function deleteSearchParam(key: string, cb?: Function) {
        updateSearchParams({ [key]: undefined }, cb);
    }

    function updateSearchParam(key: string, value: URLSearchParamsValue, cb?: Function) {
        updateSearchParams({ [key]: value }, cb);
    }

    function updateSearchParams(values: NoseurObject<URLSearchParamsValue>, cb?: Function) {
        const alreadyApplied = DOMHelper.searchParamsMatch(searchParams, values);
        DOMHelper.updateSearchParams(setSearchParams, values);
        if (!cb) return;
        if (alreadyApplied) {
            cb();
            return;
        }
        pendingCallbacks.current.push({ values, cb });
    }

}
