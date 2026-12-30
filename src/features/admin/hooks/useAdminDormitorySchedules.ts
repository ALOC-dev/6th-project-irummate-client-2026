import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  ADMIN_SCHEDULE_REVIEWS_PAGE_SIZE,
  createDormitorySchedule,
  deleteDormitorySchedule,
  findScheduleReviews,
  readDormitorySchedules,
  resolveScheduleReview,
  updateDormitorySchedule,
  type AdminDormitoryScheduleInput,
  type AdminDormitorySchedulePatch,
  type DormitoryScheduleSource,
} from '../api/adminDormitoryScheduleApi';
import { adminQueryKeys } from '../api/queryKeys';
import { monthRange } from '../model/adminScheduleTime';

// AD-08 한 달 일정. 관리자 전용 목록 API가 없어 사용자용 조회(dorm의 findDormitorySchedules)를 화면이 넘겨준다.
// 시작 시각 순으로 정렬한다.
export function useAdminDormitorySchedules(month: string, findSchedules: DormitoryScheduleSource) {
  const { from, to } = monthRange(month);
  return useQuery({
    queryKey: adminQueryKeys.dormitoryScheduleRange(from, to),
    queryFn: async () =>
      readDormitorySchedules(await findSchedules(from, to)).sort(
        (a, b) => Date.parse(a.startAt) - Date.parse(b.startAt) || a.id - b.id,
      ),
  });
}

// 등록·수정·삭제 뒤에는 일정 캐시 전체(달 목록·검토 목록)를 다시 읽는다.
function useInvalidateSchedules() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: adminQueryKeys.dormitorySchedules() });
}

export function useCreateDormitorySchedule() {
  const invalidate = useInvalidateSchedules();
  return useMutation({
    mutationFn: (input: AdminDormitoryScheduleInput) => createDormitorySchedule(input),
    onSuccess: invalidate,
  });
}

export function useUpdateDormitorySchedule() {
  const invalidate = useInvalidateSchedules();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: AdminDormitorySchedulePatch }) => updateDormitorySchedule(id, patch),
    onSuccess: invalidate,
  });
}

export function useDeleteDormitorySchedule() {
  const invalidate = useInvalidateSchedules();
  return useMutation({
    mutationFn: (id: number) => deleteDormitorySchedule(id),
    onSuccess: invalidate,
  });
}

// 추출 검토 목록. 서버가 id 순으로 50건씩 주고, 다음 쪽은 마지막 id를 afterId로 넘긴다.
export function useScheduleReviews() {
  return useInfiniteQuery({
    queryKey: [...adminQueryKeys.scheduleReviews(), 'list'],
    queryFn: ({ pageParam }) => findScheduleReviews(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.length < ADMIN_SCHEDULE_REVIEWS_PAGE_SIZE ? undefined : last[last.length - 1]?.id,
  });
}

// 관리자 홈의 검토 건수. 첫 쪽만 읽으므로 50건이 차면 "50건 이상"으로 보여 준다.
export function useScheduleReviewCount() {
  return useQuery({
    queryKey: [...adminQueryKeys.scheduleReviews(), 'count'],
    queryFn: () => findScheduleReviews(0),
    select: (items) => ({ count: items.length, more: items.length >= ADMIN_SCHEDULE_REVIEWS_PAGE_SIZE }),
  });
}

export function useResolveScheduleReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (jobId: number) => resolveScheduleReview(jobId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminQueryKeys.scheduleReviews() }),
  });
}

