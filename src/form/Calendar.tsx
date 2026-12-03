
import React from "react";
import { Classname } from "../utils/Classname";
import { ObjectHelper } from "../utils/ObjectHelper";
import { NoseurElement } from "../constants/Types";
import { ComponentBaseProps, ComponentElementBasicAttributes } from "../core/ComponentBaseProps";

export enum CalenderMode {
    DAY,
    WEEK,
    YEAR,
    MONTH,
    XDAYS,
    SCHEDULE,
}

export { CalenderMode as CalendarMode };

export type CalendarItemView = "timed" | "bar" | "month" | "schedule";

export interface CalendarItem<T = any> {
    id?: string | number;
    title: React.ReactNode;
    start: Date;
    end?: Date;
    allDay?: boolean;
    color?: string;
    data?: T;
    className?: string;
    style?: React.CSSProperties;
    draggable?: boolean;
    resizable?: boolean;
    template?: CalendarItemTemplate<T>;
}

export interface CalendarItemTemplateOptions<T = any> {
    end: Date;
    start: Date;
    allDay: boolean;
    dragging: boolean;
    draggable: boolean;
    mode: CalenderMode;
    className: string;
    resizeHandle: NoseurElement;
    timeLabel: string;
    item: CalendarItem<T>;
    view: CalendarItemView;
    content: NoseurElement;
    continuesAfter: boolean;
    continuesBefore: boolean;
    style: React.CSSProperties;
    onClick: (event: React.MouseEvent<HTMLElement>) => void;
    onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => void;
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => void;
}

export type CalendarItemTemplateFunction<T = any> = (item: CalendarItem<T>, options: CalendarItemTemplateOptions<T>) => NoseurElement;
export type CalendarItemTemplate<T = any> = NoseurElement | CalendarItemTemplateFunction<T>;

export interface CalendarRange {
    end: Date;
    start: Date;
    allDay: boolean;
}

export type CalendarItemChangeHandler = (item: CalendarItem, changes: CalendarRange, previous: CalendarRange) => boolean | void | Promise<boolean | void>;

export type CalendarSelectRangeHandler = (range: CalendarRange) => CalendarItem | CalendarItem[] | void | null | Promise<CalendarItem | CalendarItem[] | void | null>;

export const CalendarDefaultLabels = {
    today: "Today",
    previous: "Previous",
    next: "Next",
    day: "Day",
    week: "Week",
    month: "Month",
    year: "Year",
    xdays: "{n} days",
    schedule: "Schedule",
    allDay: "All day",
    more: "+{n} more",
    noItems: "Nothing planned for this period",
};

export type CalendarLabels = typeof CalendarDefaultLabels;

export const CalendarDefaultModes: CalenderMode[] = [CalenderMode.DAY, CalenderMode.WEEK, CalenderMode.MONTH, CalenderMode.YEAR, CalenderMode.SCHEDULE, CalenderMode.XDAYS];

export type CalendarAttributesRelays = {
    day?: ComponentElementBasicAttributes;
    week?: ComponentElementBasicAttributes;
    month?: ComponentElementBasicAttributes;
    year?: ComponentElementBasicAttributes;
    schedule?: ComponentElementBasicAttributes;
    header?: ComponentElementBasicAttributes;
    item?: ComponentElementBasicAttributes;
    cell?: ComponentElementBasicAttributes;
}

export interface CalendarManageRef {
    today: () => void;
    next: () => void;
    previous: () => void;
    getDate: () => Date;
    goTo: (date: Date) => void;
    getMode: () => CalenderMode;
    getRange: () => CalendarRange;
    getItems: () => CalendarItem[];
    setMode: (mode: CalenderMode) => void;
    setItems: (items: CalendarItem[]) => void;
    addItem: (item: CalendarItem | CalendarItem[]) => void;
    removeItem: (id: string | number) => void;
    updateItem: (id: string | number, item: Partial<CalendarItem>) => void;
}

export interface CalendarProps extends ComponentBaseProps<HTMLDivElement, CalendarManageRef, CalendarAttributesRelays> {
    date: Date;
    xDays: number;
    locale: string;
    endHour: number;
    startHour: number;
    hideHeader: boolean;
    selectable: boolean;
    hourHeight: number;
    slotMinutes: number;
    scrollToHour: number;
    weekStartsOn: number;
    scheduleDays: number;
    mode: CalenderMode;
    modes: CalenderMode[];
    items: CalendarItem[];
    maxMonthItems: number;
    hideModeSwitcher: boolean;
    defaultItems: CalendarItem[];
    height: number | string;
    labels: Partial<CalendarLabels>;
    itemTemplate: CalendarItemTemplate;
    draggableItems: boolean;
    resizableItems: boolean;
    dragSnapMinutes: number;

    onItemChange: CalendarItemChangeHandler;

    onSelectRange: CalendarSelectRangeHandler;
    onModeChange: (mode: CalenderMode) => void;
    onItemsChange: (items: CalendarItem[]) => void;
    onNavigate: (date: Date, mode: CalenderMode) => void;
    onDateClick: (date: Date, event: React.MouseEvent<HTMLElement>) => boolean | void;
    onItemClick: (item: CalendarItem, event: React.MouseEvent<HTMLElement> | React.KeyboardEvent<HTMLElement>) => void;
}

interface CalendarSelection {
    type: "day" | "time";
    anchor: Date;
    focus: Date;
}

interface CalendarDragPreview {
    end: Date;
    start: Date;
    allDay: boolean;
    id: string | number;
}

interface CalendarDragSession {
    frame: number;
    lastX: number;
    lastY: number;
    startX: number;
    startY: number;
    resize: boolean;
    started: boolean;
    grabDays: number;
    pointerId: number;
    grabMinutes: number;
    entry: CalendarEntry;
    view: CalendarItemView;
    column: HTMLElement | null;
}

type CalendarHit = { kind: "time"; day: Date; minutes: number; column: HTMLElement; } | { kind: "day"; day: Date; allDayRow: boolean; };

interface CalendarState {
    dragPreview: CalendarDragPreview | null;
    date: Date;
    now: Date;
    mode: CalenderMode;
    items: CalendarItem[];
    selection: CalendarSelection | null;
}

interface CalendarEntry {
    end: Date;
    start: Date;
    allDay: boolean;
    firstDay: Date;
    lastDay: Date;
    spanning: boolean;
    dragging?: boolean;
    item: CalendarItem;
}

interface CalendarBar {
    lane: number;
    endCol: number;
    startCol: number;
    entry: CalendarEntry;
    continuesAfter: boolean;
    continuesBefore: boolean;
}

const MINUTES_IN_DAY = 1440;

function startOfDay(date: Date) {
    const result = new Date(date);
    result.setHours(0, 0, 0, 0);
    return result;
}

function addDays(date: Date, days: number) {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
}

function addMinutes(date: Date, minutes: number) {
    return new Date(date.getTime() + minutes * 60000);
}

