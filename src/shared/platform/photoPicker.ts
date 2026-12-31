import { Camera, MediaTypeSelection } from '@capacitor/camera';

import { runtime } from './isNative';

// 사진 1장 선택. 취소하면 null이다.
// 앱은 사진 플러그인으로 고른다. WebView의 <input type="file">로 고른 사진은 내용을 읽을 수 없기 때문이다
// (Android 실기기에서 FileReader·arrayBuffer·blob 주소 모두 NotReadableError, docs/adr/0003 결정 6).
// 플러그인이 준 앱 내부 주소(webPath)는 WebView 자체 서버라 그대로 읽히므로, 그 내용을 File로 바꿔 돌려준다.
// 웹은 숨겨진 파일 선택 입력을 쓴다.
export const photoPicker = {
  pickOne(accept = 'image/*'): Promise<File | null> {
    return runtime.isNative() ? pickNative() : pickWeb(accept);
  },
};

function pickWeb(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.addEventListener('change', () => resolve(input.files?.[0] ?? null), { once: true });
    input.addEventListener('cancel', () => resolve(null), { once: true });
    input.click();
  });
}

// 플러그인은 형식을 'jpg'로 줄 수 있다. 확장자·MIME 검사가 같은 이름을 쓰도록 맞춘다.
function normalizeFormat(format: string | undefined, blobType: string): string {
  const fromBlob = blobType.startsWith('image/') ? blobType.slice('image/'.length) : '';
  const raw = (format || fromBlob || 'jpeg').toLowerCase();
  return raw === 'jpg' ? 'jpeg' : raw;
}

function extensionOf(format: string): string {
  return format === 'jpeg' ? 'jpg' : format;
}

// 플러그인 오류 코드(Android·iOS 공통 형식). 사진첩 선택 취소는 0020이다(@capacitor/camera README 오류 표).
const PLUGIN_ERROR_CODE_PREFIX = 'OS-PLUG-CAMR-';
const GALLERY_CANCELLED_CODE = `${PLUGIN_ERROR_CODE_PREFIX}0020`;

function errorCodeOf(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined;
  return typeof error.code === 'string' ? error.code : undefined;
}

// 사용자가 선택 화면을 닫은 경우.
// 플러그인 코드가 있으면 코드로만 판별한다(촬영·편집 취소 같은 다른 취소 문구와 섞이지 않게).
// 코드가 없는 오류(예전 방식 오류)만 문구로 판별한다.
function isCancelled(error: unknown): boolean {
  const code = errorCodeOf(error);
  if (code?.startsWith(PLUGIN_ERROR_CODE_PREFIX)) return code === GALLERY_CANCELLED_CODE;
  const message = error instanceof Error ? error.message : String(error);
  return /cancel/i.test(message);
}

async function pickNative(): Promise<File | null> {
  let webPath: string | undefined;
  let format: string | undefined;
  try {
    const { results } = await Camera.chooseFromGallery({
      mediaType: MediaTypeSelection.Photo,
      allowMultipleSelection: false,
      editable: 'no',
      includeMetadata: true,
      // 기본 100은 다시 저장할 때 원본보다 커질 수 있어 5MB 제한에 걸리기 쉽다. 글자가 읽히는 선에서 낮춘다.
      quality: 85,
    });
    const first = results[0];
    if (!first) return null;
    webPath = first.webPath;
    format = first.metadata?.format;
  } catch (error) {
    if (isCancelled(error)) return null;
    throw error;
  }
  if (!webPath) throw new Error('선택한 사진의 경로를 받지 못했습니다.');

  const response = await fetch(webPath);
  if (!response.ok) throw new Error('선택한 사진을 읽지 못했습니다.');
  const blob = await response.blob();
  const type = normalizeFormat(format, blob.type);
  return new File([blob], `photo.${extensionOf(type)}`, { type: `image/${type}`, lastModified: Date.now() });
}
