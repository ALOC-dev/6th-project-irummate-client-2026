// 인증 안내 그림. 움직임은 shared/styles/certificationArt.css에 있다.
// 자물쇠 고리와 몸통은 svg를 나눈다: SVG 자식의 transform 애니메이션은 합성되지 않아 매 프레임 다시 그린다.
export function CertificationArt() {
  return (
    <div className="cert-art" aria-hidden="true">
      <div className="cert-window">
        <svg className="cert-check" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
          <path d="m5 15 6 6L23 8" />
        </svg>
        <span className="cert-line cert-line-1" />
        <span className="cert-line cert-line-2" />
      </div>
      <div className="cert-house">
        <img src="/brand/irumae.webp" alt="" width={144} height={144} />
      </div>
      <div className="cert-lock">
        <svg className="cert-shackle" viewBox="0 0 52 60" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round">
          <path d="M15 27V19a11 11 0 0 1 22 0v22" />
        </svg>
        <svg viewBox="0 0 52 60" fill="currentColor">
          <rect x="5.5" y="27.5" width="41" height="29" rx="9.5" />
          <path className="cert-keyhole" d="M26 35a4.2 4.2 0 0 1 2.2 7.8V47a2.2 2.2 0 0 1-4.4 0v-4.2A4.2 4.2 0 0 1 26 35Z" />
        </svg>
      </div>
    </div>
  );
}
