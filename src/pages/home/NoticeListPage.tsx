import { ChatIcon } from '@features/chat';
import { NoticeListView } from '@features/dorm';

export default function NoticeListPage() {
  return <NoticeListView backIcon={<ChatIcon name="arrow-left" />} />;
}
