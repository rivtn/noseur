
import "../Composed.css";
import React from "react";
import { Scheme } from "../../constants/Scheme";
import { Classname } from "../../utils/Classname";
import { ObjectHelper } from "../../utils/ObjectHelper";
import { MarkdownHelper } from "../../utils/MarkdownHelper";
import { BareInputManageRef, InputOnFirstInputCompleteHandler, InputOnInputCompleteHandler } from "../../form/Input";
import { ComponentBaseProps, ComponentElementBasicAttributes, ComponentRenderType } from "../../core/ComponentBaseProps";
import { ColorPicker, ColorPickerManageRef, ColorPickerProps } from "./ColorPicker";
import { ColorHelper } from "../../utils/ColorHelper";
import { Color } from "../../constants/Types";

export enum RichTextMode {
    RICH = "rich",
    MARKDOWN = "markdown",
}

export enum RichTextColorPicker {
    NOSEUR = "noseur",
    BROWSER = "browser",
}

export enum RichTextTool {
    Separator = "|",
    Heading = "heading",
    Bold = "bold",
    Italic = "italic",
    Underline = "underline",
    TextColor = "textColor",
    BackgroundColor = "backgroundColor",
    AlignLeft = "alignLeft",
    AlignCenter = "alignCenter",
    AlignRight = "alignRight",
    AlignJustify = "alignJustify",
    BulletList = "bulletList",
    NumberedList = "numberedList",
    Link = "link",
    Image = "image",
    CodeBlock = "codeBlock",
    Quote = "quote",
    ModeToggle = "modeToggle",
}

export const RichTextDefaultToolbar: RichTextTool[] = [
    RichTextTool.Heading, RichTextTool.Separator,
    RichTextTool.Bold, RichTextTool.Italic, RichTextTool.Underline, RichTextTool.Separator,
    RichTextTool.TextColor, RichTextTool.BackgroundColor, RichTextTool.Separator,
    RichTextTool.AlignLeft, RichTextTool.AlignCenter, RichTextTool.AlignRight, RichTextTool.AlignJustify, RichTextTool.Separator,
    RichTextTool.BulletList, RichTextTool.NumberedList, RichTextTool.Separator,
    RichTextTool.Link, RichTextTool.Image, RichTextTool.CodeBlock, RichTextTool.Quote, RichTextTool.Separator,
    RichTextTool.ModeToggle,
];

export const RichTextDefaultLabels = {
    [RichTextTool.Heading]: "Text style",
    [RichTextTool.Bold]: "Bold",
    [RichTextTool.Italic]: "Italic",
    [RichTextTool.Underline]: "Underline",
    [RichTextTool.TextColor]: "Text color",
    [RichTextTool.BackgroundColor]: "Text background",
    [RichTextTool.AlignLeft]: "Align left",
    [RichTextTool.AlignCenter]: "Align center",
    [RichTextTool.AlignRight]: "Align right",
    [RichTextTool.AlignJustify]: "Justify",
    [RichTextTool.BulletList]: "Bulleted list",
    [RichTextTool.NumberedList]: "Numbered list",
    [RichTextTool.Link]: "Link",
    [RichTextTool.Image]: "Image",
    [RichTextTool.CodeBlock]: "Code block",
    [RichTextTool.Quote]: "Quote",
    [RichTextTool.ModeToggle]: "Toggle markdown",
    paragraph: "Paragraph",
    headingLevel: "Heading",
    url: "URL",
    text: "Text",
    alt: "Alt text",
    apply: "Apply",
    cancel: "Cancel",
    remove: "Remove",
    upload: "Upload",
    imageUrlPlaceholder: "https://… or data:image/…",
    linkUrlPlaceholder: "https://…",
};

export type RichTextLabels = typeof RichTextDefaultLabels;

export type RichTextAttributesRelays = {
    tool?: ComponentElementBasicAttributes;
    panel?: ComponentElementBasicAttributes;
    editor?: ComponentElementBasicAttributes;
    toolbar?: ComponentElementBasicAttributes;
    markdown?: ComponentElementBasicAttributes;
    colorPicker?: Partial<ColorPickerProps>;
}

export interface RichTextManageRef extends BareInputManageRef<string> {
    focus: () => void;
    getHtml: () => string;
    getValue: () => string;
    toggleMode: () => void;
    getMode: () => RichTextMode;
    setMode: (mode: RichTextMode) => void;
    insertLink: (href: string, text?: string) => void;
    insertImage: (src: string, alt?: string) => void;
}

export interface RichTextProps extends ComponentBaseProps<HTMLDivElement, RichTextManageRef, RichTextAttributesRelays> {
    fill: boolean;
    value: string;
    readOnly: boolean;
    required: boolean;
    highlight: boolean;
    mode: RichTextMode;
    borderless: boolean;
    hideToolbar: boolean;
    placeholder: string;
    defaultValue: string;
    pasteMarkdown: boolean;
    toolbar: RichTextTool[];
    labels: Partial<RichTextLabels>;
    defaultMode: RichTextMode;
    allowImageUpload: boolean;
    colorPicker: RichTextColorPicker;
    minHeight: number | string;
    maxHeight: number | string;

    onInputComplete: InputOnInputCompleteHandler | undefined;
    onFirstInput: InputOnFirstInputCompleteHandler | undefined;
    onModeChange: ((mode: RichTextMode) => void) | undefined;
    onInputEmpty: React.FormEventHandler<HTMLElement> | undefined;
}

