
type Placeholders = string[];

const BLOCK_TAGS = new Set(["p", "div", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "blockquote", "pre", "hr", "table", "thead", "tbody", "tfoot", "tr", "th", "td"]);
const ALLOWED_TAGS = new Set([
    "p", "div", "br", "b", "strong", "i", "em", "u", "s", "del", "span", "a", "img", "h1", "h2", "h3", "h4", "h5", "h6",
    "ul", "ol", "li", "blockquote", "pre", "code", "hr", "table", "thead", "tbody", "tfoot", "tr", "th", "td", "sub", "sup",
]);
const DROPPED_TAGS = new Set([
    "script", "style", "iframe", "object", "embed", "noscript", "template", "head", "title", "meta", "link", "svg", "math",
    "button", "input", "select", "textarea", "option", "canvas", "audio", "video", "source", "track", "frame", "frameset", "applet", "base",
]);
const TAG_ALIASES: Record<string, string> = {
    strike: "s", ins: "u", tt: "code", kbd: "code", samp: "code", var: "i", cite: "i", dfn: "i",
    center: "div", section: "div", article: "div", header: "div", footer: "div", main: "div", nav: "div", aside: "div",
    figure: "div", figcaption: "div", address: "div", dl: "div", dt: "div", dd: "div", details: "div", summary: "div",
    caption: "div", font: "span", mark: "span", small: "span", big: "span", abbr: "span", label: "span", time: "span",
};
const INLINE_HTML_TAGS = "u|ins|span|br|sub|sup|s|del|strike|mark|font|b|strong|i|em|code|a|img|kbd";
const HTML_BLOCK_START = /^ {0,3}<\/?(p|div|h[1-6]|ul|ol|li|blockquote|pre|table|thead|tbody|tr|td|th|hr|center|figure|section|article)(\s|\/?>|$)/i;
const ESCAPABLE = "\\`*_{}[]()#+-.!|~<>";

