import { GlassCard } from '@shared/ui';

import type { MonitoringUser } from '../api/adminMonitoringApi';
import { formatCount } from '../model/adminMonitoringDisplay';

export interface MonitoringUserTableProps {
  users: readonly MonitoringUser[];
}

const COUNT_COLUMNS: ReadonlyArray<[string, (user: MonitoringUser) => number]> = [
  ['보낸 하트', (user) => user.heartSentCount],
  ['받은 하트', (user) => user.heartReceivedCount],
  ['하트 매칭', (user) => user.heartMatchedCount],
  ['열린 채팅방', (user) => user.openChatRoomCount],
  ['닫힌 채팅방', (user) => user.closedChatRoomCount],
];

const HEAD_CELL = 'whitespace-nowrap px-3 py-2 text-caption font-semibold text-fg-muted';
const CELL = 'whitespace-nowrap px-3 py-2 text-body-sm text-fg-strong';

// AD-05 사용자별 수치 표. 서버가 주는 순서 그대로 보여 준다. 좁은 화면에서는 가로로 밀어 본다.
// 사용자가 입력한 값(이름·닉네임)은 글자로만 그린다(AGENTS.md XSS 규칙).
export function MonitoringUserTable({ users }: MonitoringUserTableProps) {
  return (
    <GlassCard padding="none" className="overflow-x-auto">
      <table className="w-full border-collapse">
        <caption className="sr-only">사용자별 매칭·채팅 수치</caption>
        <thead>
          <tr className="border-b border-border-subtle">
            <th scope="col" className={`${HEAD_CELL} text-left`}>사용자</th>
            {COUNT_COLUMNS.map(([label]) => (
              <th key={label} scope="col" className={`${HEAD_CELL} text-right`}>{label}</th>
            ))}
            <th scope="col" className={`${HEAD_CELL} text-center`}>최종 확정</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">
          {users.map((user) => (
            <tr key={user.userId}>
              <th scope="row" className={`${CELL} text-left font-semibold`}>
                {user.nickname ? `${user.realName} (${user.nickname})` : user.realName || '-'}
              </th>
              {COUNT_COLUMNS.map(([label, read]) => (
                <td key={label} className={`${CELL} text-right tabular-nums`}>{formatCount(read(user))}</td>
              ))}
              <td className={`${CELL} text-center`}>{user.finalConfirmed ? '확정' : '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </GlassCard>
  );
}
