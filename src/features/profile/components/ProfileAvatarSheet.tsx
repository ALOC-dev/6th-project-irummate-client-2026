import { useState } from 'react';

import { isProfileAvatarValue, PROFILE_AVATAR_VALUES, profileAvatarSrc } from '@shared/lib';
import { BottomSheet, Button } from '@shared/ui';

import { useSaveProfileImage } from '../hooks/useSaveProfileImage';

export interface ProfileAvatarSheetProps {
  open: boolean;
  // 지금 서버 값. 이루매가 아니면(비어 있음, 카카오 사진 URL) 아무것도 고르지 않은 상태로 연다.
  profileImageUrl: string | null;
  // 닫기(바깥 누르기·닫기 버튼·Esc·저장 성공). 페이지는 기록 뒤로가기로 닫는다.
  onClose(): void;
  onSaved?(): void;
}

// MY 프로필 사진 고르기. 이루매 53장 중 하나를 골라 저장한다(1학기와 같은 이미지·같은 서버 값).
export function ProfileAvatarSheet({ open, profileImageUrl, onClose, onSaved }: ProfileAvatarSheetProps) {
  const { save, isSaving, error } = useSaveProfileImage();
  // 이 시트에서 새로 누른 값. 아직 누르지 않았으면 null이고 서버 값을 고른 것으로 본다.
  const [picked, setPicked] = useState<string | null>(null);
  const current = isProfileAvatarValue(profileImageUrl) ? profileImageUrl : null;
  const selected = picked ?? current;

  const close = () => {
    setPicked(null);
    onClose();
  };

  const submit = async () => {
    if (!picked || picked === current) return;
    if (await save(picked)) {
      setPicked(null);
      onSaved?.();
      onClose();
    }
  };

  return (
    <BottomSheet
      open={open}
      title="프로필 사진"
      description="이루매 중 하나를 골라 주세요"
      onClose={close}
      footer={
        <div className="flex flex-col gap-2">
          {error ? (
            <p role="alert" className="text-caption font-medium text-danger">
              {error}
            </p>
          ) : null}
          <Button fullWidth disabled={!picked || picked === current} loading={isSaving} onClick={() => void submit()}>
            저장
          </Button>
        </div>
      }
    >
      <ul className="grid grid-cols-4 gap-2.5" aria-label="이루매 목록">
        {PROFILE_AVATAR_VALUES.map((value, index) => {
          const isSelected = value === selected;
          return (
            <li key={value}>
              <button
                type="button"
                aria-label={`이루매 ${index + 1}`}
                aria-pressed={isSelected}
                onClick={() => setPicked(value)}
                className={[
                  'block aspect-square w-full overflow-hidden rounded-avatar transition-shadow focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
                  isSelected ? 'ring-3 ring-primary' : 'ring-1 ring-border-subtle',
                ].join(' ')}
              >
                <img src={profileAvatarSrc(value)} alt="" loading="lazy" draggable={false} className="size-full object-cover" />
              </button>
            </li>
          );
        })}
      </ul>
    </BottomSheet>
  );
}
