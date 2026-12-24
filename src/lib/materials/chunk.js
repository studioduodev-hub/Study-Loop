export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_CHUNKS_PER_FILE = 60;
export const DAILY_PROCESS_LIMIT = 10;
function normalizeWhitespace(text) {
    return text
        .replace(/\r\n/g, "\n")
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}
export function chunkPageText(page, rawText, maxChars = 900, overlap = 120) {
    const clean = normalizeWhitespace(rawText);
    if (!clean)
        return [];
    if (clean.length <= maxChars) {
        return [{ page, content: clean }];
    }
    const chunks = [];
    let start = 0;
    while (start < clean.length) {
        let end = Math.min(start + maxChars, clean.length);
        if (end < clean.length) {
            const breakPoint = clean.lastIndexOf(" ", end);
            if (breakPoint > start + Math.floor(maxChars * 0.6)) {
                end = breakPoint;
            }
        }
        const slice = clean.slice(start, end).trim();
        if (slice) {
            chunks.push({ page, content: slice });
        }
        if (end >= clean.length)
            break;
        start = Math.max(end - overlap, start + 1);
    }
    return chunks;
}
export function buildDocumentChunks(pages, maxChunks = MAX_CHUNKS_PER_FILE) {
    const result = [];
    for (const item of pages) {
        const pageChunks = chunkPageText(item.page, item.text);
        for (const chunk of pageChunks) {
            result.push(chunk);
            if (result.length >= maxChunks) {
                return result;
            }
        }
    }
    return result;
}