function sameDay(a: Date, b: Date) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function daysBetween(a: Date, b: Date) {
    return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 86400000);
}

function startOfWeek(date: Date, weekStartsOn: number) {
    const day = startOfDay(date);
    return addDays(day, -((day.getDay() - weekStartsOn + 7) % 7));
}

function minutesOfDay(date: Date) {
    return date.getHours() * 60 + date.getMinutes();
}

function dayKey(date: Date) {
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function minDate(a: Date, b: Date) {
    return a.getTime() <= b.getTime() ? a : b;
}

function maxDate(a: Date, b: Date) {
    return a.getTime() >= b.getTime() ? a : b;
}

let calendarItemCounter = 0;

class CalendarComponent extends React.Component<CalendarProps, CalendarState> {

    public static defaultProps: Partial<CalendarProps> = {
        xDays: 4,
        endHour: 24,
        startHour: 0,
        height: 650,
        hourHeight: 48,
        slotMinutes: 30,
        scrollToHour: 8,
        weekStartsOn: 0,
        attrsRelay: {},
        selectable: true,
        scheduleDays: 30,
        maxMonthItems: 3,
        locale: "default",
        mode: CalenderMode.WEEK,
        draggableItems: true,
        resizableItems: true,
        dragSnapMinutes: 15,
        modes: CalendarDefaultModes,
    };

    state: CalendarState = {
        now: new Date(),
        selection: null,
        dragPreview: null,
        mode: this.props.mode,
        date: startOfDay(this.props.date ?? new Date()),
        items: this.withIds(this.props.items ?? this.props.defaultItems ?? []),
    };

    timer: any = null;
    suppressItemClick: boolean = false;
    dragSession: CalendarDragSession | null = null;
    currentMode: CalenderMode = this.props.mode;
    selectionColumn: HTMLElement | null = null;
    bodyElement: HTMLDivElement | null = null;

    constructor(props: CalendarProps) {
        super(props);

        this.next = this.next.bind(this);
        this.today = this.today.bind(this);
        this.previous = this.previous.bind(this);
        this.onPointerUp = this.onPointerUp.bind(this);
        this.onPointerMove = this.onPointerMove.bind(this);
        this.processDrag = this.processDrag.bind(this);
        this.onItemDragEnd = this.onItemDragEnd.bind(this);
        this.onItemDragKey = this.onItemDragKey.bind(this);
        this.onItemDragMove = this.onItemDragMove.bind(this);
    }

    componentDidMount() {
        this.timer = setInterval(() => this.setState({ now: new Date() }), 60000);
        this.scrollToHour();
        ObjectHelper.resolveManageRef(this, {
            next: this.next,
            today: this.today,
            previous: this.previous,
            getDate: () => this.state.date,
            getMode: () => this.state.mode,
            getRange: () => this.getRange(),
            getItems: () => this.state.items,
            goTo: (date: Date) => this.navigate(date),
            setMode: (mode: CalenderMode) => this.changeMode(mode),
            setItems: (items: CalendarItem[]) => this.updateItems(this.withIds(items)),
            addItem: (item: CalendarItem | CalendarItem[]) => this.addItems(Array.isArray(item) ? item : [item]),
            removeItem: (id: string | number) => this.updateItems(this.state.items.filter((item) => item.id !== id)),
            updateItem: (id: string | number, changes: Partial<CalendarItem>) => this.updateItems(this.state.items.map((item) => item.id === id ? { ...item, ...changes, id } : item)),
        });
    }

    componentDidUpdate(prevProps: Readonly<CalendarProps>, prevState: Readonly<CalendarState>) {
        if (this.props.mode !== prevProps.mode && this.props.mode !== this.currentMode) {
            this.currentMode = this.props.mode;
            this.setState({ mode: this.props.mode });
        }
        if (this.props.date && this.props.date !== prevProps.date && !sameDay(this.props.date, this.state.date)) {
            this.setState({ date: startOfDay(this.props.date) });
        }
        if (this.props.items !== prevProps.items && this.props.items) {
            this.setState({ items: this.withIds(this.props.items) });
        }
        if (this.state.mode !== prevState.mode) this.scrollToHour();
    }

    componentWillUnmount() {
        clearInterval(this.timer);
        this.detachPointerListeners();
        this.detachDragListeners();
        ObjectHelper.resolveManageRef(this, null);
    }

    get labels(): CalendarLabels {
        return { ...CalendarDefaultLabels, ...(this.props.labels ?? {}) };
    }

    get isTimeGrid() {
        return [CalenderMode.DAY, CalenderMode.WEEK, CalenderMode.XDAYS].includes(this.state.mode);
    }

    withIds(items: CalendarItem[]) {
        return items.map((item) => item.id === undefined ? { ...item, id: `noseur-calendar-item-${++calendarItemCounter}` } : item);
    }

    updateItems(items: CalendarItem[]) {
        if (!this.props.items) this.setState({ items });
        this.props.onItemsChange?.(items);
    }

    addItems(items: CalendarItem[]) {
        this.updateItems([...this.state.items, ...this.withIds(items)]);
    }

    scrollToHour() {
        requestAnimationFrame(() => {
            if (!this.bodyElement || !this.isTimeGrid) return;
            const hour = Math.max(this.props.startHour, Math.min(this.props.scrollToHour, this.props.endHour));
            this.bodyElement.scrollTop = (hour - this.props.startHour) * this.props.hourHeight;
        });
    }

    getRange(mode: CalenderMode = this.state.mode, date: Date = this.state.date): CalendarRange {
        switch (mode) {
            case CalenderMode.DAY:
                return { start: startOfDay(date), end: startOfDay(date), allDay: true };
            case CalenderMode.XDAYS:
                return { start: startOfDay(date), end: addDays(startOfDay(date), Math.max(1, this.props.xDays) - 1), allDay: true };
            case CalenderMode.MONTH: {
                const first = new Date(date.getFullYear(), date.getMonth(), 1);
                const last = new Date(date.getFullYear(), date.getMonth() + 1, 0);
                return { start: startOfWeek(first, this.props.weekStartsOn), end: addDays(startOfWeek(last, this.props.weekStartsOn), 6), allDay: true };
            }
            case CalenderMode.YEAR:
                return { start: new Date(date.getFullYear(), 0, 1), end: new Date(date.getFullYear(), 11, 31), allDay: true };
            case CalenderMode.SCHEDULE:
                return { start: startOfDay(date), end: addDays(startOfDay(date), Math.max(1, this.props.scheduleDays) - 1), allDay: true };
            default: {
                const start = startOfWeek(date, this.props.weekStartsOn);
                return { start, end: addDays(start, 6), allDay: true };
            }
        }
    }

    shiftDate(direction: number) {
        const date = new Date(this.state.date);
        switch (this.state.mode) {
            case CalenderMode.DAY: return addDays(date, direction);
            case CalenderMode.WEEK: return addDays(date, 7 * direction);
            case CalenderMode.XDAYS: return addDays(date, Math.max(1, this.props.xDays) * direction);
            case CalenderMode.SCHEDULE: return addDays(date, Math.max(1, this.props.scheduleDays) * direction);
            case CalenderMode.YEAR: return new Date(date.getFullYear() + direction, date.getMonth(), 1);
            default: return new Date(date.getFullYear(), date.getMonth() + direction, 1);
        }
    }

    navigate(date: Date, mode?: CalenderMode) {
        const next = startOfDay(date);
        const nextMode = mode ?? this.currentMode;
        const modeChanged = nextMode !== this.currentMode;
        this.currentMode = nextMode;
        this.setState({ date: next, mode: nextMode, selection: null });
        this.props.onNavigate?.(next, nextMode);
        if (modeChanged) this.props.onModeChange?.(nextMode);
    }

    next() {
        this.navigate(this.shiftDate(1));
    }

    previous() {
        this.navigate(this.shiftDate(-1));
    }

    today() {
        this.navigate(new Date());
    }

    changeMode(mode: CalenderMode) {
        if (mode === this.currentMode) return;
        this.currentMode = mode;
        this.setState({ mode, selection: null });
        this.props.onNavigate?.(this.state.date, mode);
        this.props.onModeChange?.(mode);
    }

    normalize(item: CalendarItem): CalendarEntry {
        const start = new Date(item.start);
        const allDay = !!item.allDay;
        let end = item.end ? new Date(item.end) : (allDay ? new Date(start) : addMinutes(start, 60));
        if (end.getTime() < start.getTime()) end = new Date(start);
        const firstDay = startOfDay(start);
        const lastDay = allDay ? startOfDay(end) : startOfDay(end.getTime() > start.getTime() ? new Date(end.getTime() - 1) : start);
        return { item, start, end, allDay, firstDay, lastDay, spanning: allDay || !sameDay(firstDay, lastDay) };
    }

    entriesBetween(from: Date, to: Date) {
        const fromTime = startOfDay(from).getTime(), toTime = startOfDay(to).getTime();
        const preview = this.state.dragPreview;
        return this.state.items.map((item) => preview && item.id === preview.id
            ? { ...this.normalize({ ...item, start: preview.start, end: preview.end, allDay: preview.allDay }), item, dragging: true }
            : this.normalize(item))
            .filter((entry) => entry.lastDay.getTime() >= fromTime && entry.firstDay.getTime() <= toTime)
            .sort((a, b) => (a.start.getTime() - b.start.getTime()) || (b.end.getTime() - a.end.getTime()));
    }

    layoutBars(entries: CalendarEntry[], from: Date, count: number) {
        const lanes: boolean[][] = [];
        const bars: CalendarBar[] = [];
        const sorted = [...entries].sort((a, b) => {
            const startDiff = a.firstDay.getTime() - b.firstDay.getTime();
            if (startDiff) return startDiff;
            const spanDiff = daysBetween(b.firstDay, b.lastDay) - daysBetween(a.firstDay, a.lastDay);
            if (spanDiff) return spanDiff;
            if (a.spanning !== b.spanning) return a.spanning ? -1 : 1;
            return a.start.getTime() - b.start.getTime();
        });
        sorted.forEach((entry) => {
            const rawStart = daysBetween(from, entry.firstDay);
            const rawEnd = daysBetween(from, entry.lastDay);
            const startCol = Math.max(0, rawStart);
            const endCol = Math.min(count - 1, rawEnd);
            if (endCol < startCol) return;
            let lane = 0;
            while (lanes[lane] && lanes[lane].slice(startCol, endCol + 1).some(Boolean)) lane++;
            if (!lanes[lane]) lanes[lane] = Array(count).fill(false);
            for (let index = startCol; index <= endCol; index++) lanes[lane][index] = true;
            bars.push({ entry, lane, startCol, endCol, continuesBefore: rawStart < 0, continuesAfter: rawEnd > count - 1 });
        });
        return { bars, laneCount: lanes.length };
    }

    layoutTimed(entries: CalendarEntry[], day: Date) {
        const dayStart = startOfDay(day);
        const minMinutes = this.props.startHour * 60, maxMinutes = this.props.endHour * 60;
        const blocks = entries.map((entry) => {
            const from = sameDay(entry.start, dayStart) ? minutesOfDay(entry.start) : 0;
            const to = sameDay(entry.end, dayStart) ? minutesOfDay(entry.end) : MINUTES_IN_DAY;
            const top = Math.max(minMinutes, from);
            const bottom = Math.min(maxMinutes, Math.max(to, from + 15));
            return { entry, top, bottom, column: 0, columns: 1 };
        }).filter((block) => block.bottom > block.top).sort((a, b) => (a.top - b.top) || (b.bottom - a.bottom));
        let cluster: typeof blocks = [];
        let columnsEnd: number[] = [];
        let clusterEnd = -1;
        const flush = () => {
            cluster.forEach((block) => block.columns = columnsEnd.length);
            cluster = [];
            columnsEnd = [];
        };
        blocks.forEach((block) => {
            if (block.top >= clusterEnd) flush();
            let column = columnsEnd.findIndex((end) => end <= block.top);
            if (column < 0) {
                column = columnsEnd.length;
                columnsEnd.push(block.bottom);
            } else columnsEnd[column] = block.bottom;
            block.column = column;
            cluster.push(block);
            clusterEnd = Math.max(clusterEnd, block.bottom);
        });
        flush();
        return blocks;
    }

    formatTime(date: Date) {
        return date.toLocaleTimeString(this.props.locale, { hour: "numeric", minute: "2-digit" });
    }

    timeLabel(entry: CalendarEntry) {
        if (entry.allDay) return this.labels.allDay;
        return `${this.formatTime(entry.start)} – ${this.formatTime(entry.end)}`;
    }

    title() {
        const { date, mode } = this.state;
        const locale = this.props.locale;
        if (mode === CalenderMode.DAY) return date.toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
        if (mode === CalenderMode.MONTH) return date.toLocaleDateString(locale, { month: "long", year: "numeric" });
        if (mode === CalenderMode.YEAR) return String(date.getFullYear());
        const { start, end } = this.getRange();
        const format = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", year: "numeric" });
        return (format as any).formatRange ? (format as any).formatRange(start, end) : `${format.format(start)} – ${format.format(end)}`;
    }

    modeLabel(mode: CalenderMode) {
        const labels = this.labels;
        switch (mode) {
            case CalenderMode.DAY: return labels.day;
            case CalenderMode.WEEK: return labels.week;
            case CalenderMode.MONTH: return labels.month;
            case CalenderMode.YEAR: return labels.year;
            case CalenderMode.SCHEDULE: return labels.schedule;
            default: return labels.xdays.replace("{n}", String(this.props.xDays));
        }
    }

    selectionRange(): CalendarRange | null {
        const selection = this.state.selection;
        if (!selection) return null;
        const start = minDate(selection.anchor, selection.focus);
        const end = maxDate(selection.anchor, selection.focus);
        if (selection.type === "day") return { start: startOfDay(start), end: startOfDay(end), allDay: true };
        return { start, end: addMinutes(end, this.props.slotMinutes), allDay: false };
    }

    isDaySelected(day: Date) {
        const range = this.selectionRange();
        if (!range || !range.allDay) return false;
        const time = startOfDay(day).getTime();
        return time >= range.start.getTime() && time <= range.end.getTime();
    }

    attachPointerListeners() {
        window.addEventListener("pointermove", this.onPointerMove);
        window.addEventListener("pointerup", this.onPointerUp);
        window.addEventListener("pointercancel", this.onPointerUp);
    }

    detachPointerListeners() {
        window.removeEventListener("pointermove", this.onPointerMove);
        window.removeEventListener("pointerup", this.onPointerUp);
        window.removeEventListener("pointercancel", this.onPointerUp);
    }

    canSelect(event: React.PointerEvent<HTMLElement>) {
        if (!this.props.selectable || this.props.disabled || event.button !== 0) return false;
        return !(event.target as HTMLElement).closest(".noseur-calendar-item,.noseur-calendar-more,.noseur-calendar-date-link");
    }

    timeFromPointer(column: HTMLElement, clientY: number) {
        const rect = column.getBoundingClientRect();
        const day = new Date(Number(column.dataset.noseurCalendarDate));
        const slot = this.props.slotMinutes;
        const minMinutes = this.props.startHour * 60, maxMinutes = this.props.endHour * 60 - slot;
        const raw = this.props.startHour * 60 + ((clientY - rect.top) / this.props.hourHeight) * 60;
        const minutes = Math.max(minMinutes, Math.min(maxMinutes, Math.floor(raw / slot) * slot));
        return addMinutes(day, minutes);
    }

    dayFromPoint(clientX: number, clientY: number) {
        return this.hitTest(clientX, clientY)?.day ?? null;
    }

    rawMinutes(column: HTMLElement, clientY: number) {
        const rect = column.getBoundingClientRect();
        return this.props.startHour * 60 + ((clientY - rect.top) / this.props.hourHeight) * 60;
    }

    hitTest(clientX: number, clientY: number): CalendarHit | null {
        const container = this.containerElement;
        if (!container) return null;
        container.classList.add("noseur-calendar-hit-testing");
        const element = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
        container.classList.remove("noseur-calendar-hit-testing");
        if (!element || !container.contains(element)) return null;
        const column = element.closest("[data-noseur-calendar-date]") as HTMLElement | null;
        if (column) return { kind: "time", column, day: new Date(Number(column.dataset.noseurCalendarDate)), minutes: this.rawMinutes(column, clientY) };
        const cell = element.closest("[data-noseur-calendar-day]") as HTMLElement | null;
        if (cell) return { kind: "day", day: new Date(Number(cell.dataset.noseurCalendarDay)), allDayRow: cell.hasAttribute("data-noseur-calendar-all-day") };
        return null;
    }

    canDrag(item: CalendarItem, view: CalendarItemView) {
        return view !== "schedule" && !!this.props.draggableItems && item.draggable !== false && !this.props.disabled;
    }

    canResize(entry: CalendarEntry, view: CalendarItemView) {
        return (view === "timed" || view === "bar") && !!this.props.resizableItems && entry.item.resizable !== false && !this.props.disabled;
    }

    onItemPointerDown(event: React.PointerEvent<HTMLElement>, entry: CalendarEntry, view: CalendarItemView) {
        event.stopPropagation();
        if (this.dragSession || (event.pointerType === "mouse" && event.button !== 0)) return;
        const resize = !!(event.target as HTMLElement).closest?.("[data-noseur-calendar-resize]");
        if (resize ? !this.canResize(entry, view) : !this.canDrag(entry.item, view)) return;
        const hit = this.hitTest(event.clientX, event.clientY);
        this.dragSession = {
            view,
            entry,
            resize,
            frame: 0,
            started: false,
            lastX: event.clientX,
            lastY: event.clientY,
            startX: event.clientX,
            startY: event.clientY,
            pointerId: event.pointerId,
            column: hit?.kind === "time" ? hit.column : null,
            grabDays: hit ? daysBetween(entry.firstDay, hit.day) : 0,
            grabMinutes: hit?.kind === "time" && sameDay(hit.day, entry.start) ? hit.minutes - minutesOfDay(entry.start) : 0,
        };
        window.addEventListener("pointermove", this.onItemDragMove, { passive: true });
        window.addEventListener("pointerup", this.onItemDragEnd);
        window.addEventListener("pointercancel", this.onItemDragEnd);
        window.addEventListener("keydown", this.onItemDragKey);
    }

    detachDragListeners() {
        window.removeEventListener("pointermove", this.onItemDragMove);
        window.removeEventListener("pointerup", this.onItemDragEnd);
        window.removeEventListener("pointercancel", this.onItemDragEnd);
        window.removeEventListener("keydown", this.onItemDragKey);
        if (this.dragSession?.frame) cancelAnimationFrame(this.dragSession.frame);
        this.dragSession = null;
    }

    onItemDragMove(event: PointerEvent) {
        const session = this.dragSession;
        if (!session || event.pointerId !== session.pointerId) return;
        session.lastX = event.clientX;
        session.lastY = event.clientY;
        if (!session.started) {
            if (Math.abs(event.clientX - session.startX) + Math.abs(event.clientY - session.startY) < 4) return;
            session.started = true;
            const entry = session.entry;
            this.setState({ dragPreview: { id: entry.item.id!, start: entry.start, end: entry.end, allDay: entry.allDay } });
        }
        if (!session.frame) session.frame = requestAnimationFrame(this.processDrag);
    }

    computeDrag(session: CalendarDragSession, hit: CalendarHit): Omit<CalendarDragPreview, "id"> | null {
        const origin = session.entry;
        const snap = Math.max(1, this.props.dragSnapMinutes);
        const snapMinutes = (minutes: number) => Math.round(minutes / snap) * snap;
        if (session.resize) {
            if (session.view === "timed") {
                if (hit.kind !== "time") return null;
                const startMinutes = minutesOfDay(origin.start);
                const endMinutes = Math.min(MINUTES_IN_DAY, Math.max(startMinutes + snap, snapMinutes(hit.minutes)));
                return { start: origin.start, end: addMinutes(startOfDay(origin.start), endMinutes), allDay: false };
            }
            const lastDay = maxDate(origin.firstDay, startOfDay(hit.day));
            if (origin.allDay) return { start: origin.start, end: lastDay, allDay: true };
            const end = addDays(origin.end, daysBetween(origin.lastDay, lastDay));
            return { start: origin.start, end: end.getTime() > origin.start.getTime() ? end : addMinutes(origin.start, snap), allDay: false };
        }
        if (hit.kind === "time") {
            const duration = origin.allDay ? 60 : Math.max(snap, Math.round((origin.end.getTime() - origin.start.getTime()) / 60000));
            const grab = session.view === "timed" ? session.grabMinutes : 0;
            const minutes = Math.max(0, Math.min(MINUTES_IN_DAY - snap, snapMinutes(hit.minutes - grab)));
            const start = addMinutes(startOfDay(hit.day), minutes);
            return { start, end: addMinutes(start, duration), allDay: false };
        }
        if (hit.allDayRow && !origin.allDay && !origin.spanning) return { start: startOfDay(hit.day), end: startOfDay(hit.day), allDay: true };
        const delta = daysBetween(origin.firstDay, hit.day) - (session.view === "timed" ? 0 : session.grabDays);
        return { start: addDays(origin.start, delta), end: addDays(origin.end, delta), allDay: origin.allDay };
    }

    resolveDrag(session: CalendarDragSession) {
        const hit: CalendarHit | null = session.resize && session.view === "timed"
            ? (session.column ? { kind: "time", column: session.column, day: new Date(Number(session.column.dataset.noseurCalendarDate)), minutes: this.rawMinutes(session.column, session.lastY) } : null)
            : this.hitTest(session.lastX, session.lastY);
        return hit ? this.computeDrag(session, hit) : null;
    }

    processDrag() {
        const session = this.dragSession;
        if (!session) return;
        session.frame = 0;
        const next = this.resolveDrag(session);
        const preview = this.state.dragPreview;
        if (next && (!preview || preview.start.getTime() !== next.start.getTime() || preview.end.getTime() !== next.end.getTime() || preview.allDay !== next.allDay)) {
            this.setState({ dragPreview: { id: session.entry.item.id!, ...next } });
        }
        const body = this.bodyElement;
        if (!body || !this.isTimeGrid) return;
        const rect = body.getBoundingClientRect();
        const edge = 36;
        let delta = 0;
        if (session.lastY < rect.top + edge && session.lastY >= rect.top - edge) delta = -Math.ceil((rect.top + edge - session.lastY) / 3);
        else if (session.lastY > rect.bottom - edge && session.lastY <= rect.bottom + edge) delta = Math.ceil((session.lastY - (rect.bottom - edge)) / 3);
        if (!delta) return;
        const before = body.scrollTop;
        body.scrollTop += delta;
        if (body.scrollTop !== before) session.frame = requestAnimationFrame(this.processDrag);
    }

    onItemDragKey(event: KeyboardEvent) {
        if (event.key !== "Escape" || !this.dragSession) return;
        event.preventDefault();
        this.detachDragListeners();
        this.setState({ dragPreview: null });
    }

    async onItemDragEnd(event: PointerEvent) {
        const session = this.dragSession;
        if (!session || event.pointerId !== session.pointerId) return;
        this.detachDragListeners();
        if (!session.started) return;
        this.suppressItemClick = true;
        setTimeout(() => this.suppressItemClick = false, 0);
        session.lastX = event.clientX;
        session.lastY = event.clientY;
        const next = event.type === "pointercancel" ? null : (this.resolveDrag(session) ?? this.state.dragPreview);
        const origin = session.entry;
        if (!next || (next.start.getTime() === origin.start.getTime() && next.end.getTime() === origin.end.getTime() && next.allDay === origin.allDay)) {
            this.setState({ dragPreview: null });
            return;
        }
        const changes: CalendarRange = { start: next.start, end: next.end, allDay: next.allDay };
        this.setState({ dragPreview: { id: origin.item.id!, ...changes } });
        const cancelled = await this.props.onItemChange?.(origin.item, changes, { start: origin.start, end: origin.end, allDay: origin.allDay });
        this.setState({ dragPreview: null });
        if (cancelled === true) return;
        const id = origin.item.id;
        this.updateItems(this.state.items.map((item) => item.id === id ? { ...item, ...changes } : item));
    }

    containerElement: HTMLDivElement | null = null;

    containerContains(element: Element) {
        return !!this.containerElement?.contains(element);
    }

    onTimePointerDown(event: React.PointerEvent<HTMLDivElement>) {
        if (!this.canSelect(event)) return;
        event.preventDefault();
        this.selectionColumn = event.currentTarget;
        const time = this.timeFromPointer(event.currentTarget, event.clientY);
        this.setState({ selection: { type: "time", anchor: time, focus: time } });
        this.attachPointerListeners();
    }

    onDayPointerDown(event: React.PointerEvent<HTMLElement>, day: Date) {
        if (!this.canSelect(event)) return;
        event.preventDefault();
        this.selectionColumn = null;
        this.setState({ selection: { type: "day", anchor: day, focus: day } });
        this.attachPointerListeners();
    }

    onPointerMove(event: PointerEvent) {
        const selection = this.state.selection;
        if (!selection) return;
        if (selection.type === "time" && this.selectionColumn) {
            const focus = this.timeFromPointer(this.selectionColumn, event.clientY);
            if (focus.getTime() !== selection.focus.getTime()) this.setState({ selection: { ...selection, focus } });
            return;
        }
        const focus = this.dayFromPoint(event.clientX, event.clientY);
        if (focus && !sameDay(focus, selection.focus)) this.setState({ selection: { ...selection, focus } });
    }

    async onPointerUp() {
        this.detachPointerListeners();
        const range = this.selectionRange();
        this.selectionColumn = null;
        if (!range) return;
        const result = await this.props.onSelectRange?.(range);
        this.setState({ selection: null });
        if (result) this.addItems(Array.isArray(result) ? result : [result]);
    }

    onDateLinkClick(event: React.MouseEvent<HTMLElement>, day: Date) {
        event.stopPropagation();
        if (this.props.onDateClick?.(day, event) === true) return;
        this.navigate(day, CalenderMode.DAY);
    }

    renderItem(entry: CalendarEntry, view: CalendarItemView, key: React.Key, layout: { className?: string; style?: React.CSSProperties; continuesBefore?: boolean; continuesAfter?: boolean; } = {}) {
        const item = entry.item;
        const itemRelay = this.props.attrsRelay?.item;
        const continuesBefore = !!layout.continuesBefore, continuesAfter = !!layout.continuesAfter;
        const timeLabel = this.timeLabel(entry);
        const draggable = this.canDrag(item, view);
        const resizable = this.canResize(entry, view) && !(view === "bar" && continuesAfter);
        const className = Classname.build("noseur-calendar-item", `noseur-calendar-item-${view}`, {
            "noseur-calendar-item-dragging": !!entry.dragging,
            "noseur-calendar-item-draggable": draggable,
            "noseur-calendar-item-all-day": entry.allDay,
            "noseur-calendar-item-spanning": entry.spanning,
            "noseur-calendar-item-continues-after": continuesAfter,
            "noseur-calendar-item-continues-before": continuesBefore,
            "noseur-calendar-item-past": entry.end.getTime() < this.state.now.getTime(),
        }, layout.className, itemRelay?.className, item.className);
        const style: React.CSSProperties = {
            ...(itemRelay?.style ?? {}),
            ...(layout.style ?? {}),
            ...(item.color ? { "--noseurCalendarItemColor": item.color } as any : {}),
            ...(item.style ?? {}),
        };
        const onClick = (event: React.MouseEvent<HTMLElement>) => {
            event.stopPropagation();
            if (this.suppressItemClick) return;
            this.props.onItemClick?.(item, event);
        };
        const onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            this.props.onItemClick?.(item, event);
        };
        const onPointerDown = (event: React.PointerEvent<HTMLElement>) => this.onItemPointerDown(event, entry, view);
        const resizeHandle = resizable ? (<span className={`noseur-calendar-item-resize noseur-calendar-item-resize-${view === "timed" ? "bottom" : "end"}`} data-noseur-calendar-resize="true" aria-hidden="true" />) : null;
        const showTime = !entry.allDay && (view === "timed" || view === "schedule" || (view === "month" && !entry.spanning) || (view === "bar" && !continuesBefore));
        const content = (<React.Fragment>
            {view === "month" && !entry.spanning && <span className="noseur-calendar-item-dot" />}
            {showTime && view !== "schedule" && <span className="noseur-calendar-item-time">{view === "timed" ? timeLabel : this.formatTime(entry.start)}</span>}
            {view === "schedule" && <span className="noseur-calendar-item-time">{timeLabel}</span>}
            <span className="noseur-calendar-item-title">{item.title}</span>
        </React.Fragment>);
        const options: CalendarItemTemplateOptions = {
            item, view, style, content, onClick, onKeyDown, onPointerDown, timeLabel, className, resizeHandle, draggable,
            dragging: !!entry.dragging,
            continuesBefore, continuesAfter, mode: this.state.mode,
            end: entry.end, start: entry.start, allDay: entry.allDay,
        };
        const template = item.template ?? this.props.itemTemplate;
        if (typeof template === "function") {
            return (<React.Fragment key={key}>{(template as CalendarItemTemplateFunction)(item, options)}</React.Fragment>);
        }
        if (React.isValidElement(template)) {
            const element = template as React.ReactElement<any>;
            const props = element.props ?? {};
            const cloneProps = {
                key,
                className: Classname.build(className, props.className),
                style: { ...style, ...(props.style ?? {}) },
                onPointerDown: (event: React.PointerEvent<HTMLElement>) => { onPointerDown(event); props.onPointerDown?.(event); },
                onClick: (event: React.MouseEvent<HTMLElement>) => { props.onClick?.(event); if (!event.defaultPrevented) onClick(event); },
                onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => { props.onKeyDown?.(event); if (!event.defaultPrevented) onKeyDown(event); },
                tabIndex: props.tabIndex ?? 0,
                role: props.role ?? "button",
            };
            return props.children !== undefined && props.children !== null
                ? React.cloneElement(element, cloneProps, props.children, resizeHandle)
                : React.cloneElement(element, cloneProps, content, resizeHandle);
        }
        if (template !== undefined && template !== null) {
            return (<div key={key} className={className} style={style} onClick={onClick} onKeyDown={onKeyDown} onPointerDown={onPointerDown} role="button" tabIndex={0}>
                {template as React.ReactNode}
                {resizeHandle}
            </div>);
        }
        return (<div key={key} className={className} style={style} onClick={onClick} onKeyDown={onKeyDown} onPointerDown={onPointerDown} role="button" tabIndex={0}
            title={typeof item.title === "string" ? `${item.title} · ${timeLabel}` : undefined}>
            {content}
            {resizeHandle}
        </div>);
    }

    renderHeader() {
        if (this.props.hideHeader) return null;
        const relay = this.props.attrsRelay?.header;
        const labels = this.labels;
        const modes = this.props.modes?.length ? this.props.modes : CalendarDefaultModes;

        return (<div id={relay?.id} className={Classname.build("noseur-calendar-header", relay?.className)} style={relay?.style}>
            <div className="noseur-calendar-header-navigation">
                <button type="button" className="noseur-calendar-button" onClick={this.today}>{labels.today}</button>
                <button type="button" className="noseur-calendar-icon-button" aria-label={labels.previous} title={labels.previous} onClick={this.previous}>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
                <button type="button" className="noseur-calendar-icon-button" aria-label={labels.next} title={labels.next} onClick={this.next}>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
                <h2 className="noseur-calendar-title" aria-live="polite">{this.title()}</h2>
            </div>
            {!this.props.hideModeSwitcher && modes.length > 1 && (<div className="noseur-calendar-modes" role="tablist">
                {modes.map((mode) => (<button key={mode} type="button" role="tab" aria-selected={mode === this.state.mode}
                    className={Classname.build("noseur-calendar-mode", { "noseur-calendar-mode-active": mode === this.state.mode })}
                    onClick={() => this.changeMode(mode)}>
                    {this.modeLabel(mode)}
                </button>))}
            </div>)}
        </div>);
    }

    renderTimeGridView() {
        const { start, end } = this.getRange();
        const count = daysBetween(start, end) + 1;
        const days = Array.from({ length: count }, (_, index) => addDays(start, index));
        const entries = this.entriesBetween(start, end);
        const { bars, laneCount } = this.layoutBars(entries.filter((entry) => entry.spanning), start, count);
        const hours = Array.from({ length: this.props.endHour - this.props.startHour }, (_, index) => this.props.startHour + index);
        const hourHeight = this.props.hourHeight;
        const columns = `repeat(${count}, minmax(0, 1fr))`;
        const relay = this.state.mode === CalenderMode.DAY ? this.props.attrsRelay?.day : this.props.attrsRelay?.week;
        const selection = this.state.selection?.type === "time" ? this.selectionRange() : null;
        const nowMinutes = minutesOfDay(this.state.now);
        const hourFormat = new Intl.DateTimeFormat(this.props.locale, { hour: "numeric" });

        return (<div id={relay?.id} className={Classname.build("noseur-calendar-time-grid", {
            "noseur-calendar-day": this.state.mode === CalenderMode.DAY,
            "noseur-calendar-week": this.state.mode !== CalenderMode.DAY,
        }, relay?.className)} style={relay?.style}>
            <div className="noseur-calendar-time-grid-head">
                <div className="noseur-calendar-gutter" />
                <div className="noseur-calendar-time-grid-days" style={{ gridTemplateColumns: columns }}>
                    {days.map((day) => (<div key={day.getTime()} className={Classname.build("noseur-calendar-column-head", { "noseur-calendar-today": sameDay(day, this.state.now) })}>
                        <span className="noseur-calendar-weekday">{day.toLocaleDateString(this.props.locale, { weekday: "short" })}</span>
                        <button type="button" className="noseur-calendar-date-link noseur-calendar-date-number" onClick={(event) => this.onDateLinkClick(event, day)}>{day.getDate()}</button>
                    </div>))}
                </div>
            </div>
            <div className="noseur-calendar-all-day">
                <div className="noseur-calendar-gutter noseur-calendar-all-day-label">{this.labels.allDay}</div>
                <div className="noseur-calendar-all-day-row">
                    <div className="noseur-calendar-cells" style={{ gridTemplateColumns: columns }}>
                        {days.map((day) => (<div key={day.getTime()} data-noseur-calendar-day={day.getTime()} data-noseur-calendar-all-day=""
                            className={Classname.build("noseur-calendar-cell", { "noseur-calendar-cell-selected": this.isDaySelected(day) }, this.props.attrsRelay?.cell?.className)}
                            onPointerDown={(event) => this.onDayPointerDown(event, day)} />))}
                    </div>
                    <div className="noseur-calendar-lanes" style={{ gridTemplateColumns: columns, gridTemplateRows: `repeat(${Math.max(1, laneCount)}, auto)` }}>
                        {bars.map((bar) => this.renderItem(bar.entry, "bar", `${bar.entry.item.id}-${bar.startCol}`, {
                            continuesBefore: bar.continuesBefore,
                            continuesAfter: bar.continuesAfter,
                            style: { gridColumn: `${bar.startCol + 1} / ${bar.endCol + 2}`, gridRow: bar.lane + 1 },
                        }))}
                    </div>
                </div>
            </div>
            <div className="noseur-calendar-time-grid-body" ref={(element) => { this.bodyElement = element; }}>
                <div className="noseur-calendar-gutter noseur-calendar-hours" style={{ height: hours.length * hourHeight }}>
                    {hours.map((hour) => (<div key={hour} className="noseur-calendar-hour-label" style={{ height: hourHeight }}>
                        {hour === this.props.startHour ? null : <span>{hourFormat.format(new Date(2000, 0, 1, hour))}</span>}
                    </div>))}
                </div>
                <div className="noseur-calendar-time-grid-days" style={{ gridTemplateColumns: columns, height: hours.length * hourHeight, backgroundSize: `100% ${hourHeight}px` }}>
                    {days.map((day) => {
                        const timed = this.layoutTimed(entries.filter((entry) => !entry.spanning && sameDay(entry.firstDay, day)), day);
                        const isToday = sameDay(day, this.state.now);
                        const selectionHere = selection && sameDay(selection.start, day);
                        return (<div key={day.getTime()} data-noseur-calendar-date={day.getTime()}
                            className={Classname.build("noseur-calendar-time-column", { "noseur-calendar-today": isToday }, this.props.attrsRelay?.cell?.className)}
                            onPointerDown={(event) => this.onTimePointerDown(event)}>
                            {timed.map((block) => {
                                const width = 100 / block.columns;
                                return this.renderItem(block.entry, "timed", `${block.entry.item.id}`, {
                                    style: {
                                        top: ((block.top / 60) - this.props.startHour) * hourHeight,
                                        height: Math.max(18, ((block.bottom - block.top) / 60) * hourHeight - 2),
                                        left: `calc(${block.column * width}% + 1px)`,
                                        width: `calc(${block.column === block.columns - 1 ? width : width * 1.6}% - 3px)`,
                                        zIndex: 1 + block.column,
                                    },
                                    className: (block.bottom - block.top) <= 45 ? "noseur-calendar-item-compact" : undefined,
                                });
                            })}
                            {selectionHere && selection && (<div className="noseur-calendar-selection" style={{
                                top: ((minutesOfDay(selection.start) / 60) - this.props.startHour) * hourHeight,
                                height: (Math.max(this.props.slotMinutes, (selection.end.getTime() - selection.start.getTime()) / 60000) / 60) * hourHeight,
                            }}>
                                <span>{`${this.formatTime(selection.start)} – ${this.formatTime(selection.end)}`}</span>
                            </div>)}
                            {isToday && nowMinutes >= this.props.startHour * 60 && nowMinutes <= this.props.endHour * 60 && (<div className="noseur-calendar-now"
                                style={{ top: ((nowMinutes / 60) - this.props.startHour) * hourHeight }} />)}
                        </div>);
                    })}
                </div>
            </div>
        </div>);
    }

    renderMonthView() {
        const { start, end } = this.getRange();
        const weekCount = Math.round((daysBetween(start, end) + 1) / 7);
        const entries = this.entriesBetween(start, end);
        const relay = this.props.attrsRelay?.month;
        const maxLanes = Math.max(1, this.props.maxMonthItems);
        const columns = "repeat(7, minmax(0, 1fr))";
        const month = this.state.date.getMonth();

        return (<div id={relay?.id} className={Classname.build("noseur-calendar-month", relay?.className)} style={relay?.style}>
            <div className="noseur-calendar-month-weekdays" style={{ gridTemplateColumns: columns }}>
                {Array.from({ length: 7 }, (_, index) => addDays(start, index)).map((day) => (<div key={day.getDay()} className="noseur-calendar-weekday">
                    {day.toLocaleDateString(this.props.locale, { weekday: "short" })}
                </div>))}
            </div>
            <div className="noseur-calendar-month-weeks">
                {Array.from({ length: weekCount }, (_, weekIndex) => {
                    const weekStart = addDays(start, weekIndex * 7);
                    const weekEnd = addDays(weekStart, 6);
                    const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
                    const weekEntries = entries.filter((entry) => entry.lastDay.getTime() >= weekStart.getTime() && entry.firstDay.getTime() <= weekEnd.getTime());
                    const { bars } = this.layoutBars(weekEntries, weekStart, 7);
                    const overflow = Array(7).fill(0);
                    const visible = bars.filter((bar) => {
                        if (bar.lane < maxLanes) return true;
                        for (let index = bar.startCol; index <= bar.endCol; index++) overflow[index]++;
                        return false;
                    });
                    return (<div key={weekStart.getTime()} className="noseur-calendar-month-week">
                        <div className="noseur-calendar-cells" style={{ gridTemplateColumns: columns }}>
                            {days.map((day) => (<div key={day.getTime()} data-noseur-calendar-day={day.getTime()}
                                className={Classname.build("noseur-calendar-cell", {
                                    "noseur-calendar-today": sameDay(day, this.state.now),
                                    "noseur-calendar-cell-selected": this.isDaySelected(day),
                                    "noseur-calendar-cell-outside": day.getMonth() !== month,
                                }, this.props.attrsRelay?.cell?.className)}
                                onPointerDown={(event) => this.onDayPointerDown(event, day)} />))}
                        </div>
                        <div className="noseur-calendar-lanes" style={{ gridTemplateColumns: columns, gridTemplateRows: `auto repeat(${maxLanes}, auto) auto` }}>
                            {days.map((day, index) => (<div key={day.getTime()} className={Classname.build("noseur-calendar-month-date", {
                                "noseur-calendar-today": sameDay(day, this.state.now),
                                "noseur-calendar-cell-outside": day.getMonth() !== month,
                            })} style={{ gridColumn: index + 1, gridRow: 1 }}>
                                <button type="button" className="noseur-calendar-date-link noseur-calendar-date-number" onClick={(event) => this.onDateLinkClick(event, day)}>
                                    {day.getDate() === 1 ? day.toLocaleDateString(this.props.locale, { month: "short", day: "numeric" }) : day.getDate()}
                                </button>
                            </div>))}
                            {visible.map((bar) => this.renderItem(bar.entry, bar.entry.spanning ? "bar" : "month", `${bar.entry.item.id}-${weekIndex}`, {
                                continuesBefore: bar.continuesBefore,
                                continuesAfter: bar.continuesAfter,
                                style: { gridColumn: `${bar.startCol + 1} / ${bar.endCol + 2}`, gridRow: bar.lane + 2 },
                            }))}
                            {overflow.map((hidden, index) => hidden ? (<button key={`more-${index}`} type="button" className="noseur-calendar-more"
                                style={{ gridColumn: index + 1, gridRow: maxLanes + 2 }}
                                onClick={(event) => this.onDateLinkClick(event, days[index])}>
                                {this.labels.more.replace("{n}", String(hidden))}
                            </button>) : null)}
                        </div>
                    </div>);
                })}
            </div>
        </div>);
    }

    renderYearView() {
        const year = this.state.date.getFullYear();
        const relay = this.props.attrsRelay?.year;
        const entries = this.entriesBetween(new Date(year, 0, 1), new Date(year, 11, 31));
        const busy = new Map<string, number>();
        entries.forEach((entry) => {
            const from = maxDate(entry.firstDay, new Date(year, 0, 1));
            const to = minDate(entry.lastDay, new Date(year, 11, 31));
            for (let day = from; day.getTime() <= to.getTime(); day = addDays(day, 1)) busy.set(dayKey(day), (busy.get(dayKey(day)) ?? 0) + 1);
        });

        return (<div id={relay?.id} className={Classname.build("noseur-calendar-year", relay?.className)} style={relay?.style}>
            {Array.from({ length: 12 }, (_, month) => {
                const first = new Date(year, month, 1);
                const gridStart = startOfWeek(first, this.props.weekStartsOn);
                const days = Array.from({ length: 42 }, (_, index) => addDays(gridStart, index));
                return (<div key={month} className="noseur-calendar-year-month">
                    <button type="button" className="noseur-calendar-year-month-title" onClick={() => this.navigate(first, CalenderMode.MONTH)}>
                        {first.toLocaleDateString(this.props.locale, { month: "long" })}
                    </button>
                    <div className="noseur-calendar-year-days">
                        {days.slice(0, 7).map((day) => (<span key={`w-${day.getDay()}`} className="noseur-calendar-year-weekday">
                            {day.toLocaleDateString(this.props.locale, { weekday: "narrow" })}
                        </span>))}
                        {days.map((day) => {
                            const count = busy.get(dayKey(day)) ?? 0;
                            const inMonth = day.getMonth() === month;
                            return (<button key={day.getTime()} type="button"
                                className={Classname.build("noseur-calendar-year-day", {
                                    "noseur-calendar-today": sameDay(day, this.state.now),
                                    "noseur-calendar-cell-outside": !inMonth,
                                    "noseur-calendar-year-day-busy": inMonth && count > 0,
                                })}
                                title={inMonth && count ? `${count}` : undefined}
                                onClick={(event) => this.onDateLinkClick(event, day)}>
                                {day.getDate()}
                            </button>);
                        })}
                    </div>
                </div>);
            })}
        </div>);
    }

    renderScheduleView() {
        const { start, end } = this.getRange();
        const relay = this.props.attrsRelay?.schedule;
        const entries = this.entriesBetween(start, end);
        const groups: { day: Date; entries: CalendarEntry[]; }[] = [];
        for (let day = start; day.getTime() <= end.getTime(); day = addDays(day, 1)) {
            const time = day.getTime();
            const dayEntries = entries.filter((entry) => entry.firstDay.getTime() <= time && entry.lastDay.getTime() >= time)
                .sort((a, b) => (Number(b.allDay) - Number(a.allDay)) || (a.start.getTime() - b.start.getTime()));
            if (dayEntries.length) groups.push({ day, entries: dayEntries });
        }

        return (<div id={relay?.id} className={Classname.build("noseur-calendar-schedule", relay?.className)} style={relay?.style}>
            {!groups.length && <div className="noseur-calendar-schedule-empty">{this.labels.noItems}</div>}
            {groups.map(({ day, entries }) => (<div key={day.getTime()} className={Classname.build("noseur-calendar-schedule-day", { "noseur-calendar-today": sameDay(day, this.state.now) })}>
                <button type="button" className="noseur-calendar-date-link noseur-calendar-schedule-date" onClick={(event) => this.onDateLinkClick(event, day)}>
                    <span className="noseur-calendar-date-number">{day.getDate()}</span>
                    <span className="noseur-calendar-schedule-date-label">{day.toLocaleDateString(this.props.locale, { month: "short", weekday: "short" })}</span>
                </button>
                <div className="noseur-calendar-schedule-items">
                    {entries.map((entry) => this.renderItem(entry, "schedule", `${entry.item.id}-${day.getTime()}`, {
                        continuesBefore: !sameDay(entry.firstDay, day),
                        continuesAfter: !sameDay(entry.lastDay, day),
                    }))}
                </div>
            </div>))}
        </div>);
    }

    renderCalendarView() {
        switch (this.state.mode) {
            case CalenderMode.MONTH: return this.renderMonthView();
            case CalenderMode.YEAR: return this.renderYearView();
            case CalenderMode.SCHEDULE: return this.renderScheduleView();
            default: return this.renderTimeGridView();
        }
    }

    render() {
        const className = Classname.build("noseur-calendar", {
            "noseur-calendar-selecting": !!this.state.selection,
            "noseur-calendar-dragging": !!this.state.dragPreview,
            "noseur-calendar-selectable": this.props.selectable && !this.props.disabled,
            "noseur-disabled": this.props.disabled,
        }, this.props.scheme ? `${this.props.scheme}-vars` : null, this.props.className);
        const style: React.CSSProperties = {
            height: this.props.height,
            ...(this.props.style ?? {}),
        };

        return (<div className={className} style={style} id={this.props.id} key={this.props.key}
            ref={(element) => {
                this.containerElement = element;
                if (element) ObjectHelper.resolveRef(this.props.forwardRef, element);
            }}>
            {this.renderHeader()}
            <div className="noseur-calendar-view">
                {this.renderCalendarView()}
            </div>
        </div>);
    };

}

export const Calendar = ({ ref, ...props }: Partial<CalendarProps>) => (
    <CalendarComponent {...props} forwardRef={ref} />
);
