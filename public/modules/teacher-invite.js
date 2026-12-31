// V13.276 새 선생님 초대 카드: 선생님 계정을 만든 직후와 계정 목록의 [초대 카드]에서 연다(관리자만).
// 앱 주소 · 아이디 · 권한 · 맡은 반 · 첫 로그인 방법 3줄을 보여 주고, [복사] 한 번으로 카톡에 붙일 글이 된다. 폰은 공유 창도.
// **비밀번호는 카드에도 복사 글에도 넣지 않는다.** 이 파일은 계정 목록 줄(아이디 · 이름 · 권한 · 학교)만 받는다 — 비밀번호를 받을 칸이 없다.
import { esc, icon, toast, modal, $ } from './ui.js';
import { schoolClasses } from './school-classes.js';

export const PASSWORD_LINE = '비밀번호는 따로 알려 드려요.';
// ?teacher: 로그인 안 된 폰에서 열면 바로 선생님 로그인 화면이 나온다(app.js openApp).
export const inviteUrl = origin => `${String(origin || '').replace(/\/+$/, '')}/?teacher`;
// 맡은 반: "SUMUS 초등(초5 · 초6 · 예비중1)". 관리자는 모든 학교.
export function inviteClasses(account, schools) {
  if (!account.school_ids) return ['모든 학교'];
  return (schools || []).filter(s => account.school_ids.includes(s.id)).map(s => `${s.name}(${schoolClasses(s).join(' · ')})`);
}
export function inviteSteps(account) {
  return [
    '주소를 누르면 선생님 로그인 화면이 나와요. 학생 화면이 나오면 맨 아래 [선생님 로그인]을 눌러요.',
    account.must_change_password ? '아이디와 따로 받은 비밀번호를 넣고 로그인해요.' : '아이디와 지금 쓰는 비밀번호를 넣고 로그인해요.',
    account.must_change_password ? '새 비밀번호(8자 이상)로 바꾸면 끝! "오늘" 화면의 "처음 할 일"을 차례로 눌러 보세요.' : '비밀번호가 생각나지 않으면 관리자 선생님께 말씀해 주세요.'
  ];
}
export function inviteText(account, schools, origin) {
  const classes = inviteClasses(account, schools);
  return [
    '[SUMUS VOCA 선생님 초대]', `${account.display_name} 선생님, 반가워요!`, '',
    `주소: ${inviteUrl(origin)}`, `아이디: ${account.username}`, `권한: ${account.role_name}`,
    classes.length > 1 ? `맡은 반:\n${classes.map(c => `- ${c}`).join('\n')}` : `맡은 반: ${classes[0] || '아직 없음'}`,
    PASSWORD_LINE, '', account.must_change_password ? '처음 로그인하기' : '로그인하기', ...inviteSteps(account).map((line, i) => `${i + 1}. ${line}`)
  ].join('\n');
}
// 복사: 안 되는 브라우저면 글을 골라 놓아서 길게 눌러 복사할 수 있게 한다.
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const area = document.createElement('textarea');
  area.value = text; area.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.append(area); area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch {}
  area.remove();
  return ok;
}
export function openInvite(account, schools, { made = false } = {}) {
  const origin = location.origin, text = inviteText(account, schools, origin), classes = inviteClasses(account, schools);
  const canShare = typeof navigator.share === 'function' && matchMedia('(pointer:coarse)').matches;
  modal(`<div class="iv-head"><span aria-hidden="true">${icon('gift')}</span><div><h2>${made ? '계정을 만들었어요' : '초대 카드'}</h2><p>${made ? '이 카드를 새 선생님께 보내 주세요.' : '카톡에 붙여 보내 주세요.'}</p></div></div>
    <section class="iv-card" aria-label="${esc(account.display_name)} 선생님 초대 카드">
      <h3>${esc(account.display_name)} 선생님, 반가워요!</h3>
      <dl>
        <div><dt>주소</dt><dd class="iv-url">${esc(inviteUrl(origin))}</dd></div>
        <div><dt>아이디</dt><dd><b>${esc(account.username)}</b></dd></div>
        <div><dt>권한</dt><dd>${esc(account.role_name)}</dd></div>
        <div><dt>맡은 반</dt><dd>${classes.length ? classes.map(c => `<span>${esc(c)}</span>`).join('') : '아직 없음'}</dd></div>
      </dl>
      <p class="iv-pw">${icon('lock')}<span>${PASSWORD_LINE}</span></p>
      <ol>${inviteSteps(account).map(line => `<li>${esc(line)}</li>`).join('')}</ol>
    </section>
    <div class="iv-acts ${canShare ? 'two' : ''}"><button type="button" class="btn primary" id="iv-copy">${icon('check')}<span>복사</span></button>${canShare ? `<button type="button" class="btn secondary" id="iv-share">${icon('arrow')}<span>공유</span></button>` : ''}</div>
    <p class="iv-note">${account.must_change_password ? '처음 비밀번호는 카드에 없어요. 전화나 다른 메시지로 따로 알려 주세요.' : '비밀번호를 잊으셨으면 계정 목록의 [비밀번호 초기화]를 써 주세요.'}</p>`, '초대 카드', { className: 'iv-modal' });
  $('#iv-copy').onclick = async event => {
    const button = event.currentTarget;
    if (!await copyText(text)) return toast('복사하지 못했어요. 카드 글을 길게 눌러 복사해 주세요.');
    button.querySelector('span').textContent = '복사했어요';
    toast('초대 글을 복사했어요. 카톡 대화창에 붙여 넣으세요.');
  };
  if (canShare) $('#iv-share').onclick = () => navigator.share({ title: 'SUMUS VOCA 선생님 초대', text }).catch(err => { if (err?.name !== 'AbortError') toast('공유 창을 열지 못했어요. [복사]를 써 주세요.'); });
}