type RichTextPanel = { type: "link" | "image"; url: string; text: string; editing: boolean; };

interface RichTextState {
    empty: boolean;
    block: string;
    mode: RichTextMode;
    markdown: string;
    textColor: string;
    backgroundColor: string;
    panel: RichTextPanel | null;
    pickerTool: RichTextTool.TextColor | RichTextTool.BackgroundColor | null;
    active: Record<string, boolean>;
}

const BLOCK_SELECTOR = "h1,h2,h3,h4,h5,h6,pre,blockquote,p,li,div";
const ACTIVE_COMMANDS: Record<string, string> = {
    [RichTextTool.Bold]: "bold",
    [RichTextTool.Italic]: "italic",
    [RichTextTool.Underline]: "underline",
    [RichTextTool.AlignLeft]: "justifyLeft",
    [RichTextTool.AlignCenter]: "justifyCenter",
    [RichTextTool.AlignRight]: "justifyRight",
    [RichTextTool.AlignJustify]: "justifyFull",
    [RichTextTool.BulletList]: "insertUnorderedList",
    [RichTextTool.NumberedList]: "insertOrderedList",
};

const Icon = ({ children }: { children: React.ReactNode }) => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

const ICONS: Partial<Record<RichTextTool, React.ReactNode>> = {
    [RichTextTool.AlignLeft]: <Icon><path d="M4 6h16M4 10h10M4 14h16M4 18h10" /></Icon>,
    [RichTextTool.AlignCenter]: <Icon><path d="M4 6h16M7 10h10M4 14h16M7 18h10" /></Icon>,
    [RichTextTool.AlignRight]: <Icon><path d="M4 6h16M10 10h10M4 14h16M10 18h10" /></Icon>,
    [RichTextTool.AlignJustify]: <Icon><path d="M4 6h16M4 10h16M4 14h16M4 18h16" /></Icon>,
    [RichTextTool.BulletList]: <Icon><path d="M9 7h11M9 12h11M9 17h11" /><circle cx="4.5" cy="7" r="1" fill="currentColor" /><circle cx="4.5" cy="12" r="1" fill="currentColor" /><circle cx="4.5" cy="17" r="1" fill="currentColor" /></Icon>,
    [RichTextTool.NumberedList]: <Icon><path d="M10 7h10M10 12h10M10 17h10M4 5.5l1.5-1V9.5M3.5 14h2.5l-2.5 3.5h2.5" strokeWidth="1.6" /></Icon>,
    [RichTextTool.Link]: <Icon><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1" /><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" /></Icon>,
    [RichTextTool.Image]: <Icon><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="10" r="1.5" /><path d="M21 16l-5-5-8 8" /></Icon>,
    [RichTextTool.CodeBlock]: <Icon><path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12" /></Icon>,
    [RichTextTool.Quote]: <Icon><path d="M9 11H5V7h4v4c0 3-1.5 5-4 6M19 11h-4V7h4v4c0 3-1.5 5-4 6" /></Icon>,
    [RichTextTool.ModeToggle]: <Icon><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M6 15V9l2.5 3L11 9v6M16.5 9v6M14 12.5l2.5 2.5 2.5-2.5" /></Icon>,
};

class RichTextComponent extends React.Component<RichTextProps, RichTextState> {

    public static defaultProps: Partial<RichTextProps> = {
        attrsRelay: {},
        minHeight: 150,
        pasteMarkdown: true,
        allowImageUpload: true,
        colorPicker: RichTextColorPicker.NOSEUR,
        scheme: Scheme.STATELESS,
        defaultMode: RichTextMode.RICH,
        toolbar: RichTextDefaultToolbar,
    };

    state: RichTextState = {
        block: "p",
        active: {},
        panel: null,
        pickerTool: null,
        textColor: "#e53935",
        backgroundColor: "#fff59d",
        markdown: this.props.value ?? this.props.defaultValue ?? "",
        empty: !(this.props.value ?? this.props.defaultValue ?? "").trim(),
        mode: this.props.mode ?? this.props.defaultMode ?? RichTextMode.RICH,
    };

    frame: number = 0;
    lastValue: string = "";
    savedRange: Range | null = null;
    editorElement: HTMLDivElement | null = null;
    markdownElement: HTMLTextAreaElement | null = null;
    hiddenElement: HTMLInputElement | null = null;
    containerElement: HTMLDivElement | null = null;
    panelInputElement: HTMLInputElement | null = null;
    pendingColor: string | null = null;
    colorPickerOpen: boolean = false;
    colorPickerManageRef: ColorPickerManageRef | null = null;

    constructor(props: RichTextProps) {
        super(props);

        this.onBlur = this.onBlur.bind(this);
        this.onDrop = this.onDrop.bind(this);
        this.onPaste = this.onPaste.bind(this);
        this.onKeyUp = this.onKeyUp.bind(this);
        this.onKeyDown = this.onKeyDown.bind(this);
        this.applyPanel = this.applyPanel.bind(this);
        this.closePanel = this.closePanel.bind(this);
        this.onEditorInput = this.onEditorInput.bind(this);
        this.onEditorFocus = this.onEditorFocus.bind(this);
        this.onMarkdownInput = this.onMarkdownInput.bind(this);
        this.onSelectionChange = this.onSelectionChange.bind(this);
        this.onColorPickerHide = this.onColorPickerHide.bind(this);
        this.onColorPickerSelect = this.onColorPickerSelect.bind(this);
    }

