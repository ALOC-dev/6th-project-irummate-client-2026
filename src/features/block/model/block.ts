import type { components } from '@shared/api/generated/schema';

export type ServerBlockedUser = components['schemas']['BlockedUserResponseDto'];

/** 차단할 사람 */
export interface BlockTarget {
  /** 서버가 준 사용자 번호(암호화 글자) */
  userId: string;
  /** 모르면 비운다(단체 채팅의 지난 메시지에는 보낸 사람 이름이 없다). */
  name?: string | undefined;
}

export interface BlockedUser {
  userId: string;
  /** 탈퇴한 사용자는 null */
  name: string | null;
  blockedOn: string;
}

/** 올해는 '12.29', 지난해부터는 '2025.12.29' */
export function formatBlockedDate(value: string | undefined, now: Date): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const day = `${date.getMonth() + 1}.${String(date.getDate()).padStart(2, '0')}`;
  return date.getFullYear() === now.getFullYear() ? day : `${date.getFullYear()}.${day}`;
}

export function toBlockedUser(user: ServerBlockedUser, now: Date): BlockedUser {
  return {
    userId: user.userId ?? '',
    name: user.withdrawn ? null : user.nickname ?? null,
    blockedOn: formatBlockedDate(user.createdAt, now),
  };
}
