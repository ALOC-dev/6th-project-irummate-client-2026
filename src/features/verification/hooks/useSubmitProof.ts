import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';

import { AppError, isAppError, toAppError, uploadToPresignedUrl } from '@shared/api';

import { createCertification, createUploadUrl, VERIFICATION_ERROR_CODES } from '../api/verificationApi';
import { ProofFileError, submitProof } from '../model/submitProof';
import { verificationQueryKeys } from './useVerificationStatus';

export interface UseSubmitProofOptions {
  // 요청이 끝난 뒤 부른다. 페이지가 세션 재확인(auth의 useRevalidateSession)을 넘긴다.
  // 다음 화면은 직접 정하지 않고, 다시 판정한 가입 단계가 정한다. feature끼리 import하지 않으므로 페이지가 잇는다.
  onSubmitted(): Promise<unknown> | void;
}

export interface SubmitProof {
  submit(file: File): Promise<void>;
  isSubmitting: boolean;
  // 사진 검사 실패·통신 실패에 보일 문구
  errorMessage: string | null;
  error: AppError | null;
}

const LIMIT_MESSAGE = '잠시 후 다시 시도해 주세요. 사진 업로드 요청이 너무 많아요.';
export const AFTER_REQUEST_MESSAGE = '인증 요청 성공. 버튼을 다시 눌러서 화면을 갱신해주세요.';

function messageFor(caught: unknown): { message: string; error: AppError | null } {
  if (caught instanceof ProofFileError) return { message: caught.message, error: null };
  const error = isAppError(caught) ? caught : toAppError(caught);
  if (error.code === VERIFICATION_ERROR_CODES.uploadLimitExceeded) return { message: LIMIT_MESSAGE, error };
  return { message: error.message, error };
}

// 인증 요청: 검사 → 주소 발급 → 업로드 → 요청 → 세션 재확인.
// 같은 화면에서 두 번 제출되지 않게 "이번에 요청함" 표시를 둔다(서버 반영이 늦어도 막힌다).
export function useSubmitProof({ onSubmitted }: UseSubmitProofOptions): SubmitProof {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const requestedRef = useRef(false);
  const busyRef = useRef(false);

  const submit = useCallback(
    async (file: File) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setIsSubmitting(true);
      setError(null);
      setErrorMessage(null);
      try {
        if (!requestedRef.current) {
          await submitProof(file, {
            getUploadUrl: createUploadUrl,
            uploadImage: uploadToPresignedUrl,
            requestCertification: createCertification,
          });
          requestedRef.current = true;
        }
      } catch (caught) {
        // 다른 기기에서 이미 요청한 경우는 오류로 보이지 않고 단계를 다시 판정한다.
        const alreadyExists = isAppError(caught) && caught.code === VERIFICATION_ERROR_CODES.alreadyExists;
        if (!alreadyExists) {
          const next = messageFor(caught);
          setError(next.error);
          setErrorMessage(next.message);
          busyRef.current = false;
          setIsSubmitting(false);
          return;
        }
        requestedRef.current = true;
      }
      // 요청은 이미 접수됐다. 뒤처리(onSubmitted)가 실패해도 submit은 거부하지 않고 문구로 알린다.
      // 다시 누르면 "이번에 요청함" 표시 덕분에 업로드·요청은 건너뛰고 뒤처리만 다시 한다.
      try {
        await queryClient.invalidateQueries({ queryKey: verificationQueryKeys.all });
        await onSubmitted();
      } catch (caught) {
        setError(toAppError(caught));
        setErrorMessage(AFTER_REQUEST_MESSAGE);
      } finally {
        busyRef.current = false;
        setIsSubmitting(false);
      }
    },
    [onSubmitted, queryClient],
  );

  return { submit, isSubmitting, errorMessage, error };
}
