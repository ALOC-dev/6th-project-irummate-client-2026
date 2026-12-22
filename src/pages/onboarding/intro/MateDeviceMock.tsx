import { MateCategoryIcon, MateIcon, type MateCategory } from '@features/mate-post';

import { cx } from './parts';

const SCALE = 0.58;
const CHIP = 'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-pill px-4 text-body-sm font-semibold ring-1 ring-inset';
const POSTS: ReadonlyArray<{ category: MateCategory; title: string; meta: [string, string]; now: number; max: number }> = [
  { category: 'MEAL', title: '오늘 저녁 학식 같이 드실 분', meta: ['생활관 1층 로비', '오늘 18:00'], now: 2, max: 4 },
  { category: 'GROUP_BUY', title: '생수 2L 24병 나눠 사요', meta: ['1인 3,200원', '마감 D-1'], now: 5, max: 6 },
  { category: 'HOBBY', title: '주말 한강 러닝 크루 모집', meta: ['정문 집합', '토 07:00'], now: 3, max: 8 },
];

/** 매이트 목록 화면을 담은 기기의 윗부분. 아래로 갈수록 흐려진다. */
export function MateDeviceMock() {
  return (
    <div className="absolute inset-0 overflow-hidden [mask-image:linear-gradient(black_55%,transparent_96%)]">
      <div
        className="absolute top-0 left-0 h-[956px] w-[454px] origin-top-left rounded-[72px] bg-ink-900 p-3 ring-[1.5px] ring-inset ring-fg-on-brand/16"
        style={{ transform: `scale(${SCALE})` }}
      >
        <div className="relative h-[932px] w-[430px] overflow-hidden rounded-[60px]" style={{ background: 'var(--app-background)' }}>
          <span className="absolute top-[15px] left-[58px] text-[17px] font-semibold text-fg-strong">9:41</span>
          <span className="absolute top-[11px] left-1/2 h-[37px] w-[126px] -translate-x-1/2 rounded-pill bg-ink-900" />
          <div className="absolute inset-x-0 top-[54px] flex h-14 items-center justify-between px-5">
            <img src="/brand/mate-wordmark-blue.png" alt="" className="block h-[var(--wordmark-height)] w-auto" />
            <span className="flex gap-4">
              <MateIcon name="search" className="size-[22px] text-fg-strong" />
              <MateIcon name="chat" className="size-[22px] text-fg-brand" />
            </span>
          </div>
          <div className="absolute inset-x-0 top-[126px] flex flex-col gap-4 px-5">
            <div className="flex gap-2">
              <span className={cx(CHIP, 'bg-primary text-fg-on-brand shadow-brand ring-transparent')}>전체</span>
              {(['MEAL', 'HOBBY', 'GROUP_BUY'] as const).map((category) => (
                <span key={category} className={cx(CHIP, 'bg-glass-input text-fg-body shadow-xs ring-glass-edge')}>
                  <MateCategoryIcon category={category} className="size-[18px]" />
                  {{ MEAL: '밥', HOBBY: '취미', GROUP_BUY: '공동구매' }[category]}
                </span>
              ))}
              <span className={cx(CHIP, 'bg-glass-input text-fg-body shadow-xs ring-glass-edge')}>
                <MateIcon name="ellipsis" className="size-[18px]" />
              </span>
            </div>
            <div className="flex h-11 gap-1 rounded-pill bg-glass-soft p-1 ring-1 ring-inset ring-glass-edge">
              <span className="flex flex-1 items-center justify-center rounded-pill bg-surface-card text-body-sm font-bold text-fg-brand shadow-sm">최신순</span>
              <span className="flex flex-1 items-center justify-center text-body-sm font-semibold text-fg-muted">마감 임박순</span>
            </div>
            <p className="m-0 text-[13px] font-semibold text-fg-muted">모집 글 6개</p>
            {POSTS.map((post) => <MockPostRow key={post.title} {...post} />)}
          </div>
        </div>
      </div>
    </div>
  );
}

function MockPostRow({ category, title, meta, now, max }: (typeof POSTS)[number]) {
  const lastSpot = max - now === 1;
  return (
    <div className="flex items-center gap-3 rounded-card bg-surface-card px-4 py-3.5 shadow-glass ring-1 ring-inset ring-glass-edge">
      <span className="inline-flex size-[46px] shrink-0 items-center justify-center rounded-[16px] bg-surface-icon text-fg-brand shadow-xs">
        <MateCategoryIcon category={category} className="size-[25px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="m-0 truncate text-[16px] font-bold tracking-irum-tight text-fg-strong">{title}</p>
        <p className="m-0 mt-1 flex items-center gap-x-2.5 text-caption text-fg-muted">
          <span className="inline-flex items-center gap-[3px]"><MateIcon name={category === 'GROUP_BUY' ? 'wallet' : 'map'} className="size-3" />{meta[0]}</span>
          <span className="inline-flex items-center gap-[3px]"><MateIcon name="clock" className="size-3" />{meta[1]}</span>
        </p>
        <div className="mt-2 flex items-center gap-2.5">
          <span className="h-2.5 flex-1 overflow-hidden rounded-pill bg-ink-100">
            <span className={cx('block h-full rounded-pill', lastSpot ? 'bg-danger' : 'bg-primary')} style={{ width: `${(now / max) * 100}%` }} />
          </span>
          <span className={cx('text-caption font-bold', lastSpot ? 'text-danger' : 'text-fg-brand')}>{now}/{max}명</span>
        </div>
      </div>
    </div>
  );
}
