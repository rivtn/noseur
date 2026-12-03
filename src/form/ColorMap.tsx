
import React from "react";
import { Classname } from "../utils/Classname";
import { ColorHelper } from "../utils/ColorHelper";
import { ObjectHelper } from "../utils/ObjectHelper";
import { Alignment } from "../constants/Alignment";
import { Orientation } from "../constants/Orientation";
import { Color, ColorEventHandler, NoseurElement } from "../constants/Types";
import { ComponentBaseProps, ComponentElementBasicAttributes } from "../core/ComponentBaseProps";
import { ColorSlider, ColorSliderGradient, ColorSliderProps } from "../compose/exotic/ColorSlider";

type Hsb = { h: number; s: number; b: number; };

export type ColorMapAttributesRelays = {
    map?: {
        size: number;
    } & ComponentElementBasicAttributes;
    indicator?: ComponentElementBasicAttributes;
    slider?: Partial<ColorSliderProps>;
    alpha?: Partial<ColorSliderProps>;
}

export interface ColorMapManageRef {
    reset: () => void;
    getColor: () => Color;
    setColor: (color: Color) => void;
}

export interface ColorMapProps extends ComponentBaseProps<HTMLDivElement, ColorMapManageRef, ColorMapAttributesRelays> {
    hex: string;
    color: Color;
    hideMap: boolean;
    hideAlpha: boolean;
    hideSlider: boolean;
    reportOnDrag: boolean;
    alignAlpha: Alignment;
    alignSlider: Alignment;
    indicator: NoseurElement;
    mapWidth: number | string;
    mapHeight: number | string;

    onSelectColor: ColorEventHandler;
}

interface ColorMapState {
    hsb: Hsb;
    alpha: number;
}

const SIDES = [Alignment.TOP, Alignment.LEFT, Alignment.RIGHT, Alignment.BOTTOM];

class ColorMapComponent extends React.Component<ColorMapProps, ColorMapState> {

    public static defaultProps: Partial<ColorMapProps> = {
        mapWidth: 180,
        mapHeight: 180,
        hex: "#000000",
        reportOnDrag: true,
        alignAlpha: Alignment.RIGHT,
        alignSlider: Alignment.RIGHT,
    };

    state: ColorMapState = this.resolveStateFromProps();

    frame: number = 0;
    dragging: boolean = false;
    pendingHsb: Hsb | null = null;
    mapElement: HTMLDivElement | null = null;
    indicatorElement: HTMLDivElement | null = null;

    constructor(props: ColorMapProps) {
        super(props);

        this.onIndicatorKeyUp = this.onIndicatorKeyUp.bind(this);
        this.onIndicatorKeyDown = this.onIndicatorKeyDown.bind(this);
        this.onMapPointerUp = this.onMapPointerUp.bind(this);
        this.onMapPointerDown = this.onMapPointerDown.bind(this);
        this.onMapPointerMove = this.onMapPointerMove.bind(this);
    }

    componentDidMount() {
        ObjectHelper.resolveManageRef(this, {
            getColor: () => this.buildColor(),
            setColor: (color: Color) => this.setState(this.resolveStateFromColor(color)),
            reset: () => this.setState(this.resolveStateFromProps()),
        });
    }

    componentWillUnmount() {
        this.cancelFrame();
    }

    componentDidUpdate(prevProps: Readonly<ColorMapProps>, _: Readonly<ColorMapState>) {
        if (this.dragging) return;
        if (this.props.hex === prevProps.hex && this.props.color === prevProps.color) return;
        const color = (this.props.color !== prevProps.color && this.props.color)
            ? this.props.color
            : ColorHelper.hexToColor(this.props.hex);
        if (!color) return;
        const current = this.buildColor();
        if (color.hex?.toLowerCase() === current.hex.toLowerCase() && color.alpha === current.alpha) return;
        this.setState(this.resolveStateFromColor(color));
    }

    resolveStateFromProps(): ColorMapState {
        return this.resolveStateFromColor(this.props.color ?? ColorHelper.hexToColor(this.props.hex ?? "#000000")!);
    }

    resolveStateFromColor(color: Color): ColorMapState {
        const hsb = color.hsb ?? ColorHelper.hexToHsb(color.hex);
        const previousHue = this.state?.hsb?.h ?? 0;
        return {
            alpha: color.alpha ?? 1,
            hsb: ColorHelper.normalizeHsB({
                s: hsb.s,
                b: hsb.b,
                h: (hsb.s === 0 || hsb.b === 0) ? previousHue : hsb.h,
            }),
        };
    }

    buildColor(hsb: Hsb = this.state.hsb, alpha: number = this.state.alpha): Color {
        return ColorHelper.hsbToColor(hsb, alpha)!;
    }

