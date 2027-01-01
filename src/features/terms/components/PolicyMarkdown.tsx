import { Fragment, useMemo, type MouseEvent, type ReactNode } from 'react';

import { inlineText, parsePolicyMarkdown, type Block, type Inline, type ListBlock } from '../model/policyMarkdown';

export interface PolicyMarkdownProps {
  source: string;
}

type TableBlock = Extract<Block, { type: 'table' }>;

const CARD_CLASS = 'flex flex-col gap-3 rounded-card bg-surface-reading px-4.5 py-5 shadow-xs';

// 약관 원문(마크다운)을 그린다. 글자로만 그리고 HTML로 해석하지 않는다.
// 큰 제목마다 불투명한 카드로 나누고, 표는 옆으로 밀지 않도록 행을 위아래로 풀어 쓴다.
// 제목은 위에 붙는 머리글에 가리지 않게 여백을 두고 멈춘다(#책갈피 이동).
export function PolicyMarkdown({ source }: PolicyMarkdownProps) {
  const { intro, sections } = useMemo(() => splitSections(parsePolicyMarkdown(source)), [source]);
  return (
    <div className="flex flex-col gap-3 text-body leading-[1.65] break-keep text-fg-body">
      {intro.length > 0 ? <div className={`${CARD_CLASS} text-body-sm leading-[1.65]`}>{intro.map(renderIntroBlock)}</div> : null}
      {sections.map((blocks, index) => (
        <section key={index} className={CARD_CLASS}>
          {blocks.map(renderBlock)}
        </section>
      ))}
    </div>
  );
}

// 문서에서 가장 큰 제목을 기준으로 나눈다. 카드가 구분을 대신하므로 카드 끝의 가로줄은 뺀다.
function splitSections(blocks: readonly Block[]): { intro: Block[]; sections: Block[][] } {
  const top = Math.min(...blocks.map((block) => (block.type === 'heading' ? block.level : Infinity)));
  const groups: Block[][] = [[]];
  for (const block of blocks) {
    if (block.type === 'heading' && block.level === top) groups.push([]);
    groups[groups.length - 1]?.push(block);
  }
  const [intro = [], ...sections] = groups.map(dropLastRule);
  return { intro, sections };
}

function dropLastRule(blocks: Block[]): Block[] {
  return blocks[blocks.length - 1]?.type === 'rule' ? blocks.slice(0, -1) : blocks;
}

const HEADING_CLASS = {
  2: 'text-title-3 leading-6 font-bold tracking-irum-tight text-fg-strong',
  3: 'mt-2 text-title-3 leading-6 font-bold tracking-irum-tight text-fg-strong first:mt-0 [h2~&]:text-body',
  4: 'mt-1 text-body font-bold text-fg-strong first:mt-0',
} as const;

function renderBlock(block: Block, index: number): ReactNode {
  const key = `${block.type}-${index}`;
  switch (block.type) {
    case 'heading': {
      const Tag = `h${block.level}` as const;
      return (
        <Tag key={key} id={block.id} className={`scroll-mt-20 ${HEADING_CLASS[block.level]}`}>
          {renderInline(block.children)}
        </Tag>
      );
    }
    case 'paragraph':
      return (
        <p key={key} id={block.id}>
          {renderInline(block.children)}
        </p>
      );
    case 'quote':
      return (
        <blockquote key={key} id={block.id} className="rounded-control bg-primary-soft px-4 py-3.5 text-body-sm leading-[1.65] text-fg-body">
          {renderInline(block.children)}
        </blockquote>
      );
    case 'list':
      return <Fragment key={key}>{renderList(block, block.id)}</Fragment>;
    case 'table':
      return <Fragment key={key}>{renderTable(block)}</Fragment>;
    case 'rule':
      return <hr key={key} id={block.id} className="my-2 border-border-subtle" />;
  }
}

