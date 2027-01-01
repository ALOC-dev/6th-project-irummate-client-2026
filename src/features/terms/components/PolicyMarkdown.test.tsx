import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { CONTACT_CONSENT, FEATURE_CONSENTS } from '../config/featureConsents';
import { AGE_CONFIRMATION_DOC, CONSENT_ITEMS, FAQ_TRANSFER_CONSENT, LOGIN_NOTICE_DOC, PUBLIC_POLICIES } from '../config/terms';
import { inlineText, parsePolicyMarkdown, type Block, type ListBlock } from '../model/policyMarkdown';
import { PolicyMarkdown } from './PolicyMarkdown';

const squash = (text: string) => text.replace(/\s+/g, '');

function listTexts(list: ListBlock): string[] {
  return list.items.flatMap((item) => [inlineText(item.children), ...(item.sublist ? listTexts(item.sublist) : [])]);
}

function blockTexts(block: Block): string[] {
  switch (block.type) {
    case 'list':
      return listTexts(block);
    case 'table':
      return [...block.head, ...block.rows.flat()].map(inlineText);
    case 'rule':
      return [];
    default:
      return [inlineText(block.children)];
  }
}

describe('PolicyMarkdown', () => {
  it.each([...Object.values(PUBLIC_POLICIES), ...CONSENT_ITEMS.map((item) => item.doc), LOGIN_NOTICE_DOC, ...Object.values(FEATURE_CONSENTS).map((item) => item.doc), CONTACT_CONSENT.doc, FAQ_TRANSFER_CONSENT.doc])(
    '원문 글자를 빠뜨리지 않는다: $title',
    ({ body }) => {
      const { container } = render(<PolicyMarkdown source={body} />);
      const shown = squash(container.textContent);
      for (const text of parsePolicyMarkdown(body).flatMap(blockTexts)) expect(shown).toContain(squash(text));
    },
  );

  it.each([...Object.values(FEATURE_CONSENTS).map((item) => item.doc), CONTACT_CONSENT.doc, FAQ_TRANSFER_CONSENT.doc, AGE_CONFIRMATION_DOC])(
    '제목·동의 문장·채울 값은 화면이 따로 그려 본문에 남기지 않는다: $title',
    ({ title, body }) => {
      expect(body).not.toMatch(/☐|\{\{/);
      expect(body).not.toContain(title);
    },
  );

  it.each(['device-push', 'delete-account'])('처리방침의 #%s 링크는 같은 문서의 제목으로 내려간다', async (id) => {
    const { container } = render(<PolicyMarkdown source={PUBLIC_POLICIES.privacy.body} />);
    const scrolled: Element[] = [];
    Element.prototype.scrollIntoView = function scrollIntoView(this: Element) {
      scrolled.push(this);
    };
    await userEvent.click(container.querySelector(`a[href="#${id}"]`)!);
    expect(scrolled).toEqual([container.querySelector(`#${id}`)]);
    expect(scrolled[0]?.tagName).toMatch(/^H/);
  });

  it('세 칸 이상인 표는 행마다 머리글을 이름표로 붙인다', () => {
    render(<PolicyMarkdown source={'| 항목 | 목적 | 기간 |\n|---|---|---|\n| 닉네임 | 구분 | 탈퇴 시 |\n| 학번 | 확인 | 탈퇴 시 |'} />);
    expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual(['닉네임', '학번']);
    expect(screen.getAllByText('목적')).toHaveLength(2);
  });

  it('맨 위의 이름·내용 목록은 정보 행으로, 번호 목록은 번호를 남겨 그린다', () => {
    const { container } = render(<PolicyMarkdown source={'- **버전**: v2.0\n- **운영자**: 운영팀\n\n### 제1조\n3. 셋\n4. 넷'} />);
    expect(screen.getAllByRole('definition').map((value) => value.textContent)).toEqual(['v2.0', '운영팀']);
    expect(container.querySelector('ol')).toHaveAttribute('start', '3');
  });
});