    componentDidMount() {
        this.renderEditorHtml(this.state.markdown);
        this.lastValue = this.state.markdown;
        document.addEventListener("selectionchange", this.onSelectionChange);
        ObjectHelper.resolveManageRef(this, {
            clear: () => this.setValue("", false),
            value: () => this.getValue(),
            getValue: () => this.getValue(),
            getHtml: () => this.getHtml(),
            getMode: () => this.state.mode,
            setMode: (mode: RichTextMode) => this.setMode(mode),
            toggleMode: () => this.toggleMode(),
            focus: () => this.focus(),
            setValue: (value: string) => this.setValue(value ?? "", true),
            insertLink: (href: string, text?: string) => this.insertLink(href, text),
            insertImage: (src: string, alt?: string) => this.insertImage(src, alt),
        });
    }

    componentDidUpdate(prevProps: Readonly<RichTextProps>, _: Readonly<RichTextState>) {
        if (this.props.mode !== prevProps.mode && this.props.mode && this.props.mode !== this.state.mode) {
            this.setMode(this.props.mode);
        }
        if (this.props.value !== prevProps.value && this.props.value !== undefined && this.props.value !== this.getValue()) {
            this.setValue(this.props.value, false);
        }
    }

    componentWillUnmount() {
        if (this.frame) cancelAnimationFrame(this.frame);
        document.removeEventListener("selectionchange", this.onSelectionChange);
        ObjectHelper.resolveManageRef(this, null);
    }

    get labels(): RichTextLabels {
        return { ...RichTextDefaultLabels, ...(this.props.labels ?? {}) };
    }

    get editable() {
        return !this.props.readOnly && !this.props.disabled;
    }

    getValue(): string {
        if (this.state.mode === RichTextMode.MARKDOWN) return this.state.markdown;
        if (!this.editorElement) return this.state.markdown;
        return this.isEditorEmpty() ? "" : MarkdownHelper.fromHtml(this.editorElement);
    }

    getHtml(): string {
        if (this.state.mode === RichTextMode.MARKDOWN) return MarkdownHelper.toHtml(this.state.markdown);
        return this.editorElement?.innerHTML ?? "";
    }

    setValue(value: string, reportComplete: boolean) {
        this.renderEditorHtml(value);
        this.lastValue = value;
        this.setState({ markdown: value, empty: !value.trim() }, () => {
            this.updateActiveState();
            if (reportComplete && !this.props.readOnly) this.props.onInputComplete?.(value);
        });
    }

    renderEditorHtml(markdown: string) {
        if (!this.editorElement) return;
        this.editorElement.innerHTML = MarkdownHelper.toHtml(markdown);
    }

    focus() {
        if (this.state.mode === RichTextMode.MARKDOWN) this.markdownElement?.focus();
        else this.restoreSelection();
    }

    setMode(mode: RichTextMode) {
        if (mode === this.state.mode) return;
        this.closePanel();
        if (mode === RichTextMode.MARKDOWN) {
            const markdown = this.getValue();
            this.setState({ mode, markdown, empty: !markdown.trim() }, () => this.props.onModeChange?.(mode));
            return;
        }
        this.renderEditorHtml(this.state.markdown);
        this.savedRange = null;
        this.setState({ mode, empty: this.isEditorEmpty() }, () => {
            this.updateActiveState();
            this.props.onModeChange?.(mode);
        });
    }

    toggleMode() {
        this.setMode(this.state.mode === RichTextMode.RICH ? RichTextMode.MARKDOWN : RichTextMode.RICH);
    }

    isEditorEmpty() {
        if (!this.editorElement) return true;
        return !(this.editorElement.textContent ?? "").replace(/​/g, "").trim() && !this.editorElement.querySelector("img,hr,table,pre,li");
    }

    selectionInsideEditor(): Range | null {
        const selection = window.getSelection();
        if (!selection || !selection.rangeCount || !this.editorElement) return null;
        const range = selection.getRangeAt(0);
        return this.editorElement.contains(range.commonAncestorContainer) ? range : null;
    }

    saveSelection() {
        const range = this.selectionInsideEditor();
        if (range) this.savedRange = range.cloneRange();
    }

    restoreSelection() {
        if (!this.editorElement) return;
        this.editorElement.focus({ preventScroll: true });
        const selection = window.getSelection();
        if (!selection) return;
        if (this.savedRange && this.editorElement.contains(this.savedRange.commonAncestorContainer)) {
            selection.removeAllRanges();
            selection.addRange(this.savedRange);
            return;
        }
        if (this.selectionInsideEditor()) return;
        const range = document.createRange();
        range.selectNodeContents(this.editorElement);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
    }

    closestInEditor(selector: string): HTMLElement | null {
        const range = this.selectionInsideEditor() ?? this.savedRange;
        if (!range || !this.editorElement) return null;
        let node: Node | null = range.startContainer;
        if (node.nodeType !== Node.ELEMENT_NODE) node = node.parentNode;
        const found = (node as HTMLElement | null)?.closest?.(selector) as HTMLElement | null;
        return found && this.editorElement.contains(found) && found !== this.editorElement ? found : null;
    }

    onSelectionChange() {
        if (this.state.mode !== RichTextMode.RICH || !this.selectionInsideEditor()) return;
        this.saveSelection();
        if (this.frame) return;
        this.frame = requestAnimationFrame(() => {
            this.frame = 0;
            this.updateActiveState();
        });
    }

