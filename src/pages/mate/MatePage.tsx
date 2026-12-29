import { useSession } from '@features/auth';
import { useBlockUser } from '@features/block';
import { MateBoard } from '@features/mate-post';
import { ReportDialog, ReportHint, useReportHint } from '@features/report';

import { useReportOverlay } from '../useReportOverlay';

export default function MatePage() {
  const { user } = useSession();
  const { openReport, dialogProps } = useReportOverlay();
  const block = useBlockUser();
  const hint = useReportHint('mate', user?.id ?? null);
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
      <ReportDialog {...dialogProps} toastPosition="above-nav" onBlock={(target) => block.mutateAsync(target.userId)} />
    </>
  );
}
