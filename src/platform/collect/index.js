/*
 * src/platform/collect/index.js —— 采集层唯一出口（装配）
 *
 * 5 个功能各在一个文件里，彼此**不互相 import**：
 *   core.js       同步主采集（PageFacts 原料）
 *   metrics.js    工程化指标
 *   icp.js        备案号识别
 *   frames.js     上一路由残留框架（有状态）
 *   href-watch.js 下载链接运行时改写（有状态）
 *   两个有状态的功能对外只给「数据」（staleEls 集合 / count 数字），不给判断函数 ——
 *   这样删掉任何一个，其余文件一行都不用改，只是少了那份数据。
 *
 * 本文件是唯一知道「它们要被凑在一起用」的地方：谁需要什么数据，由这里去取、去传。
 */
import { collectCore } from './core.js';
import { collectMetrics } from './metrics.js';
import { extractIcp } from './icp.js';
import { createFrameTracker } from './frames.js';
import { createHrefWatch } from './href-watch.js';
import { isExecutableScript, isDownloadLink } from './classify.js';

/**
 * @param {{doc: Document, win: any, loc: Location, classifyLink: (u: string) => string}} env
 *   classifyLink 由入口注入（它是名单层的能力，采集层不该为它拖进整份名单数据）。
 */
export function createCollector(env) {
  const doc = env.doc;
  const win = env.win;
  const loc = env.loc;
  const frames = createFrameTracker(doc);
  const hrefWatch = createHrefWatch(doc, win);

  return {
    // —— 采集 ——
    collectCore: function () {
      return collectCore({
        doc: doc,
        loc: loc,
        classifyLink: env.classifyLink,
        staleEls: frames.staleEls(),
        hrefRewrites: hrefWatch.count()
      });
    },
    collectMetrics: function () {
      return collectMetrics({ doc: doc, win: win, loc: loc, staleEls: frames.staleEls() });
    },
    extractIcp: function () {
      return extractIcp(doc);
    },

    // —— SPA 残留框架：调用方在「判定结束 / 换路由」两个时机各喊一声 ——
    rememberRouteFrames: frames.remember,
    snapshotFramesBeforeRoute: frames.snapshot,
    isStaleFrame: function (el) { return frames.staleEls().has(el); },

    // —— 观测 ——
    installHrefWatch: hrefWatch.install,

    // —— 纯谓词（content.js 里另有两处在用，故一并转出，避免实现出现第二份）——
    isExecutableScript: isExecutableScript,
    isDownloadLink: function (u) { return isDownloadLink(u, env.classifyLink); }
  };
}
