// 매칭 채팅방 최종 확정 패널의 모양. 채팅방 정보(GET /api/chat/rooms)의 값으로 고른다.
// 매칭 목록 API는 매칭 기간에만 열려 있어, 기간이 끝난 뒤에도 확정·연락처 확인이 되게 채팅방 값을 쓴다(#66).

// confirm 확정할 수 있음, partnerConfirmed 상대가 먼저 확정함(나도 확정할 수 있음),
// waiting 내가 확정하고 상대를 기다림, confirmed 둘 다 확정함(연락처 보기)
export type ConfirmPanelState = 'confirm' | 'partnerConfirmed' | 'waiting' | 'confirmed';

export interface ConfirmPanelInput {
  matchStatus: string;
  confirmedByMe?: boolean | undefined;
  canConfirm?: boolean | undefined;
}

// 패널을 띄우지 않을 상태(거절·종료·모르는 값, 서버가 확정을 막은 경우)는 null이다.
export function confirmPanelState({ matchStatus, confirmedByMe, canConfirm }: ConfirmPanelInput): ConfirmPanelState | null {
  if (matchStatus === 'FINAL_CONFIRMED') return 'confirmed';
  if (matchStatus !== 'HEART_MATCHED' && matchStatus !== 'CONFIRM_PENDING') return null;
  if (confirmedByMe) return 'waiting';
  if (!canConfirm) return null;
  return matchStatus === 'CONFIRM_PENDING' ? 'partnerConfirmed' : 'confirm';
}
