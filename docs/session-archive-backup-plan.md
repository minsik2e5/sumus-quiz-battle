# 지난 연습 기록 답 상세(voca_archive) 백업 방법 (결정 전 · 2026-12-24)

아직 아무것도 바꾸지 않았습니다. 선생님이 정하시면 새 세션에서 만듭니다.

## 무엇이 문제인가
- 일주일 지난 연습 기록의 답 상세(답안 · 오답 · 단어 목록)는 v13.216부터 Cloudflare 안의 보관 표 `voca_archive`로 옮겨집니다.
- Supabase 백업은 메인 상태만 올립니다. 보관 표는 **사본이 하나뿐**입니다.
- 지금 사라진 것은 없습니다. Cloudflare의 메인 객체 저장소를 통째로 잃을 때만 문제가 됩니다.

| 저장소를 잃고 백업으로 되살리면 | 결과 |
|---|---|
| 계정 · 코인 · 경험치 · 점수 · 숙련도 · 진행 중 연습 | 마지막 백업 시점 그대로 돌아옴(`server/backup-restore-check.mjs`가 확인) |
| 일주일 지난 기록의 답안 보기 · 오답 다시 풀기 | **돌아오지 않음**(점수 요약만 보임) |

결정 전까지는 메인 객체의 저장소를 지우거나, 새 객체로 옮기지 않습니다.

## 추천: 보관 줄을 Supabase 새 표에도 올리기
1. 새로 보관하는 기록은 '올릴 목록'에 적고, 1분마다 도는 백업 때 최대 30개(약 100KB)씩 올립니다.
2. 이미 보관된 기록은 id 순서로 조금씩 올립니다. 어디까지 올렸는지 한 줄만 적습니다.
3. 되살릴 때 전부 받지 않습니다. 기록을 열었는데 로컬에 없으면 그 한 줄만 Supabase에서 받아 로컬에 다시 넣습니다. 서버가 켜지는 시간은 그대로입니다.
4. 같은 기록을 두 번 올려도 덮어쓸 뿐이라 안전합니다. 메인 백업의 번호(revision)와 따로 두어, 이쪽이 실패해도 메인 백업은 계속됩니다.

### 필요한 표
- Supabase: `voca_v13_archive`(기록 id · 학생 id · 만든 때 · 보관 글)와 함수 3개(올리기 · 한 줄 받기 · 개수와 크기).
- Cloudflare 메인 객체: `voca_archive_pending`(올릴 id)와 `voca_meta` 한 줄(어디까지 올렸는지). 메인 상태에 새 묶음을 만들지 않습니다.

아래는 초안입니다. 로컬 Postgres(PGlite)에서 두 번 실행 · 올리기 · 덮어쓰기 · 받기 · 틀린 비밀값 거절 · 표 직접 읽기 거절을 확인했습니다. **아직 운영에서 실행하지 마세요.**

```sql
create table if not exists public.voca_v13_archive (
  id text primary key,
  student_id text,
  created_at bigint not null,
  data text not null,
  updated_at timestamptz not null default now()
);
alter table public.voca_v13_archive enable row level security;
revoke all on public.voca_v13_archive from anon, authenticated;

create or replace function public.voca_v13_archive_put(p_secret text, p_rows jsonb)
returns integer language plpgsql security definer set search_path = public, extensions as $$
declare n integer;
begin
  perform public.voca_v13_check_secret(p_secret);
  insert into public.voca_v13_archive (id, student_id, created_at, data)
  select e->>'id', e->>'student_id', (e->>'created_at')::bigint, e->>'data' from jsonb_array_elements(p_rows) e
  on conflict (id) do update set student_id = excluded.student_id, created_at = excluded.created_at, data = excluded.data, updated_at = now();
  get diagnostics n = row_count;
  return n;
end; $$;

create or replace function public.voca_v13_archive_get(p_secret text, p_id text)
returns text language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.voca_v13_check_secret(p_secret);
  return (select data from public.voca_v13_archive where id = p_id);
end; $$;

create or replace function public.voca_v13_archive_stats(p_secret text)
returns table (sessions bigint, bytes bigint) language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.voca_v13_check_secret(p_secret);
  return query select (select count(*) from public.voca_v13_archive), pg_total_relation_size('public.voca_v13_archive');
end; $$;

revoke all on function public.voca_v13_archive_put(text, jsonb), public.voca_v13_archive_get(text, text), public.voca_v13_archive_stats(text) from public;
grant execute on function public.voca_v13_archive_put(text, jsonb), public.voca_v13_archive_get(text, text), public.voca_v13_archive_stats(text) to anon, authenticated;
notify pgrst, 'reload schema';
```

