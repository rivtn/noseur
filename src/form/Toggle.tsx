
import "./Form.css";
import React from "react";
import { Scheme } from "../constants/Scheme";
import { Classname } from "../utils/Classname";
import { Alignment } from "../constants/Alignment";
import { ObjectHelper } from "../utils/ObjectHelper";
import { MicroBuilder } from "../utils/MicroBuilder";
import { BareInputManageRef } from "./Input";
import { NoseurElement, NoseurLabel } from "../constants/Types";
import { ComponentBaseProps, ComponentElementBasicAttributes } from "../core/ComponentBaseProps";

export enum ToggleSize {
    SMALL = "small",
    MEDIUM = "medium",
    LARGE = "large",
}

export interface ToggleChangeEvent {
    value: any;
    checked: boolean;
    event: React.SyntheticEvent<HTMLElement>;
}

export type ToggleAttributesRelays = {
    track?: ComponentElementBasicAttributes;
    thumb?: ComponentElementBasicAttributes;
    input?: ComponentElementBasicAttributes;
}

export interface ToggleManageRef extends BareInputManageRef<boolean> {
    toggle: () => void;
    focus: () => void;
    checked: () => boolean;
}

export interface ToggleProps extends ComponentBaseProps<HTMLLabelElement, ToggleManageRef, ToggleAttributesRelays> {
    value: any;
    uncheckedValue: any;
    checked: boolean;
    readOnly: boolean;
    required: boolean;
    size: ToggleSize;
    label: NoseurLabel;
    highlight: boolean;
    alignLabel: Alignment;
    defaultChecked: boolean;
    onText: NoseurElement;
    offText: NoseurElement;
    checkedIcon: NoseurElement;
    uncheckedIcon: NoseurElement;
    uncheckedScheme: Scheme;

    onChecked: (checked: boolean) => boolean | void;
    onToggleChange: (event: ToggleChangeEvent) => void;
}

interface ToggleState {
    checked: boolean;
}

class ToggleComponent extends React.Component<ToggleProps, ToggleState> {

    public static defaultProps: Partial<ToggleProps> = {
        value: true,
        attrsRelay: {},
        uncheckedValue: false,
        scheme: Scheme.PRIMARY,
        size: ToggleSize.MEDIUM,
        alignLabel: Alignment.RIGHT,
    };

    state: ToggleState = {
        checked: !!(this.props.checked ?? this.props.defaultChecked),
    };

    trackElement: HTMLSpanElement | null = null;

    constructor(props: ToggleProps) {
        super(props);

        this.onClick = this.onClick.bind(this);
        this.onKeyDown = this.onKeyDown.bind(this);
    }

    componentDidMount() {
        ObjectHelper.resolveManageRef(this, {
            checked: () => this.checked,
            value: () => this.checked,
            focus: () => this.trackElement?.focus(),
            toggle: () => this.setChecked(!this.checked),
            clear: () => this.setChecked(false),
            setValue: (checked: boolean) => this.setChecked(!!checked),
        });
    }

    componentDidUpdate(prevProps: Readonly<ToggleProps>) {
        if (this.props.checked !== prevProps.checked && this.props.checked !== undefined && !!this.props.checked !== this.state.checked) {
            this.setState({ checked: !!this.props.checked });
        }
    }

    componentWillUnmount() {
        ObjectHelper.resolveManageRef(this, null);
    }

    get checked() {
        return this.props.checked !== undefined ? !!this.props.checked : this.state.checked;
    }

    get interactive() {
        return !this.props.readOnly && !this.props.disabled;
    }

    setChecked(checked: boolean, event?: React.SyntheticEvent<HTMLElement>) {
        if (checked === this.checked) return;
        if (this.props.onChecked?.(checked) === true) return;
        if (this.props.checked === undefined) this.setState({ checked });
        const value = checked ? this.props.value : this.props.uncheckedValue;
        this.props.onToggleChange?.({ checked, value, event: event as any });
        this.props.onChange?.({ ...(event ?? {}), checked, value } as any);
    }

    onClick(event: React.MouseEvent<HTMLLabelElement>) {
        this.props.onClick?.(event);
        event.preventDefault();
        if (!this.interactive) return;
        this.setChecked(!this.checked, event);
        this.trackElement?.focus();
    }

    onKeyDown(event: React.KeyboardEvent<HTMLSpanElement>) {
        this.props.onKeyDown?.(event as any);
        if (!this.interactive) return;
        if (event.key === " " || event.key === "Enter") {
            event.preventDefault();
            this.setChecked(!this.checked, event);
        } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            event.preventDefault();
            this.setChecked(event.key === "ArrowRight", event);
        }
    }

    render() {
        const checked = this.checked;
        const relay = this.props.attrsRelay ?? {};
        const scheme = checked ? this.props.scheme : (this.props.uncheckedScheme ?? null);
        const label = MicroBuilder.buildLabel(this.props.label, {
            scheme: this.props.scheme,
            relativeAlignment: this.props.alignLabel,
        });
        const className = Classname.build("noseur-toggle", `noseur-toggle-${this.props.size}`, {
            "noseur-toggle-checked": checked,
            "noseur-toggle-readonly": this.props.readOnly,
            "noseur-disabled": !this.props.noStyle && this.props.disabled,
            "noseur-fl-d-c-r": this.props.alignLabel === Alignment.TOP,
            "noseur-fl-d-r-r": this.props.alignLabel === Alignment.LEFT,
            "noseur-fl-d-c": this.props.alignLabel === Alignment.BOTTOM,
        }, this.props.className);
        const trackClassName = Classname.build("noseur-toggle-track", {
            "noseur-toggle-highlight": this.props.highlight,
            [`${scheme}-vars`]: !this.props.noStyle && !!scheme,
            [`${this.props.scheme}-bd-3px-bx-sw-fc`]: !this.props.noStyle && !!this.props.scheme,
        }, relay.track?.className);
        const thumbContent = checked ? this.props.checkedIcon : this.props.uncheckedIcon;
        const eventProps = ObjectHelper.extractEventProps(this.props, ["onChecked", "onToggleChange", "onChange", "onClick", "onKeyDown"]);

        return (<label {...eventProps} ref={this.props.forwardRef as React.ForwardedRef<HTMLLabelElement>} id={this.props.id} key={this.props.key}
            className={className} style={this.props.style} onClick={this.onClick}>
            <span ref={(element) => { this.trackElement = element; }} id={relay.track?.id} className={trackClassName} style={relay.track?.style}
                role="switch" aria-checked={checked} aria-readonly={this.props.readOnly} aria-disabled={this.props.disabled} aria-required={this.props.required}
                tabIndex={this.props.disabled ? -1 : 0} onKeyDown={this.onKeyDown}>
                {(this.props.onText || this.props.offText) && (<span className="noseur-toggle-text" aria-hidden="true">
                    {checked ? this.props.onText : this.props.offText}
                </span>)}
                <span id={relay.thumb?.id} className={Classname.build("noseur-toggle-thumb", relay.thumb?.className)} style={relay.thumb?.style}>
                    {thumbContent}
                </span>
            </span>
            {label}
            <input type="checkbox" className={Classname.build("noseur-toggle-input", relay.input?.className)} id={relay.input?.id} style={relay.input?.style}
                name={this.props.name} value={String(this.props.value)} checked={checked} required={this.props.required} disabled={this.props.disabled}
                tabIndex={-1} aria-hidden="true" readOnly onChange={() => { }} />
        </label>);
    };

}

export const Toggle = ({ ref, ...props }: Partial<ToggleProps>) => (
    <ToggleComponent {...props} forwardRef={ref} />
);
