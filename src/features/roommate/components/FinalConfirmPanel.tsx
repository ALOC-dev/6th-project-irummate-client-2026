import { useState, type ReactNode } from 'react';

import { BottomSheet, Button, GlassCard, Icon, InlineEmpty, Skeleton } from '@shared/ui';

import { CONFIRM_COPY } from '../config/confirmCopy';
import { useConfirmedContact, useConfirmMatch } from '../hooks/useMatchActions';
import { confirmPanelState, type ConfirmPanelState } from '../model/confirmPanel';
import { isStaleReaction } from '../model/matchingBlock';

export interface FinalConfirmPanelProps {
  // 매칭 상대 사용자 번호(채팅방 partnerId = 매칭 카드 userId)
  partnerId: string;
  // 확인 시트·안내 문구에 쓸 상대 이름. 없으면 "상대"
  partnerName?: string;
  // 서버 매칭 카드 상태(MatchCardStatus). 확정과 상관없는 값이면 패널을 그리지 않는다.
  matchStatus: string;
  confirmedByMe?: boolean;
  canConfirm?: boolean;
  // 확정이 서버에 받아들여졌거나(상태가 바뀜) 상태가 이미 바뀌어 있었을 때. 페이지가 채팅방 정보를 다시 받는다.
  onConfirmed?(): void;
  // 확정 건별 연락처 제공 동의(terms). 둘 다 동의하기 전에는 연락처를 부르지 않고 content(동의서·대기 안내)를 보인다.
  contactConsent: ContactConsentSlot;
}

export interface ContactConsentSlot {
  available: boolean;
  // 확정 건·공개 세대·내 동의 번호를 이은 값
  grant: string;
  content: ReactNode;
  // 시트를 열거나 연락처 조회에 실패하면 동의 상태를 다시 읽는다(상대가 그 사이 동의·철회했을 수 있음).
  refresh(): void;
}

type Sheet = 'confirm' | 'contact' | null;

// 매칭 채팅방 위쪽 최종 확정 배너(#66). 확정하기 → 확인 시트, 확정 완료 → 연락처 시트.
export function FinalConfirmPanel({
  partnerId,
  partnerName,
  matchStatus,
  confirmedByMe,
  canConfirm,
  onConfirmed,
  contactConsent,
}: FinalConfirmPanelProps) {
  const [sheet, setSheet] = useState<Sheet>(null);
  const state = confirmPanelState({ matchStatus, confirmedByMe, canConfirm });
  const name = partnerName || CONFIRM_COPY.partnerFallback;
  if (!state) return null;

  return (
    <>
      <PanelBanner state={state} name={name} onOpen={(next) => {
        if (next === 'contact') contactConsent.refresh();
        setSheet(next);
      }} />
      {state === 'confirm' || state === 'partnerConfirmed' ? (
        <ConfirmSheet
          open={sheet === 'confirm'}
          partnerId={partnerId}
          name={name}
          onClose={() => setSheet(null)}
          onConfirmed={onConfirmed}
        />
      ) : null}
      {state === 'confirmed' ? (
        <ContactSheet open={sheet === 'contact'} partnerId={partnerId} consent={contactConsent} onClose={() => setSheet(null)} />
      ) : null}
    </>
  );
}

function PanelBanner({ state, name, onOpen }: { state: ConfirmPanelState; name: string; onOpen(sheet: Sheet): void }) {
  const title = {
    confirm: CONFIRM_COPY.confirmTitle,
    partnerConfirmed: CONFIRM_COPY.partnerConfirmedTitle(name),
    waiting: CONFIRM_COPY.waitingTitle,
    confirmed: CONFIRM_COPY.confirmedTitle,
  }[state];
  const description = {
    confirm: CONFIRM_COPY.confirmDescription,
    partnerConfirmed: CONFIRM_COPY.confirmDescription,
    waiting: CONFIRM_COPY.waitingDescription(name),
    confirmed: CONFIRM_COPY.confirmedDescription,
  }[state];

  return (
    <GlassCard padding="none" className="flex items-center gap-3 px-4 py-3" role="region" aria-label="룸메이트 확정">
      <Icon name={state === 'confirmed' ? 'check-circle' : 'heart'} className="size-7 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="m-0 break-keep text-body-sm font-semibold text-fg-strong">{title}</p>
        <p className="m-0 mt-0.5 break-keep text-caption text-fg-muted">{description}</p>
      </div>
      {state === 'confirm' || state === 'partnerConfirmed' ? (
        <Button size="sm" onClick={() => onOpen('confirm')}>
          {CONFIRM_COPY.confirmButton}
        </Button>
      ) : null}
      {state === 'confirmed' ? (
        <Button size="sm" variant="secondary" onClick={() => onOpen('contact')}>
          {CONFIRM_COPY.contactButton}
        </Button>
      ) : null}
    </GlassCard>
  );
}