// 첫 칸을 소제목으로, 나머지 칸을 그 아래에 둔다. 세 칸 이상이면 칸마다 표 머리글을 이름표로 붙인다.
function renderTable({ id, head, rows }: TableBlock): ReactNode {
  const labeled = head.length > 2;
  return (
    <div id={id} className="flex flex-col">
      <p className="flex flex-wrap gap-x-2 pb-3 text-caption leading-4.5 font-medium text-fg-muted">
        {(labeled ? head.slice(0, 1) : head).map((cell, index) => (
          <span key={index} className={index === 0 ? 'text-fg-link' : ''}>
            {inlineText(cell)}
          </span>
        ))}
      </p>
      <dl className="flex flex-col divide-y divide-border-subtle border-t border-border-subtle">
        {rows.map((row, rowIndex) => (
          <div key={rowIndex} className="flex flex-col gap-1 py-3.5 last:pb-0">
            <dt className="font-bold text-fg-strong">{renderInline(row[0] ?? [])}</dt>
            {row.slice(1).map((cell, cellIndex) => (
              <dd key={cellIndex} className="text-body-sm leading-[1.65]">
                {labeled ? (
                  <span className="block text-caption leading-5 font-medium text-fg-muted">{inlineText(head[cellIndex + 1] ?? [])}</span>
                ) : null}
                {renderInline(cell)}
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </div>
  );
}

// 줄 시작선을 제목과 맞추려고 점은 그리지 않는다. 번호는 조항을 가리킬 때 쓰므로 남긴다. 딸린 목록은 옅은 상자에 묶는다.
function renderList(list: ListBlock, id?: string): ReactNode {
  const items = list.items.map((item, index) => (
    <li key={index} className={list.ordered ? 'pl-1 marker:font-semibold marker:text-fg-link' : ''}>
      {renderInline(item.children)}
      {item.sublist ? (
        <div className="mt-2 rounded-sm bg-primary-soft px-3.5 py-3 text-body-sm leading-[1.65]">{renderList(item.sublist)}</div>
      ) : null}
    </li>
  ));
  return list.ordered ? (
    <ol id={id} start={list.start} className="flex list-decimal flex-col gap-3 pl-5">
      {items}
    </ol>
  ) : (
    <ul id={id} className="flex list-none flex-col gap-3">
      {items}
    </ul>
  );
}

// 문서 맨 위의 "**이름**: 내용" 목록(버전·시행일·운영자 등)을 이름과 내용 두 칸 행으로 그린다.
function renderIntroBlock(block: Block, index: number): ReactNode {
  const rows = block.type === 'list' ? infoRows(block) : null;
  if (!rows) return renderBlock(block, index);
  return (
    <dl key={`info-${index}`} id={block.id} className="flex flex-col divide-y divide-border-subtle">
      {rows.map(({ name, value }, rowIndex) => (
        <div key={rowIndex} className="flex gap-3 py-2.5 first:pt-0">
          <dt className="w-19 shrink-0 font-semibold text-fg-strong">
            {inlineText([name])}
            <span className="sr-only">:</span>
          </dt>
          <dd className="min-w-0 flex-1">{renderInline(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function infoRows(list: ListBlock): { name: Inline; value: Inline[] }[] | null {
  const rows: { name: Inline; value: Inline[] }[] = [];
  for (const { children, sublist } of list.items) {
    const [name, colon, ...rest] = children;
    if (sublist || name?.type !== 'strong' || colon?.type !== 'text' || !/^\s*:/.test(colon.text)) return null;
    rows.push({ name, value: [{ type: 'text', text: colon.text.replace(/^\s*:\s*/, '') }, ...rest] });
  }
  return rows;
}

// 같은 문서의 책갈피는 주소를 바꾸지 않고 내려간다. 뒤로가기가 이 문서를 연 화면으로 바로 돌아가게 하기 위해서다.
function scrollToAnchor(event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault();
  document.getElementById(event.currentTarget.hash.slice(1))?.scrollIntoView?.();
}

function renderInline(nodes: readonly Inline[]): ReactNode {
  return nodes.map((node, index) => {
    switch (node.type) {
      case 'text':
        return <Fragment key={index}>{node.text}</Fragment>;
      case 'break':
        return <br key={index} />;
      case 'strong':
        return (
          <strong key={index} className="font-semibold text-fg-strong">
            {renderInline(node.children)}
          </strong>
        );
      case 'em':
        return (
          <em key={index} className="not-italic text-fg-muted">
            {renderInline(node.children)}
          </em>
        );
      case 'code':
        return (
          <span key={index} className="font-medium [overflow-wrap:anywhere] text-fg-strong">
            {node.text}
          </span>
        );
      case 'link':
        return (
          <a
            key={index}
            href={node.href}
            {...(node.href.startsWith('#')
              ? { onClick: scrollToAnchor }
              : { target: '_blank', rel: 'noopener noreferrer' })}
            className="font-medium [overflow-wrap:anywhere] text-fg-link underline underline-offset-2"
          >
            {renderInline(node.children)}
          </a>
        );
    }
  });
}
