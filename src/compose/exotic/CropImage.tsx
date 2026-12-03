import "../Composed.css";
import React from "react";
import { Button } from "../../form/Button";
import { Slider } from "../../form/Slider";
import { Scheme } from "../../constants/Scheme";
import { Classname } from "../../utils/Classname";
import { NoseurElement } from "../../constants/Types";
import { ObjectHelper } from "../../utils/ObjectHelper";
import { DragSensor, DragSensorEvent } from "../../sensor/DragSensor";
import { ComponentBaseProps, ComponentElementBasicAttributes } from "../../core/ComponentBaseProps";

export interface CropImageDimension {
    width: number;
    height: number;
}

export interface CropImageLabels {
    crop: NoseurElement;
    cancel: NoseurElement;
    zoomIn: NoseurElement;
    zoomOut: NoseurElement;
}

export const CropImageDefaultLabels: CropImageLabels = {
    crop: "Crop",
    cancel: "Cancel",
    zoomIn: "fa fa-search-plus",
    zoomOut: "fa fa-search-minus",
};

export type CropImageSource = File | Blob | string;

export type CropImageAttributesRelays = {
    frame?: ComponentElementBasicAttributes;
    image?: ComponentElementBasicAttributes;
    controls?: ComponentElementBasicAttributes;
    actions?: ComponentElementBasicAttributes;
}

export interface CropImageManageRef {
    reset: () => void;
    zoom: () => number;
    crop: () => Promise<File | null>;
    setZoom: (zoom: number) => void;
    dimension: () => CropImageDimension | null;
}

export interface CropImageProps extends ComponentBaseProps<HTMLDivElement, CropImageManageRef, CropImageAttributesRelays> {
    width: number;
    height: number;
    maxZoom: number;
    quality: number;
    zoomStep: number;
    fileName: string;
    frameSize: number;
    showGrid: boolean;
    circular: boolean;
    hideZoom: boolean;
    outputType: string;
    hideActions: boolean;
    crossOrigin: string;
    src: CropImageSource;
    labels: Partial<CropImageLabels>;

    onCancel: () => void;
    onError: (error: any) => void;
    onCrop: (file: File) => boolean | void;
    onImageLoad: (dimension: CropImageDimension) => void;
}

interface CropImageState {
    x: number;
    y: number;
    zoom: number;
    url: string | null;
    cropping: boolean;
    natural: CropImageDimension | null;
}

const OUTPUT_TYPES = ["image/png", "image/jpeg", "image/webp"];

export function readImageDimension(source: CropImageSource): Promise<CropImageDimension | null> {
    return new Promise((resolve) => {
        if (typeof Image === "undefined") return resolve(null);
        const isBlob = typeof source !== "string";
        const url = isBlob ? URL.createObjectURL(source as Blob) : source as string;
        const image = new Image();
        const finish = (dimension: CropImageDimension | null) => {
            if (isBlob) URL.revokeObjectURL(url);
            resolve(dimension);
        };
        image.onload = () => finish({ width: image.naturalWidth, height: image.naturalHeight });
        image.onerror = () => finish(null);
        image.src = url;
    });
}

export function isCroppableImage(file: File) {
    return !!file?.type && file.type.startsWith("image/") && file.type !== "image/svg+xml";
}

class CropImageComponent extends React.Component<CropImageProps, CropImageState> {

    public static defaultProps: Partial<CropImageProps> = {
        maxZoom: 4,
        quality: 0.92,
        zoomStep: 0.1,
        frameSize: 320,
        showGrid: true,
        attrsRelay: {},
        scheme: Scheme.PRIMARY,
    };

    state: CropImageState = {
        x: 0,
        y: 0,
        zoom: 1,
        url: null,
        natural: null,
        cropping: false,
    };

    ownedUrl: string | null = null;
    imageElement: HTMLImageElement | null = null;
    frameElement: HTMLDivElement | null = null;
    dragOrigin: { clientX: number; clientY: number; x: number; y: number; } | null = null;

    constructor(props: CropImageProps) {
        super(props);

        this.crop = this.crop.bind(this);
        this.reset = this.reset.bind(this);
        this.onWheel = this.onWheel.bind(this);
        this.onCancel = this.onCancel.bind(this);
        this.onConfirm = this.onConfirm.bind(this);
        this.onKeyDown = this.onKeyDown.bind(this);
        this.onDragEnd = this.onDragEnd.bind(this);
        this.onDragMove = this.onDragMove.bind(this);
        this.onDragStart = this.onDragStart.bind(this);
        this.onImageLoad = this.onImageLoad.bind(this);
        this.onImageError = this.onImageError.bind(this);
        this.onSliderChange = this.onSliderChange.bind(this);
        this.frameRef = this.frameRef.bind(this);
    }

