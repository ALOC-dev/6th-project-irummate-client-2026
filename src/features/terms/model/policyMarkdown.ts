// 약관 본문(content/*.md)을 화면 블록으로 바꾼다. 서버 팀이 준 원문을 한 글자도 고치지 않고 그리기 위해서다.
// 원문에 쓰인 문법만 다룬다: 제목(#~####), 문단, 인용(>), 목록(-, 1.), 표, 가로줄(---),
// 굵게(**), 기울임(*), 코드(`), 링크([글](주소)), 책갈피(<a id="…"></a>).
// HTML은 해석하지 않는다. 책갈피 줄만 알아보고, 그 밖의 HTML은 글자 그대로 둔다.

export type Inline =
  | { type: 'text'; text: string }
  | { type: 'strong'; children: Inline[] }
  | { type: 'em'; children: Inline[] }
  | { type: 'code'; text: string }
  | { type: 'link'; href: string; children: Inline[] }
  | { type: 'break' };

export interface ListItem {
  children: Inline[];
  sublist: ListBlock | null;
}

export interface ListBlock {
  type: 'list';
  ordered: boolean;
  start: number;
  items: ListItem[];
}

interface BlockBase {
  // 바로 앞 책갈피 줄의 id(#delete-account처럼 주소로 바로 가는 위치)
  id?: string;
}

export type Block = BlockBase &
  (
    | { type: 'heading'; level: 2 | 3 | 4; children: Inline[] }
    | { type: 'paragraph'; children: Inline[] }
    | { type: 'quote'; children: Inline[] }
    | ListBlock
    | { type: 'table'; head: Inline[][]; rows: Inline[][][] }
    | { type: 'rule' }
  );

const ANCHOR = /^<a id="([\w-]+)"><\/a>$/;
const HEADING = /^(#{1,4})\s+(.*)$/;
const RULE = /^-{3,}$/;
const LIST_ITEM = /^(\s*)(-|\d+\.)\s+(.*)$/;
const TABLE_DIVIDER = /^\|?\s*:?-{3,}/;
// #으로 시작하면 같은 문서의 책갈피다.
const SAFE_LINK = /^(https:\/\/|mailto:|#[\w-]+$)/;

export function parsePolicyMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let pendingId: string | undefined;
  let i = 0;
  const at = (index: number) => lines[index] ?? '';

  const push = (block: Block) => {
    blocks.push(pendingId ? { ...block, id: pendingId } : block);
    pendingId = undefined;
  };
  const startsBlock = (line: string) =>
    HEADING.test(line) || RULE.test(line) || line.startsWith('>') || line.startsWith('|') || LIST_ITEM.test(line) || ANCHOR.test(line);

  while (i < lines.length) {
    const line = at(i);
    const trimmed = line.trim();
    if (trimmed === '') {
      i += 1;
      continue;
    }

    const anchor = ANCHOR.exec(trimmed);
    if (anchor) {
      pendingId = anchor[1] ?? '';
      i += 1;
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      const level = Math.min(Math.max((heading[1] ?? '').length, 2), 4) as 2 | 3 | 4;
      push({ type: 'heading', level, children: parseInline(heading[2] ?? '') });
      i += 1;
      continue;
    }

    if (RULE.test(trimmed)) {
      push({ type: 'rule' });
      i += 1;
      continue;
    }

    if (line.startsWith('>')) {
      const quoted: string[] = [];
      while (i < lines.length && at(i).startsWith('>')) {
        quoted.push(at(i).replace(/^>\s?/, ''));
        i += 1;
      }
      push({ type: 'quote', children: joinLines(quoted) });
      continue;
    }

    if (line.startsWith('|') && TABLE_DIVIDER.test(at(i + 1))) {
      const head = splitRow(line);
      i += 2;
      const rows: Inline[][][] = [];
      while (i < lines.length && at(i).startsWith('|')) {
        rows.push(splitRow(at(i)));
        i += 1;
      }
      push({ type: 'table', head, rows });
      continue;
    }

    if (LIST_ITEM.test(line)) {
      const entries: ListEntry[] = [];
      while (i < lines.length) {
        const match = LIST_ITEM.exec(at(i));
        if (!match) break;
        entries.push({ indent: (match[1] ?? '').length, marker: match[2] ?? '-', text: match[3] ?? '' });
        i += 1;
      }
      push(buildList(entries, 0, entries.length));
      continue;
    }

    const paragraph: string[] = [];
    while (i < lines.length && at(i).trim() !== '' && (paragraph.length === 0 || !startsBlock(at(i)))) {
      paragraph.push(at(i));
      i += 1;
    }
    push({ type: 'paragraph', children: joinLines(paragraph) });
  }

  return blocks;
}

interface ListEntry {
  indent: number;
  marker: string;
  text: string;
}

// entries[from, to)에서 첫 항목의 들여쓰기를 이 목록의 단계로 보고, 더 깊게 들여 쓴 항목은 바로 앞 항목의 하위 목록으로 넣는다.
function buildList(entries: ListEntry[], from: number, to: number): ListBlock {
  const marker = entries[from]?.marker ?? '-';
  const ordered = marker !== '-';
  const list: ListBlock = { type: 'list', ordered, start: ordered ? Number.parseInt(marker, 10) : 1, items: [] };
  let index = from;
  while (index < to) {
    const entry = entries[index];
    if (!entry) break;
    let end = index + 1;
    while (end < to && (entries[end]?.indent ?? 0) > entry.indent) end += 1;
    list.items.push({
      children: parseInline(entry.text),
      sublist: end > index + 1 ? buildList(entries, index + 1, end) : null,
    });
    index = end;
  }
  return list;
}

function splitRow(line: string): Inline[][] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => parseInline(cell.trim()));
}

