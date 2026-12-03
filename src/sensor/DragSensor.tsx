
import React from "react";
import { DOMHelper } from "../utils/DOMUtils";
import { BoolHelper } from "../utils/BoolHelper";
import { TypeChecker } from "../utils/TypeChecker";
import { ObjectHelper } from "../utils/ObjectHelper";
import { ComponentBaseProps } from "../core/ComponentBaseProps";
import { Bound, Ceiling, Direction } from "../constants/Direction";

export enum DragSensorEventType {
    END = "END",
    EXIT = "EXIT",
    DRAG = "DRAG",
    DROP = "DROP",
    START = "START",
    ENTER = "ENTER",
    DRAG_OVER = "DRAG_OVER",
}

export interface DragSensorEvent {
    x: number;
    y: number;
    key: string;
    top: number;
    left: number;
    scrollX: number;
    scrollY: number;
    clientX: number;
    clientY: number;
    clientTop: number;
    clientLeft: number;
    target: HTMLElement;
    event: React.DragEvent<any> | PointerEvent;
}

export type DragSensorEventHandler = (event?: DragSensorEvent) => void;
export type DragSensorEventChangeHandler = (type?: DragSensorEventType, event?: DragSensorEvent) => void;

export interface DragSensorManageRef {
    isDragging: () => boolean;
    cancel: () => void;
}

export interface DragSensorProps extends ComponentBaseProps<HTMLDivElement, DragSensorManageRef> {
    native: boolean;
    padding: number;
    ceiling: Ceiling;
    edgeOnly: boolean;
    showTrail: boolean;
    singleton: boolean;
    direction: Direction;
    dragThreshold: number;
    throttleToFrame: boolean;
    allowedOverflow: number;
    allowOnDragReset: boolean;
    boundToParent: boolean | Bound;

    onDragEvent: DragSensorEventHandler;
    onDragEventEnd: DragSensorEventHandler;
    onDragEventExit: DragSensorEventHandler;
    onDragEventDrop: DragSensorEventHandler;
    onDragEventEnter: DragSensorEventHandler;
    onDragEventStart: DragSensorEventHandler;
    onDragEventDragOver: DragSensorEventHandler;
    onDragEventChange: DragSensorEventChangeHandler;
}

interface DragSensorState {
}

interface DragSensorSession {
    key: string;
    frame: number;
    startX: number;
    startY: number;
    started: boolean;
    pointerId: number;
    element: HTMLElement;
    bodyUserSelect: string;
    latest: PointerEvent | null;
    parentRect: ReturnType<typeof DOMHelper.getElementRectWithOffset> | null;
}

interface DragSensorHandlers {
    ref: (element: any) => void;
    onDrop: (event: React.DragEvent<any>) => void;
    onDrag: (event: React.DragEvent<any>) => void;
    onDragEnd: (event: React.DragEvent<any>) => void;
    onDragOver: (event: React.DragEvent<any>) => void;
    onDragEnter: (event: React.DragEvent<any>) => void;
    onDragLeave: (event: React.DragEvent<any>) => void;
    onDragStart: (event: React.DragEvent<any>) => void;
    onPointerDown: (event: React.PointerEvent<any>) => void;
    preventNativeDrag: (event: React.DragEvent<any>) => void;
}

let transparentDragIcon: HTMLImageElement | null = null;

function getTransparentDragIcon() {
    if (!transparentDragIcon && typeof Image !== "undefined") {
        transparentDragIcon = new Image();
        transparentDragIcon.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
    }
    return transparentDragIcon;
}

class DragSensorComponent extends React.Component<DragSensorProps, DragSensorState> {

    public static defaultProps: Partial<DragSensorProps> = {
        dragThreshold: 2,
        throttleToFrame: true,
    };

    state: DragSensorState = {
    };

    dragElementRefs: Record<string, HTMLElement> = {};
    externalRefs: Record<string, any> = {};
    handlers: Record<string, DragSensorHandlers> = {};
    session: DragSensorSession | null = null;
    nativeFrame: number = 0;
    nativeLatest: { key: string; event: React.DragEvent<any>; } | null = null;
    suppressClickTimer: any = null;

