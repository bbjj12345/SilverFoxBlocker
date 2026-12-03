// >>> handler: community
/*
 * src/app/handlers/community.js —— 八条「社区名单」消息（5.12 第八组搬运）
 *
 * 四条名单 × 两种动作（立即更新 / 查询命中）。四条名单的差异全部收在
 *   app/intel/sources/registry（5.5 的源契约）里，本文件不认识任何一家名单的存储形状。
 *
 * 为什么「更新」是 立即 ACK + alarm 抓取：抓取是长任务（HaGeZi 完整版约 36MB），
 *   长连接会被 service worker 回收（port closed），所以只丢一个一次性 alarm
 *   （alarm 回调期间 Chrome 保证 SW 存活），结果由单向消息推回设置页。
 *   ★ 2026-11-26：设置页点「立即更新」会先把开关写进 storage.sync 再发这条消息，
 *   sync 的 onChanged 与 message 之间没有先后保证，所以更新前必须丢一次设置缓存。
 *
 * 端口注入 —— 本文件零 import：
 *   invalidateSettings()       丢掉设置缓存（下一次 getSettings 重读）
 *   fireManual(sourceId)       把「哪条名单」映射成哪个 alarm 是编排层的事，本文件不认识 alarm 名
 *   listsOn()                  「社区名单总开关」判定（Promise）
 *   getSource(id)              源契约对象（kind / load / hit / stat），来源注册表在 app/intel
 */
export function createCommunityHandler(p) {
  return function handleCommunityMsg(msg, sender, sendResponse) {
    if (!msg || !msg.type) return;

    // 立即更新：丢设置缓存 → 触发一次性 alarm → 立刻 ACK
    function startUpdate(sourceId) {
      p.invalidateSettings();
      p.fireManual(sourceId);
      try { sendResponse({ started: true }); } catch (e) {}
      return true;
    }

    // 命中查询（三条命名名单共用）：总开关 → 取源 → load → hit → stat
    function checkNamed(sourceId) {
      (async function () {
        try {
          if (!(await p.listsOn())) {
            try { sendResponse({ listed: false, count: 0, updated: 0, disabled: true }); } catch (_) {}
            return;
          }
          const src = p.getSource(sourceId);
          await src.load();
          const listed = src.hit((msg.hostname || '').toLowerCase());
          const st = await src.stat();
          try { sendResponse({ listed: listed, count: st.count, updated: st.updated }); } catch (e) {}
        } catch (e) {
          try { sendResponse({ listed: false, count: 0, updated: 0 }); } catch (_) {}
        }
      })();
      return true;
    }

    // ===== OpenPhish 本地钓鱼黑名单 =====
    if (msg.type === 'sf-openphish-update') { startUpdate('openphish'); return true; }
    if (msg.type === 'sf-openphish-check') { checkNamed('openphish'); return true; }

    // ===== PhishDestroy 本地钓鱼黑名单 =====
    // 与 OpenPhish 相同：立即 ACK，抓取交给一次性 alarm，结果用单向消息回推设置页
    if (msg.type === 'sf-phishdestroy-update') { startUpdate('phishdestroy'); return true; }
    if (msg.type === 'sf-phishdestroy-check') { checkNamed('phishdestroy'); return true; }

    // ===== HaGeZi's TIF 本地威胁情报黑名单 =====
    // （完整版约 36MB，下载耗时较长，避免长连接被回收）
    if (msg.type === 'sf-hagezi-update') { startUpdate('hagezi'); return true; }
    if (msg.type === 'sf-hagezi-check') { checkNamed('hagezi'); return true; }

    // ===== 社区 AdBlock 风险名单（uBlock Badware risks / Dandelion Sprout）=====
    // 这两条要带 id（同一套代码跑两张名单），且必须先确认 id 指向的是 adblock 类源 ——
    //   否则「未知 id」会被当成正常名单去 load，把错误藏起来。
    if (msg.type === 'sf-adlist-update') {
      const id = String(msg.id || '');
      const adlSrc = p.getSource(id);
      if (!adlSrc || adlSrc.kind !== 'adblock') {
        try { sendResponse({ started: false, error: '未知名单' }); } catch (e) {}
        return true;
      }
      return startUpdate(id);
    }

    if (msg.type === 'sf-adlist-check') {
      const id = String(msg.id || '');
      // ⚠️ 与上面三条的顺序不同：这里**先看源是否存在、再问总开关**（旧实现如此）。
      //   反过来会让「未知 id」也去读一次 storage.sync，多一次无谓的读盘。
      const src = p.getSource(id);
      if (!src || src.kind !== 'adblock') {
        (async function () {
          try { sendResponse({ listed: false, count: 0, updated: 0, disabled: true }); } catch (_) {}
        })();
        return true;
      }
      (async function () {
        try {
          if (!(await p.listsOn())) {
            try { sendResponse({ listed: false, count: 0, updated: 0, disabled: true }); } catch (_) {}
            return;
          }
          await src.load();
          const listed = src.hit((msg.hostname || '').toLowerCase());
          const st = await src.stat();
          try { sendResponse({ listed: listed, count: st.count, updated: st.updated }); } catch (e) {}
        } catch (e) {
          try { sendResponse({ listed: false, count: 0, updated: 0 }); } catch (_) {}
        }
      })();
      return true;
    }

    return;
  };
}