function escapeHtml(text: string) {
    return text
        .replace(/&(?!(#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);)/gi, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function escapeCode(text: string) {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttribute(text: string) {
    return text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function isSafeUrl(url: string, forImage = false) {
    const value = url.trim().replace(/[\u0000-\u001F\u007F\s]+/g, "");
    if (!value) return false;
    if (/^data:/i.test(value)) return forImage && /^data:image\/(png|jpe?g|gif|webp|bmp|avif|x-icon);/i.test(value);
    if (/^(javascript|vbscript|file):/i.test(value)) return false;
    if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return /^(https?|mailto|tel|ftp|blob):/i.test(value) && (!forImage || /^(https?|blob):/i.test(value));
    return true;
}

function stash(placeholders: Placeholders, html: string) {
    placeholders.push(html);
    return `\u0000${placeholders.length - 1}\u0000`;
}

function restore(text: string, placeholders: Placeholders): string {
    let result = text;
    for (let pass = 0; pass < 5 && result.includes("\u0000"); pass++) {
        result = result.replace(/\u0000(\d+)\u0000/g, (_, index) => placeholders[parseInt(index)] ?? "");
    }
    return result;
}

function findClosingBracket(text: string, start: number) {
    let depth = 0;
    for (let index = start; index < text.length; index++) {
        const char = text[index];
        if (char === "\\") { index++; continue; }
        if (char === "[") depth++;
        else if (char === "]") {
            depth--;
            if (depth === 0) return index;
        }
    }
    return -1;
}

function parseLinkDestination(text: string, start: number): { url: string; title?: string; end: number } | undefined {
    if (text[start] !== "(") return;
    let index = start + 1;
    while (text[index] === " ") index++;
    let url = "";
    if (text[index] === "<") {
        const close = text.indexOf(">", index);
        if (close < 0) return;
        url = text.slice(index + 1, close);
        index = close + 1;
    } else {
        let depth = 0;
        while (index < text.length) {
            const char = text[index];
            if (char === "\\" && index + 1 < text.length) { url += text[index + 1]; index += 2; continue; }
            if (char === "(") depth++;
            if (char === ")") { if (depth === 0) break; depth--; }
            if (char === " ") break;
            url += char;
            index++;
        }
    }
    while (text[index] === " ") index++;
    let title: string | undefined;
    if (text[index] === "\"" || text[index] === "'") {
        const quote = text[index];
        const close = text.indexOf(quote, index + 1);
        if (close < 0) return;
        title = text.slice(index + 1, close);
        index = close + 1;
        while (text[index] === " ") index++;
    }
    if (text[index] !== ")") return;
    return { url, title, end: index + 1 };
}

function parseInline(text: string): string {
    const placeholders: Placeholders = [];
    let output = "";
    let index = 0;

    while (index < text.length) {
        const char = text[index];

        if (char === "\\" && index + 1 < text.length) {
            const next = text[index + 1];
            if (next === "\n") { output += stash(placeholders, "<br>"); index += 2; continue; }
            if (ESCAPABLE.includes(next)) { output += stash(placeholders, escapeHtml(next)); index += 2; continue; }
        }

        if (char === "`") {
            const run = text.slice(index).match(/^`+/)![0];
            const close = text.indexOf(run, index + run.length);
            if (close > -1 && text[close + run.length] !== "`") {
                let code = text.slice(index + run.length, close).replace(/\n/g, " ");
                if (/^ .* $/.test(code)) code = code.slice(1, -1);
                output += stash(placeholders, `<code>${escapeCode(code)}</code>`);
                index = close + run.length;
                continue;
            }
            output += run;
            index += run.length;
            continue;
        }

        if ((char === "!" && text[index + 1] === "[") || char === "[") {
            const isImage = char === "!";
            const open = isImage ? index + 1 : index;
            const close = findClosingBracket(text, open);
            if (close > -1) {
                const destination = parseLinkDestination(text, close + 1);
                if (destination) {
                    const label = text.slice(open + 1, close);
                    const title = destination.title ? ` title="${escapeAttribute(destination.title)}"` : "";
                    if (isImage) {
                        const alt = label.replace(/\\(.)/g, "$1");
                        output += stash(placeholders, isSafeUrl(destination.url, true)
                            ? `<img src="${escapeAttribute(destination.url)}" alt="${escapeAttribute(alt)}"${title}>`
                            : escapeHtml(alt));
                    } else {
                        const inner = parseInline(label);
                        output += stash(placeholders, isSafeUrl(destination.url)
                            ? `<a href="${escapeAttribute(destination.url)}"${title}>${inner}</a>`
                            : inner);
                    }
                    index = destination.end;
                    continue;
                }
            }
        }

        if (char === "<") {
            const rest = text.slice(index);
            const autolink = rest.match(/^<((https?|mailto|ftp):[^\s<>]+)>/i);
            if (autolink) {
                output += stash(placeholders, `<a href="${escapeAttribute(autolink[1])}">${escapeHtml(autolink[1])}</a>`);
                index += autolink[0].length;
                continue;
            }
            const tag = rest.match(new RegExp(`^<\\/?(${INLINE_HTML_TAGS})(\\s[^<>]*)?\\/?>`, "i"));
            if (tag) {
                output += stash(placeholders, tag[0]);
                index += tag[0].length;
                continue;
            }
        }

        if (char === " " && /^ {2,}\n/.test(text.slice(index))) {
            const spaces = text.slice(index).match(/^ {2,}\n/)![0];
            output += stash(placeholders, "<br>");
            index += spaces.length;
            continue;
        }

        output += char;
        index++;
    }

    let html = escapeHtml(output);
    html = html.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/(^|[^A-Za-z0-9_])__(?=\S)([\s\S]*?\S)__(?![A-Za-z0-9_])/g, "$1<strong>$2</strong>");
    html = html.replace(/~~(?=\S)([\s\S]*?\S)~~/g, "<del>$1</del>");
    html = html.replace(/\*(?=[^\s*])([\s\S]*?[^\s*])\*/g, "<em>$1</em>");
    html = html.replace(/(^|[^A-Za-z0-9_])_(?=\S)([\s\S]*?\S)_(?![A-Za-z0-9_])/g, "$1<em>$2</em>");
    html = html.replace(/(^|[\s(])((https?:\/\/|www\.)[^\s<\u0000]+[^\s<.,:;"')\]\u0000])/gi, (_, lead, url) => {
        const href = url.startsWith("www.") ? `https://${url}` : url;
        return `${lead}<a href="${escapeAttribute(href.replace(/&amp;/g, "&"))}">${url}</a>`;
    });
    return restore(html, placeholders);
}

function indentOf(line: string) {
    const match = line.match(/^ */);
    return (match ? match[0].length : 0) + ((line.match(/^ *\t/) ? 3 : 0));
}

const LIST_ITEM = /^( *)([-+*]|\d{1,9}[.)])( +|$)(.*)$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([^`\s]*)[^`]*$/;
const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
const HR = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const QUOTE = /^ {0,3}> ?/;
const TABLE_SEPARATOR = /^ *\|? *:?-+:? *(\| *:?-+:? *)*\|? *$/;

function isBlockStart(line: string) {
    return FENCE.test(line) || HEADING.test(line) || HR.test(line) || QUOTE.test(line) || LIST_ITEM.test(line) || HTML_BLOCK_START.test(line);
}

function splitTableRow(line: string) {
    let row = line.trim();
    if (row.startsWith("|")) row = row.slice(1);
    if (row.endsWith("|") && !row.endsWith("\\|")) row = row.slice(0, -1);
    const cells: string[] = [];
    let current = "";
    for (let index = 0; index < row.length; index++) {
        if (row[index] === "\\" && row[index + 1] === "|") { current += "|"; index++; continue; }
        if (row[index] === "|") { cells.push(current.trim()); current = ""; continue; }
        current += row[index];
    }
    cells.push(current.trim());
    return cells;
}

type Block = { type: string; html: string; inner?: string; };

function parseBlocks(lines: string[]): Block[] {
    const blocks: Block[] = [];
    let index = 0;

    while (index < lines.length) {
        const line = lines[index];

        if (!line.trim()) { index++; continue; }

        const fence = line.match(FENCE);
        if (fence) {
            const marker = fence[1];
            const language = fence[2];
            const fenceIndent = indentOf(line);
            const code: string[] = [];
            index++;
            while (index < lines.length && !new RegExp(`^ {0,3}${marker[0] === "`" ? "`" : "~"}{${marker.length},}\\s*$`).test(lines[index])) {
                code.push(lines[index].replace(new RegExp(`^ {0,${fenceIndent}}`), ""));
                index++;
            }
            index++;
            const languageClass = language ? ` class="language-${escapeAttribute(language)}"` : "";
            blocks.push({ type: "pre", html: `<pre><code${languageClass}>${escapeCode(code.join("\n"))}</code></pre>` });
            continue;
        }

        const heading = line.match(HEADING);
        if (heading) {
            const level = heading[1].length;
            blocks.push({ type: "h", html: `<h${level}>${parseInline(heading[2] ?? "")}</h${level}>` });
            index++;
            continue;
        }

        if (HR.test(line)) {
            blocks.push({ type: "hr", html: "<hr>" });
            index++;
            continue;
        }

        if (QUOTE.test(line)) {
            const quoted: string[] = [];
            while (index < lines.length && lines[index].trim() && (QUOTE.test(lines[index]) || !isBlockStart(lines[index]))) {
                quoted.push(lines[index].replace(QUOTE, ""));
                index++;
            }
            blocks.push({ type: "blockquote", html: `<blockquote>${renderBlocks(parseBlocks(quoted))}</blockquote>` });
            continue;
        }

        if (LIST_ITEM.test(line)) {
            const result = parseList(lines, index);
            blocks.push({ type: "list", html: result.html });
            index = result.end;
            continue;
        }

        if (HTML_BLOCK_START.test(line)) {
            const raw: string[] = [];
            while (index < lines.length && lines[index].trim()) {
                raw.push(lines[index]);
                index++;
            }
            blocks.push({ type: "html", html: raw.join("\n") });
            continue;
        }

        if (line.includes("|") && index + 1 < lines.length && TABLE_SEPARATOR.test(lines[index + 1]) && lines[index + 1].includes("-")) {
            const header = splitTableRow(line);
            const aligns = splitTableRow(lines[index + 1]).map((cell) => {
                const left = cell.startsWith(":"), right = cell.endsWith(":");
                return left && right ? "center" : right ? "right" : left ? "left" : "";
            });
            index += 2;
            const rows: string[][] = [];
            while (index < lines.length && lines[index].trim() && lines[index].includes("|")) {
                rows.push(splitTableRow(lines[index]));
                index++;
            }
            const cell = (tag: string, content: string, column: number) => {
                const align = aligns[column] ? ` style="text-align: ${aligns[column]}"` : "";
                return `<${tag}${align}>${parseInline(content)}</${tag}>`;
            };
            const head = `<thead><tr>${header.map((content, column) => cell("th", content, column)).join("")}</tr></thead>`;
            const body = rows.length ? `<tbody>${rows.map((row) => `<tr>${header.map((_, column) => cell("td", row[column] ?? "", column)).join("")}</tr>`).join("")}</tbody>` : "";
            blocks.push({ type: "table", html: `<table>${head}${body}</table>` });
            continue;
        }

        const paragraph: string[] = [];
        while (index < lines.length && lines[index].trim() && (paragraph.length === 0 || !isBlockStart(lines[index]))) {
            paragraph.push(lines[index].replace(/^ {0,3}/, ""));
            index++;
        }
        const text = paragraph.join("\n").replace(/[ \t]+$/, "");
        const inner = parseInline(text);
        blocks.push({ type: "p", html: `<p>${inner}</p>`, inner });
    }

    return blocks;
}

function renderBlocks(blocks: Block[]) {
    return blocks.map((block) => block.html).join("");
}

function parseList(lines: string[], start: number): { html: string; end: number } {
    const first = lines[start].match(LIST_ITEM)!;
    const baseIndent = first[1].length;
    const ordered = /\d/.test(first[2]);
    const startNumber = ordered ? parseInt(first[2]) : 1;
    const items: string[] = [];
    let index = start;

    while (index < lines.length) {
        const match = lines[index].match(LIST_ITEM);
        if (!match || match[1].length !== baseIndent || /\d/.test(match[2]) !== ordered) break;
        const contentIndent = baseIndent + match[2].length + Math.max(1, Math.min(match[3].length, 4));
        const content: string[] = [match[4]];
        let loose = false;
        index++;

        while (index < lines.length) {
            const line = lines[index];
            if (!line.trim()) {
                let next = index + 1;
                while (next < lines.length && !lines[next].trim()) next++;
                if (next < lines.length && indentOf(lines[next]) >= contentIndent) {
                    content.push("");
                    loose = true;
                    index++;
                    continue;
                }
                break;
            }
            const indent = indentOf(line);
            const nested = line.match(LIST_ITEM);
            if (indent >= contentIndent || (nested && indent > baseIndent)) {
                content.push(line.slice(Math.min(indent, contentIndent)));
                index++;
                continue;
            }
            if (nested || isBlockStart(line)) break;
            content.push(line.trim());
            index++;
        }

        let body = content;
        const task = body[0].match(/^\[([ xX])\] +(.*)$/);
        let prefix = "";
        if (task) {
            prefix = task[1].trim() ? "&#9745; " : "&#9744; ";
            body = [task[2], ...body.slice(1)];
        }
        const blocks = parseBlocks(body);
        const html = blocks.map((block, position) => {
            if (block.type !== "p" || loose) return block.html;
            return (position > 0 && blocks[position - 1].type === "p" ? "<br>" : "") + block.inner;
        }).join("");
        while (index < lines.length && !lines[index].trim()) {
            let next = index + 1;
            while (next < lines.length && !lines[next].trim()) next++;
            const sibling = next < lines.length ? lines[next].match(LIST_ITEM) : null;
            if (sibling && sibling[1].length === baseIndent && /\d/.test(sibling[2]) === ordered) {
                index = next;
            } else break;
        }
        items.push(`<li>${prefix}${html}</li>`);
    }

    const tag = ordered ? "ol" : "ul";
    const startAttribute = ordered && startNumber !== 1 ? ` start="${startNumber}"` : "";
    return { html: `<${tag}${startAttribute}>${items.join("")}</${tag}>`, end: index };
}

function normalizeColor(value: string): string | undefined {
    const color = value.trim().toLowerCase();
    if (!color || ["inherit", "initial", "unset", "currentcolor", "transparent", "windowtext", "revert"].includes(color)) return;
    if (/^var\(/.test(color)) return;
    const rgb = color.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
    if (rgb) {
        const alpha = rgb[4] === undefined ? 1 : (rgb[4].endsWith("%") ? parseFloat(rgb[4]) / 100 : parseFloat(rgb[4]));
        if (alpha === 0) return;
        const hex = "#" + [rgb[1], rgb[2], rgb[3]].map((part) => Math.min(255, parseInt(part)).toString(16).padStart(2, "0")).join("");
        return alpha < 1 ? hex + Math.round(alpha * 255).toString(16).padStart(2, "0") : hex;
    }
    if (/^#[0-9a-f]{3,8}$/.test(color) || /^[a-z]+$/.test(color) || /^hsla?\([^()]*\)$/.test(color)) return color;
    return;
}

function isDefaultColor(color: string, kind: "color" | "background") {
    const value = color.toLowerCase();
    if (kind === "color") return ["#000", "#000000", "black", "#000000ff"].includes(value);
    return ["#fff", "#ffffff", "white", "#ffffffff"].includes(value);
}

function readStyles(element: HTMLElement) {
    const style = element.style;
    const weight = style.fontWeight;
    return {
        color: normalizeColor(style.color || element.getAttribute("color") || ""),
        background: normalizeColor(style.backgroundColor || (element.tagName.toLowerCase() === "mark" ? "#ffff00" : "") || style.background?.split(" ")[0] || ""),
        align: (style.textAlign || element.getAttribute("align") || "").toLowerCase(),
        bold: weight === "bold" || weight === "bolder" || (parseInt(weight) >= 600),
        notBold: weight === "normal" || weight === "400" || (parseInt(weight) > 0 && parseInt(weight) < 600),
        italic: style.fontStyle === "italic" || style.fontStyle === "oblique",
        underline: /underline/.test(style.textDecoration || style.textDecorationLine || ""),
        strike: /line-through/.test(style.textDecoration || style.textDecorationLine || ""),
        monospace: /monospace|courier|consolas|menlo/i.test(style.fontFamily || ""),
    };
}

function sanitizeNode(node: Node, documentRef: Document, keepDefaultColors: boolean, insidePre = false): Node[] {
    if (node.nodeType === Node.TEXT_NODE) {
        return [documentRef.createTextNode(node.textContent ?? "")];
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return [];

    const element = node as HTMLElement;
    const originalTag = element.tagName.toLowerCase();
    if (DROPPED_TAGS.has(originalTag)) return [];
    if (originalTag === "p" && /^\s*$/.test(element.textContent ?? "") && !element.querySelector("img,br")) {
        return [documentRef.createElement("br")];
    }

    let tag = TAG_ALIASES[originalTag] ?? originalTag;
    const styles = readStyles(element);
    const isPre = insidePre || tag === "pre";
    const children: Node[] = [];
    element.childNodes.forEach((child) => children.push(...sanitizeNode(child, documentRef, keepDefaultColors, isPre)));

    if (tag === "b" && styles.notBold) tag = "span";
    if (originalTag === "center") styles.align = "center";

    if (!ALLOWED_TAGS.has(tag)) {
        if (originalTag === "body" || originalTag === "html") return children;
        tag = BLOCK_TAGS.has(tag) ? "div" : "span";
    }

    const output = documentRef.createElement(tag);

    if (tag === "a") {
        const href = element.getAttribute("href") ?? "";
        if (!isSafeUrl(href)) return children;
        output.setAttribute("href", href.trim());
        if (element.getAttribute("title")) output.setAttribute("title", element.getAttribute("title")!);
    } else if (tag === "img") {
        const src = element.getAttribute("src") ?? "";
        if (!isSafeUrl(src, true)) return [];
        output.setAttribute("src", src.trim());
        output.setAttribute("alt", element.getAttribute("alt") ?? "");
        if (element.getAttribute("title")) output.setAttribute("title", element.getAttribute("title")!);
        const width = element.getAttribute("width") || element.style.width;
        if (width && /^\d+(px|%)?$/.test(width.trim())) output.setAttribute("width", width.trim().replace(/px$/, ""));
        return [output];
    } else if (tag === "ol") {
        const start = element.getAttribute("start");
        if (start && /^\d+$/.test(start)) output.setAttribute("start", start);
    } else if (tag === "code") {
        const language = (element.className.match(/(?:language|lang)-([\w+#-]+)/) ?? [])[1];
        if (language) output.className = `language-${language}`;
    } else if (tag === "td" || tag === "th") {
        if (styles.align && ["left", "center", "right"].includes(styles.align)) output.style.textAlign = styles.align;
    }

    if (BLOCK_TAGS.has(tag) && ["center", "right", "justify"].includes(styles.align) && !["td", "th", "table", "tr"].includes(tag)) {
        output.style.textAlign = styles.align;
    }

    if (!isPre && tag !== "a") {
        if (styles.color && (keepDefaultColors || !isDefaultColor(styles.color, "color"))) output.style.color = styles.color;
        if (styles.background && (keepDefaultColors || !isDefaultColor(styles.background, "background"))) output.style.backgroundColor = styles.background;
    }

    children.forEach((child) => output.appendChild(child));

    let result: Node = output;
    if (!isPre && tag !== "code") {
        const wrap = (wrapper: string) => {
            const container = documentRef.createElement(wrapper);
            if (BLOCK_TAGS.has(tag)) {
                while (output.firstChild) container.appendChild(output.firstChild);
                output.appendChild(container);
            } else {
                container.appendChild(result);
                result = container;
            }
        };
        if (styles.strike && tag !== "s" && tag !== "del") wrap("s");
        if (styles.underline && tag !== "u" && tag !== "a") wrap("u");
        if (styles.italic && tag !== "i" && tag !== "em") wrap("em");
        if (styles.bold && !["b", "strong", "h1", "h2", "h3", "h4", "h5", "h6", "th"].includes(tag)) wrap("strong");
        if (styles.monospace && tag === "span") wrap("code");
    }

    if (tag === "span" && !output.getAttribute("style")) {
        if (result === output) return Array.from(output.childNodes);
        const replacement = result as HTMLElement;
        let parent: HTMLElement = replacement;
        while (parent.firstChild && parent.firstChild !== output) parent = parent.firstChild as HTMLElement;
        while (output.firstChild) parent.insertBefore(output.firstChild, output);
        output.remove();
    }

    return [result];
}

function sanitizeHtml(html: string, keepDefaultColors = true): string {
    if (typeof DOMParser === "undefined") return escapeHtml(html);
    const cleaned = html
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/<\/?(o|w|v|m):[^>]*>/gi, "")
        .replace(/^[\s\S]*?<body[^>]*>/i, "")
        .replace(/<\/body>[\s\S]*$/i, "")
        .replace(/<!--StartFragment-->|<!--EndFragment-->/g, "");
    const parsed = new DOMParser().parseFromString(`<!doctype html><html><body>${cleaned}</body></html>`, "text/html");
    const container = parsed.createElement("div");
    parsed.body.childNodes.forEach((child) => sanitizeNode(child, parsed, keepDefaultColors).forEach((node) => container.appendChild(node)));
    return container.innerHTML;
}

function escapeMarkdownText(text: string) {
    return text
        .replace(/\\/g, "\\\\")
        .replace(/([`*_[\]~|])/g, "\\$1")
        .replace(/&(?=(#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);)/gi, "&amp;")
        .replace(/</g, "&lt;");
}

function escapeLineStart(line: string) {
    return line
        .replace(/^(\s*)(#{1,6})(\s|$)/, "$1\\$2$3")
        .replace(/^(\s*)([>+-])(\s|$)/, "$1\\$2$3")
        .replace(/^(\s*)(\d+)([.)])(\s|$)/, "$1$2\\$3$4")
        .replace(/^(\s*)(=+|-{3,})\s*$/, "$1\\$2");
}

function wrapInline(content: string, delimiter: string, closing = delimiter) {
    const match = content.match(/^(\s*)([\s\S]*?)(\s*)$/)!;
    if (!match[2]) return content;
    return `${match[1]}${delimiter}${match[2]}${closing}${match[3]}`;
}

function codeFence(text: string, character = "`", minimum = 1) {
    const runs = text.match(new RegExp(`${character === "`" ? "`" : "~"}+`, "g")) ?? [];
    const longest = runs.reduce((max, run) => Math.max(max, run.length), 0);
    return character.repeat(Math.max(minimum, longest + 1));
}

function formatUrl(url: string) {
    if (/[\s()<>]/.test(url)) return `<${url.replace(/[<>]/g, (char) => encodeURIComponent(char))}>`;
    return url;
}

function styleAttribute(color?: string, background?: string) {
    const parts: string[] = [];
    if (color) parts.push(`color: ${color}`);
    if (background) parts.push(`background-color: ${background}`);
    return parts.join("; ");
}

function isBlockElement(node: Node) {
    return node.nodeType === Node.ELEMENT_NODE && BLOCK_TAGS.has((node as HTMLElement).tagName.toLowerCase());
}

function preText(node: Node): string {
    let text = "";
    node.childNodes.forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) text += child.textContent ?? "";
        else if (child.nodeType === Node.ELEMENT_NODE) {
            const tag = (child as HTMLElement).tagName.toLowerCase();
            if (tag === "br") text += "\n";
            else if (tag === "div" || tag === "p") text += (text && !text.endsWith("\n") ? "\n" : "") + preText(child) + "\n";
            else text += preText(child);
        }
    });
    return text;
}

function serializeInline(node: Node, insideLink = false): string {
    if (node.nodeType === Node.TEXT_NODE) {
        return escapeMarkdownText((node.textContent ?? "").replace(/ /g, " ").replace(/[\t\n\r ]+/g, " "));
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return "";

    const element = node as HTMLElement;
    const tag = element.tagName.toLowerCase();
    const children = () => Array.from(element.childNodes).map((child) => serializeInline(child, insideLink || tag === "a")).join("");
    const styles = readStyles(element);

    switch (tag) {
        case "br":
            return "\\\n";
        case "img": {
            const src = element.getAttribute("src") ?? "";
            if (!src) return "";
            const alt = (element.getAttribute("alt") ?? "").replace(/([\\[\]])/g, "\\$1");
            const title = element.getAttribute("title") ? ` "${element.getAttribute("title")!.replace(/"/g, "\\\"")}"` : "";
            const width = element.getAttribute("width");
            if (width) return `<img src="${escapeAttribute(src)}" alt="${escapeAttribute(element.getAttribute("alt") ?? "")}" width="${escapeAttribute(width)}">`;
            return `![${alt}](${formatUrl(src)}${title})`;
        }
        case "code": {
            const text = (element.textContent ?? "").replace(/ /g, " ");
            if (!text) return "";
            const fence = codeFence(text);
            const padding = text.startsWith("`") || text.endsWith("`") ? " " : "";
            return `${fence}${padding}${text}${padding}${fence}`;
        }
        case "a": {
            const href = element.getAttribute("href") ?? "";
            const content = children();
            if (!href || insideLink) return content;
            const title = element.getAttribute("title") ? ` "${element.getAttribute("title")!.replace(/"/g, "\\\"")}"` : "";
            return `[${content || escapeMarkdownText(href)}](${formatUrl(href)}${title})`;
        }
        case "b":
        case "strong":
            return wrapInline(children(), "**");
        case "i":
        case "em":
            return wrapInline(children(), "_");
        case "u":
        case "ins":
            return wrapInline(children(), "<u>", "</u>");
        case "s":
        case "del":
        case "strike":
            return wrapInline(children(), "~~");
        case "sub":
        case "sup":
            return wrapInline(children(), `<${tag}>`, `</${tag}>`);
        default: {
            let content = children();
            if (styles.bold) content = wrapInline(content, "**");
            if (styles.italic) content = wrapInline(content, "_");
            if (styles.strike) content = wrapInline(content, "~~");
            if (styles.underline) content = wrapInline(content, "<u>", "</u>");
            const style = styleAttribute(styles.color, styles.background);
            if (style && content.trim()) content = wrapInline(content, `<span style="${style}">`, "</span>");
            return content;
        }
    }
}

function serializeInlineRun(nodes: Node[]) {
    const text = nodes.map((node) => serializeInline(node)).join("")
        .replace(/[ ]*\\\n[ ]*/g, "\\\n")
        .replace(/^(\\\n|\s)+|(\\\n|\s)+$/g, "");
    return text.split("\n").map(escapeLineStart).join("\n");
}

function blockAlignment(element: HTMLElement) {
    const align = readStyles(element).align;
    return ["center", "right", "justify"].includes(align) ? align : "";
}

function alignedHtml(element: HTMLElement, tag: string, align: string) {
    const clone = element.cloneNode(true) as HTMLElement;
    const inner = clone.innerHTML.replace(/\n+/g, " ").replace(/(<br\s*\/?>\s*)+$/i, "").trim();
    return `<${tag} align="${align}">${inner}</${tag}>`;
}

function serializeList(element: HTMLElement, indent: string): string {
    const ordered = element.tagName.toLowerCase() === "ol";
    let number = parseInt(element.getAttribute("start") ?? "1") || 1;
    const lines: string[] = [];

    element.childNodes.forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE && !(child.textContent ?? "").trim()) return;
        const isItem = child.nodeType === Node.ELEMENT_NODE && (child as HTMLElement).tagName.toLowerCase() === "li";
        const isNestedList = child.nodeType === Node.ELEMENT_NODE && ["ul", "ol"].includes((child as HTMLElement).tagName.toLowerCase());
        if (isNestedList && lines.length) {
            const marker = ordered ? `${number - 1}. ` : "- ";
            lines.push(serializeList(child as HTMLElement, indent + " ".repeat(marker.length)));
            return;
        }
        const marker = ordered ? `${number}. ` : "- ";
        number++;
        const childIndent = indent + " ".repeat(marker.length);
        const parts = isItem ? serializeBlockArray(child as HTMLElement, childIndent, true) : [serializeInlineRun([child])];
        const first = parts.shift() ?? "";
        lines.push(`${indent}${marker}${first.split("\n").join(`\n${childIndent}`)}`);
        parts.forEach((part) => lines.push(part.split("\n").map((line) => line ? childIndent + line : line).join("\n")));
    });

    return lines.join("\n");
}

function serializeTable(element: HTMLElement) {
    const rows = Array.from(element.querySelectorAll("tr"));
    if (!rows.length) return "";
    const matrix = rows.map((row) => Array.from(row.children).filter((cell) => ["td", "th"].includes(cell.tagName.toLowerCase())).map((cell) => ({
        text: serializeInlineRun(Array.from(cell.childNodes)).replace(/\\\n/g, "<br>").replace(/\n/g, " ").replace(/\|/g, "\\|") || " ",
        align: (cell as HTMLElement).style.textAlign,
    })));
    const columns = Math.max(...matrix.map((row) => row.length));
    const header = matrix[0];
    const align = Array.from({ length: columns }, (_, column) => {
        const value = header[column]?.align;
        return value === "center" ? ":---:" : value === "right" ? "---:" : value === "left" ? ":---" : "---";
    });
    const line = (cells: { text: string }[]) => `| ${Array.from({ length: columns }, (_, column) => cells[column]?.text ?? " ").join(" | ")} |`;
    return [line(header), `| ${align.join(" | ")} |`, ...matrix.slice(1).map(line)].join("\n");
}

function serializeBlockArray(container: HTMLElement, indent = "", insideListItem = false): string[] {
    const blocks: string[] = [];
    let inlineRun: Node[] = [];

    const flush = () => {
        if (!inlineRun.length) return;
        const text = serializeInlineRun(inlineRun);
        if (text.trim()) blocks.push(text);
        inlineRun = [];
    };

    container.childNodes.forEach((node) => {
        if (!isBlockElement(node)) {
            if (node.nodeType === Node.ELEMENT_NODE && (node as HTMLElement).tagName.toLowerCase() === "br" && !inlineRun.length) return;
            inlineRun.push(node);
            return;
        }
        flush();
        const element = node as HTMLElement;
        const tag = element.tagName.toLowerCase();
        const align = blockAlignment(element);

        if (tag === "p" || tag === "div") {
            const hasBlocks = Array.from(element.childNodes).some(isBlockElement);
            if (hasBlocks) {
                if (align) blocks.push(alignedHtml(element, "div", align));
                else blocks.push(...serializeBlockArray(element, indent, insideListItem));
                return;
            }
            if (align) { blocks.push(alignedHtml(element, "p", align)); return; }
            const text = serializeInlineRun(Array.from(element.childNodes));
            if (text.trim()) blocks.push(text);
            return;
        }
        if (/^h[1-6]$/.test(tag)) {
            if (align) { blocks.push(alignedHtml(element, tag, align)); return; }
            const text = serializeInlineRun(Array.from(element.childNodes)).replace(/\\\n/g, " ");
            if (text.trim()) blocks.push(`${"#".repeat(parseInt(tag[1]))} ${text}`);
            return;
        }
        if (tag === "ul" || tag === "ol") {
            const list = serializeList(element, "");
            if (list.trim()) blocks.push(list);
            return;
        }
        if (tag === "li") {
            const text = serializeBlockArray(element, indent, true).join("\n");
            if (text.trim()) blocks.push(`- ${text}`);
            return;
        }
        if (tag === "blockquote") {
            const inner = serializeBlockArray(element).join("\n\n");
            if (inner.trim()) blocks.push(inner.split("\n").map((line) => line ? `> ${line}` : ">").join("\n"));
            return;
        }
        if (tag === "pre") {
            const code = element.querySelector("code");
            const language = ((code?.className ?? "").match(/language-([\w+#-]+)/) ?? [])[1] ?? "";
            const text = preText(element).replace(/ /g, " ").replace(/\n$/, "");
            const fence = codeFence(text, "`", 3);
            blocks.push(`${fence}${language}\n${text}\n${fence}`);
            return;
        }
        if (tag === "hr") {
            blocks.push("---");
            return;
        }
        if (tag === "table" || tag === "thead" || tag === "tbody" || tag === "tfoot" || tag === "tr") {
            const table = serializeTable(element);
            if (table) blocks.push(table);
            return;
        }
        const text = serializeInlineRun(Array.from(element.childNodes));
        if (text.trim()) blocks.push(text);
    });
    flush();

    return blocks;
}

export const MarkdownHelper = {

    escapeHtml,

    isSafeUrl,

    sanitizeHtml,

    toHtml(markdown?: string | null): string {
        if (!markdown) return "";
        const lines = markdown.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n");
        return sanitizeHtml(renderBlocks(parseBlocks(lines)));
    },

    fromHtml(source?: string | HTMLElement | null): string {
        if (!source) return "";
        let container: HTMLElement;
        if (typeof source === "string") {
            if (typeof DOMParser === "undefined") return source;
            container = new DOMParser().parseFromString(`<!doctype html><html><body><div>${sanitizeHtml(source)}</div></body></html>`, "text/html").body.firstChild as HTMLElement;
        } else {
            container = source;
        }
        return serializeBlockArray(container).join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
    },

};
