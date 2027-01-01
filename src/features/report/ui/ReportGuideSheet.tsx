import { BottomSheet } from '@shared/ui';

import { GestureArt, type ReportGesture } from './GestureArt';

const WAYS: ReadonlyArray<{ gesture: ReportGesture; title: string; text: string }> = [
  { gesture: 'swipe', title: '매이트 모집 글', text: '카드를 왼쪽으로 밀면 신고 버튼이 나와요' },
  { gesture: 'press', title: '채팅 메시지', text: '상대 메시지를 꾹 누르면 메뉴가 나와요' },
  { gesture: 'profile', title: '매칭 프로필', text: '화면 오른쪽 위 신고 아이콘을 눌러요' },
];

export function ReportGuideSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <BottomSheet open={open} title="신고는 이렇게 해요" description="불편한 글이나 메시지를 봤을 때 써 보세요" onClose={onClose}>
      <ul className="m-0 list-none divide-y divide-border-subtle p-0">
        {WAYS.map((way) => (
          <li key={way.gesture} className="flex items-center gap-4 py-3.5">
            <GestureArt gesture={way.gesture} size="lg" />
            <div className="min-w-0 flex-1 break-keep">
              <p className="m-0 text-body leading-[22px] font-bold text-fg-strong">{way.title}</p>
              <p className="m-0 text-body-sm leading-5 text-fg-muted">{way.text}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="m-0 mt-2 break-keep rounded-control bg-primary-soft px-4 py-3 text-caption leading-[18px] text-fg-body">
        앱 이용 문의처럼 다른 이야기는 MY의 ‘문의 및 신고’에서 이룸매이트 카카오톡 채널로 보내 주세요.
      </p>
    </BottomSheet>
  );
}