    constructor(props: DragSensorProps) {
        super(props);

        this.onPointerUp = this.onPointerUp.bind(this);
        this.onPointerMove = this.onPointerMove.bind(this);
        this.onWindowScroll = this.onWindowScroll.bind(this);
        this.flushPointerFrame = this.flushPointerFrame.bind(this);
        this.flushNativeFrame = this.flushNativeFrame.bind(this);
        this.suppressClick = this.suppressClick.bind(this);
    }

    componentDidMount() {
        ObjectHelper.resolveManageRef(this, {
            isDragging: () => !!this.session?.started,
            cancel: () => this.endSession(null),
        });
    }

    componentWillUnmount() {
        this.endSession(null);
        if (this.nativeFrame) cancelAnimationFrame(this.nativeFrame);
        clearTimeout(this.suppressClickTimer);
        window.removeEventListener("click", this.suppressClick, true);
        ObjectHelper.resolveManageRef(this, null);
    }

    buildSensorEvent(key: string, element: HTMLElement, event: { clientX: number; clientY: number; }, parentRect?: DragSensorSession["parentRect"]): DragSensorEvent {
        const positions = DOMHelper.elementRelativeAndAbsolutePositions(element, event, this.props.boundToParent, this.props.allowedOverflow, this.props.direction, this.props.ceiling, parentRect ?? undefined);
        return { ...positions, event: event as any, key, target: element };
    }

    emit(type: DragSensorEventType, evt: DragSensorEvent) {
        this.props.onDragEventChange?.(type, evt);
        switch (type) {
            case DragSensorEventType.START: this.props.onDragEventStart?.(evt); break;
            case DragSensorEventType.DRAG: this.props.onDragEvent?.(evt); break;
            case DragSensorEventType.END: this.props.onDragEventEnd?.(evt); break;
            case DragSensorEventType.DROP: this.props.onDragEventDrop?.(evt); break;
            case DragSensorEventType.EXIT: this.props.onDragEventExit?.(evt); break;
            case DragSensorEventType.ENTER: this.props.onDragEventEnter?.(evt); break;
            case DragSensorEventType.DRAG_OVER: this.props.onDragEventDragOver?.(evt); break;
        }
    }

    parentRectOf(element: HTMLElement) {
        const parent = DOMHelper.elementParent(element) as Element | null;
        return parent && (parent as any).getBoundingClientRect ? DOMHelper.getElementRectWithOffset(parent) : null;
    }

    onPointerDown(key: string, event: React.PointerEvent<any>) {
        if (this.props.native || this.props.disabled || this.session) return;
        if (event.pointerType === "mouse" && event.button !== 0) return;
        const element = this.dragElementRefs[key];
        if (!element) return;
        this.session = {
            key,
            element,
            frame: 0,
            latest: null,
            started: false,
            parentRect: null,
            bodyUserSelect: "",
            startX: event.clientX,
            startY: event.clientY,
            pointerId: event.pointerId,
        };
        try { element.setPointerCapture(event.pointerId); } catch { }
        window.addEventListener("pointermove", this.onPointerMove, { passive: true });
        window.addEventListener("pointerup", this.onPointerUp);
        window.addEventListener("pointercancel", this.onPointerUp);
    }

    onPointerMove(event: PointerEvent) {
        const session = this.session;
        if (!session || event.pointerId !== session.pointerId) return;
        if (!session.started) {
            const distance = Math.abs(event.clientX - session.startX) + Math.abs(event.clientY - session.startY);
            if (distance < (this.props.dragThreshold ?? 0)) return;
            session.started = true;
            session.parentRect = this.parentRectOf(session.element);
            session.bodyUserSelect = document.body.style.userSelect;
            document.body.style.userSelect = "none";
            window.addEventListener("scroll", this.onWindowScroll, { passive: true, capture: true });
            this.emit(DragSensorEventType.START, this.buildSensorEvent(session.key, session.element, event, session.parentRect));
        }
        session.latest = event;
        if (!this.props.throttleToFrame) {
            this.flushPointerFrame();
            return;
        }
        if (!session.frame) session.frame = requestAnimationFrame(this.flushPointerFrame);
    }