    componentDidMount() {
        ObjectHelper.resolveManageRef(this, {
            crop: this.crop,
            reset: this.reset,
            zoom: () => this.state.zoom,
            setZoom: (zoom: number) => this.zoomTo(zoom),
            dimension: () => this.state.natural,
        });
        this.loadSource();
    }

    componentDidUpdate(prevProps: Readonly<CropImageProps>) {
        if (prevProps.src !== this.props.src) {
            this.loadSource();
            return;
        }
        if (prevProps.width !== this.props.width || prevProps.height !== this.props.height || prevProps.frameSize !== this.props.frameSize) {
            this.reset();
        }
    }

    componentWillUnmount() {
        this.revokeUrl();
        this.frameRef(null);
        ObjectHelper.resolveManageRef(this, null);
    }

    frameRef(element: HTMLDivElement | null) {
        if (this.frameElement === element) return;
        this.frameElement?.removeEventListener("wheel", this.onWheel);
        this.frameElement = element;
        element?.addEventListener("wheel", this.onWheel, { passive: false });
    }

    revokeUrl() {
        if (this.ownedUrl) URL.revokeObjectURL(this.ownedUrl);
        this.ownedUrl = null;
    }

    loadSource() {
        this.revokeUrl();
        const src = this.props.src;
        let url: string | null = null;
        if (typeof src === "string") url = src;
        else if (src) url = this.ownedUrl = URL.createObjectURL(src);
        this.setState({ url, natural: null, zoom: 1, x: 0, y: 0 });
    }

    get output(): CropImageDimension {
        const natural = this.state.natural;
        return {
            width: this.props.width || this.props.height || natural?.width || 1,
            height: this.props.height || this.props.width || natural?.height || 1,
        };
    }

    get frame(): CropImageDimension {
        const output = this.output;
        const size = this.props.frameSize ?? 320;
        const ratio = Math.min(size / output.width, size / output.height);
        return { width: output.width * ratio, height: output.height * ratio };
    }

    get baseScale() {
        const natural = this.state.natural;
        if (!natural) return 1;
        const frame = this.frame;
        return Math.max(frame.width / natural.width, frame.height / natural.height);
    }

    scaleFor(zoom: number) {
        return this.baseScale * zoom;
    }

    clampPosition(x: number, y: number, zoom: number) {
        const natural = this.state.natural;
        if (!natural) return { x, y };
        const frame = this.frame;
        const scale = this.scaleFor(zoom);
        const minX = frame.width - natural.width * scale;
        const minY = frame.height - natural.height * scale;
        return {
            x: Math.min(0, Math.max(minX, x)),
            y: Math.min(0, Math.max(minY, y)),
        };
    }

    clampZoom(zoom: number) {
        return Math.min(Math.max(1, this.props.maxZoom ?? 4), Math.max(1, zoom));
    }

    reset() {
        const natural = this.state.natural;
        if (!natural) return;
        const frame = this.frame;
        const scale = this.scaleFor(1);
        this.setState({
            zoom: 1,
            x: (frame.width - natural.width * scale) / 2,
            y: (frame.height - natural.height * scale) / 2,
        });
    }

    zoomTo(value: number, anchor?: { x: number; y: number; }) {
        if (!this.state.natural) return;
        const zoom = this.clampZoom(value);
        const frame = this.frame;
        const point = anchor ?? { x: frame.width / 2, y: frame.height / 2 };
        const previousScale = this.scaleFor(this.state.zoom);
        const nextScale = this.scaleFor(zoom);
        const imageX = (point.x - this.state.x) / previousScale;
        const imageY = (point.y - this.state.y) / previousScale;
        const position = this.clampPosition(point.x - imageX * nextScale, point.y - imageY * nextScale, zoom);
        this.setState({ zoom, ...position });
    }

    pan(dx: number, dy: number) {
        this.setState((state) => this.clampPosition(state.x + dx, state.y + dy, state.zoom));
    }

    onImageLoad(event: React.SyntheticEvent<HTMLImageElement>) {
        const image = event.currentTarget;
        const natural = { width: image.naturalWidth, height: image.naturalHeight };
        this.setState({ natural }, this.reset);
        this.props.onImageLoad?.(natural);
    }

    onImageError(event: React.SyntheticEvent<HTMLImageElement>) {
        this.props.onError?.(event);
    }

