import { useSession } from '@features/auth';
import { useBlockUser } from '@features/block';
import { MateBoard } from '@features/mate-post';
import { ReportDialog, ReportHint, useReportHint, type ReportTarget } from '@features/report';
import { useForgetMate } from '@features/roommate';

import { useReportOverlay } from '../useReportOverlay';

export default function MatePage() {
  const { user } = useSession();
  const { openReport, dialogProps } = useReportOverlay();
  const block = useBlockUser();
  const forgetMate = useForgetMate();
  const hint = useReportHint('mate', user?.id ?? null);
  // 글쓴이가 매칭 상대일 수도 있어, 차단하면 매칭 카드와 연락처도 바로 지운다.
  const blockAuthor = async ({ userId }: ReportTarget) => {
    await block.mutateAsync(userId);
    forgetMate(userId);
  };
  return (
    <>
      <MateBoard
        reportHint={hint.visible ? <ReportHint place="mate" {...hint.hintProps} /> : null}
        reportDemo={hint.demo}
        onReportOpened={hint.close}
        onReport={(post) => {
          if (!post.authorId) return;
          openReport({ userId: post.authorId, sourceType: 'RECRUITMENT', sourceId: post.recruitmentId, preview: post.title });
        }}
      />
      <ReportDialog {...dialogProps} toastPosition="above-nav" onBlock={blockAuthor} />
    </>
  );
}