interface ConfirmSheetProps {
  open: boolean;
  partnerId: string;
  name: string;
  onClose(): void;
  onConfirmed?: (() => void) | undefined;
}

function ConfirmSheet({ open, partnerId, name, onClose, onConfirmed }: ConfirmSheetProps) {
  const confirm = useConfirmMatch();
  const close = () => {
    confirm.reset();
    onClose();
  };
  const submit = () => {
    if (confirm.isPending) return;
    confirm.mutate(partnerId, {
      onSuccess: () => {
        close();
        onConfirmed?.();
      },
      // 상대가 먼저 거절하는 등 상태가 바뀌었으면 문구를 보이고 방 정보를 다시 받는다.
      onError: (error) => {
        if (isStaleReaction(error)) onConfirmed?.();
      },
    });
  };
  const errorMessage = confirm.error
    ? isStaleReaction(confirm.error) ? CONFIRM_COPY.staleConfirm : CONFIRM_COPY.confirmFailed
    : null;

  return (
    <BottomSheet
      open={open}
      title={CONFIRM_COPY.sheetTitle(name)}
      onClose={close}
      footer={(
        <div className="flex gap-2">
          <Button size="lg" variant="secondary" fullWidth onClick={close}>
            {CONFIRM_COPY.cancel}
          </Button>
          <Button size="lg" fullWidth loading={confirm.isPending} loadingLabel="확정하는 중" onClick={submit}>
            {CONFIRM_COPY.sheetConfirm}
          </Button>
        </div>
      )}
    >
      <p className="m-0 text-body-sm leading-[21px] text-fg-body">{CONFIRM_COPY.sheetBody}</p>
      {errorMessage ? (
        <p role="alert" className="m-0 mt-3 text-caption font-medium text-danger">
          {errorMessage}
        </p>
      ) : null}
    </BottomSheet>
  );
}

interface ContactSheetProps {
  open: boolean;
  partnerId: string;
  consent: ContactConsentSlot;
  onClose(): void;
}

function ContactSheet({ open, partnerId, consent, onClose }: ContactSheetProps) {
  // 시트를 열었고 둘 다 동의했을 때만 부른다(그 전에는 403).
  const contact = useConfirmedContact(partnerId, open && consent.available, consent.grant);

  return (
    <BottomSheet
      open={open}
      title={CONFIRM_COPY.contactTitle}
      onClose={onClose}
      footer={(
        <Button size="lg" variant="secondary" fullWidth onClick={onClose}>
          {CONFIRM_COPY.close}
        </Button>
      )}
    >
      {!consent.available ? (
        consent.content
      ) : contact.isPending ? (
        <div role="status" className="flex flex-col gap-3 rounded-control bg-surface-sunken p-4">
          <span className="sr-only">{CONFIRM_COPY.contactLoading}</span>
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      ) : contact.isError ? (
        <div role="alert" className="flex items-center gap-3">
          <InlineEmpty icon="cloud-warning" tone="error" title={CONFIRM_COPY.contactFailed} className="flex-1" />
          <Button size="sm" variant="secondary" onClick={() => {
            consent.refresh();
            void contact.refetch();
          }}>
            {CONFIRM_COPY.retry}
          </Button>
        </div>
      ) : (
        <dl className="m-0 flex flex-col gap-3 rounded-control bg-surface-sunken p-4">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-caption text-fg-muted">{CONFIRM_COPY.contactName}</dt>
            <dd className="m-0 text-body font-semibold text-fg-strong">{contact.data.partnerName}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-caption text-fg-muted">{CONFIRM_COPY.contactPhone}</dt>
            <dd className="m-0">
              <a
                href={`tel:${contact.data.partnerPhoneNumber.replace(/[^0-9+]/g, '')}`}
                className="rounded-control text-body font-semibold text-fg-link underline focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
              >
                {contact.data.partnerPhoneNumber}
              </a>
            </dd>
          </div>
        </dl>
      )}
      {consent.available ? <div className="mt-4">{consent.content}</div> : null}
    </BottomSheet>
  );
}
