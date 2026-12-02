import { useEffect, useRef, useState } from 'react';

import { photoPicker } from '@shared/platform';
import { Button } from '@shared/ui';

import { PROOF_ACCEPT, PROOF_LIMIT_HINT } from '../config/proofLimits';
import { checkProofFile, PICK_FAILED_MESSAGE } from '../model/proofFile';

export interface ProofUploaderProps {
  // 고른 사진. 페이지가 들고 있고, 제출 때 useSubmitProof에 넘긴다.
  file: File | null;
  onChange(file: File | null): void;
  disabled?: boolean;
  // 서버 쪽 실패 문구(제출 결과). 사진 검사 문구보다 뒤에 보인다.
  errorMessage?: string | null;
}

// 사진 선택·미리보기. 허용하지 않는 사진은 고르는 즉시 거부하고 사진 영역 아래에 문구를 보인다.
export function ProofUploader({ file, onChange, disabled = false, errorMessage = null }: ProofUploaderProps) {
  const [pickError, setPickError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const urlRef = useRef<string | null>(null);

  // 미리보기 주소는 새 사진을 고를 때와 화면을 떠날 때 해제한다.
  useEffect(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = file ? URL.createObjectURL(file) : null;
    setPreviewUrl(urlRef.current);
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    };
  }, [file]);

  async function pick() {
    if (disabled) return;
    let picked: File | null;
    try {
      picked = await photoPicker.pickOne(PROOF_ACCEPT);
    } catch {
      // 앱의 사진 플러그인 오류(접근 거부·선택 실패)나 고른 사진 읽기 실패. 취소는 오류가 아니라 null로 온다.
      setPickError(PICK_FAILED_MESSAGE);
      return;
    }
    if (!picked) return;
    const checked = checkProofFile(picked);
    if (!checked.ok) {
      setPickError(checked.message);
      return;
    }
    setPickError(null);
    onChange(picked);
  }

  const message = pickError ?? errorMessage;

  return (
    <div className="flex flex-col gap-2">
      {file && previewUrl ? (
        <div className="relative overflow-hidden rounded-card bg-surface-card shadow-sm ring-1 ring-inset ring-glass-edge">
          <img src={previewUrl} alt="업로드한 합격 화면" className="block max-h-70 w-full object-contain" />
          <div className="absolute top-2.5 right-2.5">
            <Button size="sm" variant="secondary" disabled={disabled} onClick={pick}>
              다시 선택
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={pick}
          className="flex h-50 flex-col items-center justify-center gap-2.5 rounded-card border-[1.5px] border-dashed border-primary/35 bg-surface-card text-fg-muted focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] disabled:opacity-50"
        >
          <span className="inline-flex size-13 items-center justify-center rounded-md bg-primary-soft text-primary">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-6"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M16 5h6M19 2v6" />
              <path d="M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5" />
              <path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" />
              <circle cx="9" cy="9" r="2" />
            </svg>
          </span>
          <span className="text-body font-bold text-fg-strong">앨범에서 선택</span>
          <span className="text-caption">{PROOF_LIMIT_HINT}</span>
        </button>
      )}
      {message ? (
        <p role="alert" className="text-caption font-medium text-coral-600">
          {message}
        </p>
      ) : null}
    </div>
  );
}
