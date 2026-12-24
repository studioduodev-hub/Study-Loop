import React, { useState } from "react";
function formatMathSegment(raw) {
    return raw
        .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "$1 / $2")
        .replace(/\\theta/g, "θ")
        .replace(/\\alpha/g, "α")
        .replace(/\\beta/g, "β")
        .replace(/\\pi/g, "π")
        .replace(/\\sqrt\{([^{}]+)\}/g, "√($1)")
        .replace(/\\sin/g, "sin")
        .replace(/\\cos/g, "cos")
        .replace(/\\tan/g, "tan")
        .replace(/\\cot/g, "cot")
        .replace(/\\sec/g, "sec")
        .replace(/\\csc/g, "csc")
        .replace(/\\text\{([^{}]+)\}/g, "$1")
        .replace(/\^2/g, "²")
        .replace(/\^3/g, "³")
        .replace(/\\times/g, "×")
        .replace(/\\cdot/g, "·")
        .replace(/\\le/g, "≤")
        .replace(/\\ge/g, "≥")
        .replace(/\\ne/g, "≠")
        .replace(/[{}]/g, "");
}
function cleanMathInText(text) {
    return text.replace(/\$([^$\n]+)\$/g, (_, inner) => formatMathSegment(inner));
}
function renderInlineMarkdown(text) {
    const cleaned = cleanMathInText(text);
    const tokens = [];
    const pattern = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|`[^`]+`)/g;
    let lastIndex = 0;
    let match;
    let key = 0;
    while ((match = pattern.exec(cleaned)) !== null) {
        if (match.index > lastIndex) {
            tokens.push(cleaned.slice(lastIndex, match.index));
        }
        const raw = match[0];
        if (raw.startsWith("**") && raw.endsWith("**")) {
            tokens.push(<strong key={`b-${key++}`} className="font-semibold text-ink">
          {raw.slice(2, -2)}
        </strong>);
        }
        else if (raw.startsWith("__") && raw.endsWith("__")) {
            tokens.push(<u key={`u-${key++}`} className="underline decoration-teal/60 underline-offset-2">
          {raw.slice(2, -2)}
        </u>);
        }
        else if (raw.startsWith("*") && raw.endsWith("*")) {
            tokens.push(<em key={`i-${key++}`} className="italic">
          {raw.slice(1, -1)}
        </em>);
        }
        else if (raw.startsWith("`") && raw.endsWith("`")) {
            const inner = raw.slice(1, -1);
            if (inner.startsWith("**") && inner.endsWith("**")) {
                tokens.push(<strong key={`bc-${key++}`} className="font-semibold text-ink">
            {inner.slice(2, -2)}
          </strong>);
            }
            else {
                tokens.push(<code key={`c-${key++}`} className="rounded bg-paper px-1.5 py-0.5 font-mono text-[0.9em] text-ink">
            {inner}
          </code>);
            }
        }
        lastIndex = pattern.lastIndex;
    }
    if (lastIndex < cleaned.length) {
        tokens.push(cleaned.slice(lastIndex));
    }
    return tokens;
}
function CodeArtifactBlock({ lang, code, onSaveCode, }) {
    const [copied, setCopied] = useState(false);
    return (<div className="my-2 w-full max-w-full overflow-hidden rounded-xl border border-[#3A2F2A] bg-[#211B18] text-[#F1ECE2]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#1D2522] px-3.5 py-2">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E08968]">
          {lang || "code"}
        </span>
        <div className="flex items-center gap-2">
          {onSaveCode ? (<button type="button" onClick={() => onSaveCode(lang || "txt", code)} className="cursor-pointer rounded bg-teal/25 px-2 py-0.5 text-[11px] font-medium text-[#E08968] hover:bg-teal/40">
              Save to Files
            </button>) : null}
          <button type="button" onClick={() => {
            void navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
        }} className="cursor-pointer rounded bg-white/10 px-2 py-0.5 text-[11px] font-medium text-[#F1ECE2] hover:bg-white/20">
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
      <pre className="m-0 max-h-[380px] overflow-auto p-3.5 font-mono text-[12px] leading-[1.55]">
        <code>{code}</code>
      </pre>
    </div>);
}
export function sanitizeRichHtml(rawHtml) {
    return rawHtml
        .replace(/<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\/\s*\1>/gi, "")
        .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, "")
        .replace(/\son\w+\s*=\s*[^\s>]+/gi, "")
        .replace(/javascript:/gi, "");
}
export function MarkdownProse({ content, className = "", onSaveCode, }) {
    const trimmed = content.trim();
    if (!trimmed)
        return null;
    if (/^<(div|p|h[1-3]|ul|ol|span|strong|em|u|blockquote)/i.test(trimmed)) {
        const clean = sanitizeRichHtml(trimmed);
        return (<div className={`prose-clean space-y-2 text-[14px] leading-[1.65] text-ink ${className}`} dangerouslySetInnerHTML={{ __html: clean }}/>);
    }
    const lines = trimmed.replace(/\r\n/g, "\n").split("\n");
    const blocks = [];
    let i = 0;
    while (i < lines.length) {
        const line = lines[i].trimEnd();
        if (!line.trim()) {
            i += 1;
            continue;
        }
        if (line.trim().startsWith("```")) {
            const lang = line.trim().slice(3).trim();
            const codeLines = [];
            i += 1;
            while (i < lines.length && !lines[i].trim().startsWith("```")) {
                codeLines.push(lines[i]);
                i += 1;
            }
            i += 1;
            blocks.push(<CodeArtifactBlock key={`code-${i}`} lang={lang} code={codeLines.join("\n")} onSaveCode={onSaveCode}/>);
            continue;
        }
        const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line.trim());
        if (headingMatch) {
            const level = headingMatch[1].length;
            const body = headingMatch[2];
            if (level === 1) {
                blocks.push(<h2 key={`h1-${i}`} className="mt-2 mb-1 font-serif text-[21px] font-semibold text-ink">
            {renderInlineMarkdown(body)}
          </h2>);
            }
            else if (level === 2) {
                blocks.push(<h3 key={`h2-${i}`} className="mt-2 mb-1 font-serif text-[17px] font-semibold text-ink">
            {renderInlineMarkdown(body)}
          </h3>);
            }
            else {
                blocks.push(<h4 key={`h3-${i}`} className="mt-1.5 mb-0.5 text-[15px] font-semibold text-ink">
            {renderInlineMarkdown(body)}
          </h4>);
            }
            i += 1;
            continue;
        }
        if (/^[-*•]\s+/.test(line.trim())) {
            const items = [];
            while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
                items.push(lines[i].trim().replace(/^[-*•]\s+/, ""));
                i += 1;
            }
            blocks.push(<ul key={`ul-${i}`} className="my-1.5 ml-5 list-disc space-y-1 text-[14px] leading-[1.6]">
          {items.map((item, idx) => (<li key={idx}>{renderInlineMarkdown(item)}</li>))}
        </ul>);
            continue;
        }
        if (/^\d+\.\s+/.test(line.trim())) {
            const items = [];
            while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
                items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
                i += 1;
            }
            blocks.push(<ol key={`ol-${i}`} className="my-1.5 ml-5 list-decimal space-y-1 text-[14px] leading-[1.6]">
          {items.map((item, idx) => (<li key={idx}>{renderInlineMarkdown(item)}</li>))}
        </ol>);
            continue;
        }
        const paraLines = [];
        while (i < lines.length &&
            lines[i].trim() !== "" &&
            !/^#{1,3}\s+/.test(lines[i].trim()) &&
            !/^[-*•]\s+/.test(lines[i].trim()) &&
            !/^\d+\.\s+/.test(lines[i].trim()) &&
            !lines[i].trim().startsWith("```")) {
            paraLines.push(lines[i].trim());
            i += 1;
        }
        blocks.push(<p key={`p-${i}`} className="m-0 break-words [overflow-wrap:anywhere] text-[14px] leading-[1.65] text-ink">
        {renderInlineMarkdown(paraLines.join(" "))}
      </p>);
    }
    return <div className={`min-w-0 max-w-full space-y-2 break-words [overflow-wrap:anywhere] ${className}`}>{blocks}</div>;
}