function joinLines(lines: string[]): Inline[] {
  return lines.flatMap((line, index) => (index === 0 ? parseInline(line) : [{ type: 'break' as const }, ...parseInline(line)]));
}

export function parseInline(source: string): Inline[] {
  const result: Inline[] = [];
  let text = '';
  const flush = () => {
    if (text) result.push({ type: 'text', text });
    text = '';
  };

  let i = 0;
  while (i < source.length) {
    const char = source[i];

    if (char === '`') {
      const close = source.indexOf('`', i + 1);
      if (close > i) {
        flush();
        result.push({ type: 'code', text: source.slice(i + 1, close) });
        i = close + 1;
        continue;
      }
    }

    if (char === '*' && source[i + 1] === '*') {
      const close = source.indexOf('**', i + 2);
      if (close > i + 2) {
        flush();
        result.push({ type: 'strong', children: parseInline(source.slice(i + 2, close)) });
        i = close + 2;
        continue;
      }
      // 닫히지 않은 **는 두 글자 모두 글자로 둔다(뒤의 *를 기울임 시작으로 잘못 읽지 않게).
      text += '**';
      i += 2;
      continue;
    }

    if (char === '*' && source[i + 1] !== '*') {
      const close = findEmphasisClose(source, i + 1);
      if (close > i + 1) {
        flush();
        result.push({ type: 'em', children: parseInline(source.slice(i + 1, close)) });
        i = close + 1;
        continue;
      }
    }

    if (char === '[') {
      const link = /^\[([^\]]+)\]\(([^)\s]+)\)/.exec(source.slice(i));
      if (link) {
        flush();
        const [whole, label = '', href = ''] = link;
        const children = parseInline(label);
        result.push(SAFE_LINK.test(href) ? { type: 'link', href, children } : { type: 'text', text: whole });
        i += link[0].length;
        continue;
      }
    }

    text += char;
    i += 1;
  }
  flush();
  return result;
}

// 기울임의 닫는 *를 찾는다. 안쪽의 코드(`…`)와 굵게(**…**)는 건너뛴다.
function findEmphasisClose(source: string, from: number): number {
  let i = from;
  while (i < source.length) {
    if (source[i] === '`') {
      const close = source.indexOf('`', i + 1);
      i = close > i ? close + 1 : i + 1;
      continue;
    }
    if (source[i] === '*' && source[i + 1] === '*') {
      const close = source.indexOf('**', i + 2);
      i = close > i ? close + 2 : i + 2;
      continue;
    }
    if (source[i] === '*') return i;
    i += 1;
  }
  return -1;
}

// 화면에 보이는 글자만 이어 붙인다(시험과 접근성 이름 확인용).
export function inlineText(nodes: readonly Inline[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case 'text':
        case 'code':
          return node.text;
        case 'break':
          return '\n';
        default:
          return inlineText(node.children);
      }
    })
    .join('');
}
