import { useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';

import {
  AdminScheduleList,
  ScheduleFormSheet,
  monthFrom,
  monthLabel,
  scheduleDeleteFailureMessage,
  schedulePatchFrom,
  scheduleSaveFailureMessage,
  shiftMonth,
  useAdminDormitorySchedules,
  useCreateDormitorySchedule,
  useDeleteDormitorySchedule,
  useUpdateDormitorySchedule,
  type AdminDormitorySchedule,
} from '@features/admin';
import { findDormitorySchedules } from '@features/dorm';
import { AlertDialog, Button, EmptyState, Icon, IconButton, SkeletonList } from '@shared/ui';

import { useQueryOverlay } from '../useQueryOverlay';

// AD-08 일정 탭. 달은 ?month=, 추가·수정 시트는 ?sheet=new / ?sheet=<일정 번호>, 삭제 확인은 ?confirm=delete.
// 목록은 dorm 기능이 공개한 사용자용 조회로 읽는다(관리자 전용 목록 API가 없다).
export function AdminScheduleMonthPanel({ onNotice }: { onNotice(message: string): void }) {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const month = monthFrom(searchParams.get('month'), new Date());
  const listQuery = useAdminDormitorySchedules(month, findDormitorySchedules);
  const create = useCreateDormitorySchedule();
  const update = useUpdateDormitorySchedule();
  const remove = useDeleteDormitorySchedule();
  const sheet = useQueryOverlay('sheet');
  const confirm = useQueryOverlay('confirm');
  const editing: AdminDormitorySchedule | undefined = listQuery.data?.find((item) => String(item.id) === sheet.value);
  const sheetOpen = sheet.value === 'new' || editing !== undefined;
  const save = editing ? update : create;
  const { close: closeSheet } = sheet;

  // 이 달에 없는 일정 번호(지운 일정, 다른 달 주소)로 열린 시트는 닫는다.
  const stale = Boolean(sheet.value) && sheet.value !== 'new' && listQuery.isSuccess && !editing;
  useEffect(() => {
    if (stale) closeSheet();
  }, [stale, closeSheet]);

  const goMonth = (amount: number) => {
    const params = new URLSearchParams(location.search);
    params.set('month', shiftMonth(month, amount));
    params.delete('sheet');
    params.delete('confirm');
    void navigate({ pathname: location.pathname, search: `?${params.toString()}` });
  };

  const openSheet = (value: string) => {
    create.reset();
    update.reset();
    sheet.open(value);
  };

  const finish = (message: string) => {
    sheet.close();
    onNotice(message);
  };

  const askDelete = () => {
    remove.reset();
    confirm.open('delete');
  };

  const submit = (input: Parameters<typeof create.mutate>[0]) => {
    if (!editing) {
      create.mutate(input, { onSuccess: () => finish('일정을 추가했어요') });
      return;
    }
    const patch = schedulePatchFrom(editing, input);
    if (Object.keys(patch).length === 0) return;
    update.mutate({ id: editing.id, patch }, { onSuccess: () => finish('일정을 고쳤어요') });
  };

  // 지운 뒤 확인 창을 닫으면 시트 주소만 남고, 위의 stale 처리로 시트도 닫힌다.
  const submitDelete = () => {
    if (!editing) return;
    remove.mutate(editing.id, {
      onSuccess: () => {
        confirm.close();
        onNotice('일정을 지웠어요');
      },
    });
  };

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <IconButton label="이전 달" variant="glass" size="sm" onClick={() => goMonth(-1)}>
            <Icon name="caret-left" className="size-5 text-fg-strong" />
          </IconButton>
          <h2 className="m-0 min-w-28 text-center text-body font-bold text-fg-strong">{monthLabel(month)}</h2>
          <IconButton label="다음 달" variant="glass" size="sm" onClick={() => goMonth(1)}>
            <Icon name="caret-right" className="size-5 text-fg-strong" />
          </IconButton>
        </div>
        <Button variant="primary" size="sm" onClick={() => openSheet('new')}>
          일정 추가
        </Button>
      </div>
      {listQuery.isPending ? (
        <SkeletonList variant="row" count={5} label="일정을 불러오는 중" />
      ) : listQuery.isError ? (
        <EmptyState
          tone="error"
          title="일정을 불러오지 못했어요"
          action={<Button variant="secondary" onClick={() => void listQuery.refetch()}>다시 시도</Button>}
        />
      ) : listQuery.data.length === 0 ? (
        <EmptyState art="search" title={`${monthLabel(month)}에는 일정이 없어요`} />
      ) : (
        <AdminScheduleList schedules={listQuery.data} onSelect={(item) => openSheet(String(item.id))} />
      )}
      <ScheduleFormSheet
        key={sheetOpen ? `open-${sheet.value ?? ''}` : 'closed'}
        open={sheetOpen && confirm.value !== 'delete'}
        schedule={editing}
        isPending={save.isPending}
        serverError={save.error ? scheduleSaveFailureMessage(save.error) : null}
        onCancel={sheet.close}
        onSubmit={submit}
        onDelete={editing ? askDelete : undefined}
      />
      <AlertDialog
        open={confirm.value === 'delete' && editing !== undefined}
        title="이 일정을 지울까요?"
        description={
          remove.error
            ? scheduleDeleteFailureMessage(remove.error)
            : `"${editing?.title ?? ''}" 일정이 사용자 달력에서 바로 사라져요.`
        }
        confirmLabel="지우기"
        confirmVariant="danger"
        loading={remove.isPending}
        onCancel={confirm.close}
        onConfirm={submitDelete}
      />
    </>
  );
}
