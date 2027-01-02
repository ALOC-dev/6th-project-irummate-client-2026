import { LOGIN_STALLED_MESSAGE } from './loginRecovery';

interface LoginStallNoticeProps {
  onAbandon: () => void;
  linkClassName: string;
}

// 로그인 버튼 아래의 늦어짐 안내와 요청 취소(Apple 로그인 서버 응답이 늦을 때, ADR 0030).
export function LoginStallNotice({ onAbandon, linkClassName }: LoginStallNoticeProps) {
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <p role="alert" className="text-caption break-keep text-fg-muted">
        {LOGIN_STALLED_MESSAGE}
      </p>
      <button type="button" onClick={onAbandon} className={linkClassName}>
        요청 취소
      </button>
    </div>
  );
}
