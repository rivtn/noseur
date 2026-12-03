
import "./Form.css";
import React from "react";
import { Scheme } from "../constants/Scheme";
import { Classname } from "../utils/Classname";
import { ObjectHelper } from "../utils/ObjectHelper";
import { BareInputManageRef } from "./Input";
import { NoseurElement } from "../constants/Types";
import { ComponentBaseProps, ComponentElementBasicAttributes } from "../core/ComponentBaseProps";

export interface ChipItem {
    label: React.ReactNode;
    value?: any;
    icon?: NoseurElement;
    removable?: boolean;
    scheme?: Scheme;
    className?: string;
    style?: React.CSSProperties;
}

export type ChipValue = string | number | ChipItem;

export interface ChipTemplateOptions {
    index: number;
    chip: ChipValue;
    label: React.ReactNode;
    className: string;
    removable: boolean;
    style: React.CSSProperties;
    content: NoseurElement;
    removeElement: NoseurElement;
    remove: () => void;
    onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => void;
    onClick: (event: React.MouseEvent<HTMLElement>) => void;
}

export type ChipTemplateFunction = (chip: ChipValue, options: ChipTemplateOptions) => NoseurElement;
export type ChipTemplate = NoseurElement | ChipTemplateFunction;

export enum ChipsScrollMode {
    NONE = "none",
    HORIZONTAL = "horizontal",
    VERTICAL = "vertical",
}

export type ChipsAttributesRelays = {
    chip?: ComponentElementBasicAttributes;
    input?: ComponentElementBasicAttributes;
    remove?: ComponentElementBasicAttributes;
    container?: ComponentElementBasicAttributes;
}

export interface ChipsManageRef extends BareInputManageRef<ChipValue[]> {
    focus: () => void;
    add: (chip: ChipValue | ChipValue[]) => void;
    remove: (index: number) => void;
    scrollToEnd: () => void;
}

export interface ChipsProps extends ComponentBaseProps<HTMLDivElement, ChipsManageRef, ChipsAttributesRelays> {
    max: number;
    fill: boolean;
    readOnly: boolean;
    required: boolean;
    removable: boolean;
    inputFrame: boolean;
    highlight: boolean;
    placeholder: string;
    separators: string[];
    value: ChipValue[];
    allowDuplicates: boolean;
    addOnBlur: boolean;
    defaultValue: ChipValue[];
    scroll: ChipsScrollMode;
    maxHeight: number | string;
    removeIcon: NoseurElement;
    chipTemplate: ChipTemplate;

    onChipClick: (chip: ChipValue, index: number, event: React.MouseEvent<HTMLElement>) => void;
    onAdd: (chip: ChipValue) => boolean | void;
    onRemove: (chip: ChipValue, index: number) => boolean | void;
    onValueChange: (value: ChipValue[]) => void;
}

interface ChipsState {
    input: string;
    chips: ChipValue[];
}

class ChipsComponent extends React.Component<ChipsProps, ChipsState> {

    public static defaultProps: Partial<ChipsProps> = {
        attrsRelay: {},
        removable: true,
        addOnBlur: true,
        separators: ["Enter", ","],
        scheme: Scheme.STATELESS,
        scroll: ChipsScrollMode.NONE,
    };

    state: ChipsState = {
        input: "",
        chips: [...(this.props.value ?? this.props.defaultValue ?? [])],
    };

    listElement: HTMLDivElement | null = null;
    inputElement: HTMLInputElement | null = null;
    chipElements: (HTMLElement | null)[] = [];

    constructor(props: ChipsProps) {
        super(props);

        this.onWheel = this.onWheel.bind(this);
        this.onInputBlur = this.onInputBlur.bind(this);
        this.onInputPaste = this.onInputPaste.bind(this);
        this.onInputChange = this.onInputChange.bind(this);
        this.onInputKeyDown = this.onInputKeyDown.bind(this);
        this.onContainerClick = this.onContainerClick.bind(this);
    }

