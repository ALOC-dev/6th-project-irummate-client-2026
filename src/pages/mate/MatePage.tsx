import { MateBoard } from '@features/mate-post';
import { ReportDialog } from '@features/report';

import { useReportOverlay } from '../useReportOverlay';

export default function MatePage() {
  const { openReport, dialogProps } = useReportOverlay();
  return (
    <>
      <MateBoard
        onReport={(post) => {
          if (!post.authorId) return;
          openReport({ userId: post.authorId, sourceType: 'RECRUITMENT', sourceId: post.recruitmentId, preview: post.title });
        }}
      />
      <ReportDialog {...dialogProps} toastPosition="above-nav" />
    </>
  );
}