    updateColor(hsb: Hsb, alpha: number, report: boolean) {
        const previousColor = this.buildColor();
        const color = this.buildColor(hsb, alpha);
        if (report) {
            this.props.onChange && this.props.onChange({ value: { color, previousColor } } as any);
            if (this.props.onSelectColor && this.props.onSelectColor({ color, previousColor }) === true) return;
        }
        this.setState({ hsb, alpha });
    }

    hsbFromPointer(event: React.PointerEvent<HTMLDivElement>): Hsb | undefined {
        if (!this.mapElement) return;
        const rect = this.mapElement.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = Math.max(0, Math.min(rect.width, event.clientX - rect.left));
        const y = Math.max(0, Math.min(rect.height, event.clientY - rect.top));
        return ColorHelper.normalizeHsB({
            h: this.state.hsb.h,
            s: (x / rect.width) * 100,
            b: 100 - ((y / rect.height) * 100),
        });
    }

    cancelFrame() {
        if (!this.frame) return;
        cancelAnimationFrame(this.frame);
        this.frame = 0;
    }

    paintIndicator(hsb: Hsb) {
        if (!this.indicatorElement) return;
        this.indicatorElement.style.left = `${hsb.s}%`;
        this.indicatorElement.style.top = `${100 - hsb.b}%`;
        this.indicatorElement.style.setProperty("--noseurColorMapIndicatorColor", ColorHelper.hsbToHex(hsb));
    }

    scheduleUpdate(hsb: Hsb) {
        this.pendingHsb = hsb;
        this.paintIndicator(hsb);
        if (this.frame) return;
        this.frame = requestAnimationFrame(() => {
            this.frame = 0;
            const pending = this.pendingHsb;
            this.pendingHsb = null;
            if (pending) this.updateColor(pending, this.state.alpha, this.props.reportOnDrag);
        });
    }

    onMapPointerDown(event: React.PointerEvent<HTMLDivElement>) {
        if (event.button !== 0) return;
        event.preventDefault();
        this.dragging = true;
        this.indicatorElement?.focus({ preventScroll: true });
        event.currentTarget.setPointerCapture?.(event.pointerId);
        const hsb = this.hsbFromPointer(event);
        if (hsb) this.scheduleUpdate(hsb);
    }

    onMapPointerMove(event: React.PointerEvent<HTMLDivElement>) {
        if (!this.dragging) return;
        const hsb = this.hsbFromPointer(event);
        if (hsb) this.scheduleUpdate(hsb);
    }

    onMapPointerUp(event: React.PointerEvent<HTMLDivElement>) {
        if (!this.dragging) return;
        this.dragging = false;
        this.cancelFrame();
        event.currentTarget.releasePointerCapture?.(event.pointerId);
        const hsb = this.hsbFromPointer(event) ?? this.pendingHsb ?? this.state.hsb;
        this.pendingHsb = null;
        this.updateColor(hsb, this.state.alpha, true);
    }

    resolveSide(alignment: Alignment) {
        return SIDES.includes(alignment) ? alignment : Alignment.RIGHT;
    }

    onIndicatorKeyDown(event: React.KeyboardEvent<HTMLElement>) {
        const step = event.shiftKey ? 10 : 1;
        const deltas: Record<string, [number, number]> = {
            ArrowUp: [0, step],
            ArrowDown: [0, -step],
            ArrowLeft: [-step, 0],
            ArrowRight: [step, 0],
        };
        const delta = deltas[event.key];
        if (!delta) return;
        event.preventDefault();
        const hsb = ColorHelper.normalizeHsB({
            h: this.state.hsb.h,
            s: this.state.hsb.s + delta[0],
            b: this.state.hsb.b + delta[1],
        });
        this.updateColor(hsb, this.state.alpha, this.props.reportOnDrag);
    }

    onIndicatorKeyUp(event: React.KeyboardEvent<HTMLElement>) {
        if (this.props.reportOnDrag || !event.key.startsWith("Arrow")) return;
        this.updateColor(this.state.hsb, this.state.alpha, true);
    }

    renderIndicator() {
        const hex = this.buildColor().hex;
        const style: any = {
            "--noseurColorMapIndicatorColor": hex,
            ...(this.props.attrsRelay?.indicator?.style ?? {}),
            left: `${this.state.hsb.s}%`,
            top: `${100 - this.state.hsb.b}%`,
        };
        const className = Classname.build("noseur-color-map-indicator", {
            "noseur-color-map-indicator-default": !this.props.indicator,
            [`${this.props.attrsRelay?.indicator?.scheme}-vars`]: !!this.props.attrsRelay?.indicator?.scheme,
        }, this.props.attrsRelay?.indicator?.className);

        return (<div className={className} style={style} id={this.props.attrsRelay?.indicator?.id}
            ref={(r) => { this.indicatorElement = r; }}
            tabIndex={0}
            role="slider"
            aria-valuetext={hex}
            aria-label="Saturation and brightness"
            onKeyUp={this.onIndicatorKeyUp}
            onKeyDown={this.onIndicatorKeyDown}>
            {this.props.indicator}
        </div>);
    }

