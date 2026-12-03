/*
 * src/app/icp/query.js —— 备案核验的编排：并行对冲 + 单源超时 + 总预算 + 结果缓存
 *
 * 旧实现（串行换源 + 单源 1.5s，见 background.js 备份）实测有两个硬伤：
 *   · uapis「无备案」要 8~10 秒才回 404 → 被 1.5s 掐断，「无记录」这条路永远拿不到，
 *     于是「盗用他人备案号」55 分静默失效；
 *   · 把单源超时放宽到 9s 又会让内容脚本干等。
 * 现方案（2026-11-24 实测数据得出）：
 *   · uapis 立刻发；有备案时 70~200ms 定案，**根本不惊动第二源**（省隐私，也省 apihz 令牌）；
 *   · apihz 延迟 400ms 对冲，只在 uapis 没在 400ms 内定案时才真正发请求；
 *   · 谁先给出**确定结论**（确有备案 / 明确无记录）谁胜出，立刻中止另一个；
 *   · 单源上限 9s、总预算 10s，让 uapis 那 8~10s 的 404 也能在预算内到达。
 *
 * 端口注入：providers / cache / limiter / fetch / setTimeout / clearTimeout / createAbort
 *   —— 本文件零 import，可在 Node 里直接跑（tools/test-icp-query.js、tools/diff-icp.js）。
 */

const TOTAL_BUDGET_MS = 10000;
const SOURCE_TIMEOUT_MS = 9000;

/**
 * @param {{
 *   providers: Array<{ name:string, rateLimitPerMin?:number, hedgeDelay?:number,
 *                      acceptStatus?:number[], buildUrl:Function, parse:Function, noRecord?:Function }>,
 *   cache: { get: (d:string) => object|undefined, set: (d:string, r:object) => void },
 *   limiter: { acquire: (name:string, limit:number) => boolean },
 *   fetch: (url:string, opt?:object) => Promise<any>,
 *   setTimeout: Function, clearTimeout: Function,
 *   createAbort: () => { signal: any, abort: Function },
 *   totalBudgetMs?: number, sourceTimeoutMs?: number
 * }} p
 */
export function createIcpQuery(p) {
  const providers = p.providers || [];
  const cache = p.cache;
  const limiter = p.limiter;
  const fetchImpl = p.fetch;
  const setTimeoutImpl = p.setTimeout;
  const clearTimeoutImpl = p.clearTimeout;
  const createAbort = p.createAbort;
  const TOTAL = p.totalBudgetMs || TOTAL_BUDGET_MS;
  const PER_SOURCE = p.sourceTimeoutMs || SOURCE_TIMEOUT_MS;

  /** 单源尝试：返回「确定结论对象」或 null（= 这一源没答案 / 失败 / 被放弃） */
  function attempt(domain, pv, state) {
    return new Promise(function (resolve) {
      function kick() {
        if (state.winner) return resolve(null);        // 已有人胜出 → 连请求都不发
        // ⚠️ 令牌在「真正发请求」时才取，不在建任务时取 ——
        //    否则对冲失败的那一源会白白吃掉 apihz 每分钟的额度。
        if (!limiter.acquire(pv.name, pv.rateLimitPerMin || 0)) return resolve(null);
        const ctrl = createAbort();
        state.ctrls.push(ctrl);
        const timer = setTimeoutImpl(function () { try { ctrl.abort(); } catch (e) {} }, PER_SOURCE);
        fetchImpl(pv.buildUrl(domain, pv), { signal: ctrl.signal, cache: 'no-store' })
          .then(function (resp) {
            return resp.text().then(function (text) { return { resp: resp, text: text }; });
          })
          .then(function (o) {
            clearTimeoutImpl(timer);
            if (!o.text) return null;
            let data;
            try { data = JSON.parse(o.text); } catch (e) { return null; }  // 非 JSON（改版/HTML）→ 没答案
            // ⚠️「无备案」在 uapis 是 HTTP 404：非 2xx 也要读正文。
            //    只有「状态码在该源白名单里 + 正文明确说没有记录」才算已查询且无记录；
            //    参数错误 / 5xx / 返回 HTML 一律当「没答案」，绝不臆断成「权威确认无备案」。
            if (!o.resp.ok) {
              const accepted = (pv.acceptStatus || []).indexOf(o.resp.status) !== -1 &&
                typeof pv.noRecord === 'function' && pv.noRecord(data);
              if (!accepted) return null;
              return { queried: true, hasIcp: false, icpNumber: null, unitName: null, service: pv.name };
            }
            const parsed = pv.parse(data);
            if (!parsed) return null;   // 三态：null = 限流 / 未预期结构 → 没答案
            return {
              queried: true,
              hasIcp: !!parsed.hasIcp,
              icpNumber: parsed.icpNumber || null,
              unitName: parsed.unitName || null,
              service: pv.name
            };
          })
          .then(function (res) { resolve(res || null); })
          .catch(function () { clearTimeoutImpl(timer); resolve(null); });   // 超时 / 网络错误
      }
      if (pv.hedgeDelay) setTimeoutImpl(kick, pv.hedgeDelay);
      else kick();
    });
  }

  /** @returns {Promise<{queried:boolean, hasIcp:boolean, icpNumber?:string|null, unitName?:string|null, service?:string}>} */
  function query(domain) {
    if (!domain) return Promise.resolve({ queried: false, hasIcp: false });
    const cached = cache.get(domain);
    if (cached !== undefined) return Promise.resolve(cached);

    const state = { winner: null, ctrls: [] };
    const tasks = providers.map(function (pv) { return attempt(domain, pv, state); });

    return new Promise(function (resolve) {
      let left = tasks.length;
      let done = false;
      const budgetTimer = setTimeoutImpl(function () {
        if (done) return;
        done = true; resolve(null);
      }, TOTAL);
      tasks.forEach(function (pr) {
        pr.then(function (r) {
          if (done) return;
          if (r) { done = true; state.winner = r; clearTimeoutImpl(budgetTimer); resolve(r); return; }
          if (--left === 0) { done = true; clearTimeoutImpl(budgetTimer); resolve(null); }
        });
      });
    }).then(function (result) {
      // 胜出后取消还在飞的请求（省流量，也避免对冲那一源白跑一趟）
      state.ctrls.forEach(function (c) { try { c.abort(); } catch (e) {} });
      if (result) { cache.set(domain, result); return result; }
      const failed = { queried: false, hasIcp: false };
      cache.set(domain, failed);   // 失败按短 TTL 缓存
      return failed;
    });
  }

  return { query: query };
}
