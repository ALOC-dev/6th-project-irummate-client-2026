import { Fragment, useMemo, type ReactNode } from 'react';

import { parsePolicyMarkdown, type Block, type Inline, type ListBlock } from '../model/policyMarkdown';

export interface PolicyMarkdownProps {
  source: string;
}

// 약관 원문(마크다운)을 그린다. 글자로만 그리고 HTML로 해석하지 않는다.
// 세 칸 이상인 표는 좁은 화면에서 가로로 밀어 본다. 제목은 위에 붙는 머리글에 가리지 않게 여백을 두고 멈춘다(#책갈피 이동).
export function PolicyMarkdown({ source }: PolicyMarkdownProps) {
  const blocks = useMemo(() => parsePolicyMarkdown(source), [source]);
  return <div className="flex flex-col gap-3 text-body-sm text-fg-body">{blocks.map(renderBlock)}</div>;
}

const HEADING_CLASS = {
  2: 'mt-4 text-title-3 font-bold tracking-irum-tight text-fg-strong first:mt-0',
  3: 'mt-2 text-body font-bold text-fg-strong first:mt-0',
  4: 'mt-1 text-body-sm font-bold text-fg-strong first:mt-0',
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
        <blockquote key={key} id={block.id} className="rounded-control bg-surface-sunken px-3.5 py-3 text-fg-body">
          {renderInline(block.children)}
        </blockquote>
      );
    case 'list':
      return <Fragment key={key}>{renderList(block, block.id)}</Fragment>;
    case 'table':
      return (
        <div key={key} id={block.id} className="-mx-1 overflow-x-auto px-1">
          <table
            className={[
              'w-full border-collapse text-left text-caption',
              block.head.length > 2 ? 'min-w-[560px]' : '',
            ].join(' ')}
          >
            <thead>
              <tr>
                {block.head.map((cell, cellIndex) => (
                  <th
                    key={cellIndex}
                    scope="col"
                    className="border border-border-subtle bg-surface-sunken px-2.5 py-2 align-top font-bold text-fg-strong"
                  >
                    {renderInline(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex} className="border border-border-subtle px-2.5 py-2 align-top">
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'rule':
      return <hr key={key} id={block.id} className="my-2 border-border-subtle" />;
  }
}

function renderList(list: ListBlock, id?: string): ReactNode {
  const items = list.items.map((item, index) => (
    <li key={index} className="pl-0.5">
      {renderInline(item.children)}
      {item.sublist ? <div className="mt-1">{renderList(item.sublist)}</div> : null}
    </li>
  ));
  return list.ordered ? (
    <ol id={id} start={list.start} className="flex list-decimal flex-col gap-1 pl-5">
      {items}
    </ol>
  ) : (
    <ul id={id} className="flex list-disc flex-col gap-1 pl-5">
      {items}
    </ul>
  );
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
          <strong key={index} className="font-bold text-fg-strong">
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
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium [overflow-wrap:anywhere] text-fg-link underline underline-offset-2"
          >
            {renderInline(node.children)}
          </a>
        );
    }
  });
}
