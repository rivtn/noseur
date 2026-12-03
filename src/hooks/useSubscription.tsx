import React from "react";
import { Subscriber, Subscription } from "../utils/Subscriber";

export interface UseSubscriptionOptions {

    skipRegister?: boolean;
    skipUnRegister?: boolean;
    reportAfterRegister?: any;
    reportAfterUnRegister?: any;
    reportBeforeUnRegister?: any;

}

const useIsomorphicLayoutEffect = typeof document === "undefined" ? React.useEffect : React.useLayoutEffect;

export function useSubscription(key: string, subscription?: Subscription, options?: UseSubscriptionOptions) {
    const subscriptionRef = React.useRef(subscription);
    const optionsRef = React.useRef(options);

    useIsomorphicLayoutEffect(() => {
        subscriptionRef.current = subscription;
        optionsRef.current = options;
    });

    const hasSubscription = !!subscription;

    React.useEffect(() => {
        const currentOptions = optionsRef.current;
        const listener: Subscription = (...data: any) => subscriptionRef.current?.(...data);
        const register = hasSubscription && !currentOptions?.skipRegister;

        if (register) Subscriber.subscribe(key, listener);
        if (currentOptions?.reportAfterRegister) Subscriber.report(key, currentOptions.reportAfterRegister);

        return () => {
            const latestOptions = optionsRef.current;
            if (latestOptions?.reportBeforeUnRegister) Subscriber.report(key, latestOptions.reportBeforeUnRegister);
            if (register && !latestOptions?.skipUnRegister) Subscriber.unSubscribe(key, listener);
            if (latestOptions?.reportAfterUnRegister) Subscriber.report(key, latestOptions.reportAfterUnRegister);
        };
    }, [key, hasSubscription]);

    return React.useCallback((...data: any) => {
        Subscriber.report(key, ...data);
    }, [key]);

}
