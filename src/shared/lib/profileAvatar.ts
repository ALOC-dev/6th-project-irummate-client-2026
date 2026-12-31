// 이루매 프로필 이미지. 서버 profileImageUrl에는 파일 이름(profile-avatar-1.png ~ profile-avatar-53.png)만 저장한다.
// 규칙은 서버 UserProfileUpdateRequestDto의 PROFILE_AVATAR_PATTERN과 같다. 화면은 같은 번호의 WebP(256px)를 쓴다.
export const PROFILE_AVATAR_COUNT = 53;

const PROFILE_AVATAR_PATTERN = /^profile-avatar-([1-9]|[1-4][0-9]|5[0-3])\.png$/;

// 고를 수 있는 서버 값 목록(1번부터)
export const PROFILE_AVATAR_VALUES: readonly string[] = Array.from(
  { length: PROFILE_AVATAR_COUNT },
  (_, index) => `profile-avatar-${index + 1}.png`,
);

export function isProfileAvatarValue(value: string | null | undefined): value is string {
  return typeof value === 'string' && PROFILE_AVATAR_PATTERN.test(value);
}

// 서버 값 → 화면 이미지 경로. 이루매 값이 아니면(비어 있음, 카카오 사진 URL 등) undefined를 돌려줘
// Avatar가 기본 이루매(사람마다 다른 배경)를 그리게 한다. 카카오 프로필 사진은 보여 주지 않는다.
export function profileAvatarSrc(profileImageUrl: string | null | undefined): string | undefined {
  if (!isProfileAvatarValue(profileImageUrl)) return undefined;
  return `/brand/profile-avatars/${profileImageUrl.replace(/\.png$/, '.webp')}`;
}
