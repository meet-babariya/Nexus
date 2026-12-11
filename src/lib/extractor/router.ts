import { Readability } from '@mozilla/readability';
import mammoth from 'mammoth';
import JSZip from 'jszip';
import { scoreHeuristic, estimateTokens } from '../analyser';
import { extractPdfText } from './pdf';

export interface SourceUnit {
  id: string;
  name: string;
  type: 'document' | 'code' | 'data' | 'media' | 'web' | 'repo' | 'archive';
  content: string;
  metadata: {
    originalSize: number;
    extractedTokens: number;
    language?: string;
    pageCount?: number;
    sheetNames?: string[];
    warning?: string;
    isImage?: boolean;
    isBinary?: boolean;
    sourceUrl?: string;
  };
  importance: number;
  children?: SourceUnit[];
}

export function finalize(unit: Omit<SourceUnit, 'id' | 'importance'> & { importance?: number }): SourceUnit {
  const withTokens = {
    ...unit,
    metadata: {
      ...unit.metadata,
      extractedTokens: estimateTokens(unit.content),
    },
  };
  const importance = unit.importance ?? scoreHeuristic(withTokens);
  return {
    ...withTokens,
    id: crypto.randomUUID(),
    importance,
  };
}

async function extractZip(file: File): Promise<SourceUnit> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const children: SourceUnit[] = [];

  for (const [path, entry] of Object.entries(zip.files)) {
    if (entry.dir || path.startsWith('__MACOSX/')) continue;
    const text = await entry.async('string').catch(() => '');
    if (!text.trim()) continue;
    children.push(
      finalize({
        name: path,
        type: 'code',
        content: text,
        metadata: { originalSize: text.length, extractedTokens: 0 },
      })
    );
  }

  const combined = children.map((c) => `--- ${c.name} ---\n${c.content}`).join('\n\n');
  return finalize({
    name: file.name,
    type: 'archive',
    content: combined || '[Empty archive]',
    metadata: {
      originalSize: file.size,
      extractedTokens: 0,
      warning: children.length === 0 ? 'No readable text files found in archive.' : undefined,
    },
    children,
  });
}

async function extractDocx(file: File): Promise<SourceUnit> {
  const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return finalize({
    name: file.name,
    type: 'document',
    content: result.value || '[Empty document]',
    metadata: {
      originalSize: file.size,
      extractedTokens: 0,
      warning: result.messages.length > 0 ? 'Some document content may not have been extracted.' : undefined,
    },
  });
}

export function extractFromHtml(html: string, url: string, title?: string): SourceUnit {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const article = new Readability(doc).parse();
  const content = article?.textContent?.trim() || doc.body?.textContent?.trim() || '[No readable content]';

  return finalize({
    name: title || new URL(url).hostname,
    type: 'web',
    content,
    metadata: {
      originalSize: html.length,
      extractedTokens: 0,
      sourceUrl: url,
      warning: article ? undefined : 'Readability could not extract a main article; using page text.',
    },
  });
}

export async function processFile(file: File): Promise<SourceUnit> {
  const name = file.name;
  const size = file.size;
  const ext = name.split('.').pop()?.toLowerCase() ?? '';

  if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext) || file.type.startsWith('image/')) {
    return finalize({
      name,
      type: 'media',
      content: `[Image: ${name}, ${(size / 1000).toFixed(1)}KB]`,
      metadata: {
        originalSize: size,
        extractedTokens: 0,
        isImage: true,
        warning: 'Only filename and size captured. Attach this image directly to the LLM for visual understanding.',
      },
      importance: 0.1,
    });
  }

  if (ext === 'zip') return extractZip(file);
  if (ext === 'docx') return extractDocx(file);

  if (ext === 'pdf' || file.type === 'application/pdf') {
    try {
      const { content, pageCount, isScanned } = await extractPdfText(file);
      if (isScanned) {
        return finalize({
          name,
          type: 'document',
          content: `[PDF: ${name}, ${pageCount} page(s) — scanned or no extractable text]`,
          metadata: {
            originalSize: size,
            extractedTokens: 0,
            pageCount,
            isBinary: true,
            warning:
              'This PDF appears to be scanned or image-based. Text could not be extracted. Attach directly to the LLM.',
          },
          importance: 0.3,
        });
      }

      return finalize({
        name,
        type: 'document',
        content,
        metadata: {
          originalSize: size,
          extractedTokens: 0,
          pageCount,
        },
      });
    } catch (err) {
      return finalize({
        name,
        type: 'document',
        content: `[PDF: ${name}]`,
        metadata: {
          originalSize: size,
          extractedTokens: 0,
          isBinary: true,
          warning:
            err instanceof Error
              ? `Failed to extract PDF text: ${err.message}`
              : 'Failed to extract PDF text.',
        },
        importance: 0.3,
      });
    }
  }

  const text = await file.text().catch(() => '[Binary or unreadable file]');
  const type = ['json', 'yaml', 'yml', 'toml', 'csv'].includes(ext) ? 'data' : ext === 'md' ? 'document' : 'code';

  return finalize({
    name,
    type,
    content: text,
    metadata: {
      originalSize: size,
      extractedTokens: 0,
      isBinary: text === '[Binary or unreadable file]',
    },
  });
}
