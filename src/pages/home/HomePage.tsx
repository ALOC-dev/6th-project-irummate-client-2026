import { useSession } from '@features/auth';
import { DormHomeView } from '@features/dorm';
import { useUnreadNotificationCount } from '@features/notification';

export default function HomePage() {
  const { user } = useSession();
  const unread = useUnreadNotificationCount();
  return (
    <DormHomeView
      roomLabel={user?.dormRoom ?? undefined}
      hasUnreadNotifications={(unread.data ?? 0) > 0}
      onRefresh={() => unread.refetch()}
    />
  );
}
