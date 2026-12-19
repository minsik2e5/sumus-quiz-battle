// V13.252 선생님 "전체 보기" 요약(GET /api/teacher/overview). 전체를 고른 동안 화면이 그릴 때 부르고, 1분 안에는 다시 묻지 않는다
// (서버도 1분 캐시). 받는 동안에는 직전 요약을 그대로 보여 준다. 받으면 onTeacherOverviewLoaded로 다시 그린다.
import { api } from './ui.js';

const FRESH_MS = 60000;
let entry = { data: null, at: 0, error: null, failedAt: 0, promise: null }, loaded = null;
export function onTeacherOverviewLoaded(callback) { loaded = callback; }
export function clearTeacherOverview() { entry = { data: null, at: 0, error: null, failedAt: 0, promise: null }; }
// V13.260 학생을 고친 뒤: 보던 요약은 그대로 두고(표가 비지 않게) 다음에 그릴 때 한 번 새로 받는다.
export function staleTeacherOverview() { entry = { ...entry, at: 0 }; }

export function teacherOverview() {
  const fresh = entry.at && Date.now() - entry.at < FRESH_MS;
  const failedRecently = entry.error && Date.now() - entry.failedAt < 5000;
  if (!fresh && !entry.promise && !failedRecently) {
    entry.promise = api('/teacher/overview')
      .then(data => { entry = { data, at: Date.now(), error: null, failedAt: 0, promise: null }; })
      .catch(error => { entry = { ...entry, error: error?.message || '전체 요약을 불러오지 못했어요.', failedAt: Date.now(), promise: null }; })
      .finally(() => loaded?.());
  }
  return { data: entry.data, loading: !!entry.promise, error: entry.error };
}