    componentDidMount() {
        ObjectHelper.resolveManageRef(this, {
            value: () => this.chips,
            clear: () => this.update([]),
            setValue: (chips: ChipValue[]) => this.update([...(chips ?? [])]),
            add: (chip: ChipValue | ChipValue[]) => this.addChips(Array.isArray(chip) ? chip : [chip]),
            remove: (index: number) => this.removeChip(index),
            focus: () => this.inputElement?.focus(),
            scrollToEnd: () => this.scrollToEnd(),
        });
    }

    componentDidUpdate(prevProps: Readonly<ChipsProps>) {
        if (this.props.value !== prevProps.value && this.props.value) {
            this.setState({ chips: [...this.props.value] });
        }
    }

    componentWillUnmount() {
        ObjectHelper.resolveManageRef(this, null);
    }

    get chips() {
        return this.props.value ?? this.state.chips;
    }

    get editable() {
        return !this.props.readOnly && !this.props.disabled;
    }

    labelOf(chip: ChipValue): React.ReactNode {
        return typeof chip === "object" && chip !== null ? chip.label : chip;
    }

    keyOf(chip: ChipValue) {
        if (typeof chip === "object" && chip !== null) return String(chip.value ?? (typeof chip.label === "string" ? chip.label : ""));
        return String(chip);
    }

    update(chips: ChipValue[]) {
        if (this.props.value === undefined) this.setState({ chips });
        this.props.onValueChange?.(chips);
        this.props.onChange?.({ value: chips } as any);
    }

    addChips(candidates: ChipValue[]) {
        if (!this.editable) return false;
        const chips = [...this.chips];
        let added = false;
        for (const candidate of candidates) {
            const chip = typeof candidate === "string" ? candidate.trim() : candidate;
            if (chip === "" || chip === null || chip === undefined) continue;
            if (this.props.max && chips.length >= this.props.max) break;
            if (!this.props.allowDuplicates && chips.some((existing) => this.keyOf(existing) === this.keyOf(chip))) continue;
            if (this.props.onAdd?.(chip) === true) continue;
            chips.push(chip);
            added = true;
        }
        if (!added) return false;
        this.update(chips);
        requestAnimationFrame(() => this.scrollToEnd());
        return true;
    }

    removeChip(index: number, focusAfter: boolean = false) {
        if (!this.editable) return;
        const chips = [...this.chips];
        const chip = chips[index];
        if (chip === undefined || !this.isRemovable(chip)) return;
        if (this.props.onRemove?.(chip, index) === true) return;
        chips.splice(index, 1);
        this.update(chips);
        if (!focusAfter) return;
        requestAnimationFrame(() => {
            const next = this.chipElements[Math.min(index, chips.length - 1)];
            if (next && chips.length) next.focus();
            else this.inputElement?.focus();
        });
    }

    isRemovable(chip: ChipValue) {
        if (!this.props.removable) return false;
        return !(typeof chip === "object" && chip !== null && chip.removable === false);
    }

    scrollToEnd() {
        const list = this.listElement;
        if (!list) return;
        if (this.props.scroll === ChipsScrollMode.HORIZONTAL) list.scrollLeft = list.scrollWidth;
        else list.scrollTop = list.scrollHeight;
    }

    splitInput(text: string) {
        const separators = (this.props.separators ?? []).filter((separator) => separator.length === 1 || separator === "Tab");
        if (!separators.length) return [text];
        const pattern = new RegExp(`[${separators.map((separator) => separator === "Tab" ? "\\t" : separator.replace(/[\\\]\[^-]/g, "\\$&")).join("")}\\n]`);
        return text.split(pattern);
    }

    commitInput() {
        const text = this.state.input;
        if (!text.trim()) return;
        this.addChips(this.splitInput(text));
        this.setState({ input: "" });
    }