    flushPointerFrame() {
        const session = this.session;
        if (!session) return;
        session.frame = 0;
        const latest = session.latest;
        if (!latest) return;
        session.latest = null;
        this.emit(DragSensorEventType.DRAG, this.buildSensorEvent(session.key, session.element, latest, session.parentRect));
    }

    onWindowScroll() {
        if (this.session) this.session.parentRect = this.parentRectOf(this.session.element);
    }

    onPointerUp(event: PointerEvent) {
        if (!this.session || event.pointerId !== this.session.pointerId) return;
        this.endSession(event);
    }

    endSession(event: PointerEvent | null) {
        const session = this.session;
        if (!session) return;
        window.removeEventListener("pointermove", this.onPointerMove);
        window.removeEventListener("pointerup", this.onPointerUp);
        window.removeEventListener("pointercancel", this.onPointerUp);
        window.removeEventListener("scroll", this.onWindowScroll, true);
        if (session.frame) cancelAnimationFrame(session.frame);
        if (session.started && session.latest) {
            session.frame = 0;
            this.flushPointerFrame();
        }
        try { session.element.releasePointerCapture(session.pointerId); } catch { }
        this.session = null;
        if (!session.started) return;
        document.body.style.userSelect = session.bodyUserSelect;
        if (!event) return;
        window.addEventListener("click", this.suppressClick, true);
        clearTimeout(this.suppressClickTimer);
        this.suppressClickTimer = setTimeout(() => window.removeEventListener("click", this.suppressClick, true), 0);
        this.emit(DragSensorEventType.END, this.buildSensorEvent(session.key, session.element, event, session.parentRect));
    }

    suppressClick(event: MouseEvent) {
        event.stopPropagation();
        event.preventDefault();
        window.removeEventListener("click", this.suppressClick, true);
    }

    nativeEvent(type: DragSensorEventType, key: string, event: React.DragEvent<any>) {
        const element = this.dragElementRefs[key];
        if (!element) return;
        this.emit(type, this.buildSensorEvent(key, element, event, this.session?.parentRect));
    }

    flushNativeFrame() {
        this.nativeFrame = 0;
        const latest = this.nativeLatest;
        this.nativeLatest = null;
        if (latest) this.nativeEvent(DragSensorEventType.DRAG, latest.key, latest.event);
    }

    getHandlers(key: string): DragSensorHandlers {
        const existing = this.handlers[key];
        if (existing) return existing;
        const handlers: DragSensorHandlers = {
            ref: (element: any) => {
                ObjectHelper.resolveRef(this.externalRefs[key], element, true);
                if (!element) {
                    delete this.dragElementRefs[key];
                    return;
                }
                this.dragElementRefs[key] = element;
            },
            onPointerDown: (event) => this.onPointerDown(key, event),
            preventNativeDrag: (event) => event.preventDefault(),
            onDragStart: (event) => {
                this.props.onDragStart?.(event);
                const element = this.dragElementRefs[key];
                if (!element) return;
                const icon = getTransparentDragIcon();
                if (!this.props.showTrail && icon) event.dataTransfer.setDragImage(icon, 0, 0);
                this.session = null;
                this.nativeEvent(DragSensorEventType.START, key, event);
            },
            onDrag: (event) => {
                if (!this.props.allowOnDragReset && event.clientX === 0 && event.clientY === 0) return;
                this.props.onDrag?.(event);
                if (!this.props.throttleToFrame) {
                    this.nativeEvent(DragSensorEventType.DRAG, key, event);
                    return;
                }
                event.persist?.();
                this.nativeLatest = { key, event };
                if (!this.nativeFrame) this.nativeFrame = requestAnimationFrame(this.flushNativeFrame);
            },
            onDragEnd: (event) => {
                this.props.onDragEnd?.(event);
                if (this.nativeFrame) cancelAnimationFrame(this.nativeFrame);
                this.flushNativeFrame();
                this.nativeEvent(DragSensorEventType.END, key, event);
            },
            onDragEnter: (event) => {
                this.props.onDragEnter?.(event);
                this.nativeEvent(DragSensorEventType.ENTER, key, event);
            },
            onDragLeave: (event) => {
                this.props.onDragLeave?.(event);
                this.nativeEvent(DragSensorEventType.EXIT, key, event);
            },
            onDragOver: (event) => {
                this.props.onDragOver?.(event);
                if (!!this.props.onDrop || !!this.props.onDragEventDrop) event.preventDefault();
                if (!!this.props.onDragEventDragOver || !!this.props.onDragEventChange) this.nativeEvent(DragSensorEventType.DRAG_OVER, key, event);
            },
            onDrop: (event) => {
                this.props.onDrop?.(event);
                this.nativeEvent(DragSensorEventType.DROP, key, event);
            },
        };
        this.handlers[key] = handlers;
        return handlers;
    }

