import { describe, expect, it } from 'vitest';

import { confirmPanelState } from './confirmPanel';

describe('confirmPanelState', () => {
  it.each([
    [{ matchStatus: 'HEART_MATCHED', confirmedByMe: false, canConfirm: true }, 'confirm'],
    [{ matchStatus: 'CONFIRM_PENDING', confirmedByMe: false, canConfirm: true }, 'partnerConfirmed'],
    [{ matchStatus: 'CONFIRM_PENDING', confirmedByMe: true, canConfirm: false }, 'waiting'],
    [{ matchStatus: 'FINAL_CONFIRMED', confirmedByMe: true, canConfirm: false }, 'confirmed'],
    // 서버가 확정을 막았으면(값이 없을 때 포함) 띄우지 않는다.
    [{ matchStatus: 'HEART_MATCHED', confirmedByMe: false, canConfirm: false }, null],
    [{ matchStatus: 'HEART_MATCHED' }, null],
    [{ matchStatus: 'CLOSED', confirmedByMe: false, canConfirm: false }, null],
    [{ matchStatus: 'REJECTED_BY_OTHER' }, null],
    [{ matchStatus: 'SOMETHING_NEW', canConfirm: true }, null],
  ])('%o → %s', (input, expected) => {
    expect(confirmPanelState(input)).toBe(expected);
  });
});