### 용량
기준은 `server/perf-budget.mjs`의 어림(학생 90명 · 1년 약 36,000개)이고, 크기는 로컬에서 쟀습니다. 운영에서 잰 값이 아닙니다.

| | 기록 하나 | 1년(90명) | 한도 |
|---|---|---|---|
| Cloudflare 보관 표(글 그대로) | 약 3.3KB(30문제) | 약 120MB | 보관 예산 200MB |
| Supabase(저절로 압축됨) | 약 1.2KB | 약 45MB | 무료 데이터베이스 500MB(지금 백업 두 벌과 함께 씀) |

- 시험 데이터는 비슷한 답이 많아 실제보다 잘 압축됐을 수 있습니다. 압축이 전혀 안 돼도 1년 약 120MB입니다.
- 무료 한도 500MB는 [Supabase 요금 문서](https://supabase.com/docs/guides/platform/billing-on-supabase) 기준입니다. 지금 얼마나 쓰는지는 대시보드에서 먼저 봐야 합니다.

### 하루 쓰기 줄 수(Cloudflare 무료 한도 하루 10만 줄, 어림)
- 새 기록 하나에 2줄(올릴 목록에 넣기 · 지우기). 하루 50~100개면 **100~200줄, 한도의 0.1~0.2%**입니다.
- 이미 보관된 것은 30개마다 1줄입니다. 5,000개라면 약 170줄이고, 1분에 한 묶음이면 약 3시간 걸립니다.
- 진짜 개수는 `/api/health`의 `storage.state_budget.archive.sessions`에서 봅니다.
- 쓰기 단계가 `ok`가 아닌 날은 쉽니다.

### 렉 영향
- 학생 요청 안에서 올리지 않습니다. 지금 백업처럼 요청이 잠잠할 때, 답을 보낸 뒤에만 돕니다.
- 로컬에서 30줄을 읽어 글로 만드는 데 약 1ms였습니다. 기다리는 시간은 네트워크라 다른 학생을 막지 않습니다.
- 되살린 뒤 옛 기록을 처음 열 때만 Supabase를 한 번 다녀옵니다. 저장 줄 밖에서 받아야 합니다(만들 때 지킬 것).
- 만든 뒤 `npm run check:load` p95를 같은 상한으로 다시 잽니다.

### 되돌리는 방법
- 워커 변수 하나(예: `VOCA_ARCHIVE_BACKUP=off`)로 멈춥니다. 로컬 보관 표는 읽기만 하므로 멈춰도 학생 화면은 지금과 같습니다.
- Supabase 표는 남겨 둬도 됩니다. 완전히 무르려면 표와 함수 3개를 지웁니다. 메인 백업과는 상관없습니다.

### 선생님이 직접 할 일
1. 이 방법으로 할지 정하기.
2. Supabase 대시보드에서 지금 데이터베이스 크기 확인하기(무료 500MB 중 얼마인지).
3. `/api/health`의 `storage` 부분을 새 세션에 보내기(보관 개수 · 크기 확인).
4. 만든 PR을 머지하기 **전에** Supabase SQL Editor에서 SQL 파일을 한 번 실행하기. 실행하지 않고 머지해도 지금처럼 동작하고 보관 백업만 쉬도록 만듭니다.
5. 하루쯤 뒤 `/api/health`에서 '올릴 것 0개'인지 보기.

## 다른 방법
| 방법 | 좋은 점 | 아쉬운 점 |
|---|---|---|
| 보관 파일을 가끔 내려받기 | Supabase를 바꾸지 않음 | 사람이 잊지 않아야 하고, 내려받기와 되돌리기 기능을 따로 만들어야 함 |
| 보관을 메인 상태로 되돌리기(`VOCA_SESSION_ARCHIVE=restore`) | 지금 있는 기능. 메인 백업에 함께 올라감 | 메인 상태가 다시 커져 렉 방지 규칙과 반대. 저장소를 꼭 옮겨야 하는 때의 임시 방법으로만 |
| 그대로 두기 | 할 일이 없음 | 저장소를 잃으면 옛 답안은 못 찾음 |

## 만들 때 남길 검사
- `server/backup-restore-check.mjs`: 지금은 "답 상세는 돌아오지 않음"을 주의로 적습니다. 만든 뒤에는 돌아와야 통과하도록 바꿉니다.
- 올리다 끊김 · 답 유실 · 같은 줄 두 번 · 함수 없음(404)이어도 메인 백업이 계속되는지, `server/sql-check.mjs`에 새 SQL도 넣습니다.
