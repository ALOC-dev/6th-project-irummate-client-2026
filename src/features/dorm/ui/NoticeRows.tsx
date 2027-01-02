import { useCallback, useEffect, useRef, useState } from 'react';

import type { DormNotice } from '../model/types';
import { MarqueeText } from './MarqueeText';
import { NewBadge } from './NoticeBadge';

interface NoticeRowsProps {
  notices: DormNotice[];
  onOpen: (notice: DormNotice) => void;
  /** 목록 이름. 이미 제목이 있는 구역 안이면 넘기지 않는다. */
  label?: string;
}

const NONE: ReadonlySet<string> = new Set();

function withMember(previous: ReadonlySet<string>, id: string, member: boolean): ReadonlySet<string> {
  if (previous.has(id) === member) return previous;
  const next = new Set(previous);
  if (member) next.add(id);
  else next.delete(id);
  return next;
}

/** 화면에 보이는 줄의 공지 번호. IntersectionObserver가 없으면 null(모두 보이는 것으로 본다). */
function useVisibleRows(ids: string) {
  const listRef = useRef<HTMLUListElement>(null);
  const [visible, setVisible] = useState<ReadonlySet<string> | null>(null);
  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof IntersectionObserver !== 'function') return undefined;
    const observer = new IntersectionObserver((entries) => {
      setVisible((previous) => entries.reduce<ReadonlySet<string>>(
        (set, { target, isIntersecting }) => withMember(set, (target as HTMLElement).dataset.noticeId ?? '', isIntersecting),
        previous ?? NONE,
      ));
    });
    for (const row of list.children) observer.observe(row);
    return () => observer.disconnect();
  }, [ids]);
  return { listRef, visible };
}

/**
 * 긴 제목이 한꺼번에 흐르면 어지러워서, 넘치는 제목만 위에서부터 한 줄씩 차례로 한 바퀴 돌린다.
 * 화면에 보이는 줄만 차례에 넣는다. 마지막 줄이 끝나면 다시 첫 줄부터, 흐를 줄이 하나뿐이면 그 줄만 되풀이한다.
 */
function useMarqueeTurns(ids: string[], visible: ReadonlySet<string> | null) {
  const [overflowing, setOverflowing] = useState(NONE);
  const [current, setCurrent] = useState<{ id: string | undefined; pass: number }>({ id: undefined, pass: 0 });
  const order = ids.filter((id) => overflowing.has(id) && (visible?.has(id) ?? true));
  // 흐르던 줄이 계속 보이면 그대로 두고, 화면 밖으로 나가면 보이는 첫 줄로 옮긴다.
  const activeId = current.id !== undefined && order.includes(current.id) ? current.id : order[0];

  const reportOverflow = useCallback((id: string, over: boolean) => {
    setOverflowing((previous) => withMember(previous, id, over));
  }, []);
  const passEnded = () => setCurrent(({ pass }) => ({
    id: order[(order.indexOf(activeId ?? '') + 1) % order.length],
    pass: pass + 1,
  }));

  return { activeId, pass: current.pass, reportOverflow, passEnded };
}

/** 공지 한 줄씩의 목록(홈과 전체 공지가 함께 쓴다). 제목은 줄을 바꾸지 않고, 넘치면 차례로 흘려 보여 준다. */
export function NoticeRows({ notices, onOpen, label }: NoticeRowsProps) {
  const ids = notices.map((notice) => notice.id);
  const { listRef, visible } = useVisibleRows(ids.join());
  const marquee = useMarqueeTurns(ids, visible);
  return (
    <ul ref={listRef} aria-label={label} className="m-0 list-none divide-y divide-border-subtle p-0">
      {notices.map((notice) => (
        <li key={notice.id} data-notice-id={notice.id}>
          <button
            type="button"
            className="w-full py-3 text-left focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
            onClick={() => onOpen(notice)}
          >
            <span className="flex h-[22px] items-center">
              {/* 배지 뒤 4px + 제목 상자 안쪽 8px(흐려지는 폭) = 배지와 제목 사이 경계 */}
              {notice.isNew ? <span className="mr-1 flex shrink-0 items-center"><NewBadge /></span> : null}
              <MarqueeText
                text={notice.title}
                bleedLeft={!notice.isNew}
                playing={marquee.activeId === notice.id}
                pass={marquee.activeId === notice.id ? marquee.pass : 0}
                onOverflowChange={(over) => marquee.reportOverflow(notice.id, over)}
                onPassEnd={marquee.passEnded}
                className="flex-1 text-body font-semibold leading-[22px] text-fg-strong"
              />
              {/* 제목이 잘리는 곳과 날짜 사이 16px = 날짜와 카드 오른쪽 끝 사이 16px */}
              <span className="shrink-0 pl-4 text-micro text-fg-subtle">{notice.postedAt}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
