// V13.267 검사 묶음을 차례대로 끝까지 돌리는 실행기(check:cloudflare · check:load가 쓴다).
// 전에는 묶음이 답 없는 일을 기다리면, 운영 코드의 타이머가 unref라 Node가 남은 일이 없다고 보고 0(성공)으로 끝났다.
// - 도는 동안 Node를 붙잡는다(운영 코드의 unref는 그대로 둔다).
// - 다 돌지 못한 채 끝나면(던짐 · 누가 process.exit(0) · 멈춤) 반드시 0이 아닌 값으로 끝난다.
// - 끝나면 통과한 묶음 이름과 개수를 적는다.
export async function runSuites(label, suites, { limitMs = 5 * 60000 } = {}) {
  const passed = [];
  let current = '시작 전', done = false;
  const onExit = () => {
    if (done) return;
    console.error(`[${label}] FAIL 끝까지 돌지 못했습니다: ${current}에서 멈춤 (${passed.length}/${suites.length}묶음 통과)`);
    process.exitCode = 1;
  };
  process.on('exit', onExit);
  const hold = setInterval(() => {}, 1000);
  let watchdog;
  try {
    if (!suites.length) throw Error('돌릴 묶음이 없습니다.');
    for (const [name, run] of suites) {
      current = name;
      await Promise.race([
        Promise.resolve().then(run),
        new Promise((_, reject) => { watchdog = setTimeout(() => reject(Error(`${name}: ${Math.round(limitMs / 1000)}초 안에 끝나지 않았습니다.`)), limitMs); })
      ]);
      clearTimeout(watchdog);
      passed.push(name);
    }
    done = true;
    console.log(`[${label}] PASS ${passed.length}/${suites.length}묶음: ${passed.join(' · ')}`);
  } catch (error) {
    console.error(`[${label}] FAIL`, error);
    // 멈춘 묶음이 남긴 일이 Node를 붙잡고 있을 수 있어 바로 끝낸다(onExit가 어디서 멈췄는지 적는다).
    process.exit(1);
  } finally {
    clearTimeout(watchdog);
    clearInterval(hold);
  }
}
