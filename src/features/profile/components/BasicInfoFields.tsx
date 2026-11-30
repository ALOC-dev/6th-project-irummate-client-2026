import { useId } from 'react';

import { ChoiceGroup, TextField, type ChoiceOption } from '@shared/ui';

import { DEPARTMENTS } from '../config/departments';
import type { BasicInfoErrors, BasicInfoField, BasicInfoForm, Gender } from '../model/basicInfoSchema';
import {
  AGE_MAX_DIGITS,
  formatAge,
  formatName,
  formatPhoneNumber,
  formatStudentId,
  NAME_MAX_LENGTH,
  STUDENT_ID_LENGTH,
} from '../model/inputFormatters';

const GENDER_OPTIONS: readonly ChoiceOption<Gender>[] = [
  { value: 'MALE', label: '남' },
  { value: 'FEMALE', label: '여' },
];

export interface BasicInfoFieldsProps {
  value: BasicInfoForm;
  onChange(next: BasicInfoForm): void;
  // 입력칸 아래에 보일 문구(입력 규칙 오류 + 서버 검증 오류)
  errors: BasicInfoErrors;
  disabled?: boolean;
}

// 기본 정보 6칸(v1.6 ON-04). 입력할 때마다 글자를 정리하고, 숫자 칸은 숫자 키패드를 띄운다.
export function BasicInfoFields({ value, onChange, errors, disabled = false }: BasicInfoFieldsProps) {
  const departmentId = useId();
  const set = (field: BasicInfoField, next: BasicInfoForm[BasicInfoField]) => onChange({ ...value, [field]: next });

  return (
    <>
      <TextField
        label="실명"
        placeholder="이름을 입력해 주세요"
        autoComplete="name"
        enterKeyHint="next"
        maxLength={NAME_MAX_LENGTH}
        value={value.realName}
        disabled={disabled}
        errorMessage={errors.realName}
        onChange={(event) => set('realName', formatName(event.target.value))}
      />
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-start gap-3">
        <TextField
          label="나이"
          placeholder="예: 21"
          inputMode="numeric"
          enterKeyHint="next"
          maxLength={AGE_MAX_DIGITS}
          value={value.age}
          disabled={disabled}
          errorMessage={errors.age}
          onChange={(event) => set('age', formatAge(event.target.value))}
        />
        <ChoiceGroup
          label="성별"
          options={GENDER_OPTIONS}
          value={value.gender}
          disabled={disabled}
          errorMessage={errors.gender}
          onChange={(gender) => set('gender', gender)}
        />
      </div>
      <TextField
        label="전화번호"
        placeholder="010-0000-0000"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        enterKeyHint="next"
        maxLength={13}
        value={value.phoneNumber}
        disabled={disabled}
        helperText="숫자만 입력하면 하이픈이 자동으로 들어가요"
        errorMessage={errors.phoneNumber}
        onChange={(event) => set('phoneNumber', formatPhoneNumber(event.target.value))}
      />
      <TextField
        label="학번"
        placeholder={`${STUDENT_ID_LENGTH}자리 숫자`}
        inputMode="numeric"
        enterKeyHint="next"
        maxLength={STUDENT_ID_LENGTH}
        value={value.studentId}
        disabled={disabled}
        helperText={`${STUDENT_ID_LENGTH}자리 숫자로 입력해 주세요`}
        errorMessage={errors.studentId}
        onChange={(event) => set('studentId', formatStudentId(event.target.value))}
      />
      <div className="flex flex-col gap-2">
        <label htmlFor={departmentId} className="text-body-sm font-semibold text-fg-strong">
          학과
        </label>
        <div className="relative">
          <select
            id={departmentId}
            value={value.department}
            disabled={disabled}
            aria-invalid={errors.department ? true : undefined}
            onChange={(event) => set('department', event.target.value)}
            className={[
              'h-13 w-full appearance-none rounded-control border-[1.5px] border-border-subtle bg-surface-sunken pr-11 pl-4 text-body font-medium',
              'focus-visible:outline-none focus-visible:border-border-focus disabled:opacity-50',
              value.department ? 'text-fg-strong' : 'text-fg-subtle',
            ].join(' ')}
          >
            <option value="" disabled>
              학과를 선택해 주세요
            </option>
            {DEPARTMENTS.map((department) => (
              <option key={department} value={department}>
                {department}
              </option>
            ))}
          </select>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
            className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-fg-subtle"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </div>
        {errors.department ? (
          <p role="alert" className="text-caption font-medium text-coral-600">
            {errors.department}
          </p>
        ) : null}
      </div>
    </>
  );
}