    buildEventProps(key: string, existingRef: any, childProps: any = {}) {
        this.externalRefs[key] = existingRef;
        const handlers = this.getHandlers(key);
        const enabled = !this.props.disabled && !!(this.props.draggable ?? childProps.draggable);
        const dropProps = {
            onDrop: handlers.onDrop,
            onDragOver: handlers.onDragOver,
            onDragEnter: handlers.onDragEnter,
            onDragLeave: handlers.onDragLeave,
        };
        if (this.props.native) {
            return {
                ...dropProps,
                ref: handlers.ref,
                onDrag: handlers.onDrag,
                draggable: enabled,
                onDragEnd: handlers.onDragEnd,
                onDragStart: handlers.onDragStart,
            };
        }
        return {
            ...dropProps,
            ref: handlers.ref,
            draggable: false,
            onDragStart: handlers.preventNativeDrag,
            onPointerDown: enabled ? (event: React.PointerEvent<any>) => {
                childProps.onPointerDown?.(event);
                if (!event.defaultPrevented) handlers.onPointerDown(event);
            } : childProps.onPointerDown,
            style: enabled ? { ...(childProps.style ?? {}), touchAction: "none" } : childProps.style,
        };
    }

    render() {
        if (this.props.singleton) {
            if (!this.props.children) return null;
            const children: React.ReactNode[] = TypeChecker.isArray(this.props.children) ? (this.props.children as any) : [this.props.children];

            return (<>{children.map((child: React.ReactNode | undefined, index: number) => {
                if (child === null || child === undefined || child === false) return undefined;
                const element = (BoolHelper.equalsAny(typeof child, ["string", "number", "boolean"]) ? <span>{child}</span> : child) as React.ReactElement<any>;
                const key = String(TypeChecker.isObject(child) && (child as any).key !== null && (child as any).key !== undefined ? (child as any).key : `__drag_sensor_${index}`);
                const ref = (element as any).props?.ref ?? (element as any).ref;
                return React.cloneElement(element, { key, ...this.buildEventProps(key, ref, element.props ?? {}) });
            })}</>);
        }

        const key = (this.props.key ?? "__primary__") as string;
        const style: React.CSSProperties = {
            width: "fit-content",
            ...(this.props.style ?? {}),
        };
        const eventProps = this.buildEventProps(key, this.props.forwardRef, { style, draggable: this.props.draggable });

        return (<div id={this.props.id} key={this.props.key} className={this.props.className} {...eventProps} style={(eventProps as any).style ?? style}>
            {this.props.children}
        </div>);
    };

}

export const DragSensor = ({ ref, ...props }: Partial<DragSensorProps>) => (
    <DragSensorComponent {...props} forwardRef={ref} />
);
