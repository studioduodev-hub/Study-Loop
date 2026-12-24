import { inflateRawSync } from "node:zlib";
import { extractText } from "unpdf";
export function isPdfSignature(bytes) {
    if (bytes.byteLength < 5)
        return false;
    return (bytes[0] === 0x25 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x44 &&
        bytes[3] === 0x46 &&
        bytes[4] === 0x2d);
}
function decodeXmlEntities(text) {
    return text
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}
function readZipTextEntries(bytes) {
    const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const entries = new Map();
    // Locate End of Central Directory (PK\x05\x06)
    let eocdOffset = -1;
    const minOffset = Math.max(0, buf.length - 65557);
    for (let i = buf.length - 22; i >= minOffset; i -= 1) {
        if (buf.readUInt32LE(i) === 0x06054b50) {
            eocdOffset = i;
            break;
        }
    }
    if (eocdOffset < 0)
        return entries;
    const cdOffset = buf.readUInt32LE(eocdOffset + 16);
    const totalEntries = buf.readUInt16LE(eocdOffset + 10);
    let pos = cdOffset;
    for (let idx = 0; idx < totalEntries && pos + 46 <= buf.length; idx += 1) {
        if (buf.readUInt32LE(pos) !== 0x02014b50)
            break;
        const method = buf.readUInt16LE(pos + 10);
        const compSize = buf.readUInt32LE(pos + 20);
        const nameLen = buf.readUInt16LE(pos + 28);
        const extraLen = buf.readUInt16LE(pos + 30);
        const commentLen = buf.readUInt16LE(pos + 32);
        const localHeaderOffset = buf.readUInt32LE(pos + 42);
        const fileName = buf.toString("utf8", pos + 46, pos + 46 + nameLen);
        pos += 46 + nameLen + extraLen + commentLen;
        if (!fileName.endsWith(".xml"))
            continue;
        if (localHeaderOffset + 30 > buf.length)
            continue;
        if (buf.readUInt32LE(localHeaderOffset) !== 0x04034b50)
            continue;
        const lhNameLen = buf.readUInt16LE(localHeaderOffset + 26);
        const lhExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
        const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
        const dataEnd = dataStart + compSize;
        if (dataEnd > buf.length || compSize === 0)
            continue;
        try {
            const slice = buf.subarray(dataStart, dataEnd);
            const raw = method === 0 ? slice : method === 8 ? inflateRawSync(slice) : null;
            if (raw) {
                entries.set(fileName, raw.toString("utf8"));
            }
        }
        catch {
            // Skip malformed entry safely
        }
    }
    return entries;
}
function extractXmlTextNodes(xml, breakTagRegex) {
    const withBreaks = xml.replace(breakTagRegex, "\n");
    const stripped = withBreaks.replace(/<[^>]+>/g, " ");
    return decodeXmlEntities(stripped)
        .replace(/[ \t]+/g, " ")
        .replace(/\n\s+/g, "\n")
        .trim();
}
function extractStructuredDocx(docXml) {
    if (!docXml) return "";
    const paragraphs = docXml.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) ?? [];
    const lines = [];
    for (const p of paragraphs) {
        const styleMatch = /<w:pStyle\b[^>]*w:val="([^"]+)"/i.exec(p);
        const styleVal = (styleMatch?.[1] || "").toLowerCase();
        const isBullet = /<w:numPr\b/.test(p);
        const runs = p.match(/<w:r[\s>][\s\S]*?<\/w:r>/g) ?? [];
        let paraText = "";
        for (const r of runs) {
            const isBold = /<w:b(?:\s+w:val="(?:true|1)")?\s*\/>/i.test(r) && !/<w:b\s+w:val="(?:false|0)"/i.test(r);
            const tNodes = [...r.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => decodeXmlEntities(m[1]));
            const chunk = tNodes.join("");
            if (!chunk) continue;
            if (isBold && chunk.trim().length > 0 && chunk.trim().length <= 90 && !styleVal.includes("heading") && !styleVal.includes("title")) {
                paraText += `**${chunk.trim()}** `;
            } else {
                paraText += chunk;
            }
        }
        const cleaned = paraText.replace(/\s+/g, " ").trim();
        if (!cleaned) continue;
        if (styleVal.includes("title") || styleVal === "heading1" || styleVal === "h1") {
            lines.push(`# ${cleaned}`);
        } else if (styleVal === "heading2" || styleVal === "h2") {
            lines.push(`## ${cleaned}`);
        } else if (styleVal.includes("heading")) {
            lines.push(`### ${cleaned}`);
        } else if (isBullet) {
            lines.push(`- ${cleaned}`);
        } else {
            lines.push(cleaned);
        }
    }
    if (lines.length > 0) return lines.join("\n\n");
    return extractXmlTextNodes(docXml, /<\/w:p>/g);
}
function extractOfficePages(bytes, ext) {
    const zip = readZipTextEntries(bytes);
    if (zip.size === 0) {
        const fallback = new TextDecoder("utf-8", { fatal: false })
            .decode(bytes)
            .replace(/[^\x20-\x7E\n\r\t]/g, " ")
            .replace(/\s{2,}/g, " ")
            .trim();
        return [{ page: 1, text: fallback }];
    }
    if (ext === "docx") {
        const docXml = zip.get("word/document.xml") ?? "";
        const text = extractStructuredDocx(docXml);
        return [{ page: 1, text: text || "(Empty Word document)" }];
    }
    if (ext === "pptx") {
        const slideKeys = [...zip.keys()]
            .filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k))
            .sort((a, b) => {
            const na = Number(/\d+/.exec(a)?.[0] ?? 0);
            const nb = Number(/\d+/.exec(b)?.[0] ?? 0);
            return na - nb;
        });
        return slideKeys.map((k, idx) => ({
            page: idx + 1,
            text: extractXmlTextNodes(zip.get(k) ?? "", /<\/a:p>/g),
        }));
    }
    if (ext === "xlsx") {
        const sharedXml = zip.get("xl/sharedStrings.xml") ?? "";
        const shared = [];
        const siMatches = sharedXml.matchAll(/<si>([\s\S]*?)<\/si>/g);
        for (const m of siMatches) {
            shared.push(extractXmlTextNodes(m[1], /<\/t>/g));
        }
        const sheetKeys = [...zip.keys()]
            .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k))
            .sort();
        return sheetKeys.map((k, idx) => {
            const sheetXml = zip.get(k) ?? "";
            const rows = [];
            for (const rMatch of sheetXml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
                const cells = [];
                for (const cMatch of rMatch[1].matchAll(/<c([^>]*)>([\s\S]*?)<\/c>/g)) {
                    const attrs = cMatch[1];
                    const body = cMatch[2];
                    const vMatch = /<v>([\s\S]*?)<\/v>/.exec(body);
                    const isMatch = /<t[^>]*>([\s\S]*?)<\/t>/.exec(body);
                    if (isMatch) {
                        cells.push(decodeXmlEntities(isMatch[1]));
                    }
                    else if (vMatch) {
                        if (/t="s"/.test(attrs)) {
                            cells.push(shared[Number(vMatch[1])] ?? "");
                        }
                        else {
                            cells.push(vMatch[1]);
                        }
                    }
                }
                if (cells.length > 0)
                    rows.push(cells.join(" | "));
            }
            return {
                page: idx + 1,
                text: rows.join("\n") || "(Empty spreadsheet)",
            };
        });
    }
    return [{ page: 1, text: "" }];
}
export async function extractDocumentPages(bytes, filenameOrPath) {
    const ext = filenameOrPath.split(".").pop()?.toLowerCase() ?? "";
    let pages = [];
    if (ext === "pdf") {
        if (!isPdfSignature(bytes)) {
            throw new Error("Invalid PDF document header.");
        }
        const extracted = await extractText(bytes, { mergePages: false });
        const list = Array.isArray(extracted.text)
            ? extracted.text
            : [String(extracted.text ?? "")];
        pages = list
            .map((t, i) => ({ page: i + 1, text: t.trim() }))
            .filter((p) => p.text.length > 0);
    }
    else if (ext === "docx" || ext === "pptx" || ext === "xlsx" || ext === "xls") {
        pages = extractOfficePages(bytes, ext === "xls" ? "xlsx" : ext);
    }
    else {
        const decoded = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
        pages = [{ page: 1, text: decoded.trim() }];
    }
    const fullText = pages
        .map((p) => pages.length > 1
        ? `--- ${ext === "pptx" ? "Slide" : ext === "xlsx" ? "Sheet" : "Page"} ${p.page} ---\n${p.text}`
        : p.text)
        .join("\n\n")
        .slice(0, 20000);
    return { pages, fullText };
}
export function stripHtmlToText(html) {
    return html
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(p|div|h1|h2|h3|li)>/gi, "\n")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .trim();
}
export function plainMarkdownToHtml(markdown) {
    const cleaned = markdown
        .replace(/\$([^$\n]+)\$/g, (_, inner) => inner
        .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "$1 / $2")
        .replace(/\\theta/g, "θ")
        .replace(/\\sin/g, "sin")
        .replace(/\\cos/g, "cos")
        .replace(/\\tan/g, "tan")
        .replace(/\^2/g, "²")
        .replace(/\\text\{([^{}]+)\}/g, "$1")
        .replace(/[{}]/g, ""))
        .replace(/\r\n/g, "\n");
    return cleaned
        .split("\n")
        .map((raw) => raw.trim())
        .filter(Boolean)
        .map((line) => {
        const esc = line
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
            .replace(/\*([^*]+)\*/g, "<em>$1</em>");
        if (esc.startsWith("### "))
            return `<h3>${esc.slice(4)}</h3>`;
        if (esc.startsWith("## ") || esc.startsWith("# ")) {
            return `<h2>${esc.replace(/^#+\s+/, "")}</h2>`;
        }
        if (/^[-*•]\s+/.test(esc)) {
            return `<p>• ${esc.replace(/^[-*•]\s+/, "")}</p>`;
        }
        return `<p>${esc}</p>`;
    })
        .join("");
}
