// 사진 선택이 앱에서는 사진 플러그인을, 웹에서는 파일 선택 입력을 쓰는지 확인한다. 플러그인은 가짜로 바꾼다.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ platform: 'web' as 'web' | 'android' | 'ios' }));

vi.mock('./isNative', () => ({
  runtime: {
    isNative: () => state.platform !== 'web',
    platform: () => state.platform,
  },
}));

vi.mock('@capacitor/camera', () => ({
  MediaTypeSelection: { Photo: 0, Video: 1, All: 2 },
  Camera: { chooseFromGallery: vi.fn() },
}));

let Camera: typeof import('@capacitor/camera').Camera;
let photoPicker: typeof import('./photoPicker').photoPicker;

// 테스트 준비 파일이 진짜 어댑터를 먼저 불러 두므로, 모듈 기록을 비운 뒤 다시 불러 가짜 플러그인을 연결한다.
beforeAll(async () => {
  vi.resetModules();
  ({ Camera } = await import('@capacitor/camera'));
  ({ photoPicker } = await import('./photoPicker'));
});

const WEB_PATH = 'https://localhost/_capacitor_file_/data/user/0/com.irummate.app/cache/picked.jpg';

function galleryResult(format?: string) {
  return {
    results: [{ webPath: WEB_PATH, saved: false, ...(format ? { metadata: { format } } : {}) }],
  } as unknown as Awaited<ReturnType<typeof Camera.chooseFromGallery>>;
}

function mockFetch(body: Blob, ok = true) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok, blob: async () => body } as Response);
}

beforeEach(() => {
  state.platform = 'android';
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('photoPicker (앱)', () => {
  it('사진첩에서 1장을 고르고, 앱 내부 주소의 내용을 File로 돌려준다', async () => {
    vi.mocked(Camera.chooseFromGallery).mockResolvedValue(galleryResult('jpg'));
    const fetchSpy = mockFetch(new Blob(['abc'], { type: 'image/jpeg' }));

    const file = await photoPicker.pickOne();

    expect(Camera.chooseFromGallery).toHaveBeenCalledWith(
      expect.objectContaining({ mediaType: 0, allowMultipleSelection: false, editable: 'no', quality: 85 }),
    );
    expect(fetchSpy).toHaveBeenCalledWith(WEB_PATH);
    expect(file).toBeInstanceOf(File);
    expect(file?.name).toBe('photo.jpg');
    expect(file?.type).toBe('image/jpeg');
    expect(file?.size).toBe(3);
  });

  it.each([
    ['png', '', 'photo.png', 'image/png'],
    ['webp', '', 'photo.webp', 'image/webp'],
    [undefined, 'image/png', 'photo.png', 'image/png'],
    [undefined, '', 'photo.jpg', 'image/jpeg'],
  ])('형식 %s(파일 형식 "%s") → %s · %s', async (format, blobType, name, type) => {
    vi.mocked(Camera.chooseFromGallery).mockResolvedValue(galleryResult(format));
    mockFetch(new Blob(['x'], { type: blobType }));

    const file = await photoPicker.pickOne();

    expect(file?.name).toBe(name);
    expect(file?.type).toBe(type);
  });

  // 플러그인은 Capacitor 오류(message + code)로 거절한다.
  function pluginError(message: string, code?: string) {
    return Object.assign(new Error(message), code ? { code } : {});
  }

  it.each([
    ['취소 코드(0020), 문구 무관', pluginError('문구가 바뀌어도', 'OS-PLUG-CAMR-0020')],
    ['코드 없는 오류는 문구로 판별', pluginError('User cancelled photos app')],
  ])('선택 화면을 닫으면 null이다: %s', async (_, error) => {
    vi.mocked(Camera.chooseFromGallery).mockRejectedValue(error);
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await expect(photoPicker.pickOne()).resolves.toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it.each([
    ['다른 취소 코드(0006 촬영 취소)는 문구에 canceled가 있어도 오류', pluginError("Couldn't take photo because the process was canceled.", 'OS-PLUG-CAMR-0006')],
    ['선택 실패 코드(0018)', pluginError("Couldn't choose media from the gallery.", 'OS-PLUG-CAMR-0018')],
    ['사진첩 접근 거부 코드(0005)', pluginError("Couldn't access your photo gallery because access wasn't provided.", 'OS-PLUG-CAMR-0005')],
  ])('취소가 아닌 플러그인 오류는 그대로 알린다: %s', async (_, error) => {
    vi.mocked(Camera.chooseFromGallery).mockRejectedValue(error);

    await expect(photoPicker.pickOne()).rejects.toBe(error);
  });

  it('고른 사진이 없으면 null이다', async () => {
    vi.mocked(Camera.chooseFromGallery).mockResolvedValue({ results: [] } as unknown as Awaited<ReturnType<typeof Camera.chooseFromGallery>>);

    await expect(photoPicker.pickOne()).resolves.toBeNull();
  });

  it('취소가 아닌 플러그인 오류는 그대로 알린다', async () => {
    vi.mocked(Camera.chooseFromGallery).mockRejectedValue(new Error('There was an error performing the operation.'));

    await expect(photoPicker.pickOne()).rejects.toThrow('There was an error');
  });

  it('사진 내용을 읽지 못하면 오류다', async () => {
    vi.mocked(Camera.chooseFromGallery).mockResolvedValue(galleryResult('jpeg'));
    mockFetch(new Blob(), false);

    await expect(photoPicker.pickOne()).rejects.toThrow('선택한 사진을 읽지 못했습니다.');
  });
});

describe('photoPicker (웹)', () => {
  it('플러그인을 쓰지 않고 파일 선택 입력을 연다', async () => {
    state.platform = 'web';
    const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {
      this.dispatchEvent(new Event('cancel'));
    });

    await expect(photoPicker.pickOne('image/png')).resolves.toBeNull();
    expect(click).toHaveBeenCalled();
    expect(Camera.chooseFromGallery).not.toHaveBeenCalled();
  });
});
