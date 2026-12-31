import { describe, expect, it } from 'vitest';

import { isProfileAvatarValue, PROFILE_AVATAR_COUNT, PROFILE_AVATAR_VALUES, profileAvatarSrc } from './profileAvatar';

describe('profileAvatarSrc', () => {
  it.each([
    ['profile-avatar-1.png', '/brand/profile-avatars/profile-avatar-1.webp'],
    ['profile-avatar-9.png', '/brand/profile-avatars/profile-avatar-9.webp'],
    ['profile-avatar-10.png', '/brand/profile-avatars/profile-avatar-10.webp'],
    ['profile-avatar-53.png', '/brand/profile-avatars/profile-avatar-53.webp'],
    ['profile-avatar-0.png', undefined],
    ['profile-avatar-54.png', undefined],
    ['profile-avatar-01.png', undefined],
    ['profile-avatar-1.webp', undefined],
    ['http://k.kakaocdn.net/dn/abc/img_640x640.jpg', undefined],
    ['https://example.com/profile-avatar-1.png', undefined],
    ['', undefined],
    [null, undefined],
    [undefined, undefined],
  ])('%s → %s', (value, expected) => {
    expect(profileAvatarSrc(value)).toBe(expected);
  });
});

describe('PROFILE_AVATAR_VALUES', () => {
  it('1번부터 53번까지 모두 서버 규칙에 맞는다', () => {
    expect(PROFILE_AVATAR_VALUES).toHaveLength(PROFILE_AVATAR_COUNT);
    expect(PROFILE_AVATAR_VALUES[0]).toBe('profile-avatar-1.png');
    expect(PROFILE_AVATAR_VALUES.at(-1)).toBe('profile-avatar-53.png');
    expect(PROFILE_AVATAR_VALUES.every(isProfileAvatarValue)).toBe(true);
  });
});
