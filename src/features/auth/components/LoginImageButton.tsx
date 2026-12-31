// 소셜 로그인 버튼 공통 틀. 버튼 모양(배경·모서리·로고·글자)은 SVG 한 장에 모두 들어 있어 색과 글자를 따로 입히지 않는다.
// SVG는 336×46이고, 너비는 칸에 맞추되 368px을 넘지 않으며 비율을 유지한다(두 회사 규정 모두 비율을 바꾸지 말라고 한다).
// 좁은 화면(예: 너비 360px)에서는 비율대로 줄어든다.
export interface LoginImageButtonProps {
  src: string;
  // 화면 읽기 프로그램이 읽는 이름. 버튼 이미지 안의 글자와 같게 둔다.
  label: string;
  onClick: () => void;
  loading?: boolean;
  // 만 14세 확인 전처럼 누를 수 없을 때
  disabled?: boolean;
  // 로딩 표시 색(버튼 배경 위에서 보이는 색)
  spinnerClassName: string;
  className?: string;
}

export function LoginImageButton({ src, label, onClick, loading = false, disabled = false, spinnerClassName, className }: LoginImageButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading || disabled}
      aria-busy={loading || undefined}
      aria-label={label}
      className={['relative inline-flex w-full max-w-[368px] items-center justify-center disabled:cursor-not-allowed', className].filter(Boolean).join(' ')}
    >
      <img
        src={src}
        alt=""
        width={336}
        height={46}
        draggable={false}
        className={['block aspect-[336/46] h-auto w-full select-none', loading && 'opacity-60', disabled && !loading && 'opacity-40'].filter(Boolean).join(' ')}
      />
      {loading ? (
        <span
          aria-hidden="true"
          className={[
            'absolute size-5 animate-spin rounded-pill border-2 border-current border-r-transparent motion-reduce:animate-none',
            spinnerClassName,
          ].join(' ')}
        />
      ) : null}
    </button>
  );
}