    renderMap() {
        if (this.props.hideMap) return;

        const className = Classname.build("noseur-color-map-map", this.props.attrsRelay?.map?.className);
        const style: React.CSSProperties = {
            width: this.props.attrsRelay?.map?.size ?? this.props.mapWidth,
            height: this.props.attrsRelay?.map?.size ?? this.props.mapHeight,
            ...(this.props.attrsRelay?.map?.style ?? {}),
            backgroundColor: ColorHelper.hsbToHex({ h: this.state.hsb.h, s: 100, b: 100 }),
        };

        return (<div className={className} style={style} id={this.props.attrsRelay?.map?.id} key="map"
            ref={(r: any) => this.mapElement = r}
            onPointerUp={this.onMapPointerUp}
            onPointerDown={this.onMapPointerDown}
            onPointerMove={this.onMapPointerMove}
            onPointerCancel={this.onMapPointerUp}>
            <div className="noseur-color-map-map-gradient" />
            {this.renderIndicator()}
        </div>);
    }

    renderSlider(side: Alignment) {
        const vertical = side === Alignment.LEFT || side === Alignment.RIGHT;
        const length = vertical ? this.props.mapHeight : this.props.mapWidth;
        const relay = this.props.attrsRelay?.slider ?? {};
        const hex = this.buildColor().hex;

        return (<ColorSlider {...relay} key="slider"
            hue={hex}
            reportOnDrag={relay.reportOnDrag ?? this.props.reportOnDrag}
            primaryColor={ColorHelper.hsbToHex({ h: this.state.hsb.h, s: 100, b: 100 })}
            orientation={vertical ? Orientation.VERTICAL : Orientation.HORIZONTAL}
            colorGradient={vertical ? ColorSliderGradient.RAINBOW_VERTICAL : ColorSliderGradient.RAINBOW_HORIZONTAL}
            className={Classname.build("noseur-color-map-slider", relay.className)}
            style={{ [vertical ? "height" : "width"]: length, ...(relay.style ?? {}) }}
            onSelectColor={({ color }) => {
                this.updateColor({ ...this.state.hsb, h: color.hsb.h }, this.state.alpha, true);
            }} />);
    }

    renderAlpha(side: Alignment) {
        const vertical = side === Alignment.LEFT || side === Alignment.RIGHT;
        const length = vertical ? this.props.mapHeight : this.props.mapWidth;
        const relay = this.props.attrsRelay?.alpha ?? {};

        return (<ColorSlider {...relay} key="alpha"
            alpha={this.state.alpha}
            primaryColor={this.buildColor().hex}
            reportOnDrag={relay.reportOnDrag ?? this.props.reportOnDrag}
            orientation={vertical ? Orientation.VERTICAL : Orientation.HORIZONTAL}
            colorGradient={vertical ? ColorSliderGradient.TRANSPARENT_VERTICAL : ColorSliderGradient.TRANSPARENT_HORIZONTAL}
            className={Classname.build("noseur-color-map-alpha", relay.className)}
            style={{ [vertical ? "height" : "width"]: length, ...(relay.style ?? {}) }}
            onSelectColor={({ color }) => {
                this.updateColor(this.state.hsb, +color.alpha.toFixed(2), true);
            }} />);
    }

    render() {
        const map = this.renderMap();
        const elements: Record<string, React.ReactNode[]> = {
            [Alignment.TOP]: [], [Alignment.LEFT]: [], [Alignment.RIGHT]: [], [Alignment.BOTTOM]: [],
        };
        if (!this.props.hideSlider) {
            const side = this.resolveSide(this.props.alignSlider);
            elements[side].push(this.renderSlider(side));
        }
        if (!this.props.hideAlpha) {
            const side = this.resolveSide(this.props.alignAlpha);
            elements[side].push(this.renderAlpha(side));
        }
        const className = Classname.build("noseur-color-map", this.props.className);
        const style: React.CSSProperties = {
            ...(this.props.style ?? {}),
        };
        const ref = (r: HTMLDivElement) => {
            if (!r) return;
            ObjectHelper.resolveRef(this.props.forwardRef, r);
        };

        return (<div ref={ref} className={className} style={style} id={this.props.id} key={this.props.key}>
            {elements[Alignment.TOP].length > 0 && (<div className="noseur-color-map-horizontal">{elements[Alignment.TOP]}</div>)}
            <div className="noseur-color-map-center">
                {elements[Alignment.LEFT]}
                {map}
                {elements[Alignment.RIGHT]}
            </div>
            {elements[Alignment.BOTTOM].length > 0 && (<div className="noseur-color-map-horizontal">{elements[Alignment.BOTTOM]}</div>)}
        </div>);
    };

}

export const ColorMap = ({ ref, ...props }: Partial<ColorMapProps>) => (
    <ColorMapComponent {...props} forwardRef={ref} />
);