    updateActiveState() {
        if (this.state.mode !== RichTextMode.RICH || !this.selectionInsideEditor()) return;
        const active: Record<string, boolean> = {};
        Object.entries(ACTIVE_COMMANDS).forEach(([tool, command]) => {
            try { active[tool] = document.queryCommandState(command); } catch { active[tool] = false; }
        });
        const blockElement = this.closestInEditor("h1,h2,h3,h4,h5,h6,pre,blockquote,p");
        const block = blockElement?.tagName.toLowerCase() ?? "p";
        active[RichTextTool.CodeBlock] = !!this.closestInEditor("pre");
        active[RichTextTool.Quote] = !!this.closestInEditor("blockquote");
        active[RichTextTool.Link] = !!this.closestInEditor("a");
        const changed = block !== this.state.block || Object.keys(active).some((key) => !!active[key] !== !!this.state.active[key]);
        if (changed) this.setState({ active, block });
    }

    execute(command: string, value?: string) {
        if (!this.editable) return;
        this.restoreSelection();
        try {
            document.execCommand(command, false, value);
        } catch {
            return;
        }
        this.saveSelection();
        this.handleContentChange();
    }

    executeWithCss(command: string, value: string) {
        if (!this.editable) return;
        this.restoreSelection();
        try {
            document.execCommand("styleWithCSS", false, "true");
            document.execCommand(command, false, value);
        } finally {
            document.execCommand("styleWithCSS", false, "false");
        }
        this.saveSelection();
        this.handleContentChange();
    }

    insertHtml(html: string) {
        if (!this.editable || !html) return;
        this.execute("insertHTML", html);
    }

    insertLink(href: string, text?: string) {
        const url = this.normalizeUrl(href);
        if (!url || !MarkdownHelper.isSafeUrl(url)) return;
        const label = text?.trim() || url;
        this.insertHtml(`<a href="${MarkdownHelper.escapeHtml(url)}">${MarkdownHelper.escapeHtml(label)}</a>&nbsp;`);
    }

    insertImage(src: string, alt?: string) {
        const url = src.trim();
        if (!url || !MarkdownHelper.isSafeUrl(url, true)) return;
        this.insertHtml(`<img src="${MarkdownHelper.escapeHtml(url)}" alt="${MarkdownHelper.escapeHtml(alt ?? "")}">`);
    }