    onWheel(event: WheelEvent) {
        if (!this.state.natural || this.props.disabled) return;
        event.preventDefault();
        const rect = this.frameElement!.getBoundingClientRect();
        const step = (this.props.zoomStep ?? 0.1) * (event.deltaY < 0 ? 1 : -1);
        this.zoomTo(this.state.zoom + step, { x: event.clientX - rect.left, y: event.clientY - rect.top });
    }

    onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
        if (!this.state.natural || this.props.disabled) return;
        const distance = event.shiftKey ? 40 : 10;
        const step = this.props.zoomStep ?? 0.1;
        const actions: Record<string, () => void> = {
            ArrowLeft: () => this.pan(distance, 0),
            ArrowRight: () => this.pan(-distance, 0),
            ArrowUp: () => this.pan(0, distance),
            ArrowDown: () => this.pan(0, -distance),
            "+": () => this.zoomTo(this.state.zoom + step),
            "=": () => this.zoomTo(this.state.zoom + step),
            "-": () => this.zoomTo(this.state.zoom - step),
            "0": () => this.reset(),
            Enter: () => this.onConfirm(),
            Escape: () => this.onCancel(),
        };
        const action = actions[event.key];
        if (!action) return;
        event.preventDefault();
        action();
    }

    pointerOf(event?: DragSensorEvent) {
        const pointer = event?.event as any;
        return { clientX: pointer?.clientX ?? 0, clientY: pointer?.clientY ?? 0 };
    }

    onDragStart(event?: DragSensorEvent) {
        this.dragOrigin = { ...this.pointerOf(event), x: this.state.x, y: this.state.y };
    }

    onDragMove(event?: DragSensorEvent) {
        const origin = this.dragOrigin;
        if (!origin) return;
        const pointer = this.pointerOf(event);
        const position = this.clampPosition(origin.x + pointer.clientX - origin.clientX, origin.y + pointer.clientY - origin.clientY, this.state.zoom);
        if (position.x !== this.state.x || position.y !== this.state.y) this.setState(position);
    }

    onDragEnd(event?: DragSensorEvent) {
        this.onDragMove(event);
        this.dragOrigin = null;
    }

    onSliderChange(event: any) {
        const percent = Number(event?.value ?? 0);
        const maxZoom = Math.max(1, this.props.maxZoom ?? 4);
        this.zoomTo(1 + (percent / 100) * (maxZoom - 1));
    }

    resolveOutputType() {
        if (this.props.outputType) return this.props.outputType;
        const type = (this.props.src as Blob)?.type;
        return OUTPUT_TYPES.includes(type) ? type : "image/png";
    }

    resolveFileName(type: string) {
        const extension = type.split("/")[1] === "jpeg" ? "jpg" : type.split("/")[1];
        const original = this.props.fileName ?? (this.props.src as File)?.name ?? "cropped-image";
        const base = original.includes(".") ? original.slice(0, original.lastIndexOf(".")) : original;
        return `${base}.${extension}`;
    }

    crop(): Promise<File | null> {
        const natural = this.state.natural;
        const image = this.imageElement;
        if (!natural || !image) return Promise.resolve(null);
        const output = this.output;
        const frame = this.frame;
        const scale = this.scaleFor(this.state.zoom);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(output.width);
        canvas.height = Math.round(output.height);
        const context = canvas.getContext("2d");
        if (!context) return Promise.resolve(null);
        const type = this.resolveOutputType();
        if (type === "image/jpeg") {
            context.fillStyle = "#ffffff";
            context.fillRect(0, 0, canvas.width, canvas.height);
        }
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.drawImage(image, -this.state.x / scale, -this.state.y / scale, frame.width / scale, frame.height / scale, 0, 0, canvas.width, canvas.height);
        return new Promise((resolve) => {
            try {
                canvas.toBlob((blob) => {
                    if (!blob) return resolve(null);
                    resolve(new File([blob], this.resolveFileName(type), { type, lastModified: Date.now() }));
                }, type, this.props.quality);
            } catch (error) {
                this.props.onError?.(error);
                resolve(null);
            }
        });
    }

    async onConfirm() {
        if (this.state.cropping || !this.state.natural) return;
        this.setState({ cropping: true });
        const file = await this.crop();
        this.setState({ cropping: false });
        if (file) this.props.onCrop?.(file);
    }

    onCancel() {
        this.props.onCancel?.();
    }

    renderLabel(label: NoseurElement, iconOnly: boolean) {
        if (!iconOnly || typeof label !== "string") return label;
        return (<i className={label} />);
    }

    renderControls() {
        if (this.props.hideZoom) return null;
        const relay = this.props.attrsRelay?.controls;
        const labels = { ...CropImageDefaultLabels, ...(this.props.labels ?? {}) };
        const maxZoom = Math.max(1, this.props.maxZoom ?? 4);
        const percent = maxZoom === 1 ? 0 : ((this.state.zoom - 1) / (maxZoom - 1)) * 100;
        const step = this.props.zoomStep ?? 0.1;
        const disabled = this.props.disabled || !this.state.natural;

        return (<div id={relay?.id} style={relay?.style} className={Classname.build("noseur-crop-image-controls", relay?.className)}>
            <button type="button" className="noseur-crop-image-zoom-button" disabled={disabled} aria-label="Zoom out"
                onClick={() => this.zoomTo(this.state.zoom - step)}>{this.renderLabel(labels.zoomOut, true)}</button>
            <Slider className="noseur-crop-image-zoom" scheme={this.props.scheme} value={percent} disabled={disabled} onChange={this.onSliderChange} />
            <button type="button" className="noseur-crop-image-zoom-button" disabled={disabled} aria-label="Zoom in"
                onClick={() => this.zoomTo(this.state.zoom + step)}>{this.renderLabel(labels.zoomIn, true)}</button>
        </div>);
    }

    renderActions() {
        if (this.props.hideActions) return null;
        const relay = this.props.attrsRelay?.actions;
        const labels = { ...CropImageDefaultLabels, ...(this.props.labels ?? {}) };

        return (<div id={relay?.id} style={relay?.style} className={Classname.build("noseur-crop-image-actions", relay?.className)}>
            <Button text={labels.cancel as any} scheme={Scheme.SECONDARY} outlined onClick={this.onCancel} />
            <Button text={labels.crop as any} scheme={this.props.scheme} leftIcon={this.state.cropping ? "fa fa-spinner fa-spin" : "fa fa-crop"}
                disabled={this.props.disabled || !this.state.natural || this.state.cropping} onClick={this.onConfirm} />
        </div>);
    }

    render() {
        const relay = this.props.attrsRelay ?? {};
        const frame = this.frame;
        const natural = this.state.natural;
        const scale = this.scaleFor(this.state.zoom);
        const output = this.output;
        const className = Classname.build("noseur-crop-image", {
            "noseur-disabled": this.props.disabled,
            [`${this.props.scheme}-vars`]: !this.props.noStyle && !!this.props.scheme,
        }, this.props.className);
        const frameClassName = Classname.build("noseur-crop-image-frame", {
            "noseur-crop-image-circular": this.props.circular,
            "noseur-crop-image-loading": !natural,
        }, relay.frame?.className);
        const imageStyle: React.CSSProperties = {
            ...(relay.image?.style ?? {}),
            width: natural ? natural.width * scale : undefined,
            height: natural ? natural.height * scale : undefined,
            transform: `translate3d(${this.state.x}px, ${this.state.y}px, 0)`,
            visibility: natural ? undefined : "hidden",
        };

        return (<div ref={this.props.forwardRef as React.ForwardedRef<HTMLDivElement>} id={this.props.id} style={this.props.style} className={className}>
            <div ref={this.frameRef} id={relay.frame?.id} className={frameClassName} tabIndex={this.props.disabled ? -1 : 0} onKeyDown={this.onKeyDown}
                style={{ ...(relay.frame?.style ?? {}), width: frame.width, height: frame.height }} role="group"
                aria-label={`Crop area ${Math.round(output.width)} by ${Math.round(output.height)}`}>
                <DragSensor className="noseur-crop-image-surface" draggable={!this.props.disabled && !!natural} style={{ width: "100%", height: "100%" }}
                    onDragEventStart={this.onDragStart} onDragEvent={this.onDragMove} onDragEventEnd={this.onDragEnd}>
                    {this.state.url && (<img ref={(element) => { this.imageElement = element; }} id={relay.image?.id} src={this.state.url} alt=""
                        crossOrigin={this.props.crossOrigin as any} draggable={false} onLoad={this.onImageLoad} onError={this.onImageError}
                        className={Classname.build("noseur-crop-image-image", relay.image?.className)} style={imageStyle} />)}
                </DragSensor>
                {this.props.showGrid && (<div className="noseur-crop-image-grid" aria-hidden="true">
                    <span /><span /><span /><span />
                </div>)}
                {!natural && (<i className="noseur-crop-image-spinner fa fa-spinner fa-spin" aria-hidden="true" />)}
            </div>
            <span className="noseur-crop-image-dimension">{Math.round(output.width)} &times; {Math.round(output.height)}</span>
            {this.renderControls()}
            {this.renderActions()}
        </div>);
    };

}

export const CropImage = ({ ref, ...props }: Partial<CropImageProps>) => (
    <CropImageComponent {...props} forwardRef={ref} />
);
