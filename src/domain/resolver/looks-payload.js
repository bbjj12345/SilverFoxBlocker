/*
 * src/domain/resolver/looks-payload.js —— 「这个子请求像不像下载物」（纯）
 *
 * 解析器（如 `deepseekst.net/go/event?type=download&t=...`）有两种交出载荷地址的方式：
 *   ① 主文档 302 / meta refresh 跳到载荷站  → 由 main_frame 分支处理，不用这个函数；
 *   ② 页面里的 XHR/fetch 先取回载荷 URL     → 只能从「子请求的 URL 长什么样」判断。
 *
 * 判据三层（顺序不能变，宽到窄）：
 *   1) 明确的下载扩展名；
 *   2) 判定引擎的 classifyLink（exec / archive / cloud）；
 *   3) **分发路径特征** —— 银狐用 `/dsluc`、`/dsnw` 这类拼写变体，既没扩展名也不含 download，
 *      旧实现只认前两层，于是把它当统计请求放行、探测标签一直等到超时（v1.16.12 修）。
 *
 * classifyLink 由调用方注入（它是判定引擎的公共入口）。
 */
export function looksLikePayload(url, classifyLink) {
  const u = String(url || '');
  if (/\.(exe|msi|zip|rar|7z|iso|img|apk|bat|cmd|scr|vbs|jar|dmg|pkg|tgz|tar|gz)(\?|#|$)/i.test(u)) return true;
  try {
    const t = classifyLink ? classifyLink(u) : 'other';
    if (t === 'exec' || t === 'archive' || t === 'cloud') return true;
    return /(\/dsluc|\/dsnw|\/dl\/|\/go\/|\/down(load)?\/|type=download)/i.test(u);
  } catch (e) { return false; }
}

/**
 * 命中域是否就是探测起点自己（同注册域）。
 *
 * 为什么必须排除（v1.16.12 的真实故障）：`deepseek-nf.com/go/event?...` 会跳到
 * `deepseek-nf.com/download/...`，旧实现把这种「解析器自己的下一跳」当成载荷域入库，
 * 于是黑名单里学到的是解析器域名，真正的载荷域（www.nb1d5v.com）一条都进不来 ——
 * 落地页自我污染，还把真条目占掉。
 *
 * @param {string} hitHost 命中的主机
 * @param {string} fromReg 探测起点的注册域（已归一）
 * @param {(h: string) => string} regOf
 */
export function isSameSite(hitHost, fromReg, regOf) {
  if (!hitHost) return false;
  const hitReg = regOf(hitHost);
  return !!(hitReg && fromReg && hitReg === fromReg);
}
