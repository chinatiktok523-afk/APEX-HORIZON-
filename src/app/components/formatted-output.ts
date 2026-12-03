import {ChangeDetectionStrategy, Component, computed, input} from '@angular/core';

interface InlineToken {
  type: 'text' | 'bold' | 'code';
  text: string;
}

interface OutputBlock {
  type: 'heading' | 'code' | 'list' | 'hr' | 'paragraph';
  tokens: InlineToken[];
  rawText: string;
  lang?: string;
  items?: InlineToken[][];
}

function tokenizeInline(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let i = 0;
  let buf = '';

  const flushBuf = () => {
    if (buf) {
      tokens.push({type: 'text', text: buf});
      buf = '';
    }
  };

  while (i < text.length) {
    if (text[i] === '*' && text[i + 1] === '*') {
      const end = text.indexOf('**', i + 2);
      if (end > i + 2) {
        flushBuf();
        tokens.push({type: 'bold', text: text.slice(i + 2, end)});
        i = end + 2;
        continue;
      }
    }
    if (text[i] === '`') {
      const end = text.indexOf('`', i + 1);
      if (end > i + 1) {
        flushBuf();
        tokens.push({type: 'code', text: text.slice(i + 1, end)});
        i = end + 1;
        continue;
      }
    }
    buf += text[i];
    i += 1;
  }

  flushBuf();
  return tokens;
}

function parseBlocks(raw: string): OutputBlock[] {
  const lines = raw.split(/\r?\n/);
  const blocks: OutputBlock[] = [];
  let inCode = false;
  let codeLang = '';
  let codeLines: string[] = [];
  let listItems: InlineToken[][] = [];

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({type: 'list', tokens: [], rawText: '', items: listItems});
      listItems = [];
    }
  };

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      flushList();
      if (!inCode) {
        inCode = true;
        codeLang = line.trim().slice(3).trim();
        codeLines = [];
      } else {
        blocks.push({
          type: 'code',
          tokens: [],
          rawText: codeLines.join('\n'),
          lang: codeLang || 'code',
        });
        inCode = false;
        codeLang = '';
        codeLines = [];
      }
      continue;
    }

    if (inCode) {
      codeLines.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      flushList();
      continue;
    }

    if (trimmed === '---' || trimmed === '***') {
      flushList();
      blocks.push({type: 'hr', tokens: [], rawText: ''});
      continue;
    }

    if (
      trimmed.startsWith('### ') ||
      trimmed.startsWith('## ') ||
      trimmed.startsWith('# ')
    ) {
      flushList();
      const cleaned = trimmed.replace(/^#{1,3}\s+/, '').replace(/\*\*/g, '');
      blocks.push({
        type: 'heading',
        tokens: tokenizeInline(cleaned),
        rawText: cleaned,
      });
      continue;
    }

    if (/^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      const itemText = trimmed.replace(/^([-*]|\d+\.)\s+/, '');
      listItems.push(tokenizeInline(itemText));
      continue;
    }

    flushList();
    blocks.push({
      type: 'paragraph',
      tokens: tokenizeInline(trimmed),
      rawText: trimmed,
    });
  }

  if (inCode && codeLines.length > 0) {
    blocks.push({
      type: 'code',
      tokens: [],
      rawText: codeLines.join('\n'),
      lang: codeLang || 'code',
    });
  }
  flushList();

  return blocks;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-formatted-output',
  template: `
    <div class="space-y-2.5 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
      @for (block of blocks(); track $index) {
        @if (block.type === 'heading') {
          <h4 class="pt-1 font-display text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            {{ block.rawText }}
          </h4>
        } @else if (block.type === 'hr') {
          <hr class="my-2 border-zinc-200 dark:border-zinc-800" />
        } @else if (block.type === 'code') {
          <div class="overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-950 text-zinc-100 dark:border-zinc-800">
            <div class="flex items-center justify-between border-b border-zinc-800 px-3 py-1.5 text-[11px] font-mono text-zinc-400">
              <span>{{ block.lang }}</span>
            </div>
            <pre class="p-3 text-xs font-mono leading-relaxed whitespace-pre">{{ block.rawText }}</pre>
          </div>
        } @else if (block.type === 'list') {
          <ul class="list-disc space-y-1.5 pl-5">
            @for (item of block.items ?? []; track $index) {
              <li>
                @for (tok of item; track $index) {
                  @if (tok.type === 'bold') {
                    <strong class="font-semibold text-zinc-950 dark:text-zinc-50">{{ tok.text }}</strong>
                  } @else if (tok.type === 'code') {
                    <code class="rounded bg-zinc-100 px-1 py-0.5 font-mono text-xs text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">{{ tok.text }}</code>
                  } @else {
                    <span>{{ tok.text }}</span>
                  }
                }
              </li>
            }
          </ul>
        } @else {
          <p class="whitespace-pre-wrap">
            @for (tok of block.tokens; track $index) {
              @if (tok.type === 'bold') {
                <strong class="font-semibold text-zinc-950 dark:text-zinc-50">{{ tok.text }}</strong>
              } @else if (tok.type === 'code') {
                <code class="rounded bg-zinc-100 px-1 py-0.5 font-mono text-xs text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">{{ tok.text }}</code>
              } @else {
                <span>{{ tok.text }}</span>
              }
            }
          </p>
        }
      }
    </div>
  `,
})
export class FormattedOutput {
  readonly content = input.required<string>();
  readonly blocks = computed(() => parseBlocks(this.content()));
}
