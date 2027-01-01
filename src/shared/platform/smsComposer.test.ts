import { afterEach, describe, expect, it, vi } from 'vitest';

import { smsComposer, toSmsUrl } from './smsComposer';

const draft = { to: '1666-3538', body: '이룸매이트 f6eea497' };

describe('toSmsUrl', () => {
  it.each([
    ['ios', 'sms:16663538&body=%EC%9D%B4%EB%A3%B8%EB%A7%A4%EC%9D%B4%ED%8A%B8%20f6eea497'],
    ['android', 'sms:16663538?body=%EC%9D%B4%EB%A3%B8%EB%A7%A4%EC%9D%B4%ED%8A%B8%20f6eea497'],
    ['web', 'sms:16663538?body=%EC%9D%B4%EB%A3%B8%EB%A7%A4%EC%9D%B4%ED%8A%B8%20f6eea497'],
  ] as const)('%s', (platform, url) => {
    expect(toSmsUrl(draft, platform)).toBe(url);
  });

  it('본문의 &·?·# 같은 글자도 그대로 전달되게 바꾼다', () => {
    expect(toSmsUrl({ to: '16663538', body: 'a&b?c#d' }, 'android')).toBe('sms:16663538?body=a%26b%3Fc%23d');
  });
});

describe('smsComposer.open', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sms: 링크를 눌러 문자 앱을 연다(페이지 주소는 그대로, 테스트 환경은 웹)', () => {
    let clicked: string | null = null;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked = this.href;
    });
    const before = window.location.href;

    smsComposer.open(draft);

    expect(clicked).toBe(toSmsUrl(draft, 'web'));
    expect(window.location.href).toBe(before);
  });
});