    onInputChange(event: React.ChangeEvent<HTMLInputElement>) {
        const value = event.target.value;
        const parts = this.splitInput(value);
        if (parts.length > 1) {
            this.addChips(parts.slice(0, -1));
            this.setState({ input: parts[parts.length - 1] });
            return;
        }
        this.setState({ input: value });
    }

    onInputPaste(event: React.ClipboardEvent<HTMLInputElement>) {
        const text = event.clipboardData.getData("text");
        const parts = this.splitInput(text);
        if (parts.length < 2) return;
        event.preventDefault();
        this.addChips(parts);
    }

    onInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
        const separators = this.props.separators ?? [];
        if (separators.includes(event.key) && !(event.key === "Tab" && !this.state.input)) {
            if (event.key === "Enter" || event.key === "Tab" || this.state.input) event.preventDefault();
            this.commitInput();
            return;
        }
        if ((event.key === "Backspace" || event.key === "ArrowLeft") && !this.state.input && this.chips.length) {
            event.preventDefault();
            if (event.key === "Backspace" && this.isRemovable(this.chips[this.chips.length - 1])) this.removeChip(this.chips.length - 1);
            else this.chipElements[this.chips.length - 1]?.focus();
        }
    }

    onInputBlur(event: React.FocusEvent<HTMLInputElement>) {
        this.props.onBlur?.(event as any);
        if (this.props.addOnBlur) this.commitInput();
    }

    onChipKeyDown(event: React.KeyboardEvent<HTMLElement>, index: number) {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Backspace" || event.key === "Delete") {
            event.preventDefault();
            this.removeChip(index, true);
        } else if (event.key === "ArrowLeft" && index > 0) {
            event.preventDefault();
            this.chipElements[index - 1]?.focus();
        } else if (event.key === "ArrowRight") {
            event.preventDefault();
            if (index < this.chips.length - 1) this.chipElements[index + 1]?.focus();
            else this.inputElement?.focus();
        }
    }

    onContainerClick(event: React.MouseEvent<HTMLDivElement>) {
        this.props.onClick?.(event);
        if (event.target === event.currentTarget || event.target === this.listElement) this.inputElement?.focus();
    }

    onWheel(event: React.WheelEvent<HTMLDivElement>) {
        const list = this.listElement;
        if (!list || this.props.scroll !== ChipsScrollMode.HORIZONTAL || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
        if (list.scrollWidth <= list.clientWidth) return;
        list.scrollLeft += event.deltaY;
    }

    renderChip(chip: ChipValue, index: number) {
        const relay = this.props.attrsRelay ?? {};
        const item = typeof chip === "object" && chip !== null ? chip : null;
        const removable = this.isRemovable(chip) && this.editable;
        const label = this.labelOf(chip);
        const scheme = item?.scheme ?? this.props.scheme;
        const className = Classname.build("noseur-chip", {
            "noseur-chip-removable": removable,
            [`${scheme}-vars`]: !this.props.noStyle && !!scheme,
        }, relay.chip?.className, item?.className);
        const style: React.CSSProperties = { ...(relay.chip?.style ?? {}), ...(item?.style ?? {}) };
        const remove = () => this.removeChip(index, true);
        const removeElement = removable ? (<button type="button" tabIndex={-1} id={relay.remove?.id} style={relay.remove?.style}
            className={Classname.build("noseur-chip-remove", relay.remove?.className)} aria-label={`Remove ${typeof label === "string" ? label : ""}`.trim()}
            onClick={(event) => {
                event.stopPropagation();
                remove();
            }}>
            {this.props.removeIcon ?? (<svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>)}
        </button>) : null;
        const content = (<React.Fragment>
            {item?.icon && <span className="noseur-chip-icon">{item.icon}</span>}
            <span className="noseur-chip-label">{label}</span>
        </React.Fragment>);
        const onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => this.onChipKeyDown(event, index);
        const onClick = (event: React.MouseEvent<HTMLElement>) => this.props.onChipClick?.(chip, index, event);
        const ref = (element: HTMLElement | null) => { this.chipElements[index] = element; };
        const key = `${this.keyOf(chip)}-${index}`;
        const options: ChipTemplateOptions = { chip, index, label, className, style, removable, content, removeElement, remove, onKeyDown, onClick };
        const template = this.props.chipTemplate;
        if (typeof template === "function") {
            return (<React.Fragment key={key}>{(template as ChipTemplateFunction)(chip, options)}</React.Fragment>);
        }
        if (React.isValidElement(template)) {
            const element = template as React.ReactElement<any>;
            const props = element.props ?? {};
            const cloneProps = {
                key,
                ref,
                tabIndex: props.tabIndex ?? 0,
                className: Classname.build(className, props.className),
                style: { ...style, ...(props.style ?? {}) },
                onClick: (event: React.MouseEvent<HTMLElement>) => { props.onClick?.(event); onClick(event); },
                onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => { props.onKeyDown?.(event); if (!event.defaultPrevented) onKeyDown(event); },
            };
            return React.cloneElement(element, cloneProps, props.children ?? content, removeElement);
        }
        return (<span key={key} ref={ref} className={className} style={style} tabIndex={0} onClick={onClick} onKeyDown={onKeyDown}>
            {content}
            {removeElement}
        </span>);
    }

    render() {
        const relay = this.props.attrsRelay ?? {};
        const chips = this.chips;
        const atMax = !!this.props.max && chips.length >= this.props.max;
        const scheme = this.props.scheme;
        const className = Classname.build("noseur-chips", `noseur-chips-scroll-${this.props.scroll}`, {
            "noseur-chips-fill": this.props.fill,
            "noseur-chips-frame": this.props.inputFrame,
            "noseur-chips-readonly": this.props.readOnly,
            "noseur-disabled": !this.props.noStyle && this.props.disabled,
            "noseur-form-bd-cl": !this.props.noStyle && this.props.inputFrame,
            "noseur-chips-highlight": !this.props.noStyle && this.props.highlight,
            [`${scheme}-vars`]: !this.props.noStyle && !!scheme,
        }, this.props.className);
        const listStyle: React.CSSProperties = {
            ...(relay.container?.style ?? {}),
            ...(this.props.maxHeight !== undefined ? { maxHeight: this.props.maxHeight } : {}),
        };
        this.chipElements.length = chips.length;

        return (<div id={this.props.id} key={this.props.key} className={className} style={this.props.style} onClick={this.onContainerClick}
            ref={(element) => { if (element) ObjectHelper.resolveRef(this.props.forwardRef, element); }}>
            <div ref={(element) => { this.listElement = element; }} id={relay.container?.id} style={listStyle}
                className={Classname.build("noseur-chips-list", relay.container?.className)} onWheel={this.onWheel} role="list">
                {chips.map((chip, index) => this.renderChip(chip, index))}
                {this.props.inputFrame && (<input ref={(element) => { this.inputElement = element; }} id={relay.input?.id} style={relay.input?.style}
                    className={Classname.build("noseur-chips-input", relay.input?.className)}
                    value={this.state.input}
                    disabled={this.props.disabled}
                    readOnly={this.props.readOnly || atMax}
                    placeholder={chips.length ? undefined : this.props.placeholder}
                    aria-label={this.props.placeholder}
                    onBlur={this.onInputBlur}
                    onPaste={this.onInputPaste}
                    onChange={this.onInputChange}
                    onKeyDown={this.onInputKeyDown}
                    onFocus={(event) => this.props.onFocus?.(event as any)} />)}
            </div>
            {this.props.name && (<input type="hidden" name={this.props.name} value={chips.map((chip) => this.keyOf(chip)).join(",")} required={this.props.required} />)}
        </div>);
    };

}

export const Chips = ({ ref, ...props }: Partial<ChipsProps>) => (
    <ChipsComponent {...props} forwardRef={ref} />
);
