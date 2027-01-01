import { describe, expect, it } from 'vitest';

import { PUBLIC_POLICIES } from '../config/terms';
import { inlineText, parseInline, parsePolicyMarkdown, type Block } from './policyMarkdown';

describe('parseInline', () => {
  it('굵게·기울임·코드를 나누고, 기울임 안의 코드도 읽는다', () => {
    expect(parseInline('**운영자**: 팀 *(문의 `a@b.com`)*')).toEqual([
      { type: 'strong', children: [{ type: 'text', text: '운영자' }] },
      { type: 'text', text: ': 팀 ' },
      { type: 'em', children: [{ type: 'text', text: '(문의 ' }, { type: 'code', text: 'a@b.com' }, { type: 'text', text: ')' }] },
    ]);
  });

  it('https·mailto 링크만 링크로 만들고, 그 밖은 글자로 둔다', () => {
    expect(parseInline('[AWS](https://aws.amazon.com/x)')).toEqual([
      { type: 'link', href: 'https://aws.amazon.com/x', children: [{ type: 'text', text: 'AWS' }] },
    ]);
    const unsafe = parseInline('[x](javascript:alert(1))');
    expect(unsafe.some((node) => node.type === 'link')).toBe(false);
    expect(inlineText(unsafe)).toBe('[x](javascript:alert(1))');
  });

  it('닫히지 않은 표시는 글자 그대로 둔다', () => {
    expect(inlineText(parseInline('**열림 *하나'))).toBe('**열림 *하나');
  });
});

describe('parsePolicyMarkdown', () => {
  it('제목·표·중첩 목록·인용·가로줄을 블록으로 나눈다', () => {
    const blocks = parsePolicyMarkdown(
      ['### 제목', '', '| 가 | 나 |', '|---|---|', '| 1 | **2** |', '', '- 위', '  - 아래', '- 다음', '', '> 안내', '', '---'].join('\n'),
    );
    expect(blocks.map((block) => block.type)).toEqual(['heading', 'table', 'list', 'quote', 'rule']);
    const list = blocks[2] as Extract<Block, { type: 'list' }>;
    expect(list.items).toHaveLength(2);
    expect(list.items[0]?.sublist?.items).toHaveLength(1);
  });

  it('번호 목록은 시작 번호를 지킨다', () => {
    const [list] = parsePolicyMarkdown('1. 하나\n2. 둘');
    expect(list).toMatchObject({ type: 'list', ordered: true, start: 1 });
  });

  it('책갈피 줄의 id를 바로 다음 제목에 붙인다', () => {
    const [heading] = parsePolicyMarkdown('<a id="delete-account"></a>\n## 제5항. 계정 삭제');
    expect(heading).toMatchObject({ type: 'heading', level: 2, id: 'delete-account' });
  });

  it('개인정보 처리방침 원문에는 계정 삭제 책갈피가 제5항 제목에 있다', () => {
    const target = parsePolicyMarkdown(PUBLIC_POLICIES.privacy.body).find((block) => block.id === 'delete-account');
    expect(target?.type).toBe('heading');
    expect(target && 'children' in target ? inlineText(target.children) : '').toMatch(/^제5항\. 계정 삭제/);
  });
});