    normalizeUrl(url: string) {
        const value = url.trim();
        if (!value) return "";
        if (/^[a-z][a-z0-9+.-]*:/i.test(value) || /^[/#?.]/.test(value)) return value;
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return `mailto:${value}`;
        return `https://${value}`;
    }

    toggleBlock(tag: "pre" | "blockquote") {
        if (!this.editable) return;
        const current = this.closestInEditor(tag);
        if (!current) {
            this.execute("formatBlock", `<${tag}>`);
            return;
        }
        if (tag === "pre") {
            this.execute("formatBlock", "<p>");
            return;
        }
        const fragment = document.createDocumentFragment();
        let paragraph: HTMLElement | null = null;
        Array.from(current.childNodes).forEach((child) => {
            const isBlock = child.nodeType === Node.ELEMENT_NODE && (child as HTMLElement).matches(BLOCK_SELECTOR + ",ul,ol,hr,table");
            if (isBlock) {
                paragraph = null;
                fragment.appendChild(child);
                return;
            }
            if (!paragraph) {
                paragraph = document.createElement("p");
                fragment.appendChild(paragraph);
            }
            paragraph.appendChild(child);
        });
        const first = fragment.firstChild;
        current.replaceWith(fragment);
        if (first) {
            const range = document.createRange();
            range.selectNodeContents(first);
            range.collapse(false);
            const selection = window.getSelection();
            selection?.removeAllRanges();
            selection?.addRange(range);
            this.saveSelection();
        }
        this.handleContentChange();
    }

    openPanel(type: "link" | "image") {
        if (!this.editable) return;
        this.saveSelection();
        let url = "";
        let text = "";
        let editing = false;
        if (type === "link") {
            const anchor = this.closestInEditor("a") as HTMLAnchorElement | null;
            if (anchor) {
                url = anchor.getAttribute("href") ?? "";
                text = anchor.textContent ?? "";
                editing = true;
            } else {
                text = this.savedRange?.toString() ?? "";
            }
        }
        this.setState({ panel: { type, url, text, editing } }, () => this.panelInputElement?.focus());
    }

    closePanel() {
        if (!this.state.panel) return;
        this.setState({ panel: null });
    }

    applyPanel(remove = false) {
        const panel = this.state.panel;
        if (!panel) return;
        this.setState({ panel: null });
        if (panel.type === "image") {
            this.insertImage(panel.url, panel.text);
            return;
        }
        const anchor = this.closestInEditor("a") as HTMLAnchorElement | null;
        if (remove || !panel.url.trim()) {
            if (anchor) {
                this.selectNode(anchor);
                this.execute("unlink");
            }
            return;
        }
        const url = this.normalizeUrl(panel.url);
        if (!MarkdownHelper.isSafeUrl(url)) return;
        if (anchor) {
            anchor.setAttribute("href", url);
            if (panel.text.trim() && panel.text !== anchor.textContent) anchor.textContent = panel.text;
            this.handleContentChange();
            return;
        }
        const selectedText = this.savedRange?.toString() ?? "";
        if (selectedText && (!panel.text.trim() || panel.text === selectedText)) {
            this.execute("createLink", url);
            return;
        }
        this.restoreSelection();
        this.insertLink(url, panel.text);
    }

    selectNode(node: Node) {
        const range = document.createRange();
        range.selectNodeContents(node);
        this.savedRange = range;
    }

    readImageFile(file: File): Promise<string> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(file);
        });
    }

    async insertImageFiles(files: File[]) {
        for (const file of files) {
            try {
                const src = await this.readImageFile(file);
                this.insertImage(src, file.name.replace(/\.[^.]+$/, ""));
            } catch {
                continue;
            }
        }
    }

    handleContentChange(event?: React.FormEvent<HTMLElement>) {
        const empty = this.isEditorEmpty();
        const value = this.getValue();
        const hadValue = !!this.lastValue.trim();
        if (this.props.onFirstInput && !hadValue && !empty) this.props.onFirstInput(value);
        if (this.props.onInputEmpty && hadValue && empty && event) this.props.onInputEmpty(event);
        this.lastValue = value;
        if (this.hiddenElement) this.hiddenElement.value = value;
        if (empty !== this.state.empty) this.setState({ empty });
        this.props.onChange?.({ value, target: this.containerElement } as any);
        this.updateActiveState();
    }

    onEditorInput(event: React.FormEvent<HTMLDivElement>) {
        this.props.onInput?.(event as any);
        this.handleContentChange(event);
    }

    onMarkdownInput(event: React.ChangeEvent<HTMLTextAreaElement>) {
        const markdown = event.target.value;
        const hadValue = !!this.lastValue.trim();
        if (this.props.onFirstInput && !hadValue && markdown.trim()) this.props.onFirstInput(markdown);
        if (this.props.onInputEmpty && hadValue && !markdown.trim()) this.props.onInputEmpty(event);
        this.lastValue = markdown;
        this.setState({ markdown, empty: !markdown.trim() });
        this.props.onChange?.({ value: markdown, target: this.containerElement } as any);
    }

    onEditorFocus(event: React.FocusEvent<HTMLDivElement>) {
        this.props.onFocus?.(event);
        try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch { }
    }

    onBlur(event: React.FocusEvent<HTMLElement>) {
        this.props.onBlur?.(event as any);
        const next = event.relatedTarget as Node | null;
        if (next && this.containerElement?.contains(next)) return;
        if (this.colorPickerOpen) return;
        if (!this.props.readOnly) this.props.onInputComplete?.(this.getValue());
    }

    onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
        this.props.onKeyDown?.(event);
        if (event.defaultPrevented || !this.editable) return;
        const modifier = event.ctrlKey || event.metaKey;
        if (modifier && event.key.toLowerCase() === "k") {
            event.preventDefault();
            this.openPanel("link");
            return;
        }
        if (event.key === "Tab") {
            if (this.closestInEditor("pre")) {
                event.preventDefault();
                this.execute("insertText", "    ");
                return;
            }
            if (this.closestInEditor("li")) {
                event.preventDefault();
                this.execute(event.shiftKey ? "outdent" : "indent");
            }
        }
    }

    onKeyUp(event: React.KeyboardEvent<HTMLDivElement>) {
        this.props.onKeyUp?.(event);
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !this.props.readOnly) {
            this.props.onInputComplete?.(this.getValue());
        }
    }

    onPaste(event: React.ClipboardEvent<HTMLDivElement>) {
        this.props.onPaste?.(event);
        if (event.defaultPrevented || !this.editable) return;
        const data = event.clipboardData;
        const html = data.getData("text/html");
        const text = data.getData("text/plain");
        const images = Array.from(data.files ?? []).filter((file) => file.type.startsWith("image/"));
        if (images.length && (!html || !/<img/i.test(html))) {
            event.preventDefault();
            this.insertImageFiles(images);
            return;
        }
        if (this.closestInEditor("pre")) {
            event.preventDefault();
            this.execute("insertText", text);
            return;
        }
        if (html) {
            event.preventDefault();
            this.insertHtml(this.unwrapSingleParagraph(MarkdownHelper.sanitizeHtml(html, false)));
            return;
        }
        if (!text) return;
        event.preventDefault();
        if (this.props.pasteMarkdown) {
            this.insertHtml(this.unwrapSingleParagraph(MarkdownHelper.toHtml(text)));
            return;
        }
        this.execute("insertText", text);
    }

    onDrop(event: React.DragEvent<HTMLDivElement>) {
        this.props.onDrop?.(event);
        if (event.defaultPrevented || !this.editable) return;
        const images = Array.from(event.dataTransfer?.files ?? []).filter((file) => file.type.startsWith("image/"));
        if (!images.length) return;
        event.preventDefault();
        const caret = (document as any).caretRangeFromPoint?.(event.clientX, event.clientY)
            ?? (() => {
                const position = (document as any).caretPositionFromPoint?.(event.clientX, event.clientY);
                if (!position) return null;
                const range = document.createRange();
                range.setStart(position.offsetNode, position.offset);
                return range;
            })();
        if (caret && this.editorElement?.contains(caret.startContainer)) this.savedRange = caret;
        this.insertImageFiles(images);
    }

    unwrapSingleParagraph(html: string) {
        const match = html.match(/^<p>([\s\S]*)<\/p>$/);
        return match && !/<\/?p[\s>]/i.test(match[1]) ? match[1] : html;
    }

    renderToolButton(tool: RichTextTool, content: React.ReactNode, action: () => void, active = false, extraClassName?: string) {
        const label = (this.labels as any)[tool] as string;
        const disabled = !this.editable || (this.state.mode === RichTextMode.MARKDOWN && tool !== RichTextTool.ModeToggle);
        const className = Classname.build("noseur-rich-text-tool", extraClassName, {
            "noseur-rich-text-tool-active": active,
        }, this.props.attrsRelay?.tool?.className);

        return (<button key={tool} type="button" className={className} style={this.props.attrsRelay?.tool?.style}
            title={label} aria-label={label} aria-pressed={active} disabled={disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={action}>
            {content}
        </button>);
    }

    applyColor(tool: RichTextTool.TextColor | RichTextTool.BackgroundColor, value: string) {
        const isText = tool === RichTextTool.TextColor;
        this.setState(isText ? { textColor: value } as any : { backgroundColor: value } as any);
        this.executeWithCss(isText ? "foreColor" : "hiliteColor", value);
    }

    colorToCss(color: Color) {
        const hex = "#" + [color.rgb.r, color.rgb.g, color.rgb.b].map((part) => Math.round(part).toString(16).padStart(2, "0")).join("");
        const alpha = color.alpha ?? 1;
        return alpha < 1 ? hex + Math.round(alpha * 255).toString(16).padStart(2, "0") : hex;
    }

    openColorPicker(event: React.MouseEvent<HTMLElement>, tool: RichTextTool.TextColor | RichTextTool.BackgroundColor) {
        const current = tool === RichTextTool.TextColor ? this.state.textColor : this.state.backgroundColor;
        const color = ColorHelper.hexToColor(current) as Color;
        const target = event.currentTarget.closest(".noseur-rich-text-color-tool") as HTMLElement ?? event.currentTarget;
        if (this.colorPickerOpen && this.state.pickerTool !== tool) {
            if (this.state.pickerTool && this.pendingColor) this.applyColor(this.state.pickerTool, this.pendingColor);
            this.pendingColor = null;
            this.setState({ pickerTool: tool });
            if (color) this.colorPickerManageRef?.setColor(color);
            return;
        }
        this.pendingColor = null;
        this.setState({ pickerTool: tool });
        this.colorPickerManageRef?.toggle(event.nativeEvent, target, color ? [color] : undefined);
    }

    onColorPickerSelect({ color }: { color: Color; }) {
        const tool = this.state.pickerTool;
        if (!tool || !color) return;
        const value = this.colorToCss(color);
        this.pendingColor = value;
        this.setState(tool === RichTextTool.TextColor ? { textColor: value } as any : { backgroundColor: value } as any);
        this.props.attrsRelay?.colorPicker?.onSelectColor?.({ color } as any);
    }

    onColorPickerHide() {
        this.colorPickerOpen = false;
        const tool = this.state.pickerTool;
        const value = this.pendingColor;
        this.pendingColor = null;
        this.props.attrsRelay?.colorPicker?.attrsRelay?.popover?.onHide?.();
        if (tool && value) this.applyColor(tool, value);
    }

    renderColorPicker() {
        if (this.props.colorPicker !== RichTextColorPicker.NOSEUR || !this.props.toolbar?.some((tool) => tool === RichTextTool.TextColor || tool === RichTextTool.BackgroundColor)) return null;
        const relay = this.props.attrsRelay?.colorPicker ?? {};

        return (<ColorPicker {...relay} type={ComponentRenderType.POPOVER}
            className={Classname.build("noseur-rich-text-color-picker", relay.className)}
            manageRef={(manageRef: ColorPickerManageRef | null) => {
                this.colorPickerManageRef = manageRef;
                ObjectHelper.resolveRef(relay.manageRef as any, manageRef as any);
            }}
            attrsRelay={{
                ...(relay.attrsRelay ?? {}),
                popover: {
                    ...(relay.attrsRelay?.popover ?? {}),
                    onShow: () => {
                        this.colorPickerOpen = true;
                        relay.attrsRelay?.popover?.onShow?.();
                    },
                    onHide: this.onColorPickerHide,
                },
            }}
            onSelectColor={this.onColorPickerSelect as any} />);
    }

    renderColorTool(tool: RichTextTool.TextColor | RichTextTool.BackgroundColor) {
        const isText = tool === RichTextTool.TextColor;
        const color = isText ? this.state.textColor : this.state.backgroundColor;
        const label = this.labels[tool];
        const disabled = !this.editable || this.state.mode === RichTextMode.MARKDOWN;
        const apply = (value: string) => this.applyColor(tool, value);
        const className = Classname.build("noseur-rich-text-tool noseur-rich-text-color-tool", {
            "noseur-rich-text-tool-disabled": disabled,
        }, this.props.attrsRelay?.tool?.className);

        return (<span key={tool} className={className} style={this.props.attrsRelay?.tool?.style} title={label}>
            <button type="button" className="noseur-rich-text-color-apply" aria-label={label} disabled={disabled}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => apply(color)}>
                <span className={isText ? "noseur-rich-text-color-letter" : "noseur-rich-text-color-letter noseur-rich-text-color-highlight"}
                    style={isText ? { borderBottomColor: color } : { backgroundColor: color }}>A</span>
            </button>
            {this.props.colorPicker === RichTextColorPicker.NOSEUR
                ? (<button type="button" className="noseur-rich-text-color-choose" aria-label={label} aria-haspopup="dialog" disabled={disabled}
                    aria-expanded={this.colorPickerOpen && this.state.pickerTool === tool}
                    onMouseDown={(event) => {
                        event.preventDefault();
                        this.saveSelection();
                    }}
                    onClick={(event) => this.openColorPicker(event, tool)}>
                    <span className="noseur-rich-text-caret" aria-hidden="true" />
                </button>)
                : (<label className="noseur-rich-text-color-choose" onMouseDown={() => this.saveSelection()}>
                <span className="noseur-rich-text-caret" aria-hidden="true" />
                <input type="color" value={color.slice(0, 7)} disabled={disabled} aria-label={label}
                    onChange={(event) => this.setState(isText ? { textColor: event.target.value } as any : { backgroundColor: event.target.value } as any)}
                    ref={(element) => {
                        if (!element || (element as any).__noseurBound) return;
                        (element as any).__noseurBound = true;
                        element.addEventListener("change", () => apply(element.value));
                    }} />
            </label>)}
        </span>);
    }

    renderHeadingTool() {
        const label = this.labels[RichTextTool.Heading];
        const disabled = !this.editable || this.state.mode === RichTextMode.MARKDOWN;
        const value = /^h[1-6]$/.test(this.state.block) ? this.state.block : "p";

        return (<select key={RichTextTool.Heading} value={value} disabled={disabled} title={label} aria-label={label}
            className={Classname.build("noseur-rich-text-tool noseur-rich-text-heading", this.props.attrsRelay?.tool?.className)}
            onMouseDown={() => this.saveSelection()}
            onChange={(event) => this.execute("formatBlock", `<${event.target.value}>`)}>
            <option value="p">{this.labels.paragraph}</option>
            {[1, 2, 3, 4, 5, 6].map((level) => (<option key={level} value={`h${level}`}>{`${this.labels.headingLevel} ${level}`}</option>))}
        </select>);
    }

    renderTool(tool: RichTextTool, index: number) {
        const active = !!this.state.active[tool];
        switch (tool) {
            case RichTextTool.Separator:
                return (<span key={`separator-${index}`} className="noseur-rich-text-separator" aria-hidden="true" />);
            case RichTextTool.Heading:
                return this.renderHeadingTool();
            case RichTextTool.Bold:
                return this.renderToolButton(tool, <b>B</b>, () => this.execute("bold"), active);
            case RichTextTool.Italic:
                return this.renderToolButton(tool, <i style={{ fontFamily: "serif", fontSize: 16 }}>I</i>, () => this.execute("italic"), active);
            case RichTextTool.Underline:
                return this.renderToolButton(tool, <u>U</u>, () => this.execute("underline"), active);
            case RichTextTool.TextColor:
            case RichTextTool.BackgroundColor:
                return this.renderColorTool(tool);
            case RichTextTool.AlignLeft:
                return this.renderToolButton(tool, ICONS[tool], () => this.execute("justifyLeft"), active);
            case RichTextTool.AlignCenter:
                return this.renderToolButton(tool, ICONS[tool], () => this.execute("justifyCenter"), active);
            case RichTextTool.AlignRight:
                return this.renderToolButton(tool, ICONS[tool], () => this.execute("justifyRight"), active);
            case RichTextTool.AlignJustify:
                return this.renderToolButton(tool, ICONS[tool], () => this.execute("justifyFull"), active);
            case RichTextTool.BulletList:
                return this.renderToolButton(tool, ICONS[tool], () => this.execute("insertUnorderedList"), active);
            case RichTextTool.NumberedList:
                return this.renderToolButton(tool, ICONS[tool], () => this.execute("insertOrderedList"), active);
            case RichTextTool.Link:
                return this.renderToolButton(tool, ICONS[tool], () => this.openPanel("link"), active || this.state.panel?.type === "link");
            case RichTextTool.Image:
                return this.renderToolButton(tool, ICONS[tool], () => this.openPanel("image"), this.state.panel?.type === "image");
            case RichTextTool.CodeBlock:
                return this.renderToolButton(tool, ICONS[tool], () => this.toggleBlock("pre"), active);
            case RichTextTool.Quote:
                return this.renderToolButton(tool, ICONS[tool], () => this.toggleBlock("blockquote"), active);
            case RichTextTool.ModeToggle:
                return this.renderToolButton(tool, ICONS[tool], () => this.toggleMode(), this.state.mode === RichTextMode.MARKDOWN, "noseur-rich-text-mode-toggle");
        }
        return null;
    }

    renderToolbar() {
        if (this.props.hideToolbar || !this.props.toolbar?.length) return null;
        const className = Classname.build("noseur-rich-text-toolbar", this.props.attrsRelay?.toolbar?.className);
        return (<div className={className} style={this.props.attrsRelay?.toolbar?.style} id={this.props.attrsRelay?.toolbar?.id} role="toolbar">
            {this.props.toolbar.map((tool, index) => this.renderTool(tool, index))}
        </div>);
    }

    renderPanel() {
        const panel = this.state.panel;
        if (!panel) return null;
        const labels = this.labels;
        const isLink = panel.type === "link";
        const update = (changes: Partial<RichTextPanel>) => this.setState({ panel: { ...panel, ...changes } });
        const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
            if (event.key === "Enter") { event.preventDefault(); this.applyPanel(); }
            if (event.key === "Escape") { event.preventDefault(); this.closePanel(); this.restoreSelection(); }
        };
        const className = Classname.build("noseur-rich-text-panel", this.props.attrsRelay?.panel?.className);

        return (<div className={className} style={this.props.attrsRelay?.panel?.style} id={this.props.attrsRelay?.panel?.id}>
            <input ref={(element) => { this.panelInputElement = element; }} className="noseur-input noseur-rich-text-panel-input"
                type="text" value={panel.url} aria-label={labels.url}
                placeholder={isLink ? labels.linkUrlPlaceholder : labels.imageUrlPlaceholder}
                onChange={(event) => update({ url: event.target.value })} onKeyDown={onKeyDown} />
            <input className="noseur-input noseur-rich-text-panel-input" type="text" value={panel.text}
                placeholder={isLink ? labels.text : labels.alt} aria-label={isLink ? labels.text : labels.alt}
                onChange={(event) => update({ text: event.target.value })} onKeyDown={onKeyDown} />
            {!isLink && this.props.allowImageUpload && (<label className="noseur-rich-text-panel-button">
                {labels.upload}
                <input type="file" accept="image/*" multiple hidden onChange={(event) => {
                    const files = Array.from(event.target.files ?? []);
                    event.target.value = "";
                    if (!files.length) return;
                    this.setState({ panel: null });
                    this.insertImageFiles(files);
                }} />
            </label>)}
            <button type="button" className="noseur-rich-text-panel-button noseur-rich-text-panel-primary" onClick={() => this.applyPanel()}>{labels.apply}</button>
            {isLink && panel.editing && (<button type="button" className="noseur-rich-text-panel-button" onClick={() => this.applyPanel(true)}>{labels.remove}</button>)}
            <button type="button" className="noseur-rich-text-panel-button" onClick={() => { this.closePanel(); this.restoreSelection(); }}>{labels.cancel}</button>
        </div>);
    }

    render() {
        const isMarkdown = this.state.mode === RichTextMode.MARKDOWN;
        const eventProps = ObjectHelper.extractEventProps(this.props, [
            "onChange", "onInput", "onBlur", "onFocus", "onKeyDown", "onKeyUp", "onPaste", "onDrop",
            "onInputComplete", "onFirstInput", "onInputEmpty", "onModeChange",
        ]);
        const scheme = this.props.scheme && this.props.scheme !== Scheme.STATELESS ? this.props.scheme : null;
        const className = Classname.build("noseur-rich-text", {
            "noseur-wd-100-pct": this.props.fill,
            "noseur-no-bd": this.props.borderless,
            "noseur-disabled": this.props.disabled,
            "noseur-rich-text-readonly": this.props.readOnly,
            "noseur-rich-text-markdown-mode": isMarkdown,
            "noseur-skeleton": this.props.scheme === Scheme.SKELETON,
        }, (!this.props.noStyle && scheme) ? `${scheme}-vars` : null,
            (!this.props.noStyle && scheme && this.props.highlight) ? `${scheme}-bd-cl` : null,
            this.props.className);
        const areaStyle: React.CSSProperties = {
            minHeight: this.props.minHeight,
            maxHeight: this.props.maxHeight,
        };
        const editorRelay = this.props.attrsRelay?.editor;
        const markdownRelay = this.props.attrsRelay?.markdown;

        return (<React.Fragment>
            <div {...eventProps} id={this.props.id} key={this.props.key} style={this.props.style} className={className}
            ref={(element) => {
                this.containerElement = element;
                if (element) ObjectHelper.resolveRef(this.props.forwardRef, element);
            }}>
            {this.renderToolbar()}
            {this.renderPanel()}
            <div id={editorRelay?.id} ref={(element) => { this.editorElement = element; }}
                className={Classname.build("noseur-rich-text-editor", { "noseur-rich-text-empty": this.state.empty }, editorRelay?.className)}
                style={{ ...areaStyle, ...(editorRelay?.style ?? {}), display: isMarkdown ? "none" : undefined }}
                contentEditable={this.editable && !isMarkdown}
                suppressContentEditableWarning
                role="textbox"
                aria-multiline="true"
                aria-required={this.props.required}
                aria-readonly={this.props.readOnly}
                aria-placeholder={this.props.placeholder}
                data-placeholder={this.props.placeholder}
                spellCheck
                onBlur={this.onBlur}
                onDrop={this.onDrop}
                onPaste={this.onPaste}
                onKeyUp={this.onKeyUp}
                onKeyDown={this.onKeyDown}
                onInput={this.onEditorInput}
                onFocus={this.onEditorFocus} />
            {isMarkdown && (<textarea id={markdownRelay?.id} ref={(element) => { this.markdownElement = element; }}
                className={Classname.build("noseur-rich-text-markdown", markdownRelay?.className)}
                style={{ ...areaStyle, ...(markdownRelay?.style ?? {}) }}
                name={this.props.name}
                value={this.state.markdown}
                spellCheck={false}
                readOnly={this.props.readOnly}
                disabled={this.props.disabled}
                required={this.props.required}
                placeholder={this.props.placeholder}
                onBlur={this.onBlur}
                onChange={this.onMarkdownInput}
                onKeyUp={(event) => this.props.onKeyUp?.(event as any)}
                onKeyDown={(event) => this.props.onKeyDown?.(event as any)} />)}
            {!isMarkdown && this.props.name && (<input type="hidden" name={this.props.name} defaultValue={this.lastValue} ref={(element) => { this.hiddenElement = element; }} />)}
            </div>
            {this.renderColorPicker()}
        </React.Fragment>);
    };

}

export const RichText = ({ ref, ...props }: Partial<RichTextProps>) => (
    <RichTextComponent {...props} forwardRef={ref} />
);
