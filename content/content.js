/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：src/content/main.js（+ src/platform/browser.js）
 *    构建：node build/build.mjs
 *    版本：4.31.16
 * 拆分前的单文件原件保留在 .bak/ 快照与 git 历史里。
 */
(() => {
  // src/platform/browser.js
  function getHost() {
    try {
      if (typeof chrome !== "undefined" && chrome) return chrome;
      if (typeof browser !== "undefined" && browser) return browser;
    } catch (e) {
    }
    return {};
  }
  var H = getHost();
  var runtime = H.runtime;
  var storage = H.storage;
  var tabs = H.tabs;
  var downloads = H.downloads;
  var alarms = H.alarms;
  var notifications = H.notifications;
  var webNavigation = H.webNavigation;
  var scripting = H.scripting;
  var declarativeNetRequest = H.declarativeNetRequest;
  var contextMenus = H.contextMenus;

  // src/app/gesture/beacon.js
  function createGestureBeacon(env) {
    const win = env.win;
    const doc = env.doc;
    const loc = env.loc;
    const now = env.now;
    const isDownloadEntry = env.isDownloadEntry;
    const send = env.send;
    const STRONG_SEL = 'a[href], button, [role="button"], [download], input[type="submit"], input[type="button"]';
    const THROTTLE_MS2 = 300;
    let sentAt = 0;
    function payloadOf(ev) {
      let payload = { type: "sf-gesture", strength: "weak" };
      try {
        let el = null;
        const t = ev && ev.target;
        if (ev && ev.type === "keydown") {
          const ae = doc.activeElement;
          if (ae && ae.closest) el = ae.closest(STRONG_SEL);
        } else if (t && t.closest) {
          el = t.closest(STRONG_SEL);
          if (!el) {
            let n = t, hop = 0;
            while (n && hop < 4) {
              try {
                if (n !== doc.body && isDownloadEntry(n)) {
                  el = n;
                  break;
                }
              } catch (e) {
              }
              n = n.parentElement;
              hop++;
            }
          }
        }
        if (!el) return payload;
        let href = "";
        try {
          href = el.getAttribute("href") || el.getAttribute("data-href") || "";
        } catch (e) {
        }
        if (!href) {
          try {
            const near = el.closest && el.closest("a[href]") || el.querySelector && el.querySelector("a[href]");
            if (near) href = near.getAttribute("href") || "";
          } catch (e) {
          }
        }
        let abs = "", host = "", file = "";
        if (href && !/^\s*(javascript:|#)/i.test(href)) {
          try {
            const u = new URL(href, loc.href);
            abs = u.href;
            host = String(u.hostname || "").toLowerCase();
            const seg = u.pathname.split("/");
            file = String(seg[seg.length - 1] || "").toLowerCase();
          } catch (e) {
          }
        }
        let isDl = false;
        try {
          if (el.hasAttribute && el.hasAttribute("download")) isDl = true;
          if (!isDl && href && /\.(exe|msi|zip|rar|7z|dmg|pkg|apk|tar|gz)([?#]|$)/i.test(href)) isDl = true;
          if (!isDl && typeof isDownloadEntry === "function" && isDownloadEntry(el)) isDl = true;
          if (!isDl && el.textContent && /下载|download/i.test(String(el.textContent).slice(0, 40))) isDl = true;
        } catch (e) {
        }
        payload = { type: "sf-gesture", strength: "strong", url: abs, host, file, origin: String(loc.origin || ""), dl: isDl };
      } catch (e) {
      }
      return payload;
    }
    function install() {
      const ping = function(ev) {
        if (ev && ev.isTrusted === false) return;
        const t = now();
        if (t - sentAt < THROTTLE_MS2) return;
        sentAt = t;
        try {
          const payload = payloadOf(ev);
          send(payload);
        } catch (e) {
        }
      };
      try {
        win.addEventListener("pointerdown", ping, true);
      } catch (e) {
      }
      try {
        win.addEventListener("click", ping, true);
      } catch (e) {
      }
      try {
        win.addEventListener("keydown", function(e) {
          if (e && (e.key === "Enter" || e.key === " ")) ping(e);
        }, true);
      } catch (e) {
      }
    }
    return {
      install,
      // 只给测试用：差分要逐字段比 payload，而不是只看「发了没发」
      _payloadOf: payloadOf,
      _reset: function() {
        sentAt = 0;
      },
      STRONG_SEL,
      THROTTLE_MS: THROTTLE_MS2
    };
  }

  // src/app/content/banner-stack/stack.js
  function createBannerStack(env) {
    const doc = env.doc;
    const fontMode = env.fontMode;
    const MO = env.MO;
    const every = env.every;
    const stop = env.stop;
    const STACK_ID = "sfIntelStack";
    const ORDER = { cloudUpdated: 0, intel: 1, openphish: 10, phishdestroy: 20, hagezi: 30, badware: 40, dsam: 50 };
    function position(stack) {
      if (!stack) return;
      let top = 8;
      let topBar = null;
      try {
        topBar = doc.querySelector(".sf-banner") || doc.querySelector(".sf-hint");
      } catch (e) {
      }
      if (topBar) {
        try {
          top = topBar.getBoundingClientRect().bottom + 8;
        } catch (e) {
        }
      }
      try {
        stack.style.setProperty("top", top + "px", "important");
      } catch (e) {
        stack.style.top = top + "px";
      }
    }
    function ensure() {
      let stack = doc.getElementById(STACK_ID);
      if (stack) {
        try {
          if (stack.getAttribute("data-sf-ui") !== "1") stack.setAttribute("data-sf-ui", "1");
        } catch (e) {
        }
        return stack;
      }
      stack = doc.createElement("div");
      stack.id = STACK_ID;
      stack.className = "sf-intel-stack" + (fontMode() === "smiley" ? " sf-font-smiley" : "");
      try {
        stack.setAttribute("data-sf-ui", "1");
      } catch (e) {
      }
      const root = doc.body || doc.documentElement;
      if (!root) return null;
      root.appendChild(stack);
      position(stack);
      try {
        const mo = new MO(function() {
          position(stack);
        });
        mo.observe(doc.body, { childList: true });
        const rechk = every(function() {
          try {
            if (!stack.isConnected) {
              stop(rechk);
              mo.disconnect();
              return;
            }
          } catch (e) {
            stop(rechk);
            return;
          }
          position(stack);
        }, 1e3);
      } catch (e) {
      }
      return stack;
    }
    function insertSorted(stack, banner, rank) {
      if (!stack || !banner) return;
      const r = typeof rank === "number" ? rank : 100;
      try {
        banner.setAttribute("data-sf-order", String(r));
      } catch (e) {
      }
      try {
        banner.setAttribute("data-sf-ui", "1");
      } catch (e) {
      }
      const kids = stack.children;
      for (let i = 0; i < kids.length; i++) {
        const o = parseInt(kids[i].getAttribute("data-sf-order"), 10);
        if (!isNaN(o) && o > r) {
          stack.insertBefore(banner, kids[i]);
          return;
        }
      }
      stack.appendChild(banner);
    }
    function dropIfEmpty(stack) {
      try {
        if (stack && stack.children.length === 0) stack.remove();
      } catch (e) {
      }
    }
    function clear() {
      const stack = doc.getElementById(STACK_ID);
      if (!stack) return null;
      try {
        stack.innerHTML = "";
      } catch (e) {
      }
      try {
        stack._sfKeys = null;
      } catch (e) {
      }
      return stack;
    }
    return {
      STACK_ID,
      ORDER,
      ensure,
      position,
      insertSorted,
      dropIfEmpty,
      clear
    };
  }

  // src/app/content/intel-banner/banner.js
  function createIntelBanner(env) {
    const doc = env.doc;
    const loc = env.loc;
    const stackApi = env.stack;
    const ui = env.ui;
    const send = env.send;
    const log = env.log;
    const after = env.after;
    let lastIntel = null;
    const lastSimple = [];
    let lastStack = null;
    function queryAndShow(host) {
      if (doc.getElementById(stackApi.STACK_ID)) return;
      const pageUrl = loc && loc.href ? loc.href : "";
      log("[SilverFoxBlocker][情报] 已向后台发起威胁情报查询：" + host + "（URL=" + pageUrl + "）");
      send({ type: "sf-intel-query", hostname: host, url: pageUrl }).then(function(resp) {
        try {
          if (!resp || !Array.isArray(resp.results)) {
            log("[SilverFoxBlocker][情报] 查询无有效响应（可能后台未启用情报源 / VirusTotal Key 缺失 / 扩展被重载）：", resp);
            return;
          }
          if (resp.results.length > 0) {
            log("[SilverFoxBlocker][情报] 域名 " + host + " 命中恶意情报源，渲染横幅：", resp.results);
            render(resp.results);
          } else {
            const errs = Array.isArray(resp.errors) ? resp.errors : [];
            if (errs.length > 0) {
              errs.forEach(function(e) {
                const name = e.name || e.id || "情报源";
                if (e.status === 401 || e.status === 403) {
                  log("[SilverFoxBlocker][情报] ⚠ " + name + " 查询失败：HTTP " + e.status + " —— API Key 无效或权限不足，请到「规则与名单」核对 VirusTotal Key。当前域名判定不可信，未显示横幅。");
                } else if (e.reason === "no_key") {
                  log("[SilverFoxBlocker][情报] ℹ " + name + " 未配置 Key，已跳过查询。");
                } else if (e.reason === "network") {
                  log("[SilverFoxBlocker][情报] ⚠ " + name + " 网络请求失败：" + (e.detail || "") + "（可能网络受限或 virustotal.com 不可达）。");
                } else {
                  log("[SilverFoxBlocker][情报] ⚠ " + name + " 查询失败：HTTP " + (e.status || "?") + "（" + (e.reason || "unknown") + "）。");
                }
              });
            } else {
              log("[SilverFoxBlocker][情报] 域名 " + host + ' 未被任何"已启用"情报源判为恶意（情报源总开关启用=' + resp.enabled + "，VirusTotal 域名分析返回 0 检出），按设计不显示横幅");
            }
          }
        } catch (e) {
        }
      }).catch(function() {
        log("[SilverFoxBlocker][情报] 查询异常（后台未响应或扩展被重载）");
      });
    }
    function wireClose(banner, stack) {
      const btn = banner.querySelector("[data-sf-ib-close]");
      if (!btn) return;
      btn.addEventListener("click", function() {
        banner.classList.add("sf-closing");
        after(function() {
          try {
            banner.remove();
          } catch (e) {
          }
          stackApi.dropIfEmpty(stack);
        }, 280);
      });
    }
    function render(results) {
      if (!results || !results.length) return;
      const stack = stackApi.ensure();
      if (!stack) return;
      if (stack !== lastStack) {
        lastStack = stack;
        lastIntel = null;
        lastSimple.length = 0;
      }
      lastIntel = results;
      if (!stack._sfKeys) stack._sfKeys = /* @__PURE__ */ new Set();
      results.forEach(function(r, ri) {
        const extraCls = [];
        if (r.vtLevel === "fp") extraCls.push("sf-soft");
        if (r.stale) extraCls.push("sf-soft");
        if (r.vtLevel === "alert") extraCls.push("sf-vt-alert");
        const textStr = ui ? ui.intelBannerText(r) : String(r.verdictText || r.name || "");
        const key = "intel|" + (r.name || "") + "|" + textStr + "|" + (r.detail || "");
        if (stack._sfKeys.has(key)) return;
        stack._sfKeys.add(key);
        const banner = doc.createElement("div");
        banner.className = "sf-intel-banner" + (extraCls.length ? " " + extraCls.join(" ") : "");
        banner.innerHTML = ui ? ui.intelBannerHtml(r) : "";
        const panel = banner.querySelector("[data-sf-ib-detail-panel]") || banner.querySelector(".sf-ib-detail");
        const toggle = banner.querySelector("[data-sf-ib-detail]");
        if (toggle && panel) {
          toggle.addEventListener("click", function(ev) {
            try {
              ev.stopPropagation();
            } catch (e) {
            }
            const open = panel.classList.toggle("sf-ib-detail-open");
            toggle.textContent = ui ? ui.detailToggleLabel(open) : toggle.textContent;
            toggle.setAttribute("aria-expanded", open ? "true" : "false");
            stackApi.position(stack);
          });
        }
        wireClose(banner, stack);
        stackApi.insertSorted(stack, banner, stackApi.ORDER.intel + (ri || 0));
      });
      stackApi.position(stack);
    }
    function appendSimple(cls, textStr, rank) {
      const stack = stackApi.ensure();
      if (!stack) return;
      if (stack !== lastStack) {
        lastStack = stack;
        lastIntel = null;
        lastSimple.length = 0;
      }
      if (!stack._sfKeys) stack._sfKeys = /* @__PURE__ */ new Set();
      const key = cls + "|" + textStr;
      if (stack._sfKeys.has(key)) return;
      stack._sfKeys.add(key);
      lastSimple.push({ cls, text: textStr, rank });
      const banner = doc.createElement("div");
      banner.className = "sf-intel-banner " + cls;
      banner.innerHTML = ui ? ui.simpleBannerHtml(textStr) : "";
      wireClose(banner, stack);
      stackApi.insertSorted(stack, banner, rank);
      stackApi.position(stack);
    }
    function renderOpenPhish(host) {
      appendSimple("sf-openphish", "OpenPhish 已将其拉黑（" + host + " 命中本地钓鱼黑名单）", stackApi.ORDER.openphish);
    }
    function renderPhishDestroy(host) {
      appendSimple("sf-phishdestroy", "PhishDestroy 已将其拉黑（" + host + " 命中本地钓鱼黑名单）", stackApi.ORDER.phishdestroy);
    }
    function renderHaGeZi(host) {
      appendSimple("sf-hagezi", "HaGeZi's TIF 已将其拉黑（" + host + " 命中本地威胁情报黑名单）", stackApi.ORDER.hagezi);
    }
    const ADLIST_INFO = {
      badware: { cls: "sf-ublock", order: stackApi.ORDER.badware, name: "uBlock Origin - Badware risks" },
      dsam: { cls: "sf-dsam", order: stackApi.ORDER.dsam, name: "Dandelion Sprout's Anti-Malware List" }
    };
    function renderAdList(id, host) {
      const info = ADLIST_INFO[id];
      if (!info) return;
      appendSimple(info.cls, info.name + " 已将 " + host + " 判定为高风险站点", info.order);
    }
    function rerender() {
      if (!lastIntel && !lastSimple.length) return;
      if (!stackApi.clear()) return;
      if (lastIntel && lastIntel.length) render(lastIntel);
      for (let i = 0; i < lastSimple.length; i++) {
        const s2 = lastSimple[i];
        appendSimple(s2.cls, s2.text, s2.rank);
      }
    }
    return {
      rerender,
      queryAndShow,
      render,
      appendSimple,
      renderOpenPhish,
      renderPhishDestroy,
      renderHaGeZi,
      renderAdList,
      ADLIST_INFO
    };
  }

  // src/app/content/cloud-update/notice.js
  function createCloudUpdateNotice(env) {
    const doc = env.doc;
    const stackApi = env.stack;
    const t = env.t;
    const onReanalyze = env.onReanalyze;
    const every = env.every;
    const stop = env.stop;
    const after = env.after;
    const AUTO_SECONDS = 30;
    const MAX_DEFER_ROUNDS = 1;
    function userBusyReason() {
      try {
        if (doc.fullscreenElement || doc.webkitFullscreenElement || doc.mozFullScreenElement || doc.msFullscreenElement) return "fullscreen";
        const el = doc.activeElement;
        if (el && el.nodeType === 1) {
          const tag = String(el.tagName || "").toUpperCase();
          if (tag === "TEXTAREA" || tag === "SELECT") return "editing";
          if (tag === "INPUT") {
            const type = String(el.type || "").toLowerCase();
            const notEditing = ["button", "submit", "reset", "checkbox", "radio", "file", "range", "color", "image", "hidden"];
            if (notEditing.indexOf(type) === -1) return "editing";
          }
          if (el.isContentEditable) return "editing";
        }
      } catch (e) {
      }
      return "";
    }
    function show(info) {
      const nb = info && typeof info.black === "number" ? info.black : 0;
      const nw = info && typeof info.white === "number" ? info.white : 0;
      const ng = info && typeof info.gray === "number" ? info.gray : null;
      const grayZh = ng !== null ? "、灰名单 " + ng + " 条" : "";
      const grayEn = ng !== null ? ", " + ng + " gray-list entries" : "";
      const ncl = info && typeof info.cluster === "number" ? info.cluster : null;
      const clusterZh = ncl !== null ? "，聚类快照 " + ncl + " 簇" : "";
      const clusterEn = ncl !== null ? ", cluster snapshot: " + ncl + " clusters" : "";
      const subText = t(
        "本次同步：云端黑名单 " + nb + " 条" + grayZh + "、白名单 " + nw + " 条" + clusterZh + "。重判会按新名单与快照重新给本页打分，可能解除或新增拦截。",
        "This sync: " + nb + " cloud blocklist entries" + grayEn + " and " + nw + " allowlist entries" + clusterEn + ". Re-checking re-scores this page against the new lists and snapshot and may add or lift blocks."
      );
      const exist = doc.getElementById("sfCloudUpdated");
      if (exist) {
        const s = exist.querySelector(".sf-ib-sub");
        if (s) s.textContent = subText;
        return;
      }
      const stack = stackApi.ensure();
      if (!stack) return;
      const banner = doc.createElement("div");
      banner.className = "sf-intel-banner sf-cloud-updated";
      banner.id = "sfCloudUpdated";
      const text = doc.createElement("div");
      text.className = "sf-ib-text";
      text.textContent = t(
        "云端名单与聚类快照已更新，建议重新评估当前页面；请尽快保存当前页面的所有工作",
        "Cloud lists and cluster snapshot were updated — re-checking this page is recommended; save any work on this page first"
      );
      banner.appendChild(text);
      let cdTimer = null;
      const closeBanner = function() {
        if (cdTimer) {
          stop(cdTimer);
          cdTimer = null;
        }
        banner.classList.add("sf-closing");
        after(function() {
          try {
            banner.remove();
          } catch (e) {
          }
          stackApi.dropIfEmpty(stack);
        }, 280);
      };
      const doReanalyze = function() {
        closeBanner();
        try {
          onReanalyze();
        } catch (e) {
        }
      };
      const okBtn = doc.createElement("button");
      okBtn.type = "button";
      okBtn.className = "sf-ib-primary";
      okBtn.textContent = t("确认 " + AUTO_SECONDS + "s", "Confirm " + AUTO_SECONDS + "s");
      okBtn.title = t(
        "作废本页已缓存的旧名单，按刚同步的新名单整页重新判定（30 秒后自动确认）",
        "Discard this page's cached copy of the old lists and re-check the whole page against the new ones (auto-confirms in 30 s)"
      );
      okBtn.addEventListener("click", function() {
        doReanalyze();
      });
      const deferTip = doc.createElement("div");
      deferTip.className = "sf-ib-tip";
      deferTip.style.display = "none";
      let cdLeft = AUTO_SECONDS;
      let deferUsed = 0;
      const paintCountdown = function() {
        okBtn.textContent = t("确认 " + cdLeft + "s", "Confirm " + cdLeft + "s");
        okBtn.title = t(
          "作废本页已缓存的旧名单，按刚同步的新名单整页重新判定（" + (deferUsed ? "已顺延一轮，" : "") + cdLeft + " 秒后自动确认）",
          "Discard this page's cached copy of the old lists and re-check the whole page against the new ones (" + (deferUsed ? "deferred once, " : "") + "auto-confirms in " + cdLeft + " s)"
        );
      };
      paintCountdown();
      cdTimer = every(function() {
        if (!banner.isConnected) {
          stop(cdTimer);
          cdTimer = null;
          return;
        }
        try {
          if (doc.hidden) return;
        } catch (e) {
        }
        cdLeft--;
        if (cdLeft > 0) {
          paintCountdown();
          return;
        }
        const busy = userBusyReason();
        if (busy && deferUsed < MAX_DEFER_ROUNDS) {
          deferUsed++;
          cdLeft = AUTO_SECONDS;
          deferTip.textContent = t(
            (busy === "fullscreen" ? "检测到页面处于全屏，已顺延 30 秒；" : "检测到正在输入内容，已顺延 30 秒；") + "再过 " + AUTO_SECONDS + " 秒将自动确认并重判本页。",
            (busy === "fullscreen" ? "The page is in fullscreen, so this was deferred by 30 s; " : "You are typing, so this was deferred by 30 s; ") + "this page will be re-checked automatically in " + AUTO_SECONDS + " s."
          );
          deferTip.style.display = "";
          paintCountdown();
          return;
        }
        stop(cdTimer);
        cdTimer = null;
        doReanalyze();
      }, 1e3);
      banner.appendChild(okBtn);
      const noBtn = doc.createElement("button");
      noBtn.type = "button";
      noBtn.className = "sf-ib-detail-btn";
      noBtn.textContent = t("忽略", "Dismiss");
      noBtn.title = t(
        "不重新评估，仅收起这条提示；名单已生效，刷新或下次访问时自动按新名单判定",
        "Do not re-check; just hide this notice. The lists are already active, so a refresh or the next visit will use them."
      );
      noBtn.addEventListener("click", function() {
        closeBanner();
      });
      banner.appendChild(noBtn);
      const sub = doc.createElement("div");
      sub.className = "sf-ib-sub";
      sub.textContent = subText;
      banner.appendChild(sub);
      banner.appendChild(deferTip);
      stackApi.insertSorted(stack, banner, stackApi.ORDER.cloudUpdated);
      stackApi.position(stack);
    }
    return { show, AUTO_SECONDS, MAX_DEFER_ROUNDS };
  }

  // src/app/content/dl-entry/identify.js
  function createIdentify(env) {
    const loc = env.loc;
    const classifyLink = env.classifyLink || function() {
      return "";
    };
    const isFullLockdown = env.isFullLockdown || function() {
      return false;
    };
    const DOWNLOAD_TEXT = [
      "下载",
      "立即下载",
      "高速下载",
      "普通下载",
      "安全下载",
      "官方下载",
      "客户端",
      "windows",
      "win",
      "macos",
      "mac",
      "linux",
      "ubuntu",
      "安卓",
      "android",
      "ios",
      "iphone",
      "安装包",
      "安装程序",
      "pc版",
      "电脑版",
      "桌面版",
      "企业版",
      "个人版",
      "点击下载"
    ];
    const DOWNLOAD_ATTRS = ["data-url", "data-href", "data-download", "data-link", "data-src", "data-file", "download"];
    function isDownloadUrl(url) {
      if (!url || typeof url !== "string") return false;
      const u = url.toLowerCase();
      if (u.startsWith("blob:")) return true;
      if (u.startsWith("data:") && /base64/.test(u) && u.length > 500) return true;
      const t = classifyLink(url);
      return t === "exec" || t === "cloud" || t === "download" || t === "archive";
    }
    function elementText(el) {
      let s = "";
      try {
        s += (el.innerText || el.textContent || "") + " ";
        s += (el.getAttribute("title") || "") + " ";
        s += (el.getAttribute("aria-label") || "") + " ";
        s += (el.getAttribute("alt") || "") + " ";
        s += el.getAttribute("placeholder") || "";
      } catch (e) {
      }
      return s.toLowerCase();
    }
    function hasDownloadText(el) {
      const text = elementText(el);
      for (let i = 0; i < DOWNLOAD_TEXT.length; i++) {
        if (text.indexOf(DOWNLOAD_TEXT[i]) !== -1) return true;
      }
      return false;
    }
    const SF_UI_CLASSES = [
      "sf-overlay",
      "sf-banner",
      "sf-hint",
      "sf-toast",
      "sf-fallback",
      "sf-analyzing",
      "sf-intel-stack",
      "sf-intel-banner",
      "sf-ib-text",
      "sf-ib-sub",
      "sf-ib-tip",
      "sf-ib-close",
      "sf-ib-primary",
      "sf-ib-detail-btn",
      "sf-ib-detail",
      "sf-ib-detail-row",
      "sf-cloud-updated"
    ];
    function isSfUiElement(el) {
      let cur = el, guard = 0;
      while (cur && cur.nodeType === 1 && guard++ < 64) {
        try {
          if (cur.getAttribute && cur.getAttribute("data-sf-ui") === "1") return true;
        } catch (e) {
        }
        let cls = "";
        try {
          const cn = cur.className;
          cls = cn && cn.baseVal !== void 0 ? String(cn.baseVal) : String(cn || "");
        } catch (e) {
          cls = "";
        }
        cls = cls.toLowerCase();
        if (cls) {
          const parts = cls.split(/\s+/);
          for (let i = 0; i < SF_UI_CLASSES.length; i++) {
            if (parts.indexOf(SF_UI_CLASSES[i]) !== -1) return true;
          }
        }
        cur = cur.parentElement;
      }
      return false;
    }
    function isDownloadEntry(el) {
      if (!el || el.nodeType !== 1) return false;
      if (isSfUiElement(el)) return false;
      if (isFullLockdown()) {
        const tag2 = el.tagName;
        const href = el.getAttribute && el.getAttribute("href") || "";
        const role2 = el.getAttribute && el.getAttribute("role");
        const cls2 = String(el.className || "").toLowerCase();
        const hasOnclick2 = el.hasAttribute && (el.hasAttribute("onclick") || typeof el.onclick === "function");
        if (tag2 === "BUTTON") return true;
        if (tag2 === "A") {
          if (/^(javascript:|#)/i.test(href)) return true;
          return hasDownloadText(el);
        }
        if (role2 === "button" || role2 === "link") return true;
        if (hasOnclick2) return true;
        if (/btn|button|cta|card-link|card|nav-link|nav-btn|download|down|client|item|primary|secondary/i.test(cls2)) return true;
        return false;
      }
      if (el.tagName === "A" && el.hasAttribute("href")) {
        const href = el.getAttribute("href") || "";
        if (!/^(javascript:|#|mailto:|tel:)/i.test(href)) return isDownloadUrl(href) || hasDownloadText(el);
      }
      const text = elementText(el);
      if (!DOWNLOAD_TEXT.some((k) => text.indexOf(k) !== -1)) return false;
      const tag = el.tagName;
      const role = el.getAttribute("role");
      const cls = String(el.className || "").toLowerCase();
      const id = String(el.id || "").toLowerCase();
      const hasOnclick = el.hasAttribute("onclick") || typeof el.onclick === "function";
      const dataUrl = DOWNLOAD_ATTRS.map((a) => el.getAttribute(a)).filter(Boolean).join(" ");
      const isClickableTag = tag === "BUTTON" || tag === "A" || tag === "INPUT" || role === "button" || role === "link" || el.hasAttribute("tabindex") || /btn|button|download|down|client|card|item/i.test(cls + " " + id) || hasOnclick || dataUrl;
      if (!isClickableTag) return false;
      return isDownloadUrl(dataUrl) || true;
    }
    function findDownloadAncestor(el) {
      let cur = el && el.parentElement;
      for (let i = 0; cur && i < 6; i++) {
        if (isDownloadEntry(cur)) return cur;
        cur = cur.parentElement;
      }
      return null;
    }
    function getEntryDownloadUrl(el) {
      if (!el || !el.getAttribute) return "";
      function resolve(raw) {
        if (!raw) return "";
        raw = String(raw).trim();
        if (!raw || /^(javascript:|#|mailto:|tel:)/i.test(raw)) return "";
        let abs = null;
        try {
          abs = new URL(raw, loc.href).href;
        } catch (e) {
          abs = null;
        }
        if (abs && /^https?:|^data:|^blob:/i.test(abs)) return abs;
        return "";
      }
      const attrs = ["href", "src", "data-href", "data-url", "data-download", "data-link", "data-src", "data-sf-original-href"];
      for (let i = 0; i < attrs.length; i++) {
        const v = resolve(el.getAttribute(attrs[i]));
        if (v) return v;
      }
      try {
        if (el.dataset && el.dataset.sfOriginalHref) {
          const v = resolve(el.dataset.sfOriginalHref);
          if (v) return v;
        }
      } catch (e) {
      }
      try {
        if (el.querySelector) {
          const a = el.querySelector("a[href], a[data-sf-original-href]");
          if (a) {
            const v = resolve(a.getAttribute("href")) || resolve(a.dataset && a.dataset.sfOriginalHref) || resolve(a.getAttribute("data-sf-original-href"));
            if (v) return v;
          }
        }
      } catch (e) {
      }
      return "";
    }
    return {
      DOWNLOAD_TEXT,
      DOWNLOAD_ATTRS,
      SF_UI_CLASSES,
      isDownloadUrl,
      elementText,
      isSfUiElement,
      isDownloadEntry,
      findDownloadAncestor,
      getEntryDownloadUrl
    };
  }

  // src/app/content/dl-entry/guard.js
  function createDlEntryGuard(env) {
    const doc = env.doc;
    const loc = env.loc;
    const isUnblocked = env.isUnblocked || function() {
      return false;
    };
    const isDangerActive = env.isDangerActive || function() {
      return false;
    };
    const isNextAllowed = env.isNextAllowed || function() {
      return false;
    };
    const showDownloadBlocked = env.showDownloadBlocked || function() {
    };
    const id = createIdentify({
      loc,
      classifyLink: env.classifyLink,
      isFullLockdown: env.isFullLockdown
    });
    const isDownloadUrl = id.isDownloadUrl;
    const isSfUiElement = id.isSfUiElement;
    const isDownloadEntry = id.isDownloadEntry;
    const findDownloadAncestor = id.findDownloadAncestor;
    const blockedEls = [];
    let count = 0;
    function isHugeContainer(el) {
      try {
        if (!el || !el.getElementsByTagName) return false;
        return el.getElementsByTagName("*").length > 40;
      } catch (e) {
        return false;
      }
    }
    function neutralize(el) {
      if (!el || isUnblocked()) return;
      if (el.dataset && el.dataset.sfBlocked) {
        try {
          if (el.tagName === "A" && el.hasAttribute && el.hasAttribute("href")) el.removeAttribute("href");
        } catch (e) {
        }
        return;
      }
      if (isSfUiElement(el)) return;
      if (el.tagName === "A") {
        const href = el.getAttribute("href");
        if (!href || /^(mailto:|tel:)/i.test(href)) return;
        if (/^(javascript:|#)/i.test(href)) {
          if (!isDownloadEntry(el)) return;
        } else if (!isDownloadUrl(href) && !isDownloadEntry(el)) {
          return;
        }
      } else {
        if (!isDownloadEntry(el) && !findDownloadAncestor(el)) return;
        if (isHugeContainer(el)) return;
      }
      el.dataset.sfBlocked = "1";
      blockedEls.push(el);
      try {
        if (el.tagName === "BUTTON") {
          el._sfWasDisabled = true;
          el.disabled = true;
        }
      } catch (e) {
      }
      try {
        if (typeof el.onclick === "function") {
          el._sfOnclick = el.onclick;
          el.onclick = null;
        }
        if (el.getAttribute && el.removeAttribute) {
          const oc = el.getAttribute("onclick");
          if (oc) {
            el._sfOnclickAttr = oc;
            el.removeAttribute("onclick");
          }
        }
      } catch (e) {
      }
      try {
        if (el.click && typeof el.click === "function" && !el._sfClick) {
          const _wrapClick = el.click;
          el._sfClick = _wrapClick;
          el.click = function() {
            if (isUnblocked() || isNextAllowed()) {
              try {
                return _wrapClick.call(this);
              } catch (e) {
                return false;
              }
            }
            return false;
          };
        }
      } catch (e) {
      }
      el.addEventListener("click", blockHandler, true);
      el.addEventListener("contextmenu", blockHandler, true);
      el.style.opacity = "0.5";
      el.style.filter = "grayscale(0.85)";
      if (el.tagName === "A") {
        el.dataset.sfOriginalHref = el.getAttribute("href");
        el.removeAttribute("href");
      }
      count++;
    }
    function restoreEntryHandlers(el) {
      if (!el) return;
      try {
        if (el.dataset && el.dataset.sfOriginalHref) {
          try {
            el.setAttribute("href", el.dataset.sfOriginalHref);
          } catch (e) {
          }
        }
        if (el._sfWasDisabled) {
          try {
            el.disabled = false;
          } catch (e) {
          }
        }
        if (typeof el._sfOnclick === "function" && !el.onclick) {
          try {
            el.onclick = el._sfOnclick;
          } catch (e) {
          }
        }
        if (el._sfOnclickAttr && el.getAttribute && !el.getAttribute("onclick")) {
          try {
            el.setAttribute("onclick", el._sfOnclickAttr);
          } catch (e) {
          }
        }
        if (typeof el._sfClick === "function") {
          try {
            el.click = el._sfClick;
          } catch (e) {
          }
        }
      } catch (e) {
      }
    }
    function restoreBlockedEntries() {
      for (let i = blockedEls.length - 1; i >= 0; i--) {
        const el = blockedEls[i];
        try {
          if (!el || !el.dataset) continue;
          el.style.pointerEvents = "";
          el.style.opacity = "";
          el.style.filter = "";
          restoreEntryHandlers(el);
          if (el.dataset.sfOriginalHref) {
            try {
              el.setAttribute("href", el.dataset.sfOriginalHref);
            } catch (e) {
            }
            delete el.dataset.sfOriginalHref;
          }
          delete el.dataset.sfBlocked;
        } catch (e) {
          try {
            el.style.pointerEvents = "";
            el.style.opacity = "";
            el.style.filter = "";
          } catch (e2) {
          }
        }
      }
      blockedEls.length = 0;
      count = 0;
    }
    function blockHandler(e) {
      if (isUnblocked() || !isDangerActive() || isNextAllowed()) return;
      const t = e.target;
      if (isSfUiElement(t)) return;
      const entry = e.target && (isDownloadEntry(e.target) || findDownloadAncestor(e.target)) || e.target;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      showDownloadBlocked(loc.hostname, { target: entry });
      return false;
    }
    return {
      // 识别（转发出去，调用点不必再单独持有一份）
      isDownloadUrl,
      elementText: id.elementText,
      isSfUiElement,
      isDownloadEntry,
      findDownloadAncestor,
      getEntryDownloadUrl: id.getEntryDownloadUrl,
      SF_UI_CLASSES: id.SF_UI_CLASSES,
      DOWNLOAD_TEXT: id.DOWNLOAD_TEXT,
      DOWNLOAD_ATTRS: id.DOWNLOAD_ATTRS,
      // 灰化与恢复
      neutralize,
      restoreEntryHandlers,
      restoreBlockedEntries,
      blockHandler,
      // 账本只读出口：探测/嗅探要遍历「已经灰掉哪些入口」，横幅要显示计数
      els: function() {
        return blockedEls;
      },
      count: function() {
        return count;
      }
    };
  }

  // src/app/content/cloud-lists/store.js
  var READ_DEFAULTS = {
    sfCloudWhite: [],
    sfCloudBlack: [],
    sfCloudCorrect: [],
    sfCloudException: [],
    sfCloudListMeta: null,
    sfCloudGray: null,
    // 2026-12-31：云端聚类快照（模板 / 套件签名，仅用于 warn 级提示）
    sfCloudCluster: null
  };
  function createCloudListStore(env) {
    const storageLocal = env.storageLocal || null;
    const register = env.register || {};
    const runtime2 = env.runtime || null;
    let promise = null;
    let rev = 0;
    let loaded = false;
    function apply(o) {
      const w = o && Array.isArray(o.sfCloudWhite) ? o.sfCloudWhite : [];
      const b = o && Array.isArray(o.sfCloudBlack) ? o.sfCloudBlack : [];
      if (typeof register.official === "function") register.official(w, { replace: true });
      if (typeof register.bad === "function") register.bad(b, { replace: true });
      if (typeof register.exception === "function") {
        register.exception(o && Array.isArray(o.sfCloudException) ? o.sfCloudException : [], { replace: true });
      }
      if (typeof register.correct === "function") {
        register.correct(o && Array.isArray(o.sfCloudCorrect) ? o.sfCloudCorrect : []);
      }
      const m = o && o.sfCloudListMeta;
      const g = o && o.sfCloudGray;
      const c = o && o.sfCloudCluster;
      rev = Math.max(
        m && m.black && m.black.updated || 0,
        g && typeof g.updated === "number" ? g.updated : 0,
        c && typeof c.updated === "number" ? c.updated : 0
      );
    }
    function ensure() {
      if (promise) return promise;
      promise = new Promise((resolve) => {
        const done = function() {
          loaded = true;
          resolve();
        };
        try {
          storageLocal.get(READ_DEFAULTS, function(o) {
            try {
              if (runtime2) void runtime2.lastError;
            } catch (e) {
            }
            try {
              apply(o);
            } catch (e) {
            }
            done();
          });
        } catch (e) {
          done();
        }
      });
      return promise;
    }
    function invalidate() {
      promise = null;
    }
    return {
      ensure,
      invalidate,
      rev: function() {
        return rev;
      },
      loaded: function() {
        return loaded;
      }
    };
  }

  // src/app/content/cloud-lists/watch.js
  function createCloudRevWatch(env) {
    const store = env.store;
    const storageLocal = env.storageLocal || null;
    const runtime2 = env.runtime || null;
    const banner = env.banner;
    const doc = env.doc;
    const win = env.win;
    const now = env.now || function() {
      return Date.now();
    };
    const minIntervalMs = env.minIntervalMs || 3e3;
    let pending = null;
    let checkedAt = 0;
    let hooked = false;
    function apply(info) {
      try {
        store.invalidate();
        store.ensure();
      } catch (e) {
      }
      try {
        banner(info || {});
      } catch (e) {
      }
    }
    function check() {
      if (!store.loaded()) return;
      const t = now();
      if (t - checkedAt < minIntervalMs) return;
      checkedAt = t;
      try {
        storageLocal.get({ sfCloudListMeta: null, sfCloudBlack: [], sfCloudWhite: [], sfCloudGray: null, sfCloudCluster: null }, function(o) {
          try {
            if (runtime2) void runtime2.lastError;
          } catch (e) {
          }
          const m = o && o.sfCloudListMeta;
          const gs = o && o.sfCloudGray;
          const cs = o && o.sfCloudCluster;
          const r = Math.max(
            m && m.black && m.black.updated || 0,
            gs && typeof gs.updated === "number" ? gs.updated : 0,
            cs && typeof cs.updated === "number" ? cs.updated : 0
          );
          if (!r || r <= store.rev()) return;
          apply({
            black: o && Array.isArray(o.sfCloudBlack) ? o.sfCloudBlack.length : 0,
            white: o && Array.isArray(o.sfCloudWhite) ? o.sfCloudWhite.length : 0,
            gray: gs && Array.isArray(gs.domains) ? gs.domains.length : 0,
            grayVersion: gs && gs.version ? String(gs.version) : "",
            cluster: cs && Array.isArray(cs.clusters) ? cs.clusters.length : 0,
            clusterVersion: cs && cs.version ? String(cs.version) : "",
            updated: r
          });
        });
      } catch (e) {
      }
    }
    function receive(msg) {
      let visible = true;
      try {
        visible = doc.visibilityState === "visible";
      } catch (e) {
        visible = true;
      }
      if (!visible) {
        pending = { black: msg.black, white: msg.white, gray: msg.gray, grayVersion: msg.grayVersion || "", cluster: msg.cluster, clusterVersion: msg.clusterVersion || "", updated: msg.updated || 0 };
      } else {
        apply(msg);
      }
    }
    function install() {
      if (hooked) return;
      hooked = true;
      const wake = function() {
        try {
          if (doc.visibilityState !== "visible") return;
        } catch (e) {
          return;
        }
        if (pending) {
          const info = pending;
          pending = null;
          apply(info);
          return;
        }
        check();
      };
      try {
        doc.addEventListener("visibilitychange", wake, true);
      } catch (e) {
      }
      try {
        win.addEventListener("focus", wake, true);
      } catch (e) {
      }
      try {
        win.addEventListener("pageshow", wake, true);
      } catch (e) {
      }
    }
    return {
      apply,
      check,
      receive,
      install,
      // 测试用：看清「有没有攒下待处理」
      _pending: function() {
        return pending;
      }
    };
  }

  // src/app/content/route-watch/index.js
  function stripHash(u) {
    const s = String(u);
    const i = s.indexOf("#");
    return i === -1 ? s : s.slice(0, i);
  }
  function createRouteWatch(env) {
    const loc = env.loc;
    const win = env.win;
    const doc = env.doc;
    const MutationObserverImpl = env.MutationObserver;
    const after = env.setTimeout;
    const stopTimer = env.clearTimeout;
    const every = env.setInterval;
    const quietMs = env.quietMs || 220;
    const hardMs = env.hardMs || 900;
    const pollMs = env.pollMs || 700;
    let lastUrl = loc && loc.href ? loc.href : "";
    let cancelSettle = null;
    let hooked = false;
    function schedule() {
      if (cancelSettle) {
        try {
          cancelSettle();
        } catch (e) {
        }
        cancelSettle = null;
      }
      let done = false, quiet = null, hard = null, mo = null;
      const fire = function() {
        if (done) return;
        done = true;
        cancelSettle = null;
        if (quiet) stopTimer(quiet);
        if (hard) stopTimer(hard);
        try {
          if (mo) mo.disconnect();
        } catch (e) {
        }
        env.onSettled();
      };
      const bump = function() {
        if (done) return;
        if (quiet) stopTimer(quiet);
        quiet = after(fire, quietMs);
      };
      hard = after(fire, hardMs);
      bump();
      try {
        mo = new MutationObserverImpl(bump);
        mo.observe(doc.documentElement || doc, { childList: true, subtree: true });
      } catch (e) {
      }
      cancelSettle = function() {
        done = true;
        if (quiet) stopTimer(quiet);
        if (hard) stopTimer(hard);
        try {
          if (mo) mo.disconnect();
        } catch (e) {
        }
      };
    }
    function check() {
      try {
        const now = loc && loc.href ? loc.href : "";
        if (!now || now === lastUrl) return false;
        const prev = lastUrl;
        lastUrl = now;
        if (stripHash(prev) === stripHash(now)) return false;
        try {
          env.snapshotFrames();
        } catch (e) {
        }
        schedule();
        return true;
      } catch (e) {
        return false;
      }
    }
    function install() {
      if (hooked) return;
      hooked = true;
      try {
        win.addEventListener("popstate", check, true);
      } catch (e) {
      }
      try {
        win.addEventListener("hashchange", check, true);
      } catch (e) {
      }
      try {
        every(function() {
          if (doc.hidden) return;
          check();
        }, pollMs);
      } catch (e) {
      }
    }
    return {
      check,
      install,
      cancel: function() {
        if (cancelSettle) {
          try {
            cancelSettle();
          } catch (e) {
          }
          cancelSettle = null;
        }
      },
      lastUrl: function() {
        return lastUrl;
      },
      _pending: function() {
        return !!cancelSettle;
      }
    };
  }

  // src/app/content/lang-switch/index.js
  function createLangSwitchWatch(env) {
    const win = env.win;
    const loc = env.loc;
    const after = env.setTimeout;
    const stopTimer = env.clearTimeout;
    const delayMs = env.delayMs || 150;
    let timer = null;
    function install() {
      if (typeof win.__sfOnLangChange !== "function") return false;
      try {
        win.__sfOnLangChange(function(next, isInitial) {
          if (isInitial && !env.isAnalyzed()) return;
          if (timer) stopTimer(timer);
          timer = after(function() {
            timer = null;
            try {
              const proto = (loc.protocol || "").toLowerCase();
              if (proto !== "http:" && proto !== "https:") return;
              if (!env.didRun() && !env.isAnalyzed()) return;
              env.rebuild();
            } catch (e) {
            }
          }, delayMs);
        });
        return true;
      } catch (e) {
        return false;
      }
    }
    return {
      install,
      // 测试用：有没有攒着一个待触发的重建
      _pending: function() {
        return !!timer;
      }
    };
  }

  // src/app/content/hard-guards/index.js
  function createHardGuards(env) {
    const win = env.win;
    const doc = env.doc;
    const byId = env.byId;
    const hostname = env.hostname;
    let installed = false;
    function dangerNavBlocked(url) {
      if (env.isUnblocked() || env.isNextAllowed()) return false;
      if (!env.isNavBlock() && !(url && env.isDownloadUrl(url))) return false;
      if (!byId("sf-overlay")) env.showDownloadBlocked(hostname(), { url: url || "" });
      return true;
    }
    function installLocationGuard() {
      if (win.location && win.location._sfGuarded) return;
      win.location._sfGuarded = true;
      try {
        const hrefDesc = Object.getOwnPropertyDescriptor(win.location, "href");
        if (hrefDesc && hrefDesc.set) {
          const origSet = hrefDesc.set;
          Object.defineProperty(win.location, "href", {
            configurable: true,
            get: function() {
              return hrefDesc.get.call(win.location);
            },
            set: function(url) {
              if (!dangerNavBlocked(url)) return origSet.call(win.location, url);
            }
          });
        }
      } catch (e) {
      }
      try {
        const origReplace = win.location.replace;
        win.location.replace = function(url) {
          if (!dangerNavBlocked(url)) return origReplace.apply(win.location, arguments);
        };
      } catch (e) {
      }
      try {
        const origAssign = win.location.assign;
        win.location.assign = function(url) {
          if (!dangerNavBlocked(url)) return origAssign.apply(win.location, arguments);
        };
      } catch (e) {
      }
    }
    function globalClickGuard(e) {
      if (env.isUnblocked() || env.isNextAllowed()) return;
      if (!env.isDangerActive() && !env.isAnalyzing()) return;
      const target = e.target;
      if (!target || target.nodeType !== 1) return;
      if (env.isSfUiElement(target)) return;
      let entry = env.isDownloadEntry(target) ? target : env.findDownloadAncestor(target);
      if (!entry) {
        let p = target;
        const root = doc.documentElement;
        while (p && p !== root) {
          if (p.dataset && p.dataset.sfBlocked) {
            entry = p;
            break;
          }
          p = p.parentElement;
        }
      }
      if (!entry) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (env.isDangerActive()) {
        env.showDownloadBlocked(hostname(), { target: entry, url: env.getEntryDownloadUrl(entry) });
      } else {
        env.showAnalyzingHint();
      }
      return false;
    }
    function install() {
      if (installed) return;
      installed = true;
      try {
        const _open = win.open;
        win.open = function(url) {
          if (!dangerNavBlocked(url)) return _open.apply(win, arguments);
          return null;
        };
      } catch (e) {
      }
      try {
        const proto = win.HTMLAnchorElement && win.HTMLAnchorElement.prototype;
        if (proto && proto.click && !proto._sfClick) {
          const _click = proto.click;
          proto._sfClick = _click;
          proto.click = function() {
            const a = this;
            if (env.isUnblocked() || env.isNextAllowed()) return _click.call(a);
            const href = a.getAttribute("href") || a.href || "";
            const navHref = href && !/^(javascript:|#|mailto:|tel:|about:)/i.test(href) ? href : null;
            if (navHref && (env.isNavBlock() || env.isDownloadUrl(navHref) || a.dataset && a.dataset.sfBlocked || env.isDownloadEntry(a))) {
              if (env.isDangerActive()) {
                if (!byId("sf-overlay")) env.showDownloadBlocked(hostname(), { url: navHref });
                return;
              }
              if (env.isAnalyzing()) {
                env.showAnalyzingHint();
                return;
              }
            }
            return _click.call(a);
          };
        }
      } catch (e) {
      }
      installLocationGuard();
      if (!doc._sfClickGuard) {
        doc._sfClickGuard = true;
        doc.addEventListener("click", globalClickGuard, true);
        doc.addEventListener("mousedown", globalClickGuard, true);
        doc.addEventListener("pointerdown", globalClickGuard, true);
      }
    }
    return {
      install,
      dangerNavBlocked,
      installLocationGuard,
      globalClickGuard,
      installed: function() {
        return installed;
      }
    };
  }

  // src/app/content/notices/toast.js
  function createToast(env) {
    const doc = env.doc;
    const after = env.setTimeout;
    const stop = env.clearTimeout;
    const now = env.now;
    const translate = env.translate || null;
    const debounceMs = env.debounceMs || 1500;
    const holdMs = env.holdMs || 2600;
    let el = null;
    let timer = null;
    let lastAt = 0;
    function host() {
      return doc.documentElement || doc.body || null;
    }
    function show(msg, force) {
      const t = now();
      if (!force && t - lastAt < debounceMs) return false;
      lastAt = t;
      const h = host();
      if (!h) return false;
      if (!el) {
        el = doc.createElement("div");
        el.className = "sf-toast";
      }
      if (el.parentNode !== h || h.lastElementChild !== el) h.appendChild(el);
      el.textContent = translate ? translate(msg) : msg;
      el.style.setProperty("color", "#ffd9d9", "important");
      el.style.display = "block";
      if (timer) stop(timer);
      timer = after(function() {
        if (el) el.style.display = "none";
      }, holdMs);
      return true;
    }
    function hide() {
      if (timer) {
        stop(timer);
        timer = null;
      }
      if (el) {
        try {
          el.style.display = "none";
        } catch (e) {
        }
      }
    }
    return { show, hide };
  }

  // src/app/content/notices/allow-note.js
  var NOTE_MS = 1e4;
  function createAllowNote(env) {
    const doc = env.doc;
    const t = env.t;
    const native = env.native || {};
    const after = env.setTimeout;
    const stop = env.clearTimeout;
    const every = env.setInterval;
    const stopEvery = env.clearInterval;
    const now = env.now;
    const fontMode = env.fontMode;
    const holdMs = env.holdMs || NOTE_MS;
    const dedupeMs = env.dedupeMs || 3e3;
    let el = null;
    let timer = null;
    let tick = null;
    let lastKey = "";
    let lastAt = 0;
    let lastInfo = null;
    let shownAt = 0;
    let holdAtShow = 0;
    function remove() {
      if (timer) {
        stop(timer);
        timer = null;
      }
      if (tick) {
        stopEvery(tick);
        tick = null;
      }
      const node = el;
      el = null;
      lastInfo = null;
      if (!node) return;
      try {
        native.rm ? native.rm(node) : node.remove();
      } catch (e) {
        try {
          node.remove();
        } catch (e2) {
        }
      }
    }
    function paint(info, ms) {
      const host = String(info.host || "").slice(0, 80);
      const fname = String(info.filename || "").slice(0, 120);
      try {
        const node = doc.createElement("div");
        node.id = "sf-allow-note";
        node.className = "sf-allow-note" + (fontMode() === "smiley" ? " sf-font-smiley" : "");
        const title = doc.createElement("div");
        title.className = "sf-an-t";
        title.textContent = t("已按你的点击放行下载", "Download allowed based on your click");
        const body = doc.createElement("div");
        body.className = "sf-an-d";
        const anFile = fname || t("一个文件", "a file");
        body.textContent = t(
          (host ? host + " 的" : "") + "「" + anFile + "」已开始下载，扩展没有拦截。若不是你要的文件，请到浏览器的下载列表里取消。",
          (host ? "“" + anFile + "” from " + host : "“" + anFile + "”") + " has started downloading; the extension did not block it. If this is not the file you wanted, cancel it in the browser downloads list."
        );
        const row = doc.createElement("div");
        row.className = "sf-an-row";
        const ok = doc.createElement("button");
        ok.type = "button";
        ok.className = "sf-an-ok";
        ok.textContent = t("知道了", "Got it");
        ok.addEventListener("click", function(e) {
          try {
            e.preventDefault();
            e.stopPropagation();
          } catch (e2) {
          }
          remove();
        }, true);
        const cd = doc.createElement("span");
        cd.className = "sf-an-cd";
        let left = Math.max(1, Math.round(ms / 1e3));
        cd.textContent = t(left + " 秒后自动关闭", "Closes in " + left + " s");
        const put = native.appendChild;
        if (put) {
          put.call(row, ok);
          put.call(row, cd);
          put.call(node, title);
          put.call(node, body);
          put.call(node, row);
        } else {
          row.appendChild(ok);
          row.appendChild(cd);
          node.appendChild(title);
          node.appendChild(body);
          node.appendChild(row);
        }
        (doc.body || doc.documentElement).appendChild(node);
        el = node;
        lastInfo = { host, filename: fname };
        shownAt = now();
        holdAtShow = ms;
        timer = after(remove, ms);
        tick = every(function() {
          left--;
          if (left <= 0) {
            remove();
            return;
          }
          cd.textContent = t(left + " 秒后自动关闭", "Closes in " + left + " s");
        }, 1e3);
        return true;
      } catch (e) {
        return false;
      }
    }
    function show(info) {
      info = info || {};
      const host = String(info.host || "").slice(0, 80);
      const fname = String(info.filename || "").slice(0, 120);
      const key = host + "|" + fname;
      const at = now();
      if (key === lastKey && at - lastAt < dedupeMs) return false;
      lastKey = key;
      lastAt = at;
      remove();
      return paint({ host, filename: fname }, holdMs);
    }
    function rerender() {
      if (!el || !lastInfo) return false;
      const left = holdAtShow - (now() - shownAt);
      if (left <= 0) {
        remove();
        return false;
      }
      const info = lastInfo;
      remove();
      return paint(info, left);
    }
    return { show, remove, rerender };
  }

  // src/app/content/notices/exe-confirm.js
  var BAR_MS = 3e4;
  function createExeConfirm(env) {
    const doc = env.doc;
    const t = env.t;
    const native = env.native || {};
    const after = env.setTimeout;
    const stop = env.clearTimeout;
    const fontMode = env.fontMode;
    const send = env.send;
    const toast = env.toast;
    const origin = env.origin;
    const allowNextAction = env.allowNextAction;
    let el = null;
    let timer = null;
    let lastInfo = null;
    let shownAt = 0;
    let holdAtShow = 0;
    let noticeOn = true;
    const noticeOnPort = env.noticeOn || null;
    if (!noticeOnPort && env.storageSync && typeof env.storageSync.get === "function") {
      try {
        env.storageSync.get({ dlManagerNotice: true }, function(s) {
          if (s && s.dlManagerNotice === false) noticeOn = false;
        });
      } catch (e) {
      }
    }
    function noticeEnabled() {
      if (noticeOnPort) {
        try {
          return !!noticeOnPort();
        } catch (e) {
          return false;
        }
      }
      return noticeOn;
    }
    function replayDownload(url) {
      if (!url) return false;
      if (/^(blob:|data:)/i.test(url)) return false;
      try {
        allowNextAction(1500);
      } catch (e) {
      }
      try {
        const a = doc.createElement("a");
        a.href = url;
        a.download = "";
        a.target = "_blank";
        a.style.display = "none";
        (doc.body || doc.documentElement).appendChild(a);
        a.click();
        after(function() {
          try {
            a.remove();
          } catch (e) {
          }
        }, 100);
        return true;
      } catch (e) {
        return false;
      }
    }
    function remove() {
      if (timer) {
        stop(timer);
        timer = null;
      }
      const node = el;
      el = null;
      lastInfo = null;
      if (!node) return;
      try {
        native.rm ? native.rm(node) : node.remove();
      } catch (e) {
        try {
          node.remove();
        } catch (e2) {
        }
      }
    }
    function paint(info, ms) {
      remove();
      const host = String(info.host || "未知站点");
      const fname = String(info.filename || "").slice(0, 120) || "一个可执行/压缩文件";
      const url = String(info.url || "");
      try {
        const bar = doc.createElement("div");
        bar.id = "sf-exe-confirm";
        bar.className = "sf-exe-bar" + (fontMode() === "smiley" ? " sf-font-smiley" : "");
        const title = doc.createElement("div");
        title.className = "sf-xb-t";
        title.textContent = t(
          "已暂停一个可执行文件下载（30 秒内不选择将自动取消）",
          "An executable download was paused (auto-cancelled in 30 s if you do not choose)"
        );
        const desc = doc.createElement("div");
        desc.className = "sf-xb-d";
        const head = t("来自 " + host + " 的「" + fname + "」", "“" + fname + "” from " + host);
        const bidiZh = info.reason === "bidi-name" ? "该文件名含隐藏的双向控制字符（可能用于伪装扩展名），请仔细核对。" : "";
        const bidiEn = info.reason === "bidi-name" ? "The filename contains hidden bidirectional control characters (which may disguise the real extension) - please check it carefully. " : "";
        if (info.siteFirst) {
          desc.textContent = t(
            bidiZh + head + "已先暂停。这是你在本机第一次从该站点下载可执行文件，扩展先暂停并询问一次；若这次下载是你主动点击的，点「继续下载」即可，确认后同一站点不再重复询问。" + (info.reason === "analysis" ? "（当前页面还在安全分析中。）" : "") + "注意：若该链接需要登录/鉴权，重新发起可能失效，此时请回到页面手动点击一次。30 秒内不选择将自动取消这次下载；需要时请回到页面重新点击下载。",
            bidiEn + head + " was paused. This is the first time you have downloaded an executable from this site on this machine, so the extension paused it to ask once. If you started this download yourself, just choose Resume; once you confirm, this site will not be asked again. " + (info.reason === "analysis" ? "(This page is still being analysed.) " : "") + "Note: if this link needs a login or authorisation, restarting it may fail — in that case go back to the page and click once manually. Without a choice within 30 seconds the download is cancelled automatically; click download again on the page if you still need it."
          );
        } else {
          desc.textContent = t(
            bidiZh + head + "可能不是由你的点击触发的（页面自己开始下载），已先暂停。" + (info.reason === "analysis" ? "当前页面还在安全分析中。" : "") + "本页的第一次下载需要你确认；确认后本页不再重复询问（刷新页面后重新生效）。注意：若该链接需要登录/鉴权，重新发起可能失效，此时请回到页面手动点击一次。30 秒内不选择将自动取消这次下载；需要时请回到页面重新点击下载。",
            bidiEn + head + " may not have been triggered by your click (the page started it by itself), so it was paused. " + (info.reason === "analysis" ? "The page is still being analysed. " : "") + "The first download on this page needs your confirmation; after that this page will not ask again (this resets when the page is reloaded). Note: if this link needs a login or authorisation, restarting it may fail — in that case go back to the page and click once manually. Without a choice within 30 seconds the download is cancelled automatically; click download again on the page if you still need it."
          );
        }
        const row = doc.createElement("div");
        row.className = "sf-xb-row";
        const no = doc.createElement("button");
        no.type = "button";
        no.className = "sf-xb-btn sf-xb-no";
        no.textContent = t("保持拦截", "Keep blocked");
        no.addEventListener("click", function(e) {
          try {
            e.preventDefault();
            e.stopPropagation();
          } catch (e2) {
          }
          remove();
          try {
            send({ type: "sf-exe-deny" }, function() {
            });
          } catch (e3) {
          }
          toast("已保持拦截，该文件不会下载");
        }, true);
        const ok = doc.createElement("button");
        ok.type = "button";
        ok.className = "sf-xb-btn sf-xb-ok";
        ok.textContent = t("继续下载", "Resume");
        ok.addEventListener("click", function(e) {
          try {
            e.preventDefault();
            e.stopPropagation();
          } catch (e2) {
          }
          remove();
          try {
            send(
              // grantPage：用户已确认「本页可以下载」→ 后台记一条页面授权，
              // 本页后续下载不再逐条询问（直到刷新/导航）。
              { type: "sf-allow-download", url, hostname: host, origin: String(origin() || ""), grantPage: true, fromPage: true, tempMs: 15e3 },
              function(resp) {
                if (resp && resp.resumed) {
                  toast("已继续下载");
                  return;
                }
                if (!url) {
                  toast("拿不到下载地址，请回到页面手动点击一次下载");
                  return;
                }
                if (replayDownload(url)) {
                  toast("已放行本次下载，正在重新开始…");
                  return;
                }
                try {
                  send({ type: "sf-allow-download", url, hostname: host, forceBgDownload: true }, function() {
                    toast("已放行本次下载，正在由浏览器重新下载…");
                  });
                } catch (e4) {
                  toast("放行失败，请回到页面手动点击一次下载");
                }
              }
            );
          } catch (e3) {
          }
        }, true);
        const note = doc.createElement("div");
        note.className = "sf-xb-note";
        note.textContent = t(
          "若已安装第三方下载器，请优先在下载器中取消该任务；若点击「继续下载」，则浏览器接管下载任务，会导致本次下载两个相同文件。" + (noticeEnabled() ? "（IDM / 迅雷 / NDM / FDM 等会自行抓取链接，本扩展拦不住原生下载器。）" : ""),
          "If a third-party download manager is installed, cancel this task there first; choosing “Resume” makes the browser take over and you will end up with two copies of the same file." + (noticeEnabled() ? " (IDM / Thunder / NDM / FDM and similar fetch the link themselves; this extension cannot stop native download managers.)" : "")
        );
        const put = native.appendChild;
        if (put) {
          put.call(row, no);
          put.call(row, ok);
        } else {
          row.appendChild(no);
          row.appendChild(ok);
        }
        if (put) {
          put.call(bar, title);
          put.call(bar, desc);
          put.call(bar, note);
          put.call(bar, row);
        } else {
          bar.appendChild(title);
          bar.appendChild(desc);
          bar.appendChild(note);
          bar.appendChild(row);
        }
        (doc.body || doc.documentElement).appendChild(bar);
        el = bar;
        lastInfo = {
          host: info.host,
          filename: info.filename,
          url: info.url,
          siteFirst: info.siteFirst,
          reason: info.reason
        };
        shownAt = env.now ? env.now() : Date.now();
        holdAtShow = ms;
        timer = after(function() {
          remove();
          try {
            send({ type: "sf-exe-timeout" }, function() {
            });
          } catch (e) {
          }
        }, ms);
      } catch (e) {
        return false;
      }
      return true;
    }
    function show(info) {
      info = info || {};
      return paint(info, env.holdMs || BAR_MS);
    }
    function rerender() {
      if (!el || !lastInfo) return false;
      const nowMs = env.now ? env.now() : Date.now();
      const left = holdAtShow - (nowMs - shownAt);
      if (left <= 0) {
        remove();
        return false;
      }
      const info = lastInfo;
      return paint(info, left);
    }
    return { show, remove, replayDownload, rerender };
  }

  // src/app/content/notices/index.js
  function createNotices(env) {
    const shared = {
      doc: env.doc,
      native: env.native,
      t: env.t,
      fontMode: env.fontMode,
      setTimeout: env.setTimeout,
      clearTimeout: env.clearTimeout,
      setInterval: env.setInterval,
      clearInterval: env.clearInterval,
      now: env.now
    };
    const toast = createToast(Object.assign({ translate: env.translate }, shared));
    const allowNote = createAllowNote(shared);
    const exeConfirm = createExeConfirm(Object.assign({}, shared, {
      send: env.send,
      origin: env.origin,
      allowNextAction: env.allowNextAction,
      storageSync: env.storageSync,
      toast: function(msg) {
        return toast.show(msg);
      }
    }));
    function rerender() {
      let n = 0;
      try {
        if (allowNote.rerender()) n++;
      } catch (e) {
      }
      try {
        if (exeConfirm.rerender()) n++;
      } catch (e) {
      }
      return n;
    }
    return {
      toast: toast.show,
      hideToast: toast.hide,
      allowNote: allowNote.show,
      removeAllowNote: allowNote.remove,
      exeConfirm: exeConfirm.show,
      removeExeBar: exeConfirm.remove,
      // 切语言重画（编排层调用；两条各自决定「还在不在、还剩多久」）
      rerender,
      // 测试用：确认条里那段「页面侧重放」是双下载的源头，单独暴露出来验
      _replayDownload: exeConfirm.replayDownload
    };
  }

  // src/app/content/observers/probe.js
  var MAX_TARGETS = 2;
  function createResolverProbe(env) {
    const enabledPort = env.enabled || null;
    let enabled = true;
    let used = false;
    if (env.storageSync && typeof env.storageSync.get === "function") {
      try {
        env.storageSync.get({ resolverFollow: true }, function(s) {
          if (s && s.resolverFollow === false) enabled = false;
        });
      } catch (e) {
      }
    }
    function isEnabled() {
      if (enabledPort) {
        try {
          return !!enabledPort();
        } catch (e) {
          return false;
        }
      }
      return enabled;
    }
    function run() {
      if (!isEnabled()) return 0;
      if (used) return 0;
      let sent = 0;
      try {
        const pageReg = env.regDomain(env.hostname());
        const list = (env.entries() || []).slice();
        const seen = {};
        for (let i = 0; i < list.length && sent < MAX_TARGETS; i++) {
          const el = list[i];
          if (!el) continue;
          const raw = el.dataset && el.dataset.sfOriginalHref || el.getAttribute && (el.getAttribute("href") || el.getAttribute("data-url") || el.getAttribute("data-href") || el.getAttribute("data-download")) || "";
          const abs = env.absolutize(raw);
          if (!abs || !/^https?:/i.test(abs)) continue;
          let host = "";
          try {
            host = new URL(abs).hostname.toLowerCase();
          } catch (e) {
            continue;
          }
          if (env.regDomain(host) !== pageReg) continue;
          const noQuery = abs.split("?")[0].split("#")[0];
          if (/\.[a-z0-9]{2,8}$/i.test(noQuery)) continue;
          if (!/(\/go\/|\/event|download|\/dl\/|redirect|jump|open|type=|url=|target=)/i.test(abs)) continue;
          if (seen[abs]) continue;
          seen[abs] = 1;
          sent++;
          env.send({ type: "sf-probe-resolver", url: abs });
        }
      } catch (e) {
      }
      if (sent > 0) used = true;
      else if (env.log) {
        try {
          env.log("[resolver] 无可用探测目标（blockedEls=" + (env.entries() || []).length + "）");
        } catch (e) {
        }
      }
      return sent;
    }
    return {
      run,
      used: function() {
        return used;
      },
      enabled: isEnabled,
      /** 测试用：把「这页的机会」还回去 */
      reset: function() {
        used = false;
      }
    };
  }

  // src/app/content/observers/payload.js
  var PAYLOAD_EXT_RE = /\.(exe|msi|msix|zip|rar|7z|tar|gz|tgz|dmg|pkg|apk|scr|bat|cmd|ps1|vbs|jar|iso|img|bin)(?:[?#]|$)/i;
  var DL_PATH_RE = /(\/download|\/downloads|\/dl\/|\/go\/|\/dsluc|\/dsnw|download\.php|\/setup|installer|\/get\/?$|type=download|action=download)/i;
  var MAX_ITEMS = 16;
  var THROTTLE_MS = 1200;
  var MAX_SCAN_ELS = 400;
  var MAX_SCRIPTS = 30;
  var MAX_SCRIPT_CHARS = 2e4;
  function createPayloadHarvest(env) {
    const doc = env.doc;
    const after = env.setTimeout;
    const stop = env.clearTimeout;
    const now = env.now;
    let lastAt = 0;
    let timer = null;
    function schedule(delay, force) {
      if (timer) stop(timer);
      timer = after(function() {
        timer = null;
        run(force !== false);
      }, delay || 500);
    }
    function run(force) {
      if (env.isBlocked() || !env.isDanger()) return 0;
      const at = now();
      if (!force && at - lastAt < THROTTLE_MS) return 0;
      lastAt = at;
      let out = [];
      try {
        const pageReg = env.regDomain(env.hostname());
        out = [];
        const seen = {};
        const push = function(raw) {
          if (out.length >= MAX_ITEMS) return;
          const abs = env.absolutize(raw);
          if (!abs || !/^https?:/i.test(abs)) return;
          let host = "";
          try {
            host = new URL(abs).hostname.toLowerCase();
          } catch (e) {
            return;
          }
          if (!host) return;
          const reg = env.regDomain(host);
          if (!reg) return;
          if (reg === pageReg && !/(\/go\/|\/event|\/goto|redirect|jump|type=|url=|target=)/i.test(abs)) return;
          const isPayload = PAYLOAD_EXT_RE.test(abs);
          if (!isPayload && !DL_PATH_RE.test(abs)) return;
          if (seen[abs]) return;
          seen[abs] = 1;
          out.push({ url: abs.slice(0, 512), host, payload: isPayload });
        };
        try {
          (env.entries() || []).forEach(function(el) {
            if (!el || !el.getAttribute) return;
            push(el.dataset && el.dataset.sfOriginalHref || el.getAttribute("data-sf-original-href") || el.getAttribute("href") || el.getAttribute("data-href") || el.getAttribute("data-url") || el.getAttribute("data-download") || "");
          });
        } catch (e) {
        }
        try {
          const list = doc.querySelectorAll("a[href],[data-href],[data-url],[data-download],[data-link],[data-src],[data-sf-original-href]");
          for (let i = 0; i < list.length && i < MAX_SCAN_ELS && out.length < MAX_ITEMS; i++) {
            const el = list[i];
            push(el.getAttribute("href") || el.getAttribute("data-sf-original-href") || el.dataset && el.dataset.sfOriginalHref || el.getAttribute("data-href") || el.getAttribute("data-url") || el.getAttribute("data-download") || el.getAttribute("data-link") || el.getAttribute("data-src") || "");
          }
        } catch (e) {
        }
        try {
          doc.querySelectorAll("meta[http-equiv]").forEach(function(m) {
            if (!/refresh/i.test(m.getAttribute("http-equiv") || "")) return;
            const c = m.getAttribute("content") || "";
            const mm = /url\s*=\s*['"]?([^'"\s]+)/i.exec(c);
            if (mm) push(mm[1]);
          });
        } catch (e) {
        }
        try {
          const scripts = doc.querySelectorAll("script:not([src])");
          for (let i = 0; i < scripts.length && i < MAX_SCRIPTS && out.length < MAX_ITEMS; i++) {
            const txt = (scripts[i].textContent || "").slice(0, MAX_SCRIPT_CHARS);
            if (txt.indexOf("http") < 0) continue;
            const re = /https?:\/\/[^\s"'<>\\`]+/g;
            let m;
            let guard = 0;
            while ((m = re.exec(txt)) && guard++ < 200) push(m[0]);
            const reRel = /['"](\/(?:go|goto|jump|redirect|redir|out|link|click|event|transfer)\/[^'"\s<>]{0,300})['"]/g;
            let m2;
            let guard2 = 0;
            while ((m2 = reRel.exec(txt)) && guard2++ < 100) push(m2[1]);
          }
        } catch (e) {
        }
      } catch (e) {
        return 0;
      }
      if (!out.length) return 0;
      const msg = {
        type: "sf-learn-payload",
        pageHost: env.hostname(),
        items: out
      };
      if (typeof env.pageUrl === "function") {
        const pu = String(env.pageUrl() || "");
        if (pu) msg.pageUrl = pu;
      }
      env.send(msg);
      return out.length;
    }
    function cancel() {
      if (timer) {
        stop(timer);
        timer = null;
      }
    }
    return {
      schedule,
      run,
      cancel,
      // 测试用
      lastAt: function() {
        return lastAt;
      }
    };
  }

  // src/app/content/oss-unlisted/index.js
  var KEY = "sfOssUnlistedProbe";
  var MAX = 30;
  var SEEN_MAX = 300;
  function createOssUnlistedProbe(env) {
    const e = env || {};
    const storage2 = e.storageLocal || null;
    const scan = e.scan;
    const now = typeof e.now === "function" ? e.now : function() {
      return Date.now();
    };
    const max = e.max || MAX;
    const seen = /* @__PURE__ */ new Set();
    function note(data) {
      if (!storage2 || typeof scan !== "function") return 0;
      let list = [];
      try {
        list = scan(data) || [];
      } catch (err) {
        return 0;
      }
      if (!list.length) return 0;
      const fresh = [];
      for (let i = 0; i < list.length; i++) {
        const x = list[i];
        if (!x || !x.host || !x.endpoint) continue;
        const host = String(x.host).toLowerCase();
        if (seen.has(host)) continue;
        fresh.push({ host, endpoint: String(x.endpoint).toLowerCase() });
        seen.add(host);
      }
      if (seen.size > SEEN_MAX) seen.clear();
      if (!fresh.length) return 0;
      try {
        storage2.get({ [KEY]: [] }, function(r) {
          try {
            let arr = r && Array.isArray(r[KEY]) ? r[KEY].slice() : [];
            const t = now();
            for (let i = 0; i < fresh.length; i++) {
              const f = fresh[i];
              const hit = arr.filter(function(it) {
                return it && it.host === f.host;
              })[0];
              if (hit) {
                hit.endpoint = f.endpoint;
                hit.count = (Number(hit.count) || 1) + 1;
                hit.last = t;
              } else {
                arr.unshift({ host: f.host, endpoint: f.endpoint, count: 1, first: t, last: t });
              }
            }
            arr.sort(function(a, b) {
              return (b.last || 0) - (a.last || 0);
            });
            storage2.set({ [KEY]: arr.slice(0, max) });
          } catch (err) {
          }
        });
      } catch (err) {
      }
      return fresh.length;
    }
    return { note, KEY };
  }

  // src/app/content/runtime-probe/index.js
  var MAX_PROBES = 20;
  var MAX_LINKS = 20;
  function createRuntimeProbe(win) {
    const probes = [];
    let installed = false;
    function install() {
      if (installed || !win || typeof win.addEventListener !== "function") return;
      installed = true;
      win.addEventListener("message", function(ev) {
        try {
          if (!ev || ev.source !== win) return;
          const d = ev.data;
          if (!d || d.source !== "SF_PAGE_API_PROBE") return;
          if (probes.length >= MAX_PROBES) return;
          const url = typeof d.url === "string" ? d.url.slice(0, 300) : "";
          if (!/\/api\.php(?:[?#]|$)/i.test(url)) return;
          const links = Array.isArray(d.links) ? d.links.filter((x) => typeof x === "string" && /^https?:\/\//i.test(x)).slice(0, MAX_LINKS).map((x) => x.slice(0, 500)) : [];
          if (d.hasDlLink !== true && !links.length) return;
          probes.push({ url, hasDlLink: true, links });
        } catch (e) {
        }
      });
    }
    function snapshot() {
      return probes.map((p) => ({ url: p.url, hasDlLink: p.hasDlLink, links: p.links.slice() }));
    }
    return { install, snapshot };
  }

  // src/app/content/ext-script-scan/index.js
  var MAX_SCRIPTS2 = 6;
  var MAX_HITS = 5;
  var MAX_BYTES = 200 * 1024;
  var FETCH_TIMEOUT_MS = 1200;
  var MAX_HOSTS_PER_SCRIPT = 40;
  var URL_RE = /https?:\/\/[^\s'"`<>\\)\]]+/gi;
  function hostOf(url) {
    try {
      return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    } catch (e) {
      return "";
    }
  }
  function createExtScriptScanner(env) {
    const e = env || {};
    const fetchFn = typeof e.fetchFn === "function" ? e.fetchFn : null;
    const isKnownBad = typeof e.isKnownBad === "function" ? e.isKnownBad : function() {
      return false;
    };
    const now = typeof e.now === "function" ? e.now : function() {
      return Date.now();
    };
    function fetchText(url, timeoutMs) {
      if (!fetchFn) return Promise.resolve("");
      let ctrl = null;
      try {
        if (typeof AbortController !== "undefined") ctrl = new AbortController();
      } catch (err) {
      }
      const timer = setTimeout(function() {
        try {
          if (ctrl) ctrl.abort();
        } catch (err) {
        }
      }, timeoutMs);
      return Promise.resolve().then(function() {
        return fetchFn(url, {
          cache: "force-cache",
          // 页面已加载过同一脚本时优先命中缓存，减少额外网络
          credentials: "omit",
          referrerPolicy: "no-referrer",
          signal: ctrl ? ctrl.signal : void 0
        });
      }).then(function(r) {
        if (!r || r.ok === false) return "";
        return typeof r.text === "function" ? r.text() : "";
      }).then(function(t) {
        return typeof t === "string" ? t : "";
      }).catch(function() {
        return "";
      }).finally(function() {
        clearTimeout(timer);
      });
    }
    async function scan(urls, opts) {
      const o = opts || {};
      const pageHost = String(o.pageHost || "").toLowerCase().replace(/^www\./, "");
      const deadline = typeof o.deadline === "number" ? o.deadline : Infinity;
      const maxScripts = Math.max(1, Number(o.maxScripts) || MAX_SCRIPTS2);
      const list = [];
      const seen = /* @__PURE__ */ new Set();
      for (const raw of Array.isArray(urls) ? urls : []) {
        if (list.length >= maxScripts) break;
        const u = typeof raw === "string" ? raw.trim() : "";
        if (!/^https?:\/\//i.test(u) || seen.has(u)) continue;
        seen.add(u);
        list.push(u);
      }
      const hits = [];
      let scanned = 0;
      for (const src of list) {
        if (hits.length >= MAX_HITS) break;
        if (now() > deadline) break;
        const srcHost = hostOf(src);
        if (srcHost && srcHost !== pageHost && isKnownBad(srcHost)) {
          hits.push({ script: src, host: srcHost, url: src });
          continue;
        }
        const remain = Math.max(100, Math.min(FETCH_TIMEOUT_MS, deadline - now()));
        const text = await fetchText(src, remain);
        if (!text || text.length > MAX_BYTES) continue;
        scanned++;
        const found = text.match(URL_RE) || [];
        const hostSeen = /* @__PURE__ */ new Set();
        for (const raw of found) {
          if (hostSeen.size >= MAX_HOSTS_PER_SCRIPT) break;
          const h = hostOf(raw);
          if (!h || hostSeen.has(h) || h === pageHost) continue;
          hostSeen.add(h);
          if (isKnownBad(h)) {
            hits.push({ script: src, host: h, url: String(raw).slice(0, 300) });
            break;
          }
        }
      }
      return { hits: hits.slice(0, MAX_HITS), scanned };
    }
    return { scan };
  }

  // src/app/content/archive-probe/index.js
  var MAX_CANDIDATES = 3;
  var MAX_BYTES2 = 512;
  var PROBE_TIMEOUT_MS = 1200;
  function isPrivateHost(host) {
    const h = String(host || "").toLowerCase();
    if (!h) return true;
    if (h === "localhost" || /\.local$/.test(h)) return true;
    if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h) || /^0\./.test(h)) return true;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
    if (h === "::1" || h === "[::1]") return true;
    return false;
  }
  function createArchiveProbe(env) {
    const e = env || {};
    const probeFn = typeof e.probeFn === "function" ? e.probeFn : null;
    const classify = typeof e.classify === "function" ? e.classify : function() {
      return "other";
    };
    const now = typeof e.now === "function" ? e.now : function() {
      return Date.now();
    };
    async function probe(links, opts) {
      if (!probeFn) return [];
      const o = opts || {};
      const baseUrl = typeof o.baseUrl === "string" ? o.baseUrl : "";
      const deadline = typeof o.deadline === "number" ? o.deadline : Infinity;
      const maxCandidates = Math.max(1, Number(o.maxCandidates) || MAX_CANDIDATES);
      const picked = [];
      const seen = /* @__PURE__ */ new Set();
      for (const l of Array.isArray(links) ? links : []) {
        if (picked.length >= maxCandidates) break;
        const raw = String(l && l.href || "").trim();
        if (!raw) continue;
        let absUrl = "";
        try {
          const u = new URL(raw, baseUrl || void 0);
          if (u.protocol !== "http:" && u.protocol !== "https:") continue;
          absUrl = u.href;
        } catch (err) {
          continue;
        }
        if (!/^https?:\/\//i.test(absUrl)) continue;
        let cls = "other";
        try {
          const c1 = classify(raw);
          const c2 = classify(absUrl);
          cls = c1 === "archive" || c2 === "archive" ? "archive" : c1 === "cloud" || c2 === "cloud" ? "cloud" : "other";
        } catch (err) {
          cls = "other";
        }
        if (cls !== "archive") continue;
        let host = "";
        try {
          host = new URL(absUrl).hostname.toLowerCase();
        } catch (err) {
        }
        if (isPrivateHost(host)) continue;
        if (seen.has(absUrl)) continue;
        seen.add(absUrl);
        picked.push({ href: raw, url: absUrl });
      }
      if (!picked.length) return [];
      const results = new Array(picked.length);
      await Promise.all(picked.map(function(c, idx) {
        if (now() > deadline) {
          results[idx] = { href: c.href, url: c.url, ok: false };
          return Promise.resolve();
        }
        const remain = Math.max(50, Math.min(PROBE_TIMEOUT_MS, deadline - now()));
        let timer = null;
        const timeoutP = new Promise(function(resolve) {
          timer = setTimeout(function() {
            resolve(null);
          }, remain);
        });
        return Promise.race([
          Promise.resolve().then(function() {
            return probeFn(c.url);
          }).catch(function() {
            return null;
          }),
          timeoutP
        ]).then(function(r) {
          if (timer) {
            try {
              clearTimeout(timer);
            } catch (err) {
            }
          }
          if (!r || r.ok !== true || !Array.isArray(r.bytes) || !r.bytes.length) {
            results[idx] = { href: c.href, url: c.url, ok: false };
            return;
          }
          const bytes = [];
          for (let i = 0; i < r.bytes.length && bytes.length < MAX_BYTES2; i++) {
            const v = r.bytes[i];
            if (typeof v !== "number" || !isFinite(v) || v < 0 || v > 255) {
              results[idx] = { href: c.href, url: c.url, ok: false };
              return;
            }
            bytes.push(v | 0);
          }
          results[idx] = bytes.length ? { href: c.href, url: c.url, ok: true, bytes } : { href: c.href, url: c.url, ok: false };
        });
      }));
      return results.filter(function(x) {
        return !!x;
      });
    }
    return { probe };
  }

  // src/data/entry-audit-data.js
  var ENTRY_WRAPPER_VENDORS = [
    {
      key: "360",
      hosts: ["360safe.com", "360.cn", "360.com", "qihu.com"],
      words: ["360", "安全卫士", "360杀毒", "360软件管家", "安全浏览器"]
    },
    {
      key: "kingsoft",
      hosts: ["duba.net", "ijinshan.com", "kingsoft.com"],
      words: ["金山", "毒霸", "duba", "kingsoft", "wps"]
    },
    {
      key: "tencent",
      hosts: ["qq.com", "tencent.com", "gtimg.cn", "qpic.cn"],
      words: ["腾讯", "qq", "微信", "wechat", "weixin", "企业微信", "wegame", "qq音乐", "腾讯视频"]
    },
    {
      key: "2345",
      hosts: ["2345.com", "2345.cc"],
      words: ["2345"]
    },
    {
      key: "ludashi",
      hosts: ["ludashi.com"],
      words: ["鲁大师", "驱动精灵", "驱动人生", "ludashi"]
    }
  ];
  var ENTRY_WRAPPER_ROLE_RE_SRC = "软件市场|软件管家|软件中心|软件库|下载器|安装器|安装助手|下载助手|装机助手|装机工具|一键装机|工具箱|软件盒子|应用盒子|安装盒子";
  var ENTRY_WRAPPER_CTA_RE_SRC = "高速下载|安全下载|极速下载|一键下载|急速下载";
  var ENTRY_WRAPPER_SOFTWARE_CTX_RE_SRC = "安全软件|安全助手|安全管家|安全专家|安全套装|安全卫士|杀毒软件|电脑管家";
  var ENTRY_CLEAN_LABEL_RE_SRC = "本地下载|普通下载|普通网络下载|通用网络下载|直接下载|本地直链";
  var ENTRY_WRAPPER_PATH_RE_SRC = "(?:[?&](?:t|type|channel|from|pos|mode)=[^&#\\s]*(?:downloader|dlmgr|softmgr|manager|p2p))|(?:[?&][^#\\s&]*(?:downloader|dlmgr|softmgr))|(?:/(?:downloader|dlmgr|softmgr)(?:[/?.]|$))|(?:[?&]module=soft(?:&|$))";
  var ENTRY_FILE_EXT_RE_SRC = "\\.(?:exe|msi|msix|msixbundle|msp|dmg|pkg|apk|apks|xapk|deb|rpm|appimage|zip|rar|7z|tgz|iso|jar)(?:[?#\\s]|$)";
  var ENTRY_AD_HOSTS = [
    "doubleclick.net",
    "googlesyndication.com",
    "adsterra.com",
    "propellerads.com",
    "popads.net",
    "popcash.net",
    "exoclick.com",
    "clickadu.com",
    "trafficfactory.biz",
    "mgid.com",
    "adservice.google.com"
  ];
  var ENTRY_SERP_HOSTS = [
    "bing.com",
    "google.com",
    "google.com.hk",
    "google.com.tw",
    "google.co.jp",
    "google.co.uk",
    "google.de",
    "google.fr",
    "google.com.au",
    "google.ca",
    "google.co.in",
    "google.com.sg",
    "baidu.com",
    "sogou.com",
    "so.com",
    "yandex.com",
    "yandex.ru",
    "yandex.com.tr",
    "duckduckgo.com",
    "ecosia.org",
    "startpage.com",
    "search.brave.com",
    "search.yahoo.com",
    "qwant.com",
    "naver.com",
    "daum.net",
    "sm.cn",
    "yep.com",
    "presearch.com"
  ];
  var ENTRY_SERP_PATH_RE_SRC = "^/(?:search|web|s|results?)(?:[/?]|$)|^/html(?:/|$)";
  var ENTRY_OAUTH_PATH_RE_SRC = "(?:^|/)(?:authorize|oauth2?|sso|signin-oidc|connect/authorize|login/oauth2?)(?:/|$)";
  var ENTRY_OAUTH_PARAMS = [
    "client_id",
    "clientid",
    "redirect_uri",
    "redirect",
    "response_type",
    "appid",
    "scope",
    "state",
    "login_source",
    "desktop_callback"
  ];
  var ENTRY_STORE_HOSTS = [
    { host: "apps.microsoft.com", path: "/detail" },
    { host: "apps.apple.com", path: "/" },
    { host: "play.google.com", path: "/store/apps" },
    { host: "store.steampowered.com", path: "/app" },
    { host: "appgallery.huawei.com", path: "/" },
    { host: "app.mi.com", path: "/" },
    { host: "sj.qq.com", path: "/" },
    { host: "www.wandoujia.com", path: "/app" },
    { host: "www.coolapk.com", path: "/apk" }
  ];

  // src/data/psl.js
  var PSL_RULES = "!city.kawasaki.jp !city.kitakyushu.jp !city.kobe.jp !city.nagoya.jp !city.sapporo.jp !city.sendai.jp !city.yokohama.jp !www.ck *.001.test.code-builder-stg.platform.salesforce.com *.0e.vc *.0emm.com *.2na.am *.aa.crm.dev *.ab.crm.dev *.ac.crm.dev *.ad.crm.dev *.advisor.ws *.ae.crm.dev *.af-south-1.airflow.amazonaws.com *.af-south-1.rds.amazonaws.com *.af.crm.dev *.airflow.af-south-1.on.aws *.airflow.ap-east-1.on.aws *.airflow.ap-northeast-1.on.aws *.airflow.ap-northeast-2.on.aws *.airflow.ap-northeast-3.on.aws *.airflow.ap-south-1.on.aws *.airflow.ap-south-2.on.aws *.airflow.ap-southeast-1.on.aws *.airflow.ap-southeast-2.on.aws *.airflow.ap-southeast-3.on.aws *.airflow.ap-southeast-4.on.aws *.airflow.ap-southeast-5.on.aws *.airflow.ap-southeast-7.on.aws *.airflow.ca-central-1.on.aws *.airflow.ca-west-1.on.aws *.airflow.cn-north-1.on.amazonwebservices.com.cn *.airflow.cn-northwest-1.on.amazonwebservices.com.cn *.airflow.eu-central-1.on.aws *.airflow.eu-central-2.on.aws *.airflow.eu-north-1.on.aws *.airflow.eu-south-1.on.aws *.airflow.eu-south-2.on.aws *.airflow.eu-west-1.on.aws *.airflow.eu-west-2.on.aws *.airflow.eu-west-3.on.aws *.airflow.il-central-1.on.aws *.airflow.me-central-1.on.aws *.airflow.me-south-1.on.aws *.airflow.sa-east-1.on.aws *.airflow.us-east-1.on.aws *.airflow.us-east-2.on.aws *.airflow.us-west-1.on.aws *.airflow.us-west-2.on.aws *.airoapp.ai *.aivencloud.com *.alces.network *.ap-east-1.airflow.amazonaws.com *.ap-east-1.cs.amazonlightsail.com *.ap-east-1.rds.amazonaws.com *.ap-east-2.rds.amazonaws.com *.ap-north-1.r.cloud.int.apple *.ap-northeast-1.airflow.amazonaws.com *.ap-northeast-1.cs.amazonlightsail.com *.ap-northeast-1.rds.amazonaws.com *.ap-northeast-2.airflow.amazonaws.com *.ap-northeast-2.cs.amazonlightsail.com *.ap-northeast-2.rds.amazonaws.com *.ap-northeast-3.airflow.amazonaws.com *.ap-northeast-3.rds.amazonaws.com *.ap-south-1.airflow.amazonaws.com *.ap-south-1.cs.amazonlightsail.com *.ap-south-1.r.cloud.int.apple *.ap-south-1.rds.amazonaws.com *.ap-south-2.airflow.amazonaws.com *.ap-south-2.r.cloud.int.apple *.ap-south-2.rds.amazonaws.com *.ap-southeast-1.airflow.amazonaws.com *.ap-southeast-1.cs.amazonlightsail.com *.ap-southeast-1.rds.amazonaws.com *.ap-southeast-2.airflow.amazonaws.com *.ap-southeast-2.cs.amazonlightsail.com *.ap-southeast-2.rds.amazonaws.com *.ap-southeast-3.airflow.amazonaws.com *.ap-southeast-3.cs.amazonlightsail.com *.ap-southeast-3.rds.amazonaws.com *.ap-southeast-4.airflow.amazonaws.com *.ap-southeast-4.rds.amazonaws.com *.ap-southeast-5.airflow.amazonaws.com *.ap-southeast-5.cs.amazonlightsail.com *.ap-southeast-5.rds.amazonaws.com *.ap-southeast-6.rds.amazonaws.com *.ap-southeast-7.airflow.amazonaws.com *.ap-southeast-7.rds.amazonaws.com *.apps.grok.bot *.appwrite.run *.at.playit.plus *.at.ply.gg *.atlassian-3p-us-gov-mod.com *.atlassian-3p.com *.atlassian-isolated-3p.com *.auiusercontent.com *.awdev.ca *.awsapprunner.com *.azure.databricksapps.com *.azurecontainer.io *.beget.app *.begetcdn.cloud *.build.run *.builder.code.com *.builtwithrocket.new *.bwcloud-os-instance.de *.c.ts.net *.ca-central-1.airflow.amazonaws.com *.ca-central-1.cs.amazonlightsail.com *.ca-central-1.rds.amazonaws.com *.ca-west-1.airflow.amazonaws.com *.ca-west-1.rds.amazonaws.com *.ci.crm.dev *.ck *.cloud.int.apple *.cloud.metacentrum.cz *.cloudera.site *.clusters.rdpa.co *.cn-north-1.airflow.amazonaws.com.cn *.cn-northwest-1.airflow.amazonaws.com.cn *.cn.st *.code.run *.compute-1.amazonaws.com *.compute.amazonaws.com *.compute.amazonaws.com.cn *.compute.estate *.compute.herokuapp.com *.cursorusercontent.com *.customer-oci.com *.d.crm.dev *.database.run *.dev-builder.code.com *.dev.adobeaemcloud.com *.developer.app *.devinapps.com *.digitaloceanspaces.com *.dweb.link *.elb.amazonaws.com *.elb.amazonaws.com.cn *.er *.eth.limo *.eth.link *.eu-central-1.airflow.amazonaws.com *.eu-central-1.cs.amazonlightsail.com *.eu-central-1.r.cloud.int.apple *.eu-central-1.rds.amazonaws.com *.eu-central-2.airflow.amazonaws.com *.eu-central-2.rds.amazonaws.com *.eu-north-1.airflow.amazonaws.com *.eu-north-1.cs.amazonlightsail.com *.eu-north-1.r.cloud.int.apple *.eu-south-1.airflow.amazonaws.com *.eu-south-2.airflow.amazonaws.com *.eu-south-2.cs.amazonlightsail.com *.eu-west-1.airflow.amazonaws.com *.eu-west-1.cs.amazonlightsail.com *.eu-west-1.rds.amazonaws.com *.eu-west-2.airflow.amazonaws.com *.eu-west-2.cs.amazonlightsail.com *.eu-west-2.rds.amazonaws.com *.eu-west-3.airflow.amazonaws.com *.eu-west-3.cs.amazonlightsail.com *.eu-west-3.rds.amazonaws.com *.ewp.live *.ex.futurecms.at *.ex.ortsinfo.at *.experiments.sagemaker.aws *.firenet.ch *.fk *.frusky.de *.futurecms.at *.gateway.dev *.hercules.cloud *.host.cloud *.hosted.app *.hosting.myjino.ru *.hosting.ovh.net *.icp.net *.id.pub *.il-central-1.airflow.amazonaws.com *.il-central-1.rds.amazonaws.com *.in.futurecms.at *.inbrowser.dev *.inbrowser.link *.jm *.kawasaki.jp *.kin.one *.kin.pub *.kitakyushu.jp *.kobe.jp *.kunden.ortsinfo.at *.landing.myjino.ru *.lcl.dev *.lclstage.dev *.linodeobjects.com *.litng.ai *.localto.net *.loop32.app *.lutrausercontent.com *.magentosite.cloud *.me-central-1.airflow.amazonaws.com *.me-central-1.rds.amazonaws.com *.me-south-1.airflow.amazonaws.com *.me-south-1.rds.amazonaws.com *.metaaiusercontent.com *.migration.run *.mm *.moonscale.io *.mtls.run.app *.mx-central-1.rds.amazonaws.com *.nagoya.jp *.nodebalancer.linode.com *.nom.br *.northflank.app *.np *.nxa.eu *.oaiusercontent.com *.oci.customer-oci.com *.ocp.customer-oci.com *.ocs.customer-oci.com *.on-k3s.io *.on-rancher.cloud *.on-rio.io *.oraclecloudapps.com *.oraclegovcloudapps.com *.oraclegovcloudapps.uk *.otap.co *.owo.codes *.p.azurewebsites.net *.pa.crm.dev *.pages.grok.bot *.paywhirl.com *.pb.crm.dev *.pc.crm.dev *.pd.crm.dev *.pe.crm.dev *.pf.crm.dev *.pg *.platformsh.site *.prairielearn-user-content.com *.private.repost.aws *.privatelink.snowflake.app *.qualyhqpartner.com *.qualyhqportal.com *.quipelements.com *.r.appspot.com *.r.cloud.int.apple *.raw.icp0.io *.raw.icp1.io *.rds.cn-north-1.amazonaws.com.cn *.rds.cn-northwest-1.amazonaws.com.cn *.replit.dev *.run.app *.s.brave.app *.s.brave.dev *.s.brave.io *.sa-east-1.airflow.amazonaws.com *.sa-east-1.cs.amazonlightsail.com *.sa-east-1.rds.amazonaws.com *.sapporo.jp *.sbox.sh *.sch.uk *.sendai.jp *.services.clever-cloud.com *.shared.atlassian-3p-us-gov-mod.com *.shared.atlassian-3p.com *.shared.atlassian-isolated-3p.com *.snowflake.app *.spectrum.myjino.ru *.srvrless.rdpa.co *.statics.cloud *.stg-builder.code.com *.stg.dev *.stgstage.dev *.stolos.io *.strw.app *.svc.firenet.ch *.sys.qcx.io *.teams.replit.dev *.telebit.xyz *.transurl.be *.transurl.eu *.transurl.nl *.triton.zone *.tst.site *.upsun.app *.us-central-1.r.cloud.int.apple *.us-central-2.r.cloud.int.apple *.us-east-1.airflow.amazonaws.com *.us-east-1.cs.amazonlightsail.com *.us-east-1.r.cloud.int.apple *.us-east-1.rds.amazonaws.com *.us-east-2.airflow.amazonaws.com *.us-east-2.cs.amazonlightsail.com *.us-east-2.r.cloud.int.apple *.us-east-2.rds.amazonaws.com *.us-gov-east-1.rds.amazonaws.com *.us-gov-west-1.rds.amazonaws.com *.us-northeast-1.rds.amazonaws.com *.us-west-1.airflow.amazonaws.com *.us-west-1.r.cloud.int.apple *.us-west-1.rds.amazonaws.com *.us-west-2.airflow.amazonaws.com *.us-west-2.cs.amazonlightsail.com *.us-west-2.r.cloud.int.apple *.us-west-2.rds.amazonaws.com *.us-west-3.r.cloud.int.apple *.user.fm *.user.localcert.dev *.usercontent.goog *.vps.myjino.ru *.vultrobjects.com *.w.crm.dev *.wa.crm.dev *.wadl.top *.wb.crm.dev *.wc.crm.dev *.wd.crm.dev *.we.crm.dev *.webhare.dev *.webpaas.ovh.net *.wf.crm.dev *.xenonconnect.de *.xver.run *.yokohama.jp *.zerops.app *.zerops.zone *.ztna-dingtalk.com 0.bg 000webhostapp.com 0am.jp 0g0.jp 0j0.jp 0t0.jp 1.azurestaticapps.net 1.bg 123hjemmeside.dk 123hjemmeside.no 123homepage.it 123kotisivu.fi 123minsida.se 123miweb.es 123paginaweb.pt 123siteweb.fr 123webseite.at 123webseite.de 123website.be 123website.ch 123website.lu 123website.nl 12hp.at 12hp.ch 12hp.de 1337.pictures 16-b.it 180r.com 1cooldns.com 1sol.pk 2-d.jp 2.azurestaticapps.net 2.bg 2000.hu 2038.io 2ix.at 2ix.ch 2ix.de 3.azurestaticapps.net 3.bg 32-b.it 3utilities.com 4.at 4.azurestaticapps.net 4.bg 4lima.at 4lima.ch 4lima.de 4u.com 5.azurestaticapps.net 5.bg 5g.in 6.azurestaticapps.net 6.bg 611.to 64-b.it 6g.in 7.azurestaticapps.net 7.bg 8.bg 9.bg 9guacu.br a.bg a.prod.fastly.net a.se a.ssl.fastly.net a2hosted.com aa.no aaa.pro aarborte.no ab.ca abashiri.hokkaido.jp abasthan.app abc.br abeno.osaka.jp aberdeen.wa.us abg.ec abiko.chiba.jp abira.hokkaido.jp abkhazia.su abo.pa abr.it abrdns.com abruzzo.it abu.yamaguchi.jp abyme.dev ac.ae ac.at ac.bd ac.be ac.bw ac.ci ac.cn ac.cr ac.cy ac.eg ac.fj ac.gn ac.gov.br ac.id ac.il ac.im ac.in ac.ir ac.jp ac.ke ac.kr ac.leg.br ac.lk ac.ls ac.ma ac.me ac.ml ac.mu ac.mw ac.mz ac.ni ac.nz ac.pa ac.pk ac.pr ac.rs ac.ru ac.rw ac.se ac.sz ac.th ac.tz ac.ug ac.uk ac.vn ac.za ac.zm ac.zw aca.pro academia.bo accesscam.org accident-investigation.aero accident-prevention.aero acct.pro achi.nagano.jp act.au act.edu.au activetrail.biz ad.jp ad.vn adachi.tokyo.jp adm.br adm.ec adobeaemcloud.com adobeaemcloud.net adobeio-static.net adobeioruntime.net adult.ht adv.br adv.mz adygeya.ru adygeya.su ae.kg ae.org aejrie.no aem.live aem.network aem.page aem.reviews aero.in aero.mv aerobatic.aero aeroclub.aero aerodrome.aero aeroport.fr af-south-1.elasticbeanstalk.com affinitylottery.org.uk afjord.no africa.bj africa.com ag.it aga.niigata.jp agano.niigata.jp agdenes.no agematsu.nagano.jp agent37.app agental.site agents.aero agilevibes.app agr.br agrar.hu agri.jo agric.bw agric.za agrigento.it agro.bj agro.bo agro.pl agron.ec aguni.okinawa.jp ah.cn ah.no ai.bd ai.id ai.in ai.jo ai.kr ai.studio ai.vn aibetsu.hokkaido.jp aichi.jp aid.pl aikawa.kanagawa.jp ainan.ehime.jp aioi.hyogo.jp aip.ee air-surveillance.aero air-traffic-control.aero aircraft.aero airline.aero airport.aero airtraffic.aero aisai.aichi.jp aisho.shiga.jp aiven.app aiwebinfra.app aizubange.fukushima.jp aizumi.tokushima.jp aizumisato.fukushima.jp aizuwakamatsu.fukushima.jp aju.br ak.us akabira.hokkaido.jp akadns.net akagi.shimane.jp akaiwa.okayama.jp akamai-staging.net akamai.net akamaiedge-staging.net akamaiedge.net akamaihd-staging.net akamaihd.net akamaiorigin-staging.net akamaiorigin.net akamaized-staging.net akamaized.net akashi.hyogo.jp aki.kochi.jp akiruno.tokyo.jp akishima.tokyo.jp akita.akita.jp akita.jp akkeshi.hokkaido.jp aknoluokta.no ako.hyogo.jp akrehamn.no aktyubinsk.su akune.kagoshima.jp al.eu.org al.gov.br al.it al.leg.br al.no al.us alaheadju.no aland.fi alessandria.it alesund.no algard.no alibabacloudcs.com alp1.ae.flow.ch alstahaug.no alt.na alt.za alta.no altervista.org alto-adige.it altoadige.it alumni.in alvdal.no alwaysdata.net am.br am.gov.br am.in am.leg.br ama.aichi.jp ama.shimane.jp amagasaki.hyogo.jp amakusa.kumamoto.jp amami.kagoshima.jp amazonaws.com amazonlightsail.com ambulance.aero ami.ibaraki.jp amli.no amot.no amp.pr amplifyapp.com ams.scw.site an.it analytics-gateway.ap-northeast-1.amazonaws.com analytics-gateway.ap-northeast-2.amazonaws.com analytics-gateway.ap-south-1.amazonaws.com analytics-gateway.ap-southeast-1.amazonaws.com analytics-gateway.ap-southeast-2.amazonaws.com analytics-gateway.eu-central-1.amazonaws.com analytics-gateway.eu-west-1.amazonaws.com analytics-gateway.us-east-1.amazonaws.com analytics-gateway.us-east-2.amazonaws.com analytics-gateway.us-west-2.amazonaws.com anamizu.ishikawa.jp anan.nagano.jp anan.tokushima.jp anani.br ancona.it andasuolo.no andebu.no ando.nara.jp andoy.no andria-barletta-trani.it andria-trani-barletta.it andriabarlettatrani.it andriatranibarletta.it angiang.vn angry.jp anjo.aichi.jp ann-arbor.mi.us annaka.gunma.jp anpachi.gifu.jp antagonist.cloud ao.it aogaki.hyogo.jp aogashima.tokyo.jp aoki.nagano.jp aomori.aomori.jp aomori.jp aosta-valley.it aosta.it aostavalley.it aoste.it ap-east-1.elasticbeanstalk.com ap-northeast-1.elasticbeanstalk.com ap-northeast-2.elasticbeanstalk.com ap-northeast-3.elasticbeanstalk.com ap-south-1.elasticbeanstalk.com ap-south-2.elasticbeanstalk.com ap-southeast-1.elasticbeanstalk.com ap-southeast-2.convex.cloud ap-southeast-2.convex.site ap-southeast-2.elasticbeanstalk.com ap-southeast-3.elasticbeanstalk.com ap-southeast-4.elasticbeanstalk.com ap-southeast-5.elasticbeanstalk.com ap-southeast-6.elasticbeanstalk.com ap-southeast-7.elasticbeanstalk.com ap.gov.br ap.gov.pl ap.it ap.leg.br ap.ngrok.io ap.vn apac.smithbox.dev aparecida.br api.br api.gov.uk api.lp.dev api.myxclade.com apigee.io app-ionos.space app.amba.host app.br app.layerbase.tech app.os.fedoraproject.org app.os.stg.fedoraproject.org app.render.com appengine.flow.ch applippli.site appmedo.com apps-1and1.com apps-1and1.net apps.aos.qa.quanticxusercontent.com apps.aos.quanticxusercontent.com apps.arraylake.app apps.devs.ai apps.fbsbx.com apps.lair.io apps.mistral.run apps.redo.cloud appspacehosted.com appspaceusercontent.com appspot.com appudo.net appwrite.global appwrite.network aq.it ar.it ar.us arai.shizuoka.jp arakawa.saitama.jp arakawa.tokyo.jp arao.kumamoto.jp architectes.bj ardal.no aremark.no arendal.no arezzo.it ariake.saga.jp arida.wakayama.jp aridagawa.wakayama.jp arita.saga.jp arkhangelsk.su armenia.su arna.no arq.br arqt.ec art.br art.do art.dz art.ec art.ht art.ml art.pl art.sn arte.bo artifen.site arts.nf arts.ro arts.ve arvanedge.ir arvo.network as.sh.cn as.us asago.hyogo.jp asahi.chiba.jp asahi.ibaraki.jp asahi.mie.jp asahi.nagano.jp asahi.toyama.jp asahi.yamagata.jp asahikawa.hokkaido.jp asaka.saitama.jp asakawa.fukushima.jp asakuchi.okayama.jp asaminami.hiroshima.jp ascoli-piceno.it ascolipiceno.it aseral.no ashgabad.su ashibetsu.hokkaido.jp ashikaga.tochigi.jp ashiya.fukuoka.jp ashiya.hyogo.jp ashoro.hokkaido.jp asker.no askim.no askoy.no askvoll.no asn.au asn.lv asnes.no aso.kumamoto.jp ass.km assabu.hokkaido.jp assessments.cx assn.lk asso.ci asso.dz asso.eu.org asso.fr asso.gp asso.ht asso.km asso.mc asso.ml asso.nc asso.re association.aero assur.bj asti.it asuke.aichi.jp at-band-camp.net at.emf.camp at.eu.org at.it atami.shizuoka.jp ath.cx atl.jelastic.vps-host.net atm.pl atmeta.com ato.br atoms.world atsugi.kanagawa.jp atsuma.hokkaido.jp au.eu.org au.ngrok.io audnedal.no augustow.pl aukra.no aure.no aurland.no aurskog-holand.no aus.basketball austevoll.no australiacentral-01.azurewebsites.net australiacentral2-01.azurewebsites.net australiaeast-01.azurewebsites.net australiasoutheast-01.azurewebsites.net austrheim.no austriaeast-01.azurewebsites.net auth-fips.us-east-1.amazoncognito.com auth-fips.us-east-2.amazoncognito.com auth-fips.us-gov-east-1.amazoncognito.com auth-fips.us-gov-west-1.amazoncognito.com auth-fips.us-west-1.amazoncognito.com auth-fips.us-west-2.amazoncognito.com auth.af-south-1.amazoncognito.com auth.ap-east-1.amazoncognito.com auth.ap-east-2.amazoncognito.com auth.ap-northeast-1.amazoncognito.com auth.ap-northeast-2.amazoncognito.com auth.ap-northeast-3.amazoncognito.com auth.ap-south-1.amazoncognito.com auth.ap-south-2.amazoncognito.com auth.ap-southeast-1.amazoncognito.com auth.ap-southeast-2.amazoncognito.com auth.ap-southeast-3.amazoncognito.com auth.ap-southeast-4.amazoncognito.com auth.ap-southeast-5.amazoncognito.com auth.ap-southeast-6.amazoncognito.com auth.ap-southeast-7.amazoncognito.com auth.ca-central-1.amazoncognito.com auth.ca-west-1.amazoncognito.com auth.cognito-idp.eusc-de-east-1.on.amazonwebservices.eu auth.eu-central-1.amazoncognito.com auth.eu-central-2.amazoncognito.com auth.eu-north-1.amazoncognito.com auth.eu-south-1.amazoncognito.com auth.eu-south-2.amazoncognito.com auth.eu-west-1.amazoncognito.com auth.eu-west-2.amazoncognito.com auth.eu-west-3.amazoncognito.com auth.il-central-1.amazoncognito.com auth.lovable.app auth.me-central-1.amazoncognito.com auth.me-south-1.amazoncognito.com auth.mx-central-1.amazoncognito.com auth.sa-east-1.amazoncognito.com auth.us-east-1.amazoncognito.com auth.us-east-2.amazoncognito.com auth.us-west-1.amazoncognito.com auth.us-west-2.amazoncognito.com authgear-staging.com authgearapps.com author.aero auto.pl av.it av.tr avellino.it averoy.no avocat.fr avocat.pro avocats.bj avoues.fr awaji.hyogo.jp aws-gov.databricksapps.us aws.databricksapps.com aws.smithbox.dev awsapps.com awsglobalaccelerator.com aya.miyazaki.jp ayabe.kyoto.jp ayagawa.kagawa.jp ayase.kanagawa.jp az.us azerbaijan.su azimuth.network azumino.nagano.jp azure-api.net azure-api.us azure-mobile.net azure.smithbox.dev azureedge.net azurefd.net azurestaticapps.net azurewebsites.net azurewebsites.us b-data.io b.bg b.br b.se b.ssl.fastly.net ba.gov.br ba.it ba.leg.br babia-gora.pl babyblue.jp babymilk.jp bacgiang.vn backan.vn backdrop.jp baclieu.vn bacninh.vn badaddja.no bahcavuotna.no bahccavuotna.no baidar.no bainbridge-isl.wa.us bajddar.no balashov.su balat.no balena-devices.com balestrand.no ballangen.no ballooning.aero balsan-sudtirol.it balsan-suedtirol.it balsan.it balsfjord.no bambina.jp bamble.no bandai.fukushima.jp bando.ibaraki.jp bank.in bar.ec bar.pro bardu.no bari.it baria-vungtau.vn barletta-trani-andria.it barlettatraniandria.it barrel-of-knowledge.info barrell-of-knowledge.info barsy.bg barsy.ca barsy.club barsy.co.uk barsy.de barsy.dev barsy.eu barsy.gr barsy.in barsy.info barsy.io barsy.me barsy.menu barsy.mobi barsy.net barsy.online barsy.org barsy.pro barsy.pub barsy.ro barsy.rs barsy.shop barsy.site barsy.store barsy.support barsy.uk barsycenter.com barsyonline.co.uk barsyonline.com barsyonline.menu barsyonline.shop barueri.br barum.no bas.it base.ec base.shop base44-sandbox.com base44.app bashkiria.ru bashkiria.su basicserver.io basilicata.it bato.tochigi.jp batsfjord.no bbroot.com bbs.tr bc.ca bd.se be.eu.org beagleboard.io bearalvahki.no bearblog.dev beardu.no bearly.sh bedzin.pl beep.pl beiarn.no bel.tr belem.br belgiumcentral-01.azurewebsites.net bellevue.wa.us belluno.it benevento.it bentre.vn beppu.oita.jp berg.no bergamo.it bergen.no berlevag.no beskidy.pl bet.ar bet.br beta.wmcloud.org better-than.tv bg.eu.org bg.it bg5.net bhz.br bi.it bialowieza.pl bialystok.pl bib.br bib.ve bibai.hokkaido.jp biei.hokkaido.jp bielawa.pl biella.it bielsko.pl bieszczady.pl bievat.no bifuka.hokkaido.jp bigscoots-staging.com bihar.in bihoro.hokkaido.jp bindal.no binhdinh.vn binhduong.vn binhphuoc.vn binhthuan.vn bio.br bir.ru biratori.hokkaido.jp birkenes.no bitbucket.io bitter.jp biz.az biz.bb biz.cy biz.dk biz.et biz.fj biz.gh biz.id biz.in biz.ki biz.ls biz.mv biz.mw biz.my biz.ng biz.ni biz.nr biz.pk biz.pl biz.pr biz.ss biz.tj biz.tr biz.tt biz.ua biz.vn biz.wf biz.zm bizen.okayama.jp bj.cn bjerkreim.no bjugn.no bkk1.xverstorage.com bl.it blackbaudcdn.net blacktops.app blacktops.page blob.core.usgovcloudapi.net blob.core.windows.net blog.bo blog.br blogdns.com blogdns.net blogdns.org blogsite.org blogspot.co.uk blogspot.com blogspot.com.br blogspot.de blogspot.fr blogspot.in blogsyte.com bluebite.io blush.jp bmd.br bmoattachments.org bn.it bnr.la bo.it bo.nordland.no bo.telemark.no boavista.br bodo.no bokn.no boldlygoingnowhere.org boleslawiec.pl bolivia.bo bologna.it bolt.host bolt.hu bolzano-altoadige.it bolzano.it bomlo.no bona.jp bonto.page boo.jp book.online boomla.net bot.cd botda.sh botdash.app botdash.dev botdash.gg botdash.net botdash.xyz bounceme.net boutir.com box.ca boxfuse.io boy.jp boyfriend.jp bozen-sudtirol.it bozen-suedtirol.it bozen.it bplaced.com bplaced.de bplaced.net br.com br.it brainerce.app brand.se brasilia.me brave.app brave.dev brave.io brazilsouth-01.azurewebsites.net brazilsoutheast-01.azurewebsites.net bremanger.no bremerton.wa.us brescia.it brindisi.it broke-it.net broker.aero bronnoy.no bronnoysund.no browsersafetymark.io brumunddal.no bryansk.su bryne.no bs.it bsb.br bss.design bt.it bu.no bubbleapps.io budejju.no builtwithdark.com bukhara.su bulsan-sudtirol.it bulsan-suedtirol.it bulsan.it bumbleshrimp.com bungoono.oita.jp bungotakada.oita.jp bunkyo.tokyo.jp busan.kr business.in but.jp buyshop.jp buyshouses.net buzen.fukuoka.jp bydgoszcz.pl byen.site bygland.no bykle.no bytom.pl bz.it c-om.kr c-om.us c.bg c.cdn77.org c.se c01.kr c66.me ca-central-1.convex.cloud ca-central-1.convex.site ca-central-1.elasticbeanstalk.com ca-west-1.elasticbeanstalk.com ca.eu.org ca.in ca.it ca.reclaim.cloud ca.us caa.aero cable-modem.org caffeine.site caffeine.xyz cafjs.com cagliari.it cahcesuolo.no cal.it calabria.it calculators.cx caltanissetta.it cam.it camau.vn camdvr.org campaign.gov.uk campania.it campidano-medio.it campidanomedio.it campinagrande.br campinas.br campobasso.it can.re canadacentral-01.azurewebsites.net canadaeast-01.azurewebsites.net candypop.jp cans.page cantho.vn canva-apps.cn canva-apps.com canva-code.cn canva-hosted-embed.com canva.link canva.run canvacode.com caobang.vn capoo.jp caracal.mythic-beasts.com carbonia-iglesias.it carboniaiglesias.it cargo.aero carrara-massa.it carraramassa.it carrd.co casacam.net caserta.it casino.hu catania.it catanzaro.it catering.aero catfood.jp catholic.edu.au caxias.br cb.it cbg.ru cc.ak.us cc.al.us cc.ar.us cc.as.us cc.az.us cc.ca.us cc.cd cc.co.us cc.ct.us cc.dc.us cc.de.us cc.fl.us cc.ga.us cc.gu.us cc.hi.us cc.ia.us cc.id.us cc.il.us cc.in.us cc.ks.us cc.ky.us cc.la.us cc.ma.us cc.md.us cc.me.us cc.mi.us cc.mn.us cc.mo.us cc.ms.us cc.mt.us cc.nc.us cc.ne.us cc.nh.us cc.nj.us cc.nm.us cc.nv.us cc.ny.us cc.oh.us cc.ok.us cc.or.us cc.pa.us cc.pr.us cc.ri.us cc.sc.us cc.sd.us cc.tn.us cc.tx.us cc.ua cc.ut.us cc.va.us cc.vi.us cc.vt.us cc.wa.us cc.wi.us cc.wv.us cc.wy.us cci.fr ccwu.cc cd.eu.org cdn-edges.net cdn.amba.host cdn.bubble.io cdn.cloudflare.net cdn.cloudflareanycast.net cdn.cloudflarecn.net cdn.cloudflareglobal.net cdn.prod.atlassian-dev.net cdn77-ssl.net cdn77-storage.com ce.gov.br ce.it ce.leg.br cechire.com ceero.site centralia.wa.us centralindia-01.azurewebsites.net centralus-01.azurewebsites.net centralus.azurestaticapps.net centraluseuap-01.azurewebsites.net certification.aero cesena-forli.it cesenaforli.it cf-ipfs.com cfolks.pl ch.eu.org ch.it ch.trendhosting.cloud chambagri.fr championship.aero channelsdvr.net charter.aero chatgpt.site cheap.jp chef.ec chehalis.wa.us cherkassy.ua cherkasy.ua chernigov.ua chernihiv.ua chernivtsi.ua chernovtsy.ua chiba.jp chicappa.jp chichibu.saitama.jp chieti.it chigasaki.kanagawa.jp chihayaakasaka.osaka.jp chijiwa.nagasaki.jp chikugo.fukuoka.jp chikuho.fukuoka.jp chikuhoku.nagano.jp chikujo.fukuoka.jp chikuma.nagano.jp chikusei.ibaraki.jp chikushino.fukuoka.jp chikuzen.fukuoka.jp chilecentral-01.azurewebsites.net chillout.jp chimkent.su chino.nagano.jp chippubetsu.hokkaido.jp chips.jp chirurgiens-dentistes-en-france.fr chirurgiens-dentistes.fr chiryu.aichi.jp chita.aichi.jp chitose.hokkaido.jp chiyoda.gunma.jp chiyoda.tokyo.jp chizu.tottori.jp chofu.tokyo.jp chonan.chiba.jp chosei.chiba.jp choshi.chiba.jp chowder.jp choyo.kumamoto.jp chtr.k12.ma.us chu.jp chungbuk.kr chungnam.kr chuo.chiba.jp chuo.fukuoka.jp chuo.osaka.jp chuo.tokyo.jp chuo.yamanashi.jp ci.it ciao.jp ciencia.bo cieszyn.pl cim.br ciscofreak.com cistron.nl city.hu civilaviation.aero ck.ua cl.it clan.rip claude.app claudeusercontent.com clerk.app clerkstage.app cleverapps.cc cleverapps.io cleverapps.tech clickrising.net client.scrypted.io cloud-ip.biz cloud-ip.cc cloud.fedoraproject.org cloud.goog cloud.interhostsolutions.be cloud.mistral.run cloud.modelence.app cloud.nospamproxy.com cloud.run cloud66.ws cloudaccess.host cloudaccess.net cloudapp.net cloudbeesusercontent.io cloudflare-ipfs.com cloudflare.app cloudflare.net cloudfront.net cloudfunctions.net cloudjiffy.net cloudns.asia cloudns.be cloudns.biz cloudns.cc cloudns.ch cloudns.cl cloudns.club cloudns.cx cloudns.eu cloudns.in cloudns.info cloudns.nz cloudns.org cloudns.ph cloudns.pro cloudns.pw cloudns.us cloudsite.builders cloudycluster.net cloudzyro.app club.aero club.tw clusterz.app cn-north-1.eb.amazonaws.com.cn cn-northwest-1.eb.amazonaws.com.cn cn.com cn.eu.org cn.in cn.it cn.ua cng.br cnpy.gdn cnt.br co.ae co.ag co.am co.ao co.at co.az co.bb co.bd co.bi co.biz.ng co.bj co.bn co.business co.bw co.bz co.ca co.ci co.cl co.cm co.com co.cr co.cv co.cz co.de co.dk co.dm co.education co.events co.financial co.fo co.gg co.gl co.gy co.hu co.id co.il co.im co.in co.io co.ir co.it co.je co.jp co.ke co.kr co.krd co.lc co.ls co.ma co.me co.mg co.mu co.mw co.mz co.na co.network co.ni co.nl co.no co.nz co.om co.pl co.place co.pn co.ro co.rs co.rw co.scot co.site co.ss co.st co.sz co.technology co.th co.tj co.tm co.tt co.tz co.ua co.ug co.uk co.us co.uz co.ve co.vi co.za co.zm co.zw cockpit.fr-par.scw.cloud cockpit.nl-ams.scw.cloud cockpit.pl-waw.scw.cloud cocotte.jp codara.cloud codeberg.page codepen.app codepen.dev codespot.com codigate.app cog.mi.us col.ng collegefan.org com.ac com.af com.ag com.ai com.al com.am com.ar com.au com.aw com.az com.ba com.bb com.bd com.bh com.bi com.bj com.bm com.bn com.bo com.br com.bs com.bt com.by com.bz com.ci com.cm com.cn com.co com.cu com.cv com.cw com.cy com.de com.dm com.do com.dz com.ec com.ee com.eg com.es com.et com.fj com.fm com.fo com.fr com.ge com.gh com.gi com.gl com.gn com.gp com.gr com.gt com.gu com.gy com.hk com.hn com.hr com.ht com.im com.in com.io com.iq com.jo com.kg com.kh com.ki com.km com.kp com.kw com.ky com.kz com.la com.lb com.lc com.lk com.lr com.lv com.ly com.mg com.mk com.ml com.mo com.ms com.mt com.mu com.mv com.mw com.mx com.my com.na com.nf com.ng com.ni com.nr com.om com.pa com.pe com.pf com.ph com.pk com.pl com.pr com.ps com.pt com.py com.qa com.re com.ro com.ru com.sa com.sb com.sc com.sd com.se com.sg com.sh com.sl com.sn com.so com.ss com.st com.sv com.sy com.tj com.tm com.tn com.to com.tr com.tt com.tw com.ua com.ug com.uy com.uz com.vc com.ve com.vi com.vn com.vu com.ws com.ye com.zm commune.am community-pro.de community-pro.net como.it conf.au conf.lv conference.aero conn.uk consent-portal.bedrock-agentcore.ap-northeast-1.amazonaws.com consent-portal.bedrock-agentcore.ap-northeast-2.amazonaws.com consent-portal.bedrock-agentcore.ap-south-1.amazonaws.com consent-portal.bedrock-agentcore.ap-south-2.amazonaws.com consent-portal.bedrock-agentcore.ap-southeast-1.amazonaws.com consent-portal.bedrock-agentcore.ap-southeast-2.amazonaws.com consent-portal.bedrock-agentcore.ap-southeast-5.amazonaws.com consent-portal.bedrock-agentcore.ap-southeast-7.amazonaws.com consent-portal.bedrock-agentcore.ca-central-1.amazonaws.com consent-portal.bedrock-agentcore.eu-central-1.amazonaws.com consent-portal.bedrock-agentcore.eu-north-1.amazonaws.com consent-portal.bedrock-agentcore.eu-south-1.amazonaws.com consent-portal.bedrock-agentcore.eu-south-2.amazonaws.com consent-portal.bedrock-agentcore.eu-west-1.amazonaws.com consent-portal.bedrock-agentcore.eu-west-2.amazonaws.com consent-portal.bedrock-agentcore.eu-west-3.amazonaws.com consent-portal.bedrock-agentcore.sa-east-1.amazonaws.com consent-portal.bedrock-agentcore.us-east-1.amazonaws.com consent-portal.bedrock-agentcore.us-east-2.amazonaws.com consent-portal.bedrock-agentcore.us-gov-west-1.amazonaws.com consent-portal.bedrock-agentcore.us-west-1.amazonaws.com consent-portal.bedrock-agentcore.us-west-2.amazonaws.com consulado.st consultant.aero consulting.aero cont.ec contagem.br control.aero convex.app convex.cloud convex.site coolblog.jp coop.ar coop.br coop.ht coop.in coop.km coop.mv coop.mw coop.py coop.rw cooperativa.bo copro.uk corespeed.app cosenza.it couchpotatofries.org council.aero coz.br cpa.ec cpa.pro cpanel.site cprapid.com cpserver.com cq.cn cr.it cr.ua craft.me cranky.jp crap.jp crbts.app crd.co cremona.it crew.aero cri.br cri.nz crimea.ua crotone.it cs.in cs.it cs.keliweb.cloud csb.app csx.cc ct.it ct.us ctfcloud.net ctfd.io cue.ec cuiaba.br cuneo.it curitiba.br cust.cloudscale.ch cust.dev.thingdust.io cust.disrec.thingdust.io cust.prod.thingdust.io cust.retrosnub.co.uk cust.testing.thingdust.io custom.metacentrum.cz customer.mythic-beasts.com customer.speedpartner.de cutegirl.jp cutveysites.com cv.ua cx.ua cy.eu.org cyb.ge cyon.link cyon.site cz.eu.org cz.it czeladz.pl czest.pl d.bg d.gv.vc d.se d6.ply.gg daa.jp daegu.kr daejeon.kr daemon.asia daemon.panel.gg dagestan.ru dagestan.su daigo.ibaraki.jp daisen.akita.jp daito.osaka.jp daiwa.hiroshima.jp daklak.vn daknong.vn damnserver.com danang.vn darklang.io date.fukushima.jp date.hokkaido.jp dattolocal.com dattolocal.net dattorelay.com dattoweb.com davvenjarga.no davvesiida.no daynight.jp dazaifu.fukuoka.jp dc.us ddl.fr-par.scw.cloud ddl.nl-ams.scw.cloud ddl.pl-waw.scw.cloud ddns-ip.net ddns.berlin ddns.ge ddns.me ddns.net ddns.wtf ddnsfree.com ddnsgeek.com ddnsguru.com ddnsking.com ddnss.de ddnss.org ddnssec.de de.com de.cool de.eu.org de.object.ncloudstorage.com de.trendhosting.cloud de.us de5.net deatnu.no debian.net deca.jp deci.jp dedibox.fr dedyn.io deed.page deepdynamic.space def.br definima.io definima.net delhi.in dell-ogliastra.it dellogliastra.it demo.datadetect.com demo.jelastic.com democracia.bo demon.nl denmarkeast-01.azurewebsites.net deno-staging.dev deno.dev deno.net dent.ec dep.no deployagent.com deployagent.space deporte.bo des.br desa.id design.aero det.br deus-canvas.com deuxfleurs.eu deuxfleurs.page dev.br dev.cv dev.project-study.com development.run devices.resinstaging.io df.gov.br df.leg.br dfirma.pl dgca.aero dgn.ec dielddanuorri.no dienbien.vn digick.jp digicompute.dev direct.quickconnect.cn direct.quickconnect.to directwp.eu disco.ec discordsays.com discordsez.com discourse.diy discourse.group discourse.team diskstation.me diskussionsbereich.de ditchyourip.com divtasvuodna.no divttasvuotna.no dix.asia dk.eu.org dkonto.pl dl.biz.ng dlugoleka.pl dn.ua dnepropetrovsk.ua dni.us dnipropetrovsk.ua dns-cloud.net dns-dynamic.net dns.army dns.navy dnsabr.com dnsalias.com dnsalias.net dnsalias.org dnsdojo.com dnsdojo.net dnsdojo.org dnsfor.me dnshome.at dnshome.cloud dnshome.de dnshome.eu dnshome.it dnsiskinky.com dnsking.ch dnsup.net dnsupdate.info dnsupdater.de doc.ec docsflowy.site does-it.net doesntexist.com doesntexist.org dojin.com donetsk.ua dongnai.vn dongthap.vn donna.no dontexist.com dontexist.net dontexist.org doomdns.com doomdns.org dopaas.com doshi.yamanashi.jp dovre.no dp.ua dpdns.org dr.in dr.tr draftbit.dev draftbit.page drammen.no drangedal.no drayddns.com dreamhosters.com drive-platform.com drive-platform.io drobak.no drr.ac dscloud.biz dscloud.me dscloud.mobi dsmynas.com dsmynas.net dsmynas.org dst.mi.us dtwh.fr-par.scw.cloud dtwh.nl-ams.scw.cloud dtwh.pl-waw.scw.cloud duckdns.org durumis.com dvrcam.info dvrdns.org dy.fi dyn-berlin.de dyn-ip24.de dyn-o-saur.com dyn.addr.tools dyn.cosidns.de dyn.ddnss.de dyn.home-webserver.de dyn.ninja dyn.now dynalias.com dynalias.net dynalias.org dynamic-dns.info dynamisches-dns.de dynathome.net dyndns-at-home.com dyndns-at-work.com dyndns-blog.com dyndns-free.com dyndns-home.com dyndns-ip.com dyndns-mail.com dyndns-office.com dyndns-pics.com dyndns-remote.com dyndns-server.com dyndns-web.com dyndns-wiki.com dyndns-work.com dyndns.biz dyndns.dappnode.io dyndns.ddnss.de dyndns.info dyndns.org dyndns.tv dyndns.ws dyndns1.de dyndnssec.de dynns.com dynserv.org dynu.net dynuddns.com dynuddns.net dynuhosting.com dynv6.net dyroy.no e.bg e.id e.se e12.ve e164.arpa e2b.app e4.cz east-kazakhstan.su eastasia-01.azurewebsites.net eastasia.azurestaticapps.net eastasiastage-01.azurewebsites.net eastus-01.azurewebsites.net eastus2-01.azurewebsites.net eastus2.azurestaticapps.net eastus2euap-01.azurewebsites.net eastus3-01.azurewebsites.net easypanel.app easypanel.host eating-organic.net eaton.mi.us ebetsu.hokkaido.jp ebina.kanagawa.jp ebino.miyazaki.jp ebiz.tw ec.cc echizen.fukui.jp ecn.br eco.bj eco.br ecologia.bo ecommerce-shop.pl econo.bj economia.bo ed.ao ed.ci ed.cr ed.jp edgecompute.app edgekey-staging.net edgekey.net edgestack.me edgesuite-staging.net edgesuite.net editor-canvas-dev.weweb.app editor-canvas.weweb.app editorx.io edogawa.tokyo.jp edu.ac edu.af edu.al edu.ao edu.ar edu.au edu.az edu.ba edu.bb edu.bd edu.bh edu.bi edu.bj edu.bm edu.bn edu.bo edu.br edu.bs edu.bt edu.bz edu.ci edu.cn edu.co edu.cu edu.cv edu.cw edu.dm edu.do edu.dz edu.ec edu.ee edu.eg edu.es edu.et edu.eu.org edu.fj edu.fm edu.gd edu.ge edu.gh edu.gi edu.gl edu.gn edu.gp edu.gr edu.gt edu.gu edu.gy edu.hk edu.hn edu.ht edu.in edu.io edu.iq edu.it edu.jo edu.kg edu.kh edu.ki edu.km edu.kn edu.kp edu.krd edu.kw edu.ky edu.kz edu.la edu.lb edu.lc edu.lk edu.lr edu.ls edu.lv edu.ly edu.me edu.mg edu.mk edu.ml edu.mn edu.mo edu.ms edu.mt edu.mv edu.mw edu.mx edu.my edu.mz edu.ng edu.ni edu.nr edu.om edu.pa edu.pe edu.pf edu.ph edu.pk edu.pl edu.pn edu.pr edu.ps edu.pt edu.py edu.qa edu.rs edu.ru edu.sa edu.sb edu.sc edu.sd edu.sg edu.sl edu.sn edu.so edu.ss edu.st edu.sv edu.sy edu.tj edu.tm edu.to edu.tr edu.tt edu.tw edu.ua edu.ug edu.uy edu.vc edu.ve edu.vg edu.vn edu.vu edu.ws edu.ye edu.za edu.zm educator.aero edugit.io ee.cd ee.eu.org eek.jp eero-stage.online eero.online egersund.no egoism.jp ehime.jp eid.no eidfjord.no eidsberg.no eidskog.no eidsvoll.no eigersund.no eiheiji.fukui.jp ekloges.cy elastic.k2.cloud elasticbeanstalk.com elblag.pl elementor.cloud elementor.cool elf.site eliv-api.kr eliv-cdn.kr eliv-dns.kr elk.pl elverum.no emb.kw embaixada.st embetsu.hokkaido.jp emergency.aero emergent.cloud emergent.host emilia-romagna.it emiliaromagna.it emp.br emprende.ve empresa.bo emr.it emrappui-prod.af-south-1.amazonaws.com emrappui-prod.ap-east-1.amazonaws.com emrappui-prod.ap-northeast-1.amazonaws.com emrappui-prod.ap-northeast-2.amazonaws.com emrappui-prod.ap-northeast-3.amazonaws.com emrappui-prod.ap-south-1.amazonaws.com emrappui-prod.ap-south-2.amazonaws.com emrappui-prod.ap-southeast-1.amazonaws.com emrappui-prod.ap-southeast-2.amazonaws.com emrappui-prod.ap-southeast-3.amazonaws.com emrappui-prod.ap-southeast-4.amazonaws.com emrappui-prod.ca-central-1.amazonaws.com emrappui-prod.ca-west-1.amazonaws.com emrappui-prod.cn-north-1.amazonaws.com.cn emrappui-prod.cn-northwest-1.amazonaws.com.cn emrappui-prod.eu-central-1.amazonaws.com emrappui-prod.eu-central-2.amazonaws.com emrappui-prod.eu-north-1.amazonaws.com emrappui-prod.eu-south-1.amazonaws.com emrappui-prod.eu-south-2.amazonaws.com emrappui-prod.eu-west-1.amazonaws.com emrappui-prod.eu-west-2.amazonaws.com emrappui-prod.eu-west-3.amazonaws.com emrappui-prod.il-central-1.amazonaws.com emrappui-prod.me-central-1.amazonaws.com emrappui-prod.me-south-1.amazonaws.com emrappui-prod.sa-east-1.amazonaws.com emrappui-prod.us-east-1.amazonaws.com emrappui-prod.us-east-2.amazonaws.com emrappui-prod.us-gov-east-1.amazonaws.com emrappui-prod.us-gov-west-1.amazonaws.com emrappui-prod.us-west-1.amazonaws.com emrappui-prod.us-west-2.amazonaws.com emrnotebooks-prod.af-south-1.amazonaws.com emrnotebooks-prod.ap-east-1.amazonaws.com emrnotebooks-prod.ap-northeast-1.amazonaws.com emrnotebooks-prod.ap-northeast-2.amazonaws.com emrnotebooks-prod.ap-northeast-3.amazonaws.com emrnotebooks-prod.ap-south-1.amazonaws.com emrnotebooks-prod.ap-south-2.amazonaws.com emrnotebooks-prod.ap-southeast-1.amazonaws.com emrnotebooks-prod.ap-southeast-2.amazonaws.com emrnotebooks-prod.ap-southeast-3.amazonaws.com emrnotebooks-prod.ap-southeast-4.amazonaws.com emrnotebooks-prod.ca-central-1.amazonaws.com emrnotebooks-prod.ca-west-1.amazonaws.com emrnotebooks-prod.cn-north-1.amazonaws.com.cn emrnotebooks-prod.cn-northwest-1.amazonaws.com.cn emrnotebooks-prod.eu-central-1.amazonaws.com emrnotebooks-prod.eu-central-2.amazonaws.com emrnotebooks-prod.eu-north-1.amazonaws.com emrnotebooks-prod.eu-south-1.amazonaws.com emrnotebooks-prod.eu-south-2.amazonaws.com emrnotebooks-prod.eu-west-1.amazonaws.com emrnotebooks-prod.eu-west-2.amazonaws.com emrnotebooks-prod.eu-west-3.amazonaws.com emrnotebooks-prod.il-central-1.amazonaws.com emrnotebooks-prod.me-central-1.amazonaws.com emrnotebooks-prod.me-south-1.amazonaws.com emrnotebooks-prod.sa-east-1.amazonaws.com emrnotebooks-prod.us-east-1.amazonaws.com emrnotebooks-prod.us-east-2.amazonaws.com emrnotebooks-prod.us-gov-east-1.amazonaws.com emrnotebooks-prod.us-gov-west-1.amazonaws.com emrnotebooks-prod.us-west-1.amazonaws.com emrnotebooks-prod.us-west-2.amazonaws.com emrstudio-prod.af-south-1.amazonaws.com emrstudio-prod.ap-east-1.amazonaws.com emrstudio-prod.ap-northeast-1.amazonaws.com emrstudio-prod.ap-northeast-2.amazonaws.com emrstudio-prod.ap-northeast-3.amazonaws.com emrstudio-prod.ap-south-1.amazonaws.com emrstudio-prod.ap-south-2.amazonaws.com emrstudio-prod.ap-southeast-1.amazonaws.com emrstudio-prod.ap-southeast-2.amazonaws.com emrstudio-prod.ap-southeast-3.amazonaws.com emrstudio-prod.ap-southeast-4.amazonaws.com emrstudio-prod.ca-central-1.amazonaws.com emrstudio-prod.ca-west-1.amazonaws.com emrstudio-prod.cn-north-1.amazonaws.com.cn emrstudio-prod.cn-northwest-1.amazonaws.com.cn emrstudio-prod.eu-central-1.amazonaws.com emrstudio-prod.eu-central-2.amazonaws.com emrstudio-prod.eu-north-1.amazonaws.com emrstudio-prod.eu-south-1.amazonaws.com emrstudio-prod.eu-south-2.amazonaws.com emrstudio-prod.eu-west-1.amazonaws.com emrstudio-prod.eu-west-2.amazonaws.com emrstudio-prod.eu-west-3.amazonaws.com emrstudio-prod.il-central-1.amazonaws.com emrstudio-prod.me-central-1.amazonaws.com emrstudio-prod.me-south-1.amazonaws.com emrstudio-prod.sa-east-1.amazonaws.com emrstudio-prod.us-east-1.amazonaws.com emrstudio-prod.us-east-2.amazonaws.com emrstudio-prod.us-gov-east-1.amazonaws.com emrstudio-prod.us-gov-west-1.amazonaws.com emrstudio-prod.us-west-1.amazonaws.com emrstudio-prod.us-west-2.amazonaws.com en.it ena.gifu.jp encoreapi.com encr.app endofinternet.net endofinternet.org endoftheinternet.org enebakk.no enf.br eng.br eng.ec eng.jo eng.pro engerdal.no engine.aero engineer.aero eniwa.hokkaido.jp enna.it ens.tn enscaled.sg ent.platform.sh enterprisecloud.nu entertainment.aero entrypages.net equipment.aero er.in erimo.hokkaido.jp erotica.hu erotika.hu erp.dev es-1.axarnet.cloud es.eu.org es.gov.br es.kr es.leg.br esan.hokkaido.jp esashi.hokkaido.jp esm.ec esp.br est-a-la-maison.com est-a-la-masion.com est-le-patron.com est-mon-blogueur.com est.pr etajima.hiroshima.jp etc.br eti.br etne.no etnedal.no eu-1.evennode.com eu-2.evennode.com eu-3.evennode.com eu-4.evennode.com eu-central-1.elasticbeanstalk.com eu-central-2.elasticbeanstalk.com eu-north-1.elasticbeanstalk.com eu-south-1.elasticbeanstalk.com eu-south-2.elasticbeanstalk.com eu-west-1.convex.cloud eu-west-1.convex.site eu-west-1.elasticbeanstalk.com eu-west-2.elasticbeanstalk.com eu-west-3.elasticbeanstalk.com eu.cc eu.com eu.encoway.cloud eu.int eu.meteorapp.com eu.ngrok.io eu.org eu.platform.sh eu.pythonanywhere.com eu.smithbox.dev eu.vesence.app eu1-plenit.com eun.eg eureka.zone eurodir.ru evenassi.no evenes.no evje-og-hornnes.no exchange.aero exe.xyz execute-api.af-south-1.amazonaws.com execute-api.ap-east-1.amazonaws.com execute-api.ap-northeast-1.amazonaws.com execute-api.ap-northeast-2.amazonaws.com execute-api.ap-northeast-3.amazonaws.com execute-api.ap-south-1.amazonaws.com execute-api.ap-south-2.amazonaws.com execute-api.ap-southeast-1.amazonaws.com execute-api.ap-southeast-2.amazonaws.com execute-api.ap-southeast-3.amazonaws.com execute-api.ap-southeast-4.amazonaws.com execute-api.ap-southeast-5.amazonaws.com execute-api.ca-central-1.amazonaws.com execute-api.ca-west-1.amazonaws.com execute-api.cn-north-1.amazonaws.com.cn execute-api.cn-northwest-1.amazonaws.com.cn execute-api.eu-central-1.amazonaws.com execute-api.eu-central-2.amazonaws.com execute-api.eu-north-1.amazonaws.com execute-api.eu-south-1.amazonaws.com execute-api.eu-south-2.amazonaws.com execute-api.eu-west-1.amazonaws.com execute-api.eu-west-2.amazonaws.com execute-api.eu-west-3.amazonaws.com execute-api.il-central-1.amazonaws.com execute-api.me-central-1.amazonaws.com execute-api.me-south-1.amazonaws.com execute-api.sa-east-1.amazonaws.com execute-api.us-east-1.amazonaws.com execute-api.us-east-2.amazonaws.com execute-api.us-gov-east-1.amazonaws.com execute-api.us-gov-west-1.amazonaws.com execute-api.us-west-1.amazonaws.com execute-api.us-west-2.amazonaws.com exnet.su experts-comptables.fr expo.app express.aero ezproxy.kuleuven.be f.bg f.se f5.si faable.link fakefur.jp fam.pk familyds.com familyds.net familyds.org fantasyleague.cc far.br farsund.no fashionstore.jp fastedge.app fastly-edge.com fastly-terrarium.com fastlylb.net fastvps-server.com fastvps.host fastvps.site fauske.no fbx-os.fr fbxos.fr fc.it fe.it federation.aero fedje.no fedorainfracloud.org fedorapeople.org feedback.ac feira.br fem.jp fentiger.mythic-beasts.com fermo.it ferrara.it ferrite.run feste-ip.net fet.no fetsund.no fg.it fh-muenster.io fh.se fhs.no fhsk.se fhv.se fi.cloudplatform.fi fi.cr fi.eu.org fi.it fie.ee figma-gov.site figma.site file.core.usgovcloudapi.net file.core.windows.net filegear-sg.me filegear.me film.hu fin.ec fin.in fin.tn finnoy.no firebaseapp.com firenze.it firewall-gateway.com firewall-gateway.de firewall-gateway.net firewalledreplit.co firm.dk firm.ht firm.in firm.nf firm.ng firm.ro firm.ve fitjar.no fj.cn fj.kg fjaler.no fjell.no fl.us fla.no flakstad.no flatanger.no fldrv.com flekkefjord.no flesberg.no flier.jp flight.aero flog.br flop.jp floppy.jp flora.no florence.it floripa.br floro.no flt.cloud.muni.cz flutterflow.app fly.dev flypod.page fm.br fm.it fm.jo fm.no fn.amba.host fnc.fr-par.scw.cloud fnd.br foggia.it folkebibl.no folldal.no fool.jp for-better.biz for-more.biz for-our.info for-some.biz for-the.biz forde.no forgeblocks.com forgot.her.name forgot.his.name forks.wa.us forli-cesena.it forlicesena.it forms.ac forsand.no fortal.br forum.hu forumz.info fosnes.no fot.br fot.ec foundable.app foz.br fr-1.paas.massivegrid.net fr-par-1.baremetal.scw.cloud fr-par-2.baremetal.scw.cloud fr.eu.org fr.it fra1-de.cloudjiffy.net frame.awenusercontent.com frame.claudeusercontent.com framer.ai framer.app framer.media framer.photos framer.website framer.wiki framercanvas.com framersandbox.com frana.no francecentral-01.azurewebsites.net francesouth-01.azurewebsites.net fredrikstad.no freebox-os.com freebox-os.fr freeboxos.com freeboxos.fr freeddns.org freeddns.us freedesktop.org freemyip.com freesite.host freetls.fastly.net freight.aero frenchkiss.jp freshasite.com friuli-v-giulia.it friuli-ve-giulia.it friuli-vegiulia.it friuli-venezia-giulia.it friuli-veneziagiulia.it friuli-vgiulia.it friuliv-giulia.it friulive-giulia.it friulivegiulia.it friulivenezia-giulia.it friuliveneziagiulia.it friulivgiulia.it frmr.app frmr.build frmr.link frmr.run frogn.no froland.no from-ak.com from-al.com from-ar.com from-az.net from-ca.com from-co.net from-ct.com from-dc.com from-de.com from-fl.com from-ga.com from-hi.com from-ia.com from-id.com from-il.com from-in.com from-ks.com from-ky.com from-la.net from-ma.com from-md.com from-me.org from-mi.com from-mn.com from-mo.com from-ms.com from-mt.com from-nc.com from-nd.com from-ne.com from-nh.com from-nj.com from-nm.com from-nv.com from-ny.net from-oh.com from-ok.com from-or.com from-pa.com from-pr.com from-ri.com from-sc.com from-sd.com from-tn.com from-tx.com from-ut.com from-va.com from-vt.com from-wa.com from-wi.com from-wv.com from-wy.com from.hr from.tv frontend.encr.app frosinone.it frosta.no froya.no fs.kg fspages.org fst.br ftpaccess.cc fuchu.hiroshima.jp fuchu.tokyo.jp fuchu.toyama.jp fudai.iwate.jp fuefuki.yamanashi.jp fuel.aero fuettertdasnetz.de fuji.shizuoka.jp fujieda.shizuoka.jp fujiidera.osaka.jp fujikawa.shizuoka.jp fujikawa.yamanashi.jp fujikawaguchiko.yamanashi.jp fujimi.nagano.jp fujimi.saitama.jp fujimino.saitama.jp fujinomiya.shizuoka.jp fujioka.gunma.jp fujisato.akita.jp fujisawa.iwate.jp fujisawa.kanagawa.jp fujishiro.ibaraki.jp fujiyoshida.yamanashi.jp fukagawa.hokkaido.jp fukaya.saitama.jp fukuchi.fukuoka.jp fukuchiyama.kyoto.jp fukudomi.saga.jp fukui.fukui.jp fukui.jp fukumitsu.toyama.jp fukuoka.jp fukuroi.shizuoka.jp fukusaki.hyogo.jp fukushima.fukushima.jp fukushima.hokkaido.jp fukushima.jp fukuyama.hiroshima.jp funabashi.chiba.jp funagata.yamagata.jp funahashi.toyama.jp functions.fnc.fr-par.scw.cloud funnels.cx fuoisku.no fuossko.no furano.hokkaido.jp furry.biz furubira.hokkaido.jp furudono.fukushima.jp furukawa.miyagi.jp fusa.no fusebase.site fuso.aichi.jp fussa.tokyo.jp futaba.fukushima.jp futsu.nagasaki.jp futtsu.chiba.jp futurehosting.at futuremailing.at fvg.it fylkesbibl.no fyresdal.no g.bg g.se g12.br ga.us gadget.app gadget.host gaivuotna.no gal.ec galsa.no gamagori.aichi.jp game-host.org game-server.cc game.tw games.hu gamo.shiga.jp gamvik.no gangaviika.no gangwon.kr gaular.no gausdal.no gb.net gc.ca gcorecdn.com gcp.databricksapps.com gd.cn gda.pl gdansk.pl gdynia.pl ge.it geek.nz geekgalaxy.com gehirn.ne.jp geisei.kochi.jp gen.in gen.mi.us gen.ng gen.nz gen.tr genkai.saga.jp genoa.it genova.it gentapps.com gentlentapis.com geo.br georgia.su germanynorth-01.azurewebsites.net germanywestcentral-01.azurewebsites.net getadri.app getmyip.com gets-it.net ggf.br ggff.net gh.srv.us gialai.vn giehtavuoatna.no gielda.no gifu.gifu.jp gifu.jp gig-harbor.wa.us giize.com gildeskal.no ginan.gifu.jp ginowan.okinawa.jp ginoza.okinawa.jp ginta.page girlfriend.jp girly.jp giske.no git-pages.rit.edu git-repos.de gitbook.io github.app github.io githubpreview.dev githubusercontent.com gitlab.io gitmoap.page gitpage.si gjemnes.no gjerdrum.no gjerstad.no gjesdal.no gjovik.no gkp.pk gl.srv.us gleeze.com glideos.app gliding.aero glitch.me gliwice.pl global.prod.fastly.net global.ssl.fastly.net glogow.pl gloomy.jp gloppen.no glug.org.uk gmina.pl gniezno.pl go.amba.host go.biz.ng go.ci go.cr go.dyndns.org go.gov.br go.id go.it go.jp go.ke go.kr go.leg.br go.th go.tj go.tz go.ug gob.ar gob.bo gob.cl gob.cu gob.do gob.ec gob.es gob.gt gob.hn gob.mx gob.ni gob.pa gob.pe gob.pk gob.sv gob.ve gobo.wakayama.jp godaddysites.com godo.gifu.jp gog.pk goiania.br goip.de gojome.akita.jp gok.pk gokase.miyazaki.jp gol.no golffan.us gonna.jp gonohe.aomori.jp googleapis.com googlecode.com gop.pk gorizia.it gorlice.pl gos.pk gose.nara.jp gosen.niigata.jp goshiki.hyogo.jp gotdns.ch gotdns.com gotdns.org gotemba.shizuoka.jp goto.nagasaki.jp gotpantheon.com gotsu.shimane.jp goupile.fr gouv.ci gouv.fr gouv.ht gouv.km gouv.ml gouv.sn gov.ac gov.ae gov.af gov.al gov.ao gov.ar gov.as gov.au gov.az gov.ba gov.bb gov.bd gov.bf gov.bh gov.bm gov.bn gov.br gov.bs gov.bt gov.bw gov.by gov.bz gov.cd gov.cl gov.cm gov.cn gov.co gov.cx gov.cy gov.cz gov.de gov.dm gov.do gov.dz gov.ec gov.ee gov.eg gov.et gov.fj gov.gd gov.ge gov.gh gov.gi gov.gn gov.gr gov.gu gov.gy gov.hk gov.ie gov.il gov.in gov.io gov.iq gov.ir gov.it gov.jo gov.kg gov.kh gov.ki gov.km gov.kn gov.kp gov.kw gov.kz gov.la gov.lb gov.lc gov.lk gov.lr gov.ls gov.lt gov.lv gov.ly gov.ma gov.me gov.mg gov.mk gov.ml gov.mn gov.mo gov.mr gov.ms gov.mu gov.mv gov.mw gov.my gov.mz gov.na gov.nc.tr gov.ng gov.nl gov.nr gov.om gov.ph gov.pk gov.pl gov.pn gov.pr gov.ps gov.pt gov.pw gov.py gov.qa gov.rs gov.ru gov.rw gov.sa gov.sb gov.sc gov.scot gov.sd gov.sg gov.sh gov.sl gov.so gov.ss gov.sx gov.sy gov.tj gov.tl gov.tm gov.tn gov.to gov.tr gov.tt gov.tw gov.ua gov.ug gov.uk gov.vc gov.ve gov.vn gov.ws gov.ye gov.za gov.zm gov.zw government.aero govt.nz gr.com gr.eu.org gr.it gr.jp grafana-dev.net grajewo.pl gran.no grane.no granvin.no graphic.design gratangen.no grayjayleagues.com greater.jp grebedoc.dev greta.fr greybull.site grimstad.no griw.gov.pl grok.me groks-the.info groks-this.info grondar.za grong.no grosseto.it groundhandling.aero group.aero grozny.ru grozny.su grp.lk gru.br grue.no gs.aa.no gs.ah.no gs.bu.no gs.cn gs.fm.no gs.hl.no gs.hm.no gs.jan-mayen.no gs.mr.no gs.nl.no gs.nt.no gs.of.no gs.ol.no gs.oslo.no gs.rl.no gs.sf.no gs.st.no gs.svalbard.no gs.tm.no gs.tr.no gs.va.no gs.vf.no gsj.bz gsm.pl gu.cc gu.us guam.gu gub.uy gujarat.in gujo.gifu.jp gulen.no gunma.jp guovdageaidnu.no gushikami.okinawa.jp gv.ao gv.at gv.uy gv.vc gwangju.kr gx.cn gye.ec gyeongbuk.kr gyeonggi.kr gyeongnam.kr gyokuto.kumamoto.jp gz.cn h.bg h.se ha.cn ha.no habikino.osaka.jp habmer.no haboro.hokkaido.jp hacca.jp hachijo.tokyo.jp hachinohe.aomori.jp hachioji.tokyo.jp hachirogata.akita.jp hackclub.app hadano.kanagawa.jp hadsel.no haebaru.okinawa.jp haga.tochigi.jp hagebostad.no hagi.yamaguchi.jp hagiang.vn haibara.shizuoka.jp haiduong.vn haiphong.vn hakata.fukuoka.jp hakodate.hokkaido.jp hakone.kanagawa.jp hakuba.nagano.jp hakui.ishikawa.jp hakusan.ishikawa.jp halden.no half.host halfmoon.jp halsa.no ham-radio-op.net hamada.shimane.jp hamamatsu.shizuoka.jp hamar.no hamaroy.no hamatama.saga.jp hamatonbetsu.hokkaido.jp hammarfeasta.no hammerfest.no hamura.tokyo.jp hanam.vn hanamaki.iwate.jp hanamigawa.chiba.jp hanawa.fukushima.jp handa.aichi.jp handcrafted.jp hanggliding.aero hannan.osaka.jp hanno.saitama.jp hanoi.vn hanyu.saitama.jp hapmir.no happou.akita.jp hara.nagano.jp haram.no hareid.no harima.hyogo.jp harstad.no hasama.oita.jp hasami.nagasaki.jp hashbang.sh hashikami.aomori.jp hashima.gifu.jp hashimoto.wakayama.jp hasuda.saitama.jp hasura-app.io hasura.app hasvik.no hateblo.jp hatenablog.com hatenablog.jp hatenadiary.com hatenadiary.jp hatenadiary.org hatinh.vn hatogaya.saitama.jp hatoyama.saitama.jp hatsukaichi.hiroshima.jp hattfjelldal.no haugesund.no haugiang.vn hayakawa.yamanashi.jp hayashima.okayama.jp hazu.aichi.jp hb.cldmail.ru hb.cn he.cn health-carereform.com health.nz health.vn heavy.jp heguri.nara.jp heimdns.de heimdns.online heiyu.space hekinan.aichi.jp helioho.st heliohost.us hemne.no hemnes.no hemsedal.no hepforge.org her.jp herad.no hercules-dev.com here-apps.io here-for-more.info here.now herokuapp.com heroy.more-og-romsdal.no heroy.nordland.no heteml.net heyflow.page heyflow.site hf.space hi.cn hi.us hicam.net hichiso.gifu.jp hida.gifu.jp hidaka.hokkaido.jp hidaka.kochi.jp hidaka.saitama.jp hidaka.wakayama.jp hidns.cc hidns.co hidns.vip higashi.fukuoka.jp higashi.fukushima.jp higashi.okinawa.jp higashiagatsuma.gunma.jp higashichichibu.saitama.jp higashihiroshima.hiroshima.jp higashiizu.shizuoka.jp higashiizumo.shimane.jp higashikagawa.kagawa.jp higashikagura.hokkaido.jp higashikawa.hokkaido.jp higashikurume.tokyo.jp higashimatsushima.miyagi.jp higashimatsuyama.saitama.jp higashimurayama.tokyo.jp higashinaruse.akita.jp higashine.yamagata.jp higashiomi.shiga.jp higashiosaka.osaka.jp higashishirakawa.gifu.jp higashisumiyoshi.osaka.jp higashitsuno.kochi.jp higashiura.aichi.jp higashiyama.kyoto.jp higashiyamato.tokyo.jp higashiyodogawa.osaka.jp higashiyoshino.nara.jp hiho.jp hiji.oita.jp hikari.yamaguchi.jp hikawa.shimane.jp hikimi.shimane.jp hikone.shiga.jp himeji.hyogo.jp himeshima.oita.jp himi.toyama.jp hino.tokyo.jp hino.tottori.jp hinode.tokyo.jp hinohara.tokyo.jp hioki.kagoshima.jp hippy.jp hirado.nagasaki.jp hiraizumi.iwate.jp hirakata.osaka.jp hiranai.aomori.jp hirara.okinawa.jp hirata.fukushima.jp hiratsuka.kanagawa.jp hiraya.nagano.jp hirogawa.wakayama.jp hirokawa.fukuoka.jp hirono.fukushima.jp hirono.iwate.jp hiroo.hokkaido.jp hirosaki.aomori.jp hiroshima.jp hisayama.fukuoka.jp hita.oita.jp hitachi.ibaraki.jp hitachinaka.ibaraki.jp hitachiomiya.ibaraki.jp hitachiota.ibaraki.jp hitra.no hizen.saga.jp hjartdal.no hjelmeland.no hk.cn hk.com hk.org hl.cn hl.no hlx.live hlx.page hm.no hn.cn hoabinh.vn hobby-site.com hobby-site.org hobol.no hof.no hofu.yamaguchi.jp hokkaido.jp hokksund.no hokuryu.hokkaido.jp hokuto.hokkaido.jp hokuto.yamanashi.jp hol.no hole.no holmestrand.no holtalen.no holy.jp home-webserver.de home.arpa home.dyndns.org home64.de homebuilt.aero homedns.org homeftp.net homeftp.org homeip.net homelinux.com homelinux.net homelinux.org homesecuritymac.com homesecuritypc.com homesklep.pl homeunix.com homeunix.net homeunix.org honai.ehime.jp honbetsu.hokkaido.jp honefoss.no hongo.hiroshima.jp honjo.akita.jp honjo.saitama.jp honjyo.akita.jp hoplix.shop hopto.me hopto.org hoquiam.wa.us hornindal.no horokanai.hokkaido.jp horonobe.hokkaido.jp horten.no hosp.uk hosted-by-files.com hostedpi.com hostilo.page hosting-cluster.nl hosting.agentlab.page hosting.agentlab.run hostney.app hostney.cloud hostyhosting.io hotel.hu hotel.lk hotel.tz hotelwithflight.com hoyanger.no hoylandet.no hr.eu.org hra.health hrsn.dev hs.kr hstgr.cloud html2site.com httpbin.org hu.eu.org hu.net hue.vn huissier-justice.fr hungry.jp hungyen.vn hurdal.no hurum.no hvaler.no hyllestad.no hyogo.jp hypernode.io hyuga.miyazaki.jp i.bg i.ng i.ph i.se i234.me ia.bo ia.br ia.us ia.ve iamallama.com ibara.okayama.jp ibaraki.ibaraki.jp ibaraki.jp ibaraki.osaka.jp ibestad.no ibigawa.gifu.jp ibr.ec ibxos.it ic.gov.pl ichiba.tokushima.jp ichihara.chiba.jp ichikai.tochigi.jp ichikawa.chiba.jp ichikawa.hyogo.jp ichikawamisato.yamanashi.jp ichinohe.iwate.jp ichinomiya.aichi.jp ichinomiya.chiba.jp ichinoseki.iwate.jp icp0.io icp1.io icurus.jp id.au id.bd id.cv id.firewalledreplit.co id.fj id.forgerock.io id.ir id.lv id.ly id.repl.co id.replit.app id.us id.vn ide.kyoto.jp idf.il idrett.no idv.hk idv.tw ie.eu.org if.ua ifr.fr-par.scw.cloud ifr.nl-ams.scw.cloud ifr.pl-waw.scw.cloud iglesias-carbonia.it iglesiascarbonia.it iheya.okinawa.jp iida.nagano.jp iide.yamagata.jp iijima.nagano.jp iitate.fukushima.jp iiyama.nagano.jp iizuka.fukuoka.jp iizuna.nagano.jp ikaruga.nara.jp ikata.ehime.jp ikawa.akita.jp ikeda.fukui.jp ikeda.gifu.jp ikeda.hokkaido.jp ikeda.nagano.jp ikeda.osaka.jp iki.fi iki.nagasaki.jp ikoma.nara.jp ikusaka.nagano.jp il-central-1.elasticbeanstalk.com il.eu.org il.us ilawa.pl iliadboxos.it ilovecollege.info im.it imabari.ehime.jp imakane.hokkaido.jp imari.saga.jp imb.br imizu.toyama.jp imperia.it in-addr.arpa in-berlin.de in-brb.de in-butter.de in-dsl.de in-dsl.net in-dsl.org in-the-band.net in-vpn.de in-vpn.net in-vpn.org in.eu.org in.net in.ngrok.io in.ni in.rs in.th in.ua in.us ina.ibaraki.jp ina.nagano.jp ina.saitama.jp inabe.mie.jp inagawa.hyogo.jp inagi.tokyo.jp inami.toyama.jp inami.wakayama.jp inashiki.ibaraki.jp inatsuki.fukuoka.jp inawashiro.fukushima.jp inazawa.aichi.jp inc.hk incheon.kr ind.br ind.gt ind.in ind.kw ind.tn independent-commission.uk independent-inquest.uk independent-inquiry.uk independent-panel.uk independent-review.uk inderoy.no indevs.in indiasouthcentral-01.azurewebsites.net indigena.bo indonesiacentral-01.azurewebsites.net industria.bo ine.kyoto.jp inf.br inf.cu inf.mk inf.ua info.az info.bb info.bd info.bj info.bo info.cx info.ec info.eg info.et info.fj info.gu info.ht info.hu info.in info.ke info.ki info.la info.ls info.ml info.mv info.nf info.ni info.nr info.pl info.pr info.ro info.sd info.tn info.tr info.tt info.tz info.ve info.vn info.zm infusion-ai.cloud ing.pa ingatlan.hu ino.kochi.jp inst.ml instance.datadetect.com instances.spawn.cc insurance.aero int.apple int.ar int.az int.bo int.ci int.cv int.eu.org int.in int.la int.lk int.mv int.mw int.ni int.pt int.ru int.tj int.ve int.vn int.yt internet-dns.de internet.in intl.tn intouch.email inuyama.aichi.jp inzai.chiba.jp io.in io.kr io.noc.ruhr-uni-bochum.de io.vn iobb.net iopsys.se ip-ddns.com ip-dynamic.org ip.linodeusercontent.com ip6.arpa ipdisk.co.kr ipfs.io ipfs.nftstorage.link ipfs.storacha.link ipfs.w3s.link ipifony.net iptime.org ipv64.de ipv64.net iqhs.pl ir.md iran.liara.run iris.arpa iruma.saitama.jp is-a-anarchist.com is-a-blogger.com is-a-bookkeeper.com is-a-bruinsfan.org is-a-bulls-fan.com is-a-candidate.org is-a-caterer.com is-a-celticsfan.org is-a-chef.com is-a-chef.net is-a-chef.org is-a-conservative.com is-a-cpa.com is-a-cubicle-slave.com is-a-democrat.com is-a-designer.com is-a-doctor.com is-a-financialadvisor.com is-a-fullstack.dev is-a-geek.com is-a-geek.net is-a-geek.org is-a-good.dev is-a-green.com is-a-guru.com is-a-hard-worker.com is-a-hunter.com is-a-knight.org is-a-landscaper.com is-a-lawyer.com is-a-liberal.com is-a-libertarian.com is-a-linux-user.org is-a-llama.com is-a-musician.com is-a-nascarfan.com is-a-nurse.com is-a-painter.com is-a-patsfan.org is-a-personaltrainer.com is-a-photographer.com is-a-player.com is-a-republican.com is-a-rockstar.com is-a-socialist.com is-a-soxfan.org is-a-student.com is-a-teacher.com is-a-techie.com is-a-therapist.com is-a.dev is-a.si is-an-accountant.com is-an-actor.com is-an-actress.com is-an-anarchist.com is-an-artist.com is-an-engineer.com is-an-entertainer.com is-by.us is-certified.com is-cool.dev is-found.org is-gone.com is-into-anime.com is-into-cars.com is-into-cartoons.com is-into-games.com is-leet.com is-local.org is-lost.org is-not-a.dev is-not-certified.com is-saved.org is-slick.com is-uberleet.com is-very-bad.org is-very-evil.org is-very-good.org is-very-nice.org is-very-sweet.org is-with-theband.com is.eu.org is.gov.pl is.here.io is.it isa-geek.com isa-geek.net isa-geek.org isa-hockeynut.com isa.kagoshima.jp isa.us isahaya.nagasaki.jp ise.mie.jp isehara.kanagawa.jp isen.kagoshima.jp isernia.it iserv.dev iserv.host iservschule.de isesaki.gunma.jp ishigaki.okinawa.jp ishikari.hokkaido.jp ishikawa.fukushima.jp ishikawa.jp ishikawa.okinawa.jp ishinomaki.miyagi.jp isla.pr ispmanager.name israelcentral-01.azurewebsites.net israelnorthwest-01.azurewebsites.net isshiki.aichi.jp issmarterthanyou.com isteingeek.de istmein.de isumi.chiba.jp it.ao it.bd it.com it.eu.org it.kr it1.eur.aruba.jenv-aruba.cloud it1.jenv-aruba.cloud itabashi.tokyo.jp itako.ibaraki.jp itakura.gunma.jp italynorth-01.azurewebsites.net itami.hyogo.jp itano.tokushima.jp itayanagi.aomori.jp itcouldbewor.se itigo.jp ito.shizuoka.jp itoigawa.niigata.jp itoman.okinawa.jp its.me ivano-frankivsk.ua ivanovo.su iveland.no ivgu.no ivory.ne.jp iwade.wakayama.jp iwafune.tochigi.jp iwaizumi.iwate.jp iwaki.fukushima.jp iwakuni.yamaguchi.jp iwakura.aichi.jp iwama.ibaraki.jp iwamizawa.hokkaido.jp iwanai.hokkaido.jp iwanuma.miyagi.jp iwata.shizuoka.jp iwate.iwate.jp iwate.jp iwatsuki.saitama.jp iwi.nz iyo.ehime.jp iz.hr izena.okinawa.jp izu.shizuoka.jp izumi.kagoshima.jp izumi.osaka.jp izumiotsu.osaka.jp izumisano.osaka.jp izumizaki.fukushima.jp izumo.shimane.jp izumozaki.niigata.jp izunokuni.shizuoka.jp j.bg j.layershift.co.uk j.scaleforce.com.cy j.scaleforce.net jab.br jambyl.su jampa.br jan-mayen.no japaneast-01.azurewebsites.net japanwest-01.azurewebsites.net jaworzno.pl jc.neen.it jcloud-ver-jpc.ik-server.com jcloud.ik-server.com jcloud.kz jdevcloud.com jdf.br jed.wafaicloud.com jeez.jp jeju.kr jelastic.dogado.eu jelastic.saveincloud.net jelastic.team jele.cloud jele.club jele.host jele.io jele.site jelenia-gora.pl jellybean.jp jeonbuk.kr jeonnam.kr jessheim.no jevnaker.no jgora.pl jinsekikogen.hiroshima.jp jioindiacentral-01.azurewebsites.net jioindiawest-01.azurewebsites.net jl.cn jls-sto1.elastx.net jls-sto2.elastx.net jls-sto3.elastx.net joboji.iwate.jp joetsu.niigata.jp jogasz.hu johana.toyama.jp joinmc.link joinville.br jolster.no jondal.no jor.br jorpeland.no joso.ibaraki.jp jote.cloud jotelulu.cloud journal.aero journalist.aero jouwweb.site joyo.kyoto.jp jozi.biz jp.eu.org jp.jp4.object.ncpstorage.com jp.jp4.object.private.ncpstorage.com jp.jp5.object.ncpstorage.com jp.jp5.object.private.ncpstorage.com jp.net jp.ngrok.io jp.object.ncpstorage.com jp.object.private.ncpstorage.com jpn.com jpn.org js.cn js.org js.wpenginepowered.com ju.mp jur.pro jus.br jx.cn k.bg k.se k12.ak.us k12.al.us k12.ar.us k12.as.us k12.az.us k12.ca.us k12.co.us k12.ct.us k12.dc.us k12.ec k12.fl.us k12.ga.us k12.gu.us k12.ia.us k12.id.us k12.il k12.il.us k12.in.us k12.ks.us k12.ky.us k12.la.us k12.ma.us k12.md.us k12.me.us k12.mi.us k12.mn.us k12.mo.us k12.ms.us k12.mt.us k12.nc.us k12.ne.us k12.nh.us k12.nj.us k12.nm.us k12.nv.us k12.ny.us k12.oh.us k12.ok.us k12.or.us k12.pa.us k12.pr.us k12.sc.us k12.tn.us k12.tr k12.tx.us k12.ut.us k12.va.us k12.vi k12.vi.us k12.vt.us k12.wa.us k12.wi.us k12.wy.us k8s.fr-par.scw.cloud k8s.nl-ams.scw.cloud k8s.pl-waw.scw.cloud k8s.scw.cloud kaas.gg kadena.okinawa.jp kadogawa.miyazaki.jp kadoma.osaka.jp kafjord.no kafk.fr-par.scw.cloud kafk.nl-ams.scw.cloud kafk.pl-waw.scw.cloud kaga.ishikawa.jp kagami.kochi.jp kagamiishi.fukushima.jp kagamino.okayama.jp kagawa.jp kagoshima.jp kagoshima.kagoshima.jp kaho.fukuoka.jp kahoku.ishikawa.jp kahoku.yamagata.jp kai.yamanashi.jp kainan.tokushima.jp kainan.wakayama.jp kaisei.kanagawa.jp kaita.hiroshima.jp kaizuka.osaka.jp kakamigahara.gifu.jp kakegawa.shizuoka.jp kakinoki.shimane.jp kakogawa.hyogo.jp kakuda.miyagi.jp kalisz.pl kalmykia.ru kalmykia.su kaluga.su kamagaya.chiba.jp kamaishi.iwate.jp kamakura.kanagawa.jp kameoka.kyoto.jp kameyama.mie.jp kami.kochi.jp kami.miyagi.jp kamiamakusa.kumamoto.jp kamifurano.hokkaido.jp kamigori.hyogo.jp kamiichi.toyama.jp kamiizumi.saitama.jp kamijima.ehime.jp kamikawa.hokkaido.jp kamikawa.hyogo.jp kamikawa.saitama.jp kamikitayama.nara.jp kamikoani.akita.jp kamimine.saga.jp kaminokawa.tochigi.jp kaminoyama.yamagata.jp kamioka.akita.jp kamisato.saitama.jp kamishihoro.hokkaido.jp kamisu.ibaraki.jp kamisunagawa.hokkaido.jp kamitonda.wakayama.jp kamitsue.oita.jp kamo.kyoto.jp kamo.niigata.jp kamoenai.hokkaido.jp kamogawa.chiba.jp kanagawa.jp kanan.osaka.jp kanazawa.ishikawa.jp kanegasaki.iwate.jp kaneyama.fukushima.jp kaneyama.yamagata.jp kani.gifu.jp kanie.aichi.jp kanmaki.nara.jp kanna.gunma.jp kannami.shizuoka.jp kanonji.kagawa.jp kanoya.kagoshima.jp kanra.gunma.jp kanuma.tochigi.jp kanzaki.saga.jp kapsi.fi karacol.su karaganda.su karasjohka.no karasjok.no karasuyama.tochigi.jp karatsu.saga.jp karelia.su kariwa.niigata.jp kariya.aichi.jp karlsoy.no karmoy.no karpacz.pl kartuzy.pl karuizawa.nagano.jp karumai.iwate.jp kasahara.gifu.jp kasai.hyogo.jp kasama.ibaraki.jp kasamatsu.gifu.jp kasaoka.okayama.jp kashiba.nara.jp kashihara.nara.jp kashima.ibaraki.jp kashima.saga.jp kashiwa.chiba.jp kashiwara.osaka.jp kashiwazaki.niigata.jp kasserver.com kasuga.fukuoka.jp kasuga.hyogo.jp kasugai.aichi.jp kasukabe.saitama.jp kasumigaura.ibaraki.jp kasuya.fukuoka.jp kaszuby.pl katagami.akita.jp katano.osaka.jp katashina.gunma.jp katori.chiba.jp katowice.pl katsuragi.nara.jp katsuragi.wakayama.jp katsushika.tokyo.jp katsuura.chiba.jp katsuyama.fukui.jp kautokeino.no kawaba.gunma.jp kawachinagano.osaka.jp kawagoe.mie.jp kawagoe.saitama.jp kawaguchi.saitama.jp kawahara.tottori.jp kawai.iwate.jp kawai.nara.jp kawaiishop.jp kawajima.saitama.jp kawakami.nagano.jp kawakami.nara.jp kawakita.ishikawa.jp kawamata.fukushima.jp kawaminami.miyazaki.jp kawanabe.kagoshima.jp kawanehon.shizuoka.jp kawanishi.hyogo.jp kawanishi.nara.jp kawanishi.yamagata.jp kawara.fukuoka.jp kawasaki.miyagi.jp kawatana.nagasaki.jp kawaue.gifu.jp kawazu.shizuoka.jp kayabe.hokkaido.jp kazimierz-dolny.pl kazo.saitama.jp kazuno.akita.jp kdns.fr keenetic.io keenetic.link keenetic.name keenetic.pro keisen.fukuoka.jp keliweb.cloud kembuchi.hokkaido.jp kep.tr kepno.pl ketrzyn.pl keymachine.de keyport.wa.us keyword-on.net kg.kr kgdrop.com kh.ua khakassia.su khanhhoa.vn kharkiv.ua kharkov.ua kherson.ua khmelnitskiy.ua khmelnytskyi.ua khplay.nl khsj.cn kibichuo.okayama.jp kicks-ass.net kicks-ass.org kiengiang.vn kiev.ua kiho.mie.jp kihoku.ehime.jp kijo.miyazaki.jp kikirara.jp kikonai.hokkaido.jp kikuchi.kumamoto.jp kikugawa.shizuoka.jp kill.jp kilo.jp kiloapps.ai kiloapps.io kimino.wakayama.jp kimitsu.chiba.jp kimobetsu.hokkaido.jp kin.okinawa.jp kinghost.net kingston.wa.us kinko.kagoshima.jp kinokawa.wakayama.jp kira.aichi.jp kirara.st kirkenes.no kirovograd.ua kiryu.gunma.jp kisarazu.chiba.jp kishiwada.osaka.jp kiso.nagano.jp kisofukushima.nagano.jp kisosaki.mie.jp kita.kyoto.jp kita.osaka.jp kita.tokyo.jp kitaaiki.nagano.jp kitaakita.akita.jp kitadaito.okinawa.jp kitagata.gifu.jp kitagata.saga.jp kitagawa.kochi.jp kitagawa.miyazaki.jp kitahata.saga.jp kitahiroshima.hokkaido.jp kitakami.iwate.jp kitakata.fukushima.jp kitakata.miyazaki.jp kitami.hokkaido.jp kitamoto.saitama.jp kitanakagusuku.okinawa.jp kitashiobara.fukushima.jp kitaura.miyazaki.jp kitayama.wakayama.jp kiwa.mie.jp kiwi.nz kiyama.saga.jp kiyokawa.kanagawa.jp kiyosato.hokkaido.jp kiyose.tokyo.jp kiyosu.aichi.jp kizu.kyoto.jp kk5.uk klabu.no kleap.io klepp.no kliv.site klodzko.pl km.ua kmpsp.gov.pl knowsitall.info knx-server.net kobayashi.miyazaki.jp kobierzyce.pl kochi.jp kochi.kochi.jp kodaira.tokyo.jp kofu.yamanashi.jp koga.fukuoka.jp koga.ibaraki.jp koganei.tokyo.jp koge.tottori.jp koka.shiga.jp kokonoe.oita.jp kokubunji.tokyo.jp kolobrzeg.pl komae.tokyo.jp komagane.nagano.jp komaki.aichi.jp komatsu.ishikawa.jp komatsushima.tokushima.jp komforb.se kommunalforbund.se kommune.no komono.mie.jp komoro.nagano.jp komvux.se konan.aichi.jp konan.shiga.jp kongsberg.no kongsvinger.no konin.pl konskowola.pl konsulat.gov.pl kontum.vn konyvelo.hu koobin.events koori.fukushima.jp kop.id kopervik.no koreacentral-01.azurewebsites.net koreasouth-01.azurewebsites.net koriyama.fukushima.jp koryo.nara.jp kosai.shizuoka.jp kosaka.akita.jp kosei.shiga.jp koshigaya.saitama.jp koshimizu.hokkaido.jp koshu.yamanashi.jp kosuge.yamanashi.jp kota.aichi.jp koto.shiga.jp koto.tokyo.jp kotohira.kagawa.jp kotoura.tottori.jp kouhoku.saga.jp kounosu.saitama.jp kouyama.kagoshima.jp kouzushima.tokyo.jp koya.wakayama.jp koza.wakayama.jp kozagawa.wakayama.jp kozaki.chiba.jp kozow.com kppsp.gov.pl kr-naver-dev.ncloudstorage.com kr-naver-dev.website.ncloudstorage.com kr-naver.ncloudstorage.com kr-naver.website.ncloudstorage.com kr-private.gov-ncloudstorage.com kr-private.ncloudstorage.com kr.eu.org kr.gov-ncloudstorage.com kr.it kr.ncloudstorage.com kr.object.fin-ncloudstorage.com kr.object.gov-ncloudstorage.com kr.object.ncloudstorage.com kr.object.ncpstorage.com kr.object.private.fin-ncloudstorage.com kr.object.private.gov-ncloudstorage.com kr.object.private.ncloudstorage.com kr.object.private.ncpstorage.com kr.objectstorage.ncloud.com kr.ua kr.website.ncloudstorage.com kraanghke.no kragero.no krakow.pl krasnik.pl krasnodar.su krellian.net kristiansand.no kristiansund.no krodsherad.no krokstadelva.no kropyvnytskyi.ua krs.object.gov-ncloudstorage.com krs.object.private.gov-ncloudstorage.com krym.ua ks.ua ks.us kuchinotsu.nagasaki.jp kudamatsu.yamaguchi.jp kudoyama.wakayama.jp kui.hiroshima.jp kuji.iwate.jp kuju.oita.jp kujukuri.chiba.jp kuki.saitama.jp kuleuven.cloud kumagaya.saitama.jp kumakogen.ehime.jp kumamoto.jp kumamoto.kumamoto.jp kumano.hiroshima.jp kumano.mie.jp kumatori.osaka.jp kumejima.okinawa.jp kumenan.okayama.jp kumiyama.kyoto.jp kunigami.okinawa.jp kunimi.fukushima.jp kunisaki.oita.jp kunitachi.tokyo.jp kunitomi.miyazaki.jp kunneppu.hokkaido.jp kunohe.iwate.jp kurashiki.okayama.jp kurate.fukuoka.jp kure.hiroshima.jp kurgan.su kuriyama.hokkaido.jp kurobe.toyama.jp kurogi.fukuoka.jp kuroishi.aomori.jp kuroiso.tochigi.jp kuromatsunai.hokkaido.jp kuron.jp kurotaki.nara.jp kurume.fukuoka.jp kusatsu.gunma.jp kusatsu.shiga.jp kushima.miyazaki.jp kushimoto.wakayama.jp kushiro.hokkaido.jp kustanai.ru kustanai.su kusu.oita.jp kutchan.hokkaido.jp kutno.pl kuwana.mie.jp kuzumaki.iwate.jp kv.ua kvafjord.no kvalsund.no kvam.no kvanangen.no kvinesdal.no kvinnherad.no kviteseid.no kvitsoy.no kwp.gov.pl kwpsp.gov.pl ky.us kyiv.ua kyonan.chiba.jp kyotamba.kyoto.jp kyotanabe.kyoto.jp kyotango.kyoto.jp kyoto.jp kyowa.akita.jp kyowa.hokkaido.jp kyuragi.saga.jp kz.ci l-o-g-i-n.de l.bg l.cd l.se la-spezia.it la.us la1-plenit.com laakesvuemie.no labeling.ap-northeast-1.sagemaker.aws labeling.ap-northeast-2.sagemaker.aws labeling.ap-south-1.sagemaker.aws labeling.ap-southeast-1.sagemaker.aws labeling.ap-southeast-2.sagemaker.aws labeling.ca-central-1.sagemaker.aws labeling.eu-central-1.sagemaker.aws labeling.eu-west-1.sagemaker.aws labeling.eu-west-2.sagemaker.aws labeling.us-east-1.sagemaker.aws labeling.us-east-2.sagemaker.aws labeling.us-west-2.sagemaker.aws ladesk.com lahppi.no laichau.vn lakas.hu lambda-url.af-south-1.on.aws lambda-url.ap-east-1.on.aws lambda-url.ap-northeast-1.on.aws lambda-url.ap-northeast-2.on.aws lambda-url.ap-northeast-3.on.aws lambda-url.ap-south-1.on.aws lambda-url.ap-southeast-1.on.aws lambda-url.ap-southeast-2.on.aws lambda-url.ap-southeast-3.on.aws lambda-url.ca-central-1.on.aws lambda-url.eu-central-1.on.aws lambda-url.eu-north-1.on.aws lambda-url.eu-south-1.on.aws lambda-url.eu-west-1.on.aws lambda-url.eu-west-2.on.aws lambda-url.eu-west-3.on.aws lambda-url.me-south-1.on.aws lambda-url.sa-east-1.on.aws lambda-url.us-east-1.on.aws lambda-url.us-east-2.on.aws lambda-url.us-west-1.on.aws lambda-url.us-west-2.on.aws lambforge.app lamdong.vn lanbib.se lancert.dev land-4-sale.us langevag.no langson.vn laocai.vn lapy.pl laquila.it laravel.cloud lardal.no larvik.no laspezia.it lat.ec latina.it lavagis.no lavangen.no law.pro law.za layerbase.tech laz.it lazio.it lb.ru-msk.k2.cloud lb.ru-spb.k2.cloud lc.it lcube-server.de le.it leadpages.co leangaviika.no leasing.aero lebesby.no lebork.pl lebtimnetz.de lecce.it lecco.it leczna.pl leg.br legnica.pl leikanger.no leilao.br leirfjord.no leirvik.no leitungsen.de leka.no leksvik.no lel.br lenug.su lenvik.no lerdal.no lesja.no levanger.no lezajsk.pl lg.biz.ng lg.jp lg.ua li.it liara.run lib.ak.us lib.al.us lib.ar.us lib.as.us lib.az.us lib.ca.us lib.co.us lib.ct.us lib.dc.us lib.ee lib.fl.us lib.ga.us lib.gu.us lib.hi.us lib.ia.us lib.id.us lib.il.us lib.in.us lib.ks.us lib.ky.us lib.la.us lib.ma.us lib.md.us lib.me.us lib.mi.us lib.mn.us lib.mo.us lib.mt.us lib.nc.us lib.ne.us lib.nh.us lib.nj.us lib.nm.us lib.nv.us lib.ny.us lib.oh.us lib.ok.us lib.or.us lib.pa.us lib.pr.us lib.ri.us lib.sc.us lib.sd.us lib.tn.us lib.tx.us lib.ut.us lib.va.us lib.vi.us lib.vt.us lib.wa.us lib.wi.us lib.wy.us libp2p.direct lier.no lierne.no lifedb.host lig.it liguria.it likes-pie.com likescandy.com lillehammer.no lillesand.no lima-city.at lima-city.ch lima-city.de lima-city.rocks lima.zone limanowa.pl lindas.no lindesnes.no linkyard-cloud.ch linkyard.cloud linkyhost.page littlestar.jp live-on.net live-website.com liveme.page livorno.it llc.ge ln.cn lo.it loabat.no loc.cc loca.lt localcert.net localhost.cc localplayer.dev localtonet.com lodi.it lodingen.no lodz.pl log.br loginline.app loginline.dev loginline.io loginline.services loginline.site loginto.me logistics.aero logoip.com logoip.de lohmus.me loisirs.bj loj.ec lolipop.io lolipopmc.jp lolitapunk.jp lom.it lom.no lombardia.it lombardy.it lomo.jp lomza.pl lon-1.paas.massivegrid.net lon-2.paas.massivegrid.net londrina.br longan.vn loppa.no lorenskog.no loseyourip.com loten.no louped.dev louped.page lovable.app lovable.run lovable.sh lovableproject.com lovepop.jp lovesick.jp lowicz.pl lp.dev lpages.co lpg.objectstorage.ch lpusercontent.com lt.eu.org lt.it lt.ua ltd.co.im ltd.cy ltd.gi ltd.hk ltd.lk ltd.ng ltd.ua ltd.uk lu.eu.org lu.it lubartow.pl lubin.pl lublin.pl lucania.it lucca.it lug.org.uk lugansk.ua lugs.org.uk luhansk.ua lukow.pl lumi.ing lund.no lunner.no luroy.no luster.no lutsk.ua luyani.app luyani.net lv.eu.org lv.ua lviv.ua lyngdal.no lyngen.no lynx.mythic-beasts.com m.bg m.se ma.gov.br ma.leg.br ma.us macapa.br maceio.br macerata.it machida.tokyo.jp madethis.site maebashi.gunma.jp mafelo.net magazine.aero magicpatterns.app magicpatternsapp.com maibara.shiga.jp mail-box.ne.jp mail.pl mailerpage.io main.jp maintenance.aero maizuru.kyoto.jp makinohara.shizuoka.jp makurazaki.kagoshima.jp malatvuopmi.no malaysiawest-01.azurewebsites.net malbork.pl malopolska.pl malselv.no malvik.no mamurogawa.yamagata.jp manaus.br mandal.no mangyshlak.su maniwa.okayama.jp manno.kagawa.jp mantova.it manus.space maori.nz map.fastly.net map.fastlylb.net mar.it marche.it marine.ru maringa.br marker.no marketplace.aero marnardal.no marugame.kagawa.jp marumori.miyagi.jp masaki.ehime.jp masfjorden.no mashike.hokkaido.jp mashiki.kumamoto.jp mashiko.tochigi.jp masoy.no massa-carrara.it massacarrara.it masuda.shimane.jp mat.br matera.it matlab.cloud matrix.jp matsubara.osaka.jp matsubushi.saitama.jp matsuda.kanagawa.jp matsudo.chiba.jp matsue.shimane.jp matsukawa.nagano.jp matsumae.hokkaido.jp matsumoto.kagoshima.jp matsumoto.nagano.jp matsuno.ehime.jp matsusaka.mie.jp matsushige.tokushima.jp matsushima.miyagi.jp matsuura.nagasaki.jp matsuyama.ehime.jp matsuzaki.shizuoka.jp matta-varjjat.no mayfirst.info mazeusercontent.co mazowsze.pl mazury.pl mb.ca mb.it mc.it mcdir.me mcdir.ru mcpre.ru md.us me-central-1.elasticbeanstalk.com me-south-1.elasticbeanstalk.com me.bw me.eg me.eu.org me.in me.it me.ke me.kr me.scot me.so me.ss me.tz me.uk me.us med.br med.ec med.ee med.ht med.ly med.om med.pa med.pl med.pro med.sa med.sd medecin.fr medecin.km media.aero media.hu media.pl media.strapiapp.com mediatech.by mediatech.dev medicina.bo medio-campidano.it mediocampidano.it medusajs.app medusajs.site meetsurge.page meguro.tokyo.jp mein-iserv.de meinforum.net meiwa.gunma.jp meiwa.mie.jp mel.cloudlets.com.au meland.no meldal.no melhus.no meloy.no members.linode.com memset.net meraker.no merka.space merseine.nu messerli.app messina.it messwithdns.com meteorapp.com meticulous-preview.app mex.com mexicocentral-01.azurewebsites.net mg.gov.br mg.leg.br mgdb.fr-par.scw.cloud mgdb.nl-ams.scw.cloud mgdb.pl-waw.scw.cloud mi.it mi.th mi.us miasa.nagano.jp miasta.pl mibu.tochigi.jp microlight.aero midori.chiba.jp midori.gunma.jp midsund.no midtre-gauldal.no mie.jp mielec.pl mielno.pl mifune.kumamoto.jp mihama.aichi.jp mihama.chiba.jp mihama.fukui.jp mihama.mie.jp mihama.wakayama.jp mihara.hiroshima.jp mihara.kochi.jp miharu.fukushima.jp miho.ibaraki.jp mikasa.hokkaido.jp mikawa.yamagata.jp miki.hyogo.jp mil.ac mil.ae mil.al mil.ar mil.az mil.ba mil.bd mil.bo mil.br mil.by mil.cl mil.cn mil.co mil.cy mil.do mil.ec mil.eg mil.fj mil.gh mil.gt mil.hn mil.id mil.in mil.io mil.iq mil.jo mil.kg mil.km mil.kr mil.kz mil.lv mil.mg mil.mv mil.my mil.mz mil.ng mil.ni mil.no mil.nz mil.pe mil.ph mil.pl mil.py mil.qa mil.ru mil.rw mil.sh mil.st mil.sy mil.tj mil.tm mil.to mil.tr mil.tt mil.tw mil.tz mil.ug mil.uy mil.vc mil.ve mil.ye mil.za mil.zm mil.zw milan.it milano.it mima.tokushima.jp mimata.miyazaki.jp mimoza.jp minakami.gunma.jp minamata.kumamoto.jp minami-alps.yamanashi.jp minami.fukuoka.jp minami.kyoto.jp minami.tokushima.jp minamiaiki.nagano.jp minamiashigara.kanagawa.jp minamiawaji.hyogo.jp minamiboso.chiba.jp minamidaito.okinawa.jp minamiechizen.fukui.jp minamifurano.hokkaido.jp minamiise.mie.jp minamiizu.shizuoka.jp minamimaki.nagano.jp minamiminowa.nagano.jp minamioguni.kumamoto.jp minamisanriku.miyagi.jp minamitane.kagoshima.jp minamiuonuma.niigata.jp minamiyamashiro.kyoto.jp minano.saitama.jp minato.osaka.jp minato.tokyo.jp mincom.tn mine.nu miniserver.com minisite.ms mino.gifu.jp minobu.yamanashi.jp minoh.osaka.jp minokamo.gifu.jp minowa.nagano.jp mints.ne.jp miovisionusercontent.com miren.app miren.systems misaki.okayama.jp misaki.osaka.jp misasa.tottori.jp misato.akita.jp misato.miyagi.jp misato.saitama.jp misato.shimane.jp misato.wakayama.jp misawa.aomori.jp misconfused.org mishima.fukushima.jp mishima.shizuoka.jp misugi.mie.jp mitaka.tokyo.jp mitake.gifu.jp mitane.akita.jp mito.ibaraki.jp mitou.yamaguchi.jp mitoyo.kagawa.jp mitsue.nara.jp mitsuke.niigata.jp mittwald.info mittwaldserver.info miura.kanagawa.jp miyada.nagano.jp miyagi.jp miyake.nara.jp miyako.fukuoka.jp miyako.iwate.jp miyakonojo.miyazaki.jp miyama.fukuoka.jp miyama.mie.jp miyashiro.saitama.jp miyawaka.fukuoka.jp miyazaki.jp miyazaki.miyazaki.jp miyazu.kyoto.jp miyoshi.aichi.jp miyoshi.hiroshima.jp miyoshi.saitama.jp miyoshi.tokushima.jp miyota.nagano.jp mizuho.tokyo.jp mizumaki.fukuoka.jp mizunami.gifu.jp mizusawa.iwate.jp mjondalen.no mk.eu.org mk.ua mkm.fan mktg.ec mlbfan.org mmafan.biz mmv.kr mn.it mn.us mo-i-rana.no mo-siemens.io mo.cn mo.it mo.us moareke.no mobara.chiba.jp mobi.gp mobi.ke mobi.ng mobi.tz mocha-sandbox.dev mocha.app mochausercontent.com mochizuki.nagano.jp mock.pstmn.io mod.gi modalen.no modelence.app modelling.aero modelscape.com modena.it mods.jp modum.no modx.dev moka.tochigi.jp mokuren.ne.jp mol.it molde.no molise.it mombetsu.hokkaido.jp mon.ec mond.jp money.bj mongolian.jp monza-brianza.it monza-e-della-brianza.it monza.it monzabrianza.it monzaebrianza.it monzaedellabrianza.it moo.jp moonscale.net mordovia.ru mordovia.su morena.br moriguchi.osaka.jp morimachi.shizuoka.jp morioka.iwate.jp moriya.ibaraki.jp moriyama.shiga.jp moriyoshi.akita.jp morotsuka.miyazaki.jp moroyama.saitama.jp moseushi.hokkaido.jp mosjoen.no moskenes.no moss.no motegi.tochigi.jp motobu.okinawa.jp motosu.gifu.jp motoyama.kochi.jp movimiento.bo mp.br mr.no mragowo.pl mrap.accesspoint.s3-global.amazonaws.com ms.fun ms.gov.br ms.it ms.kr ms.leg.br ms.show ms.us msk.ru msk.su mt.eu.org mt.gov.br mt.it mt.leg.br mt.us mugi.tokushima.jp muika.niigata.jp mukawa.hokkaido.jp muko.kyoto.jp munakata.fukuoka.jp muni.il muosat.no mup.gov.pl murakami.niigata.jp murata.miyagi.jp murayama.yamagata.jp murmansk.su muroran.hokkaido.jp muroto.kochi.jp mus.br mus.mi.us musashimurayama.tokyo.jp musashino.tokyo.jp museum.mv museum.no museum.om musica.ar musica.bo musician.io mutsu.aomori.jp mutsuzawa.chiba.jp mutual.ar mw.gov.pl mwcloudnonprod.com my-firewall.org my-gateway.de my-router.de my.at my.be my.canva.site my.canvasite.cn my.de my.eu.org my.id myactivedirectory.com myaddr.dev myaddr.io myaddr.tools myamaze.net myasustor.com mybox.company mybox.me mybox.page mycloudnas.com mydatto.com mydatto.net mydbserver.com myddns.rocks mydissent.net mydns.bz mydns.jp mydns.tw mydns.vc mydobiss.com mydoo.page myds.me myeffect.net myfast.host myfast.space myfirewall.org myforum.community myfritz.link myfritz.net myftp.biz myftp.org mygov.scot myhome-server.de myiphost.com myjino.ru mykolaiv.ua mymagic.page mymailer.com.tw mymediapc.net mynascloud.com myoko.niigata.jp myoxypages.com mypep.link mypets.ws myphotos.cc mypi.co mypsx.net myqnapcloud.cn myqnapcloud.com myradweb.net myrdbx.io mysecuritycamera.com mysecuritycamera.net mysecuritycamera.org myshopblocks.com myshopify.com mysoftr.app myspreadshop.at myspreadshop.be myspreadshop.ca myspreadshop.ch myspreadshop.co.uk myspreadshop.com myspreadshop.com.au myspreadshop.de myspreadshop.dk myspreadshop.es myspreadshop.fi myspreadshop.fr myspreadshop.ie myspreadshop.it myspreadshop.net myspreadshop.nl myspreadshop.no myspreadshop.pl myspreadshop.se mystrikingly.com mysynology.net mytabit.co.il mytabit.com mythex.app mytis.ru mytuleap.com myvnc.com mywire.org myxclade.com n.bg n.se na.it na4u.ru naamesjevuemie.no nabari.mie.jp nachikatsuura.wakayama.jp nagahama.shiga.jp nagai.yamagata.jp nagano.jp nagano.nagano.jp naganohara.gunma.jp nagaoka.niigata.jp nagaokakyo.kyoto.jp nagara.chiba.jp nagareyama.chiba.jp nagasaki.jp nagasaki.nagasaki.jp nagasu.kumamoto.jp nagato.yamaguchi.jp nagatoro.saitama.jp nagawa.nagano.jp nagi.okayama.jp nagiso.nagano.jp nago.okinawa.jp naha.okinawa.jp nahari.kochi.jp naie.hokkaido.jp naka.hiroshima.jp naka.ibaraki.jp nakadomari.aomori.jp nakagawa.fukuoka.jp nakagawa.hokkaido.jp nakagawa.nagano.jp nakagawa.tokushima.jp nakagusuku.okinawa.jp nakagyo.kyoto.jp nakai.kanagawa.jp nakama.fukuoka.jp nakamichi.yamanashi.jp nakamura.kochi.jp nakaniikawa.toyama.jp nakano.nagano.jp nakano.tokyo.jp nakanojo.gunma.jp nakanoto.ishikawa.jp nakasatsunai.hokkaido.jp nakatane.kagoshima.jp nakatombetsu.hokkaido.jp nakatsugawa.gifu.jp nakayama.yamagata.jp nakijin.okinawa.jp naklo.pl nalchik.ru nalchik.su namaste.jp namdalseid.no namdinh.vn name.az name.eg name.et name.fj name.hr name.mk name.mv name.my name.ng name.pm name.pr name.qa name.tj name.tr name.tt name.vn namegata.ibaraki.jp namegawa.saitama.jp namerikawa.toyama.jp namie.fukushima.jp namikata.ehime.jp namsos.no namsskogan.no nanae.hokkaido.jp nanao.ishikawa.jp nanbu.tottori.jp nanbu.yamanashi.jp nango.fukushima.jp nanjo.okinawa.jp nankoku.kochi.jp nanmoku.gunma.jp nannestad.no nanou.page nanporo.hokkaido.jp nantan.kyoto.jp nanto.toyama.jp nanyo.yamagata.jp naoshima.kagawa.jp naples.it napoli.it nara.jp nara.nara.jp narashino.chiba.jp narita.chiba.jp naroy.no narusawa.yamanashi.jp naruto.tokushima.jp narviika.no narvik.no nasu.tochigi.jp nasushiobara.tochigi.jp nat.cu nat.tn natal.br natori.miyagi.jp natural.bo naturbruksgymn.se naustdal.no navigation.aero navoi.su navuotna.no nayoro.hokkaido.jp nb.ca nc.tr nc.us nd.us ndjp.net ne.jp ne.ke ne.kr ne.tz ne.ug ne.us neat-url.com nedre-eiker.no needle.run nemuro.hokkaido.jp neolo.app nerdpol.ovh nerima.tokyo.jp nes.akershus.no nes.buskerud.no nesna.no nesodden.no nesoddtangen.no nesseby.no nesset.no net-freaks.com net.ac net.ae net.af net.ag net.ai net.al net.am net.ar net.au net.az net.ba net.bb net.bd net.bh net.bj net.bm net.bn net.bo net.br net.bs net.bt net.bw net.bz net.ci net.cm net.cn net.co net.cu net.cv net.cw net.cy net.dm net.do net.dz net.ec net.eg net.et net.eu.org net.fj net.fm net.ge net.gg net.gh net.gl net.gn net.gp net.gr net.gt net.gu net.gy net.hk net.hn net.ht net.id net.il net.im net.in net.io net.iq net.ir net.je net.jo net.kg net.kh net.ki net.kn net.kw net.ky net.kz net.la net.lb net.lc net.lk net.lr net.ls net.lv net.ly net.ma net.me net.mk net.ml net.mo net.ms net.mt net.mu net.mv net.mw net.mx net.my net.mz net.na net.nf net.ng net.ni net.nr net.nz net.om net.pa net.pe net.ph net.pk net.pl net.pn net.pr net.ps net.pt net.py net.qa net.ru net.rw net.sa net.sb net.sc net.sd net.sg net.sh net.sl net.so net.ss net.st net.sy net.th net.tj net.tm net.tn net.to net.tr net.tt net.tw net.ua net.uk net.uy net.uz net.vc net.ve net.vi net.vn net.vu net.ws net.ye net.za net.zm netgamers.jp netlib.re netlify.app news.hu newzealandnorth-01.azurewebsites.net neyagawa.osaka.jp nf.ca nflfan.org nfshost.com ng.eu.org nghean.vn ngo.lk ngo.ng ngo.ph ngo.us ngo.za ngrok-free.app ngrok-free.dev ngrok.app ngrok.dev ngrok.io ngrok.pizza ngrok.pro nh-serv.co.uk nh.us nhlfan.net nhs.uk nic.in nic.tj nic.za nichinan.miyazaki.jp nichinan.tottori.jp nieruchomosci.pl niigata.jp niigata.niigata.jp niihama.ehime.jp niikappu.hokkaido.jp niimi.okayama.jp niiza.saitama.jp nikaho.akita.jp niki.hokkaido.jp nikita.jp nikko.tochigi.jp nikolaev.ua nimsite.uk ninhbinh.vn ninhthuan.vn ninjaneer-sites.com ninohe.iwate.jp ninomiya.kanagawa.jp nippy.site nirasaki.yamanashi.jp nis.za nishi.fukuoka.jp nishi.osaka.jp nishiaizu.fukushima.jp nishiarita.saga.jp nishiawakura.okayama.jp nishiazai.shiga.jp nishigo.fukushima.jp nishihara.kumamoto.jp nishihara.okinawa.jp nishiizu.shizuoka.jp nishikata.tochigi.jp nishikatsura.yamanashi.jp nishikawa.yamagata.jp nishimera.miyazaki.jp nishinomiya.hyogo.jp nishinoomote.kagoshima.jp nishinoshima.shimane.jp nishio.aichi.jp nishiokoppe.hokkaido.jp nishitosa.kochi.jp nishiwaki.hyogo.jp nissedal.no nisshin.aichi.jp niteroi.br nittedal.no niyodogawa.kochi.jp nj.us njs.jelastic.vps-host.net nl-ams-1.baremetal.scw.cloud nl.ca nl.eu.org nl.no nl0.net nm.cn nm.us no-ip.biz no-ip.ca no-ip.co.uk no-ip.info no-ip.net no-ip.org no.eu.org no.it nobeoka.miyazaki.jp noboribetsu.hokkaido.jp nobushi.jp noda.chiba.jp noda.iwate.jp nodes.k8s.fr-par.scw.cloud nodes.k8s.nl-ams.scw.cloud nodes.k8s.pl-waw.scw.cloud nog.community nogata.fukuoka.jp nogi.tochigi.jp noheji.aomori.jp noho.st nohost.me noip.me noip.us nom.ag nom.co nom.es nom.fr nom.io nom.km nom.mg nom.nc nom.ni nom.pa nom.pe nom.pl nom.ro nom.tm nom.ve nom.za nombre.bo nome.cv nome.pt nomi.ishikawa.jp nonoichi.ishikawa.jp noop.app noor.jp nord-aurdal.no nord-fron.no nord-odal.no norddal.no nordeste-idc.saveincloud.net nordkapp.no nordre-land.no nordreisa.no nore-og-uvdal.no north-kazakhstan.su northcentralus-01.azurewebsites.net northcentralusstage-01.azurewebsites.net northeastus5-01.azurewebsites.net northeurope-01.azurewebsites.net norwayeast-01.azurewebsites.net norwaywest-01.azurewebsites.net nose.osaka.jp nosegawa.nara.jp noshiro.akita.jp not.br notaires.fr notaires.km notebook-fips.ca-central-1.sagemaker.aws notebook-fips.ca-west-1.sagemaker.aws notebook-fips.us-east-1.sagemaker.aws notebook-fips.us-east-2.sagemaker.aws notebook-fips.us-gov-east-1.sagemaker.aws notebook-fips.us-gov-west-1.sagemaker.aws notebook-fips.us-west-1.sagemaker.aws notebook-fips.us-west-2.sagemaker.aws notebook.af-south-1.sagemaker.aws notebook.ap-east-1.sagemaker.aws notebook.ap-northeast-1.sagemaker.aws notebook.ap-northeast-2.sagemaker.aws notebook.ap-northeast-3.sagemaker.aws notebook.ap-south-1.sagemaker.aws notebook.ap-south-2.sagemaker.aws notebook.ap-southeast-1.sagemaker.aws notebook.ap-southeast-2.sagemaker.aws notebook.ap-southeast-3.sagemaker.aws notebook.ap-southeast-4.sagemaker.aws notebook.ca-central-1.sagemaker.aws notebook.ca-west-1.sagemaker.aws notebook.cn-north-1.sagemaker.com.cn notebook.cn-northwest-1.sagemaker.com.cn notebook.eu-central-1.sagemaker.aws notebook.eu-central-2.sagemaker.aws notebook.eu-north-1.sagemaker.aws notebook.eu-south-1.sagemaker.aws notebook.eu-south-2.sagemaker.aws notebook.eu-west-1.sagemaker.aws notebook.eu-west-2.sagemaker.aws notebook.eu-west-3.sagemaker.aws notebook.il-central-1.sagemaker.aws notebook.me-central-1.sagemaker.aws notebook.me-south-1.sagemaker.aws notebook.sa-east-1.sagemaker.aws notebook.us-east-1.sagemaker.aws notebook.us-east-2.sagemaker.aws notebook.us-gov-east-1.sagemaker.aws notebook.us-gov-west-1.sagemaker.aws notebook.us-west-1.sagemaker.aws notebook.us-west-2.sagemaker.aws noticeable.news noticias.bo notion.site noto.ishikawa.jp notodden.no notogawa.shiga.jp notteroy.no nov.ru nov.su novara.it novecore.site now-dns.net now-dns.org now.sh nowaruda.pl nozawaonsen.nagano.jp ns.ca nsn.us nsupdate.info nsw.au nsw.edu.au nt.au nt.ca nt.edu.au nt.no nt.ro ntr.br ntr.ec nu.ca nu.it numata.gunma.jp numata.hokkaido.jp numazu.shizuoka.jp nuoro.it nv.us nx.cn nx.gw ny-1.paas.massivegrid.net ny-2.paas.massivegrid.net ny.us nyanta.jp nyat.app nyc.mn nysa.pl nyuzen.toyama.jp nz.basketball nz.eu.org o.bg o.se o0o0.jp o365.cloud.nospamproxy.com oamishirasato.chiba.jp oarai.ibaraki.jp obama.fukui.jp obama.nagasaki.jp obanazawa.yamagata.jp obihiro.hokkaido.jp obira.hokkaido.jp obj.ag objects.lp.dev objects.lpg.cloudscale.ch objects.rma.cloudscale.ch obninsk.su observablehq.cloud obu.aichi.jp obuse.nagano.jp ocelot.mythic-beasts.com ochi.kochi.jp od.ua odate.akita.jp odawara.kanagawa.jp odda.no odesa.ua odessa.ua odo.br odont.ec oe.yamagata.jp of.by of.je of.no off.ai office-on-the.net official.academy official.ec ofunato.iwate.jp og.ao og.it oga.akita.jp ogaki.gifu.jp ogano.saitama.jp ogasawara.tokyo.jp ogata.akita.jp ogawa.ibaraki.jp ogawa.nagano.jp ogawa.saitama.jp ogawara.miyagi.jp ogi.saga.jp ogimi.okinawa.jp ogliastra.it ogori.fukuoka.jp ogose.saitama.jp oguchi.aichi.jp oguni.kumamoto.jp oguni.yamagata.jp oh.us oharu.aichi.jp ohda.shimane.jp ohi.fukui.jp ohira.miyagi.jp ohira.tochigi.jp ohkura.yamagata.jp ohtawara.tochigi.jp oi.kanagawa.jp oia.gov.pl oirase.aomori.jp oirm.gov.pl oishida.yamagata.jp oiso.kanagawa.jp oita.jp oita.oita.jp oizumi.gunma.jp oji.nara.jp ojiya.niigata.jp ok.us okagaki.fukuoka.jp okawa.fukuoka.jp okawa.kochi.jp okaya.nagano.jp okayama.jp okayama.okayama.jp okazaki.aichi.jp oke.gov.pl okegawa.saitama.jp oketo.hokkaido.jp oki.fukuoka.jp okinawa.jp okinawa.okinawa.jp okinoshima.shimane.jp okoppe.hokkaido.jp oksnes.no okuizumo.shimane.jp okuma.fukushima.jp okutama.tokyo.jp ol.no olawa.pl olbia-tempio.it olbiatempio.it olecko.pl olkusz.pl olsztyn.pl olympia.wa.us omachi.nagano.jp omachi.saga.jp omaezaki.shizuoka.jp omasvuotna.no ome.tokyo.jp omg.lol omgs.page omi.nagano.jp omi.niigata.jp omigawa.chiba.jp omihachiman.shiga.jp omitama.ibaraki.jp omiya.saitama.jp omniwe.site omotego.fukushima.jp omura.nagasaki.jp omuta.fukuoka.jp on-aptible.com on-fleek.app on-forge.com on-the-web.tv on-vapor.com on-web.fr on.biz.ng on.ca on.expo.app on.spaceapp.dev on.staging.expo.app on.vn onagawa.miyagi.jp onakuru.app onamp.dev oncilla.mythic-beasts.com ondigitalocean.app one9x.app ong.br onga.fukuoka.jp onhercules.app onhomemade.com onid.ca oninferno.net onjuku.chiba.jp online-server.cloud online.ge online.th onmajoriso.com onna.okinawa.jp ono.fukui.jp ono.fukushima.jp ono.hyogo.jp onojo.fukuoka.jp onomichi.hiroshima.jp onporter.run onrender.com onstacks.site onthewifi.com onza.mythic-beasts.com ooguy.com ookuwa.nagano.jp oops.jp ooshika.nagano.jp oow.gov.pl opal.ne.jp opencloud.me opencraft.hosting opensocial.site opentunnel.xyz operaunite.com opik.net opoczno.pl opole.pl oppdal.no oppegard.no or.at or.bi or.ci or.cr or.id or.it or.jp or.ke or.kr or.mu or.th or.tz or.ug or.us ora.gunma.jp orangecloud.tn org.ac org.ae org.af org.ag org.ai org.al org.am org.ao org.ar org.au org.az org.ba org.bb org.bd org.bh org.bi org.bj org.bm org.bn org.bo org.br org.bs org.bt org.bw org.bz org.ci org.cn org.co org.cu org.cv org.cw org.cy org.dm org.do org.dz org.ec org.ee org.eg org.es org.et org.fj org.fm org.ge org.gg org.gh org.gi org.gl org.gn org.gp org.gr org.gt org.gu org.gy org.hk org.hn org.ht org.hu org.il org.im org.in org.io org.iq org.ir org.je org.jo org.kg org.kh org.ki org.km org.kn org.kp org.kw org.ky org.kz org.la org.lb org.lc org.lk org.lr org.ls org.lv org.ly org.ma org.me org.mg org.mk org.ml org.mn org.mo org.ms org.mt org.mu org.mv org.mw org.mx org.my org.mz org.na org.ng org.ni org.nr org.nz org.om org.pa org.pe org.pf org.ph org.pk org.pl org.pn org.pr org.ps org.pt org.py org.qa org.ro org.rs org.ru org.rw org.sa org.sb org.sc org.scot org.sd org.se org.sg org.sh org.sk org.sl org.sn org.so org.ss org.st org.sv org.sy org.sz org.tj org.tm org.tn org.to org.tr org.tt org.tw org.ua org.ug org.uk org.uy org.uz org.vc org.ve org.vi org.vn org.vu org.ws org.ye org.yt org.za org.zm org.zw oristano.it orkanger.no orkdal.no orland.no orsites.com orskog.no orsta.no orx.biz os.hedmark.no os.hordaland.no osaka.jp osakasayama.osaka.jp osaki.miyagi.jp osakikamijima.hiroshima.jp osasco.br oschr.gov.pl osen.no oseto.nagasaki.jp oshima.tokyo.jp oshima.yamaguchi.jp oshino.yamanashi.jp oshu.iwate.jp oslo.no osoyro.no osteroy.no ostre-toten.no ostroda.pl ostroleka.pl ostrowiec.pl ostrowwlkp.pl ot.it ota.gunma.jp ota.tokyo.jp otake.hiroshima.jp otaki.chiba.jp otaki.nagano.jp otaki.saitama.jp otama.fukushima.jp otari.nagano.jp otaru.hokkaido.jp ote.bj other.nf oto.fukuoka.jp otobe.hokkaido.jp otofuke.hokkaido.jp otoineppu.hokkaido.jp otoyo.kochi.jp otsu.shiga.jp otsuchi.iwate.jp otsuki.kochi.jp otsuki.yamanashi.jp ouchi.saga.jp ouda.nara.jp oum.gov.pl oumu.hokkaido.jp outsystemscloud.com overhalla.no ovre-eiker.no owani.aomori.jp owariasahi.aichi.jp own.pm ownip.net ownprovider.com ox.rs oxa.cloud oy.lc oyabe.toyama.jp oyama.tochigi.jp oyamazaki.kyoto.jp oyer.no oygarden.no oyodo.nara.jp oystre-slidre.no oz.au ozora.hokkaido.jp ozu.ehime.jp ozu.kumamoto.jp p.bg p.se p.tawk.email p.tawkto.email pa.gov.br pa.gov.pl pa.it pa.leg.br pa.us paas.beebyte.io paas.hosted-by-previder.com paas.massivegrid.com pabianice.pl padova.it padua.it pagelemon.dev pages-research.it.hs-heilbronn.de pages.dev pages.gay pages.it.hs-heilbronn.de pages.torproject.net pages.wiardweb.com pagespeedmobilizer.com palermo.it palmas.br panel.dev panel.gg pantheonsite.io parachuting.aero paragliding.aero parallel.jp parasite.jp parliament.nz parma.it paroch.k12.ma.us parti.se passenger-association.aero path.build patria.bo pavia.it payload.dev paynow.cx pb.ao pb.gov.br pb.leg.br pc.it pc.pl pd.it pdaspace.cz pdns.page pe.ca pe.gov.br pe.it pe.kr pe.leg.br pecori.jp peewee.jp penne.jp penza.su pepper.jp per.jo per.la per.nf perma.jp perso.ht perso.tn perugia.it pesaro-urbino.it pesarourbino.it pescara.it pg.in pg.it pgafan.net pgfog.com pgw.jp pharmacien.fr pharmaciens.km phd.jo phronsandbox.com phronusercontent.com phutho.vn phuyen.vn phx.enscaled.us pi.gov.br pi.it pi.leg.br piacenza.it piebox.site piedmont.it piemonte.it pigboat.jp pila.pl pilot.aero pimienta.org pinb.gov.pl pinoko.jp pippu.hokkaido.jp pisa.it pistoia.it pisz.pl pivohosting.com piw.gov.pl pixolino.com pl.eu.org pl.ua platter-app.dev playcode.site playit.plus playstation-cloud.com plc.co.im plc.ly plc.ng plc.uk plesk.page pleskns.com pley.games plo.ps plock.pl plurabase.app plurinacional.bo pmn.it pn.it po.gov.pl po.it poa.br podhale.pl podlasie.pl podzone.net podzone.org poehali.ws point2this.com pointto.us poivron.org pokrovsk.su pol.dz pol.ht pol.tr polandcentral-01.azurewebsites.net police.uk politica.bo polkowice.pl poltava.ua polyspace.com pomorskie.pl pomorze.pl poniatowa.pl ponpes.id pordenone.it porsanger.no porsangu.no porsgrunn.no port-angeles.wa.us port-ludlow.wa.us port-orchard.wa.us port-townsend.wa.us port.fr post.in postman-echo.com potager.org potenza.it poulsbo.wa.us powiat.pl poznan.pl pp.az pp.ru pp.se pp.ua ppg.br pplx.app pr.gov.br pr.gov.pl pr.it pr.leg.br pr.ml pr.us prato.it prd.fr prd.km prd.mg prequalifyme.today press.aero press.cy press.ma press.se presse.km presse.ml preview.csb.app preview.emergentagent.com preview.site preview.vekrunapp.com preview.xmit.co previewship.net prg1-zerops.zone pri.ee pride.moe primetel.cloud principe.st priv.at priv.hu priv.instances.scw.cloud priv.me priv.no priv.pl privatizehealthinsurance.net pro.az pro.br pro.cy pro.ec pro.fj pro.ht pro.in pro.mv pro.om pro.pr pro.tt pro.typeform.com pro.vn prochowice.pl prod.enter.pro prod.page production.aero production.weweb.app prof.ec prof.pr profesional.bo project.space pruszkow.pl prvcy.page prvw.eu przeworsk.pl psc.br psi.br psic.ec psiq.ec psp.gov.pl psse.gov.pl pstmn.io pt.eu.org pt.it pu.it pub.atoms.world pub.ec pub.instances.scw.cloud pub.sa publ.cv publ.pt public-inquiry.uk pubtls.org pueblo.bo pug.it puglia.it pulawy.pl punyu.jp pup.gov.pl pupu.jp pussycat.jp puter.app puter.site puter.work pv.it pvf.cc pvh.br pvt.ge pvt.k12.ma.us pya.jp pyatigorsk.ru pymaia.app pymnt.uk pythonanywhere.com pz.it q.bg qa2.com qatarcentral-01.azurewebsites.net qbuser.com qc.ca qcx.io qh.cn qld.au qld.edu.au qld.gov.au qoto.io qsl.br qualifioapp.com quangbinh.vn quangnam.vn quangngai.vn quangninh.vn quangtri.vn quicksytes.com quizzes.cx qzz.io r.bg r.cdn77.net r.se r2.dev ra.it rackmaze.com rackmaze.net rade.no radio.am radio.br radio.fm radom.pl radoy.no raffleentry.org.uk rag-cloud-ch.hosteur.com rag-cloud.hosteur.com ragusa.it rahkkeravju.no raholt.no raindrop.jp raisa.no rakkestad.no ralingen.no rana.no randaberg.no rankoshi.hokkaido.jp ranzan.saitama.jp rar.ve ras.ru rauma.no ravendb.cloud ravendb.community ravendb.run ravenna.it ravpage.co.il rawa-maz.pl rc.it rdb.fr-par.scw.cloud rdb.nl-ams.scw.cloud rdb.pl-waw.scw.cloud rdy.jp re.it re.kr re.no read-books.org readmyblog.org readthedocs-hosted.com readthedocs.io readymade.jp realestate.pl realm.cz realtime.supabase.co rebun.hokkaido.jp rec.br rec.nf rec.ro rec.ve recht.pro recife.br recreation.aero red.sv redirectme.net redmond.wa.us reg.dk reggio-calabria.it reggio-emilia.it reggiocalabria.it reggioemilia.it reklam.hu rel.ht rel.pl relay.evervault.app relay.evervault.dev reliantlabs.dev reliantpreview.dev relumesite.ai remotewd.com rendalen.no rennebu.no rennesoy.no renton.wa.us rep.br rep.kp repbody.aero repl.co repl.run replit.app res.aero res.in research.aero researched.cx reservd.com reservd.dev.thingdust.io reservd.disrec.thingdust.io reservd.testing.thingdust.io reserve-online.net resindevice.io resolve.bar restaurant.bj resto.bj retool.app revista.bo rg.it rgr.jp rhcloud.com ri.it ri.us ribeirao.br ric.jelastic.vps-host.net rice-labs.com rieti.it rifu.miyagi.jp rigaway.app riik.ee rikubetsu.hokkaido.jp rikuzentakata.iwate.jp rimini.it rindal.no ringebu.no ringerike.no ringsaker.no rio.br rio.ec riobranco.br riopreto.br rishiri.hokkaido.jp rishirifuji.hokkaido.jp risor.no rissa.no ritto.shiga.jp rivne.ua rj.gov.br rj.leg.br rl.no rm.it rma.objectstorage.ch rn.gov.br rn.it rn.leg.br ro.eu.org ro.gov.br ro.it ro.leg.br roan.no rocketpreview.app rocky.page rodoy.no rokunohe.aomori.jp rollag.no roma.it rome.it romsa.no romskog.no roros.no rost.no rotorcraft.aero routingthecloud.com routingthecloud.net routingthecloud.org rovigo.it rovno.ua roxa.org royal-commission.uk royken.no royrvik.no rr.gov.br rr.leg.br rrpp.ec rs.ba rs.gov.br rs.leg.br rs.webaccel.jp rsc.cdn77.org rsc.contentproxy9.cz rt.ht ru.com ru.eu.org ru.net rub.de ruhr-uni-bochum.de rulez.jp runable.site runable.tech runcontainers.dev runkeg.dev runs.onstackit.cloud ruovat.no rv.ua rwx.run rybnik.pl ryd.wafaicloud.com rygge.no ryokami.saitama.jp ryugasaki.ibaraki.jp ryuoh.shiga.jp rzeszow.pl rzgw.gov.pl s.bg s.se s3-1.amazonaws.com s3-accesspoint-fips.ca-central-1.amazonaws.com s3-accesspoint-fips.ca-west-1.amazonaws.com s3-accesspoint-fips.dualstack.ca-central-1.amazonaws.com s3-accesspoint-fips.dualstack.ca-west-1.amazonaws.com s3-accesspoint-fips.dualstack.us-east-1.amazonaws.com s3-accesspoint-fips.dualstack.us-east-2.amazonaws.com s3-accesspoint-fips.dualstack.us-gov-east-1.amazonaws.com s3-accesspoint-fips.dualstack.us-gov-west-1.amazonaws.com s3-accesspoint-fips.dualstack.us-west-1.amazonaws.com s3-accesspoint-fips.dualstack.us-west-2.amazonaws.com s3-accesspoint-fips.us-east-1.amazonaws.com s3-accesspoint-fips.us-east-2.amazonaws.com s3-accesspoint-fips.us-gov-east-1.amazonaws.com s3-accesspoint-fips.us-gov-west-1.amazonaws.com s3-accesspoint-fips.us-west-1.amazonaws.com s3-accesspoint-fips.us-west-2.amazonaws.com s3-accesspoint.af-south-1.amazonaws.com s3-accesspoint.ap-east-1.amazonaws.com s3-accesspoint.ap-northeast-1.amazonaws.com s3-accesspoint.ap-northeast-2.amazonaws.com s3-accesspoint.ap-northeast-3.amazonaws.com s3-accesspoint.ap-south-1.amazonaws.com s3-accesspoint.ap-south-2.amazonaws.com s3-accesspoint.ap-southeast-1.amazonaws.com s3-accesspoint.ap-southeast-2.amazonaws.com s3-accesspoint.ap-southeast-3.amazonaws.com s3-accesspoint.ap-southeast-4.amazonaws.com s3-accesspoint.ap-southeast-5.amazonaws.com s3-accesspoint.ca-central-1.amazonaws.com s3-accesspoint.ca-west-1.amazonaws.com s3-accesspoint.cn-north-1.amazonaws.com.cn s3-accesspoint.cn-northwest-1.amazonaws.com.cn s3-accesspoint.dualstack.af-south-1.amazonaws.com s3-accesspoint.dualstack.ap-east-1.amazonaws.com s3-accesspoint.dualstack.ap-northeast-1.amazonaws.com s3-accesspoint.dualstack.ap-northeast-2.amazonaws.com s3-accesspoint.dualstack.ap-northeast-3.amazonaws.com s3-accesspoint.dualstack.ap-south-1.amazonaws.com s3-accesspoint.dualstack.ap-south-2.amazonaws.com s3-accesspoint.dualstack.ap-southeast-1.amazonaws.com s3-accesspoint.dualstack.ap-southeast-2.amazonaws.com s3-accesspoint.dualstack.ap-southeast-3.amazonaws.com s3-accesspoint.dualstack.ap-southeast-4.amazonaws.com s3-accesspoint.dualstack.ap-southeast-5.amazonaws.com s3-accesspoint.dualstack.ca-central-1.amazonaws.com s3-accesspoint.dualstack.ca-west-1.amazonaws.com s3-accesspoint.dualstack.cn-north-1.amazonaws.com.cn s3-accesspoint.dualstack.cn-northwest-1.amazonaws.com.cn s3-accesspoint.dualstack.eu-central-1.amazonaws.com s3-accesspoint.dualstack.eu-central-2.amazonaws.com s3-accesspoint.dualstack.eu-north-1.amazonaws.com s3-accesspoint.dualstack.eu-south-1.amazonaws.com s3-accesspoint.dualstack.eu-south-2.amazonaws.com s3-accesspoint.dualstack.eu-west-1.amazonaws.com s3-accesspoint.dualstack.eu-west-2.amazonaws.com s3-accesspoint.dualstack.eu-west-3.amazonaws.com s3-accesspoint.dualstack.il-central-1.amazonaws.com s3-accesspoint.dualstack.me-central-1.amazonaws.com s3-accesspoint.dualstack.me-south-1.amazonaws.com s3-accesspoint.dualstack.sa-east-1.amazonaws.com s3-accesspoint.dualstack.us-east-1.amazonaws.com s3-accesspoint.dualstack.us-east-2.amazonaws.com s3-accesspoint.dualstack.us-gov-east-1.amazonaws.com s3-accesspoint.dualstack.us-gov-west-1.amazonaws.com s3-accesspoint.dualstack.us-west-1.amazonaws.com s3-accesspoint.dualstack.us-west-2.amazonaws.com s3-accesspoint.eu-central-1.amazonaws.com s3-accesspoint.eu-central-2.amazonaws.com s3-accesspoint.eu-north-1.amazonaws.com s3-accesspoint.eu-south-1.amazonaws.com s3-accesspoint.eu-south-2.amazonaws.com s3-accesspoint.eu-west-1.amazonaws.com s3-accesspoint.eu-west-2.amazonaws.com s3-accesspoint.eu-west-3.amazonaws.com s3-accesspoint.il-central-1.amazonaws.com s3-accesspoint.me-central-1.amazonaws.com s3-accesspoint.me-south-1.amazonaws.com s3-accesspoint.sa-east-1.amazonaws.com s3-accesspoint.us-east-1.amazonaws.com s3-accesspoint.us-east-2.amazonaws.com s3-accesspoint.us-gov-east-1.amazonaws.com s3-accesspoint.us-gov-west-1.amazonaws.com s3-accesspoint.us-west-1.amazonaws.com s3-accesspoint.us-west-2.amazonaws.com s3-ap-east-1.amazonaws.com s3-ap-northeast-1.amazonaws.com s3-ap-northeast-2.amazonaws.com s3-ap-northeast-3.amazonaws.com s3-ap-south-1.amazonaws.com s3-ap-southeast-1.amazonaws.com s3-ap-southeast-2.amazonaws.com s3-ca-central-1.amazonaws.com s3-deprecated.ap-southeast-5.amazonaws.com s3-deprecated.cn-north-1.amazonaws.com.cn s3-deprecated.eu-west-1.amazonaws.com s3-deprecated.us-east-1.amazonaws.com s3-deprecated.us-east-2.amazonaws.com s3-deprecated.us-west-2.amazonaws.com s3-eu-central-1.amazonaws.com s3-eu-north-1.amazonaws.com s3-eu-west-1.amazonaws.com s3-eu-west-2.amazonaws.com s3-eu-west-3.amazonaws.com s3-external-1.amazonaws.com s3-fips-us-gov-east-1.amazonaws.com s3-fips-us-gov-west-1.amazonaws.com s3-fips.ca-central-1.amazonaws.com s3-fips.ca-west-1.amazonaws.com s3-fips.dualstack.ca-central-1.amazonaws.com s3-fips.dualstack.ca-west-1.amazonaws.com s3-fips.dualstack.us-east-1.amazonaws.com s3-fips.dualstack.us-east-2.amazonaws.com s3-fips.dualstack.us-gov-east-1.amazonaws.com s3-fips.dualstack.us-gov-west-1.amazonaws.com s3-fips.dualstack.us-west-1.amazonaws.com s3-fips.dualstack.us-west-2.amazonaws.com s3-fips.us-east-1.amazonaws.com s3-fips.us-east-2.amazonaws.com s3-fips.us-gov-east-1.amazonaws.com s3-fips.us-gov-west-1.amazonaws.com s3-fips.us-west-1.amazonaws.com s3-fips.us-west-2.amazonaws.com s3-me-south-1.amazonaws.com s3-object-lambda.af-south-1.amazonaws.com s3-object-lambda.ap-east-1.amazonaws.com s3-object-lambda.ap-northeast-1.amazonaws.com s3-object-lambda.ap-northeast-2.amazonaws.com s3-object-lambda.ap-northeast-3.amazonaws.com s3-object-lambda.ap-south-1.amazonaws.com s3-object-lambda.ap-south-2.amazonaws.com s3-object-lambda.ap-southeast-1.amazonaws.com s3-object-lambda.ap-southeast-2.amazonaws.com s3-object-lambda.ap-southeast-3.amazonaws.com s3-object-lambda.ap-southeast-4.amazonaws.com s3-object-lambda.ap-southeast-5.amazonaws.com s3-object-lambda.ca-central-1.amazonaws.com s3-object-lambda.ca-west-1.amazonaws.com s3-object-lambda.cn-north-1.amazonaws.com.cn s3-object-lambda.cn-northwest-1.amazonaws.com.cn s3-object-lambda.eu-central-1.amazonaws.com s3-object-lambda.eu-central-2.amazonaws.com s3-object-lambda.eu-north-1.amazonaws.com s3-object-lambda.eu-south-1.amazonaws.com s3-object-lambda.eu-south-2.amazonaws.com s3-object-lambda.eu-west-1.amazonaws.com s3-object-lambda.eu-west-2.amazonaws.com s3-object-lambda.eu-west-3.amazonaws.com s3-object-lambda.il-central-1.amazonaws.com s3-object-lambda.me-central-1.amazonaws.com s3-object-lambda.me-south-1.amazonaws.com s3-object-lambda.sa-east-1.amazonaws.com s3-object-lambda.us-east-1.amazonaws.com s3-object-lambda.us-east-2.amazonaws.com s3-object-lambda.us-gov-east-1.amazonaws.com s3-object-lambda.us-gov-west-1.amazonaws.com s3-object-lambda.us-west-1.amazonaws.com s3-object-lambda.us-west-2.amazonaws.com s3-sa-east-1.amazonaws.com s3-us-east-2.amazonaws.com s3-us-gov-east-1.amazonaws.com s3-us-gov-west-1.amazonaws.com s3-us-west-1.amazonaws.com s3-us-west-2.amazonaws.com s3-website-ap-northeast-1.amazonaws.com s3-website-ap-southeast-1.amazonaws.com s3-website-ap-southeast-2.amazonaws.com s3-website-eu-west-1.amazonaws.com s3-website-jp.object.ncpstorage.com s3-website-sa-east-1.amazonaws.com s3-website-us-east-1.amazonaws.com s3-website-us-gov-west-1.amazonaws.com s3-website-us-west-1.amazonaws.com s3-website-us-west-2.amazonaws.com s3-website.af-south-1.amazonaws.com s3-website.ap-east-1.amazonaws.com s3-website.ap-northeast-1.amazonaws.com s3-website.ap-northeast-2.amazonaws.com s3-website.ap-northeast-3.amazonaws.com s3-website.ap-south-1.amazonaws.com s3-website.ap-south-2.amazonaws.com s3-website.ap-southeast-1.amazonaws.com s3-website.ap-southeast-2.amazonaws.com s3-website.ap-southeast-3.amazonaws.com s3-website.ap-southeast-4.amazonaws.com s3-website.ap-southeast-5.amazonaws.com s3-website.ca-central-1.amazonaws.com s3-website.ca-west-1.amazonaws.com s3-website.cn-north-1.amazonaws.com.cn s3-website.cn-northwest-1.amazonaws.com.cn s3-website.de.object.ncloudstorage.com s3-website.dualstack.af-south-1.amazonaws.com s3-website.dualstack.ap-northeast-1.amazonaws.com s3-website.dualstack.ap-northeast-2.amazonaws.com s3-website.dualstack.ap-northeast-3.amazonaws.com s3-website.dualstack.ap-south-1.amazonaws.com s3-website.dualstack.ap-south-2.amazonaws.com s3-website.dualstack.ap-southeast-1.amazonaws.com s3-website.dualstack.ap-southeast-2.amazonaws.com s3-website.dualstack.ap-southeast-3.amazonaws.com s3-website.dualstack.ap-southeast-4.amazonaws.com s3-website.dualstack.ap-southeast-5.amazonaws.com s3-website.dualstack.ca-central-1.amazonaws.com s3-website.dualstack.ca-west-1.amazonaws.com s3-website.dualstack.cn-north-1.amazonaws.com.cn s3-website.dualstack.eu-central-1.amazonaws.com s3-website.dualstack.eu-central-2.amazonaws.com s3-website.dualstack.eu-south-1.amazonaws.com s3-website.dualstack.eu-south-2.amazonaws.com s3-website.dualstack.eu-west-1.amazonaws.com s3-website.dualstack.eu-west-3.amazonaws.com s3-website.dualstack.il-central-1.amazonaws.com s3-website.dualstack.me-central-1.amazonaws.com s3-website.dualstack.sa-east-1.amazonaws.com s3-website.dualstack.us-east-1.amazonaws.com s3-website.dualstack.us-east-2.amazonaws.com s3-website.dualstack.us-gov-east-1.amazonaws.com s3-website.dualstack.us-gov-west-1.amazonaws.com s3-website.dualstack.us-west-1.amazonaws.com s3-website.dualstack.us-west-2.amazonaws.com s3-website.eu-central-1.amazonaws.com s3-website.eu-central-2.amazonaws.com s3-website.eu-north-1.amazonaws.com s3-website.eu-south-1.amazonaws.com s3-website.eu-south-2.amazonaws.com s3-website.eu-west-1.amazonaws.com s3-website.eu-west-2.amazonaws.com s3-website.eu-west-3.amazonaws.com s3-website.fr-par.scw.cloud s3-website.il-central-1.amazonaws.com s3-website.kr.object.fin-ncloudstorage.com s3-website.kr.object.gov-ncloudstorage.com s3-website.kr.object.ncloudstorage.com s3-website.krs.object.gov-ncloudstorage.com s3-website.me-central-1.amazonaws.com s3-website.me-south-1.amazonaws.com s3-website.nl-ams.scw.cloud s3-website.pl-waw.scw.cloud s3-website.sa-east-1.amazonaws.com s3-website.sg.object.ncloudstorage.com s3-website.us-east-1.amazonaws.com s3-website.us-east-2.amazonaws.com s3-website.us-gov-east-1.amazonaws.com s3-website.us-gov-west-1.amazonaws.com s3-website.us-west-1.amazonaws.com s3-website.us-west-2.amazonaws.com s3-website.us.object.ncloudstorage.com s3.af-south-1.amazonaws.com s3.amazonaws.com s3.ap-east-1.amazonaws.com s3.ap-northeast-1.amazonaws.com s3.ap-northeast-2.amazonaws.com s3.ap-northeast-3.amazonaws.com s3.ap-south-1.amazonaws.com s3.ap-south-2.amazonaws.com s3.ap-southeast-1.amazonaws.com s3.ap-southeast-2.amazonaws.com s3.ap-southeast-3.amazonaws.com s3.ap-southeast-4.amazonaws.com s3.ap-southeast-5.amazonaws.com s3.ca-central-1.amazonaws.com s3.ca-west-1.amazonaws.com s3.cn-north-1.amazonaws.com.cn s3.cn-northwest-1.amazonaws.com.cn s3.dualstack.af-south-1.amazonaws.com s3.dualstack.ap-east-1.amazonaws.com s3.dualstack.ap-northeast-1.amazonaws.com s3.dualstack.ap-northeast-2.amazonaws.com s3.dualstack.ap-northeast-3.amazonaws.com s3.dualstack.ap-south-1.amazonaws.com s3.dualstack.ap-south-2.amazonaws.com s3.dualstack.ap-southeast-1.amazonaws.com s3.dualstack.ap-southeast-2.amazonaws.com s3.dualstack.ap-southeast-3.amazonaws.com s3.dualstack.ap-southeast-4.amazonaws.com s3.dualstack.ap-southeast-5.amazonaws.com s3.dualstack.ca-central-1.amazonaws.com s3.dualstack.ca-west-1.amazonaws.com s3.dualstack.cn-north-1.amazonaws.com.cn s3.dualstack.cn-northwest-1.amazonaws.com.cn s3.dualstack.eu-central-1.amazonaws.com s3.dualstack.eu-central-2.amazonaws.com s3.dualstack.eu-north-1.amazonaws.com s3.dualstack.eu-south-1.amazonaws.com s3.dualstack.eu-south-2.amazonaws.com s3.dualstack.eu-west-1.amazonaws.com s3.dualstack.eu-west-2.amazonaws.com s3.dualstack.eu-west-3.amazonaws.com s3.dualstack.il-central-1.amazonaws.com s3.dualstack.me-central-1.amazonaws.com s3.dualstack.me-south-1.amazonaws.com s3.dualstack.sa-east-1.amazonaws.com s3.dualstack.us-east-1.amazonaws.com s3.dualstack.us-east-2.amazonaws.com s3.dualstack.us-gov-east-1.amazonaws.com s3.dualstack.us-gov-west-1.amazonaws.com s3.dualstack.us-west-1.amazonaws.com s3.dualstack.us-west-2.amazonaws.com s3.eu-central-1.amazonaws.com s3.eu-central-2.amazonaws.com s3.eu-north-1.amazonaws.com s3.eu-south-1.amazonaws.com s3.eu-south-2.amazonaws.com s3.eu-west-1.amazonaws.com s3.eu-west-2.amazonaws.com s3.eu-west-3.amazonaws.com s3.fr-par.scw.cloud s3.il-central-1.amazonaws.com s3.isk01.sakurastorage.jp s3.isk02.sakurastorage.jp s3.k2.cloud s3.me-central-1.amazonaws.com s3.me-south-1.amazonaws.com s3.nl-ams.scw.cloud s3.pl-waw.scw.cloud s3.ru-msk.k2.cloud s3.ru-spb.k2.cloud s3.sa-east-1.amazonaws.com s3.teckids.org s3.us-east-1.amazonaws.com s3.us-east-2.amazonaws.com s3.us-gov-east-1.amazonaws.com s3.us-gov-west-1.amazonaws.com s3.us-west-1.amazonaws.com s3.us-west-2.amazonaws.com sa-east-1.elasticbeanstalk.com sa.au sa.com sa.cr sa.edu.au sa.gov.au sa.gov.pl sa.it sa.ngrok.io sabae.fukui.jp sadist.jp sado.niigata.jp safety.aero saga.jp saga.saga.jp sagae.yamagata.jp sagamihara.kanagawa.jp saigawa.fukuoka.jp saijo.ehime.jp saikai.nagasaki.jp saiki.oita.jp sail.box saitama.jp saitama.saitama.jp saito.miyazaki.jp saka.hiroshima.jp sakado.saitama.jp sakae.chiba.jp sakae.nagano.jp sakahogi.gifu.jp sakai.fukui.jp sakai.ibaraki.jp sakai.osaka.jp sakaiminato.tottori.jp sakaki.nagano.jp sakata.yamagata.jp sakawa.kochi.jp sakegawa.yamagata.jp saku.nagano.jp sakuho.nagano.jp sakura.chiba.jp sakura.ne.jp sakura.tochigi.jp sakura.tv sakuragawa.ibaraki.jp sakurai.nara.jp sakuratan.com sakuraweb.com sakyo.kyoto.jp sal.ec salangen.no salat.no salerno.it saloon.jp saltdal.no salud.bo salvador.br same-app.com same-preview.com samegawa.fukushima.jp samnanger.no sampa.br samukawa.kanagawa.jp sanagochi.tokushima.jp sanda.hyogo.jp sandbox.deno.net sandbox.modelence.app sandcats.io sande.more-og-romsdal.no sande.vestfold.no sande.xn--mre-og-romsdal-qqb.no sandefjord.no sandnes.no sandnessjoen.no sandoy.no sango.nara.jp sanity.run sanity.studio sanjo.niigata.jp sannan.hyogo.jp sannohe.aomori.jp sano.tochigi.jp sanok.pl santamaria.br santoandre.br sanuki.kagawa.jp saobernardo.br saogonca.br saotome.st sar.it sardegna.it sardinia.it saroma.hokkaido.jp sarpsborg.no sarufutsu.hokkaido.jp sasaguri.fukuoka.jp sasayama.hyogo.jp sasebo.nagasaki.jp sassari.it satosho.okayama.jp satsumasendai.kagoshima.jp satte.saitama.jp sauda.no sauherad.no sav.case saves-the-whales.com savona.it sayama.osaka.jp sayama.saitama.jp sayo.hyogo.jp sb.ua sblo.jp sc.cn sc.gov.br sc.ke sc.kr sc.leg.br sc.ls sc.tz sc.ug sc.us scalebook.scw.cloud scbl.fr-par.scw.cloud scbl.nl-ams.scw.cloud scbl.pl-waw.scw.cloud sch.ac sch.ae sch.bd sch.id sch.ir sch.jo sch.lk sch.ly sch.ng sch.qa sch.sa sch.ss sch.tf sch.wf sch.zm schokokeks.net school.ge school.in school.nz school.za schoolbus.jp schuldock.de schulplattform.de schulserver.de sci.eg scientist.aero scrapper-site.net scrapping.cc scw.site sd.cn sd.us sdn.gov.pl sdscloud.pl se.eu.org se.gov.br se.leg.br se.net sea.wa.us seattle.wa.us sebastopol.ua sec.ps secret.jp securitytactics.com seg.ar seg.br seidat.net seihi.nagasaki.jp seika.kyoto.jp seiro.niigata.jp seirou.niigata.jp seiyo.ehime.jp sejny.pl sekd1.beebyteapp.io seki.gifu.jp sekigahara.gifu.jp sekikawa.niigata.jp sel.no selbu.no selfip.biz selfip.com selfip.info selfip.net selfip.org selje.no seljord.no sellfy.store sells-for-less.com sells-for-u.com sells-it.net sellsyourhome.org semboku.akita.jp semine.miyagi.jp senasa.ar sennan.osaka.jp senseering.net seoul.kr seprox.hooc.me sequim.wa.us sera.hiroshima.jp seranishi.hiroshima.jp servebbs.com servebbs.net servebbs.org servebeer.com serveblog.net servebolt.cloud servecounterstrike.com serveexchange.com serveftp.com serveftp.net serveftp.org servegame.com servegame.org servehalflife.com servehttp.com servehumour.com serveirc.com serveminecraft.net servemp3.com serveo.net servep2p.com servepics.com servequake.com server-on.net servername.us servesarcasm.com service.gov.scot service.gov.uk service.one servicebus.usgovcloudapi.net servicebus.windows.net services.aero setagaya.tokyo.jp seto.aichi.jp setouchi.okayama.jp settsu.osaka.jp sevastopol.ua sex.hu sex.pl sf.no sg-1.paas.massivegrid.net sg.object.ncloudstorage.com sg.object.private.ncloudstorage.com sg.objectstorage.ncloud.com sh.cn shacknet.nu shakotan.hokkaido.jp shari.hokkaido.jp sheezy.games shelton.wa.us shibata.miyagi.jp shibata.niigata.jp shibecha.hokkaido.jp shibetsu.hokkaido.jp shibukawa.gunma.jp shibuya.tokyo.jp shichikashuku.miyagi.jp shichinohe.aomori.jp shiga.jp shiiba.miyazaki.jp shijonawate.osaka.jp shika.ishikawa.jp shikabe.hokkaido.jp shikama.miyagi.jp shikaoi.hokkaido.jp shikatsu.aichi.jp shiki.saitama.jp shikokuchuo.ehime.jp shima.mie.jp shimabara.nagasaki.jp shimada.shizuoka.jp shimamaki.hokkaido.jp shimamoto.osaka.jp shimane.jp shimane.shimane.jp shimizu.hokkaido.jp shimizu.shizuoka.jp shimoda.shizuoka.jp shimodate.ibaraki.jp shimofusa.chiba.jp shimogo.fukushima.jp shimoichi.nara.jp shimoji.okinawa.jp shimokawa.hokkaido.jp shimokitayama.nara.jp shimonita.gunma.jp shimonoseki.yamaguchi.jp shimosuwa.nagano.jp shimotsuke.tochigi.jp shimotsuma.ibaraki.jp shinagawa.tokyo.jp shinanomachi.nagano.jp shingo.aomori.jp shingu.fukuoka.jp shingu.hyogo.jp shingu.wakayama.jp shinichi.hiroshima.jp shinjo.nara.jp shinjo.okayama.jp shinjo.yamagata.jp shinjuku.tokyo.jp shinkamigoto.nagasaki.jp shinonsen.hyogo.jp shinshinotsu.hokkaido.jp shinshiro.aichi.jp shinto.gunma.jp shintoku.hokkaido.jp shintomi.miyazaki.jp shinyoshitomi.fukuoka.jp shiogama.miyagi.jp shiojiri.nagano.jp shioya.tochigi.jp ship.place shipo.dev shipstatic.com shiptoday.app shiptoday.build shirahama.wakayama.jp shirakawa.fukushima.jp shirakawa.gifu.jp shirako.chiba.jp shiranuka.hokkaido.jp shiraoi.hokkaido.jp shiraoka.saitama.jp shirataka.yamagata.jp shiriuchi.hokkaido.jp shiroi.chiba.jp shiroishi.miyagi.jp shiroishi.saga.jp shirosato.ibaraki.jp shishikui.tokushima.jp shiso.hyogo.jp shisui.chiba.jp shitara.aichi.jp shiwa.iwate.jp shizukuishi.iwate.jp shizuoka.jp shizuoka.shizuoka.jp shobara.hiroshima.jp shonai.fukuoka.jp shonai.yamagata.jp shoo.okayama.jp shop.brendly.ba shop.brendly.hr shop.brendly.rs shop.bw shop.ht shop.hu shop.pl shop.ro shop.th shoparena.pl shopitsite.com shopselect.net shopware.shop shopware.store show.aero showa.fukushima.jp showa.gunma.jp showa.yamanashi.jp shunan.yamaguchi.jp si.eu.org si.it sic.it sicilia.it sicily.it siellak.no siena.it sieradz.pl sigdal.no siiites.com siljan.no silverdale.wa.us simple-url.com simplesite.com simplesite.com.br simplesite.gr simplesite.pl simularbox.app siracusa.it sirdal.no site.hosting-cluster.nl site.rb-hosting.io site.tb-hosting.com site.transip.me site.webhosting.be siteleaf.net sites.aspirethemes.com sites.reliantlabs.dev sjc.br sk.ca sk.eu.org skanit.no skanland.no skaun.no skedsmo.no skedsmokorset.no ski.no skien.no skierniewice.pl skierva.no skiptvet.no skjak.no skjervoy.no sklep.pl sko.gov.pl skoczow.pl skodje.no skr.jp skydiving.aero skyscribe.site slask.pl slattum.no sld.do sld.pa slg.br sliplane.app slupsk.pl slz.br sm.run sm.ua small-web.org smartlabeling.scw.cloud smithbox.dev smola.no smushcdn.com sn.cn sn.mynetname.net snaase.no snasa.no snillfjord.no snoasa.no so.gov.pl so.it sobetsu.hokkaido.jp soc.dz soc.lk soc.srcf.net sochi.su social.br soctrang.vn sodegaura.chiba.jp soeda.fukuoka.jp softr.app software.aero sogndal.no sogne.no soja.okayama.jp soka.saitama.jp sokndal.no sol.site sola.no solidres.page solund.no soma.fukushima.jp somna.no sondre-land.no sondrio.it songdalen.no soni.nara.jp sonla.vn soo.kagoshima.jp sopot.pl sor-aurdal.no sor-fron.no sor-odal.no sor-varanger.no sorfold.no sorocaba.br sorreisa.no sortland.no sorum.no sos.pl sosa.chiba.jp sosnowiec.pl soundcast.me sourcecraft.site southafricanorth-01.azurewebsites.net southafricawest-01.azurewebsites.net southcentralus-01.azurewebsites.net southcentralus2-01.azurewebsites.net southeastasia-01.azurewebsites.net southeastus5-01.azurewebsites.net southindia-01.azurewebsites.net sowa.ibaraki.jp sp.gov.br sp.it sp.leg.br space-to-rent.com space.fast spaincentral-01.azurewebsites.net spawnbase.app spb.ru spb.su spdns.de spdns.eu spdns.org spheron.live sphinx.mythic-beasts.com spjelkavik.no sport.eg sport.hu sprites.app spryt.net spydeberg.no square.site square7.ch square7.de square7.net squares.net sr.gov.pl sr.it srht.site srv.br srv.us srvdns.de sryze.cc ss.it ssl.origin.cdn77-secure.org st.no staba.jp stackhero-network.com stackit.gg stackit.rocks stackit.run stackit.zone stage.nodeart.io staging.expo.app staging.weweb.app staging.wordsmithmcpcontent.com stalowa-wola.pl stange.no starachowice.pl stargard.pl starostwo.gov.pl stat.no stathelle.no static-access.net static.hf.space static.observableusercontent.com statichost.page staticrun.app statikcms.app stavanger.no stavern.no steigen.no steinkjer.no sth.ac.at stjordal.no stjordalshalsen.no stokke.no stor-elvdal.no storage.googleapis.com storage.supabase.co storage.yandexcloud.net stord.no stordal.no store.bb store.cv store.dk store.nf store.ro store.st store.ve storebase.store storfjord.no strand.no stranda.no strapiapp.com streak-link.com streaklinks.com streakusercontent.com streamlit.app streamlitapp.com stripper.jp stryn.no student.aero studio-fips.us-gov-east-1.sagemaker.aws studio-fips.us-gov-west-1.sagemaker.aws studio.af-south-1.sagemaker.aws studio.ap-east-1.sagemaker.aws studio.ap-northeast-1.sagemaker.aws studio.ap-northeast-2.sagemaker.aws studio.ap-northeast-3.sagemaker.aws studio.ap-south-1.sagemaker.aws studio.ap-southeast-1.sagemaker.aws studio.ap-southeast-2.sagemaker.aws studio.ap-southeast-3.sagemaker.aws studio.ca-central-1.sagemaker.aws studio.cn-north-1.sagemaker.com.cn studio.cn-northwest-1.sagemaker.com.cn studio.eu-central-1.sagemaker.aws studio.eu-central-2.sagemaker.aws studio.eu-north-1.sagemaker.aws studio.eu-south-1.sagemaker.aws studio.eu-south-2.sagemaker.aws studio.eu-west-1.sagemaker.aws studio.eu-west-2.sagemaker.aws studio.eu-west-3.sagemaker.aws studio.il-central-1.sagemaker.aws studio.me-central-1.sagemaker.aws studio.me-south-1.sagemaker.aws studio.sa-east-1.sagemaker.aws studio.us-east-1.sagemaker.aws studio.us-east-2.sagemaker.aws studio.us-gov-east-1.sagemaker.aws studio.us-gov-west-1.sagemaker.aws studio.us-west-1.sagemaker.aws studio.us-west-2.sagemaker.aws stuff-4-sale.org stuff-4-sale.us stufftoread.com su.it sub.jp subsc-pay.com subsc-pay.net subscribepage.io sud-sardegna.it suddn.page sudsardegna.it sue.fukuoka.jp suedtirol.it suginami.tokyo.jp sugito.saitama.jp suifu.ibaraki.jp suita.osaka.jp sukagawa.fukushima.jp sukumo.kochi.jp sula.no suldal.no suli.hu sumida.tokyo.jp sumita.iwate.jp sumomo.ne.jp sumoto.hyogo.jp sumoto.kumamoto.jp sumy.ua sunagawa.hokkaido.jp sund.no sunndal.no sunnyday.jp suohkan.no supabase.co supabase.in supabase.net supersale.jp support.site surge.sh surnadal.no surveys.so susaki.kochi.jp susono.shizuoka.jp suwa.nagano.jp suwalki.pl suzaka.nagano.jp suzu.ishikawa.jp suzuka.mie.jp sv.it svalbard.no sveio.no svelvik.no svn-repos.de swedencentral-01.azurewebsites.net swedensouth-01.azurewebsites.net sweetpepper.org swidnica.pl swidnik.pl swiebodzin.pl swinoujscie.pl switzerlandnorth-01.azurewebsites.net switzerlandwest-01.azurewebsites.net sx.cn sykkylven.no syncloud.it synology.me sytes.net szczecin.pl szczytno.pl szex.hu szkola.pl t.bg t.se t3.storage.dev t3.storageapi.dev ta.it taa.it tabayama.yamanashi.jp tabitorder.co.il tabuse.yamaguchi.jp tachiarai.fukuoka.jp tachikawa.tokyo.jp tadaoka.osaka.jp tado.mie.jp tadotsu.kagawa.jp tagajo.miyagi.jp tagami.niigata.jp tagawa.fukuoka.jp tahara.aichi.jp taifun-dns.de taiji.wakayama.jp taiki.hokkaido.jp taiki.mie.jp tainai.niigata.jp taira.toyama.jp taishi.hyogo.jp taishi.osaka.jp taishin.fukushima.jp taito.tokyo.jp taiwa.miyagi.jp taiwannorth-01.azurewebsites.net taiwannorthwest-01.azurewebsites.net tajimi.gifu.jp tajiri.osaka.jp taka.hyogo.jp takagi.nagano.jp takahagi.ibaraki.jp takahama.aichi.jp takahama.fukui.jp takaharu.miyazaki.jp takahashi.okayama.jp takahata.yamagata.jp takaishi.osaka.jp takamatsu.kagawa.jp takamori.kumamoto.jp takamori.nagano.jp takanabe.miyazaki.jp takanezawa.tochigi.jp takaoka.toyama.jp takarazuka.hyogo.jp takasago.hyogo.jp takasaki.gunma.jp takashima.shiga.jp takasu.hokkaido.jp takata.fukuoka.jp takatori.nara.jp takatsuki.osaka.jp takatsuki.shiga.jp takayama.gifu.jp takayama.gunma.jp takayama.nagano.jp takazaki.miyazaki.jp takehara.hiroshima.jp taketa.oita.jp taketomi.okinawa.jp taki.mie.jp takikawa.hokkaido.jp takino.hyogo.jp takinoue.hokkaido.jp takko.aomori.jp tako.chiba.jp taku.saga.jp tama.tokyo.jp tamakawa.fukushima.jp tamaki.mie.jp tamamura.gunma.jp tamano.okayama.jp tamatsukuri.ibaraki.jp tamayu.shimane.jp tamba.hyogo.jp tana.no tanabe.kyoto.jp tanabe.wakayama.jp tanagura.fukushima.jp tananger.no tank.jp tanohata.iwate.jp tara.saga.jp tarama.okinawa.jp taranto.it targi.pl tarnobrzeg.pl tarui.gifu.jp tarumizu.kagoshima.jp tas.au tas.edu.au tas.gov.au tashkent.su tatebayashi.gunma.jp tateshina.nagano.jp tateyama.chiba.jp tateyama.toyama.jp tatsuno.hyogo.jp tatsuno.nagano.jp taveusercontent.com tawaramoto.nara.jp taxi.aero taxi.br tayninh.vn tc.br tche.br tcp4.me te.it te.ua teaches-yoga.com tec.br tec.mi.us tec.ve tech.ec tech.orange tecnologia.bo tel.tr telebit.app telebit.io teleport.sh temp-dns.com tempio-olbia.it tempioolbia.it tempurl.host tendo.yamagata.jp tenei.fukushima.jp tenkawa.nara.jp tenri.nara.jp teo.br teramo.it termez.su terni.it ternopil.ua terramind.io teshikaga.hokkaido.jp test-iserv.de test.tj tests.cx tgory.pl thaibinh.vn thainguyen.vn thanhhoa.vn thanhphohochiminh.vn the.br thefusebase.app theshop.jp theworkpc.com thick.jp thingdustdata.com threadedstack.dev thruhere.net thuathienhue.vn tickets.io tiengiang.vn time.no tingvoll.no tinn.no tj.cn tjeldsund.no tjielte.no tjome.no tksat.bo tlon.network tm.cy tm.dz tm.fr tm.hu tm.km tm.mc tm.no tm.pl tm.ro tm.se tm.za tmp.br tmp.now tn.it tn.oxa.cloud tn.us tnas.online tnx.ge to.gov.br to.it to.leg.br toba.mie.jp tobe.ehime.jp tobetsu.hokkaido.jp tobishima.aichi.jp tochigi.jp tochigi.tochigi.jp tochio.niigata.jp toda.saitama.jp toei.aichi.jp toga.toyama.jp togakushi.nagano.jp togane.chiba.jp togitsu.nagasaki.jp togliatti.su togo.aichi.jp togura.nagano.jp tohma.hokkaido.jp tohnosho.chiba.jp toho.fukuoka.jp tokai.aichi.jp tokai.ibaraki.jp tokamachi.niigata.jp tokashiki.okinawa.jp toki.gifu.jp tokigawa.saitama.jp tokke.no tokoname.aichi.jp tokorozawa.saitama.jp tokushima.jp tokushima.tokushima.jp tokuyama.yamaguchi.jp tokyo.jp tolga.no tomakomai.hokkaido.jp tomari.hokkaido.jp tome.miyagi.jp tomi.nagano.jp tomigusuku.okinawa.jp tomika.gifu.jp tomioka.gunma.jp tomisato.chiba.jp tomiya.miyagi.jp tomobe.ibaraki.jp tonaki.okinawa.jp tonami.toyama.jp tondabayashi.osaka.jp tone.ibaraki.jp tonkotsu.jp tono.iwate.jp tonosho.kagawa.jp tonsberg.no toolforge.org toon.ehime.jp topaz.ne.jp torahime.shiga.jp toride.ibaraki.jp torino.it torproject.net torsken.no torun.pl tos.it tosa.kochi.jp tosashimizu.kochi.jp toscana.it toshima.tokyo.jp tosu.saga.jp tottori.jp tottori.tottori.jp tourism.bj tourism.pl tourism.tn towada.aomori.jp townnews-staging.com toya.hokkaido.jp toyako.hokkaido.jp toyama.jp toyama.toyama.jp toyo.kochi.jp toyoake.aichi.jp toyohashi.aichi.jp toyokawa.aichi.jp toyonaka.osaka.jp toyone.aichi.jp toyono.osaka.jp toyooka.hyogo.jp toyosato.shiga.jp toyota.aichi.jp toyota.yamaguchi.jp toyotomi.hokkaido.jp toyotsu.fukuoka.jp toyoura.hokkaido.jp tozawa.yamagata.jp tozsde.hu tp.it tr.eu.org tr.it tr.no tra.kp trader.aero trading.aero traeumtgerade.de trafficmanager.net trafficplex.cloud trainer.aero trana.no tranby.no trani-andria-barletta.it trani-barletta-andria.it traniandriabarletta.it tranibarlettaandria.it tranoy.no transfer-webapp-fips.us-gov-east-1.on.aws transfer-webapp-fips.us-gov-west-1.on.aws transfer-webapp.af-south-1.on.aws transfer-webapp.ap-east-1.on.aws transfer-webapp.ap-east-2.on.aws transfer-webapp.ap-northeast-1.on.aws transfer-webapp.ap-northeast-2.on.aws transfer-webapp.ap-northeast-3.on.aws transfer-webapp.ap-south-1.on.aws transfer-webapp.ap-south-2.on.aws transfer-webapp.ap-southeast-1.on.aws transfer-webapp.ap-southeast-2.on.aws transfer-webapp.ap-southeast-3.on.aws transfer-webapp.ap-southeast-4.on.aws transfer-webapp.ap-southeast-5.on.aws transfer-webapp.ap-southeast-6.on.aws transfer-webapp.ap-southeast-7.on.aws transfer-webapp.ca-central-1.on.aws transfer-webapp.ca-west-1.on.aws transfer-webapp.cn-north-1.on.amazonwebservices.com.cn transfer-webapp.cn-northwest-1.on.amazonwebservices.com.cn transfer-webapp.eu-central-1.on.aws transfer-webapp.eu-central-2.on.aws transfer-webapp.eu-north-1.on.aws transfer-webapp.eu-south-1.on.aws transfer-webapp.eu-south-2.on.aws transfer-webapp.eu-west-1.on.aws transfer-webapp.eu-west-2.on.aws transfer-webapp.eu-west-3.on.aws transfer-webapp.eusc-de-east-1.on.amazonwebservices.eu transfer-webapp.il-central-1.on.aws transfer-webapp.me-central-1.on.aws transfer-webapp.me-south-1.on.aws transfer-webapp.mx-central-1.on.aws transfer-webapp.sa-east-1.on.aws transfer-webapp.us-east-1.on.aws transfer-webapp.us-east-2.on.aws transfer-webapp.us-gov-east-1.on.aws transfer-webapp.us-gov-west-1.on.aws transfer-webapp.us-west-1.on.aws transfer-webapp.us-west-2.on.aws translate.goog transporte.bo trapani.it travel.in travel.pl travinh.vn trd.br trentin-sud-tirol.it trentin-sudtirol.it trentin-sued-tirol.it trentin-suedtirol.it trentino-a-adige.it trentino-aadige.it trentino-alto-adige.it trentino-altoadige.it trentino-s-tirol.it trentino-stirol.it trentino-sud-tirol.it trentino-sudtirol.it trentino-sued-tirol.it trentino-suedtirol.it trentino.it trentinoa-adige.it trentinoaadige.it trentinoalto-adige.it trentinoaltoadige.it trentinos-tirol.it trentinostirol.it trentinosud-tirol.it trentinosued-tirol.it trentinosuedtirol.it trentinsud-tirol.it trentinsudtirol.it trentinsued-tirol.it trentinsuedtirol.it trento.it treviso.it trieste.it troandin.no trogstad.no troitsk.su tromsa.no tromso.no trondheim.no try-snowplow.com trycloudflare.com trysil.no ts.it ts.net tselinograd.su tsk.tr tsu.mie.jp tsubame.niigata.jp tsubata.ishikawa.jp tsubetsu.hokkaido.jp tsuchiura.ibaraki.jp tsuga.tochigi.jp tsugaru.aomori.jp tsuiki.fukuoka.jp tsukigata.hokkaido.jp tsukiyono.gunma.jp tsukuba.ibaraki.jp tsukui.kanagawa.jp tsukumi.oita.jp tsumagoi.gunma.jp tsunan.niigata.jp tsuno.kochi.jp tsuno.miyazaki.jp tsuru.yamanashi.jp tsuruga.fukui.jp tsurugashima.saitama.jp tsurugi.ishikawa.jp tsuruoka.yamagata.jp tsuruta.aomori.jp tsushima.aichi.jp tsushima.nagasaki.jp tsuwano.shimane.jp tsuyama.okayama.jp tt.im tul.ec tula.su tuleap-partners.com tun.unrent.page tunk.org tunnelmole.net tur.ar tur.br tur.ec turek.pl turin.it turystyka.pl tuscany.it tuva.su tuxfamily.org tuyenquang.vn tv.bb tv.bd tv.bo tv.br tv.eg tv.im tv.in tv.it tv.jo tv.sd tv.tr tv.tz tvedestrand.no tw.cn twmail.cc twmail.net twmail.org tx.us tychy.pl tydal.no tynset.no typedream.app typo3server.info tysfjord.no tysnes.no tysvar.no tz.kg u.bg u.channelsdvr.net u.se uaecentral-01.azurewebsites.net uaenorth-01.azurewebsites.net ub.in ube.yamaguchi.jp uber.space uchihara.ibaraki.jp uchiko.ehime.jp uchinada.ishikawa.jp uchinomi.kagawa.jp ud.it uda.nara.jp udi.br udine.it udono.mie.jp ueda.nagano.jp ueno.gunma.jp uenohara.yamanashi.jp uenorge.no ufcfan.org ug.gov.pl ugim.gov.pl uh-oh.jp ui.nabu.casa uio.ec uji.kyoto.jp ujiie.tochigi.jp ujitawara.kyoto.jp uk.app uk.cc uk.com uk.eu.org uk.in uk.net uk.oxa.cloud uk.primetel.cloud uk.reclaim.cloud uki.kumamoto.jp ukiha.fukuoka.jp uksouth-01.azurewebsites.net ukwest-01.azurewebsites.net ullensaker.no ullensvang.no ulsan.kr ulstein.no ulvik.no um.gov.pl umaji.kochi.jp umb.it umbria.it umi.fukuoka.jp umig.gov.pl umso.co unazuki.toyama.jp uncld.dev under.jp undo.jp uni5.net unicloud.pl union.aero unison-services.cloud univ.bj univ.sn unjarga.no unnan.shimane.jp unrent.page unusualperson.com unzen.nagasaki.jp uonuma.niigata.jp uozu.toyama.jp up.in up.railway.app upow.gov.pl upper.jp uppo.gov.pl upsunapp.com urakawa.hokkaido.jp urasoe.okinawa.jp urausu.hokkaido.jp urawa.saitama.jp urayasu.chiba.jp urbino-pesaro.it urbinopesaro.it ureshino.mie.jp uri.arpa url.tw urn.arpa urown.cloud uruma.okinawa.jp uryu.hokkaido.jp us-1.evennode.com us-2.evennode.com us-3.evennode.com us-4.evennode.com us-east-1.amazonaws.com us-east-1.convex.cloud us-east-1.convex.site us-east-1.elasticbeanstalk.com us-east-2.elasticbeanstalk.com us-gov-east-1.elasticbeanstalk.com us-gov-west-1.elasticbeanstalk.com us-west-1.elasticbeanstalk.com us-west-2.elasticbeanstalk.com us.cc us.ci us.com us.eu.org us.gov.pl us.in us.kg us.ngrok.io us.object.ncloudstorage.com us.org us.platform.sh us.reclaim.cloud us.ug us.vesence.app us1-plenit.com usa.oita.jp user.aseinet.ne.jp user.party.eus user.srcf.net user.webaccel.jp usercontent.jp usercontent.me usgovcloudapp.net usgovtrafficmanager.net ushiku.ibaraki.jp usr.cloud.muni.cz ustka.pl usui.fukuoka.jp usuki.oita.jp ut.us utashinai.hokkaido.jp utazas.hu utazu.kagawa.jp uto.kumamoto.jp utsira.no utsunomiya.tochigi.jp utwente.io uw.gov.pl uwajima.ehime.jp uwu.ai uz.ua uzhgorod.ua uzhhorod.ua uzs.gov.pl v-info.info v.bg v.ua v0.build v6.army v6.navy v6.rocks va.it va.no va.us vaapste.no vadso.no vaga.no vagan.no vagsoy.no vaksdal.no val-d-aosta.it val-daosta.it val.run vald-aosta.it valer.hedmark.no valer.ostfold.no valle-aosta.it valle-d-aosta.it valle-daosta.it valle.no valleaosta.it valled-aosta.it valledaosta.it vallee-aoste.it vallee-d-aoste.it valleeaoste.it valleedaoste.it vang.no vanylven.no vao.it vapor.cloud vaporcloud.io var.re vardo.no varese.it varggat.no varoy.no vb.it vc.it vda.it ve.it vefsn.no vega.no vegarshei.no velvet.jp ven.it veneto.it venezia.it venice.it vennesla.no verbania.it verbano-cusio-ossola.it vercel.app vercel.dev vercel.run vercelli.it verdal.no verona.it verran.no verse.jp versus.jp vesence.app vestby.no vestnes.no vestre-slidre.no vestre-toten.no vestvagoy.no vet.br vet.ec veterinaire.fr veterinaire.km vevelstad.no vf.no vfs.cloud9.af-south-1.amazonaws.com vfs.cloud9.ap-east-1.amazonaws.com vfs.cloud9.ap-northeast-1.amazonaws.com vfs.cloud9.ap-northeast-2.amazonaws.com vfs.cloud9.ap-northeast-3.amazonaws.com vfs.cloud9.ap-south-1.amazonaws.com vfs.cloud9.ap-southeast-1.amazonaws.com vfs.cloud9.ap-southeast-2.amazonaws.com vfs.cloud9.ca-central-1.amazonaws.com vfs.cloud9.eu-central-1.amazonaws.com vfs.cloud9.eu-north-1.amazonaws.com vfs.cloud9.eu-south-1.amazonaws.com vfs.cloud9.eu-west-1.amazonaws.com vfs.cloud9.eu-west-2.amazonaws.com vfs.cloud9.eu-west-3.amazonaws.com vfs.cloud9.il-central-1.amazonaws.com vfs.cloud9.me-south-1.amazonaws.com vfs.cloud9.sa-east-1.amazonaws.com vfs.cloud9.us-east-1.amazonaws.com vfs.cloud9.us-east-2.amazonaws.com vfs.cloud9.us-west-1.amazonaws.com vfs.cloud9.us-west-2.amazonaws.com vgs.no vi.it vi.us vibehost.space vibekit.page vibo-valentia.it vibovalentia.it vic.au vic.edu.au vic.gov.au vicenza.it vicp.fun video.hu view.fast vik.no vikna.no vindafjord.no vinhlong.vn vinhphuc.vn vinnica.ua vinnytsia.ua vip.jelastic.cloud virtual-user.de virtualserver.io virtualuser.de visordeploy.com vistablog.ir viterbo.it vivenushop.com vivenushop.dev vivian.jp vix.br vki.kr vladikavkaz.ru vladikavkaz.su vladimir.ru vladimir.su vlog.br vn.ua voagat.no voati.host volda.no vologda.su volyn.ua voorloper.cloud voss.no vossevangen.no vp4.me vpndns.net vpnplus.to vps-host.net vps.hrsn.net vps.mcdir.ru vr.it vs.it vs.mythic-beasts.com vt.it vt.us vusercontent.net vv.it w-corp-staticblitz.com w-credentialless-staticblitz.com w-staticblitz.com w.bg w.se wa.au wa.edu.au wa.gov.au wa.us wada.nagano.jp wajiki.tokushima.jp wajima.ishikawa.jp wakasa.fukui.jp wakasa.tottori.jp wakayama.jp wakayama.wakayama.jp wake.okayama.jp wakkanai.hokkaido.jp wakuya.miyagi.jp wal.app walbrzych.pl wanouchi.gifu.jp warabi.saitama.jp warmia.pl warszawa.pl washtenaw.mi.us wasmer.app wassamu.hokkaido.jp watarai.mie.jp watari.miyagi.jp watson.jp waw.pl waw.scw.site wazuka.kyoto.jp we.bs web.app web.bo web.core.usgovcloudapi.net web.core.windows.net web.do web.erp.dev web.gu web.id web.in web.lk web.nf web.ni web.pk web.tj web.tr web.val.run web.ve web.za webadorsite.com webflow.io webflowtest.io webhop.biz webhop.info webhop.me webhop.net webhop.org webhosting.be weblike.jp webredirect.org website.k2.cloud website.one website.ru-msk.k2.cloud website.ru-spb.k2.cloud website.yandexcloud.net websitebuilder.online websozai.jp webspace-host.com webspace.rocks webspaceconfig.de webthings.io webview-assets.aws-cloud9.af-south-1.amazonaws.com webview-assets.aws-cloud9.ap-east-1.amazonaws.com webview-assets.aws-cloud9.ap-northeast-1.amazonaws.com webview-assets.aws-cloud9.ap-northeast-2.amazonaws.com webview-assets.aws-cloud9.ap-northeast-3.amazonaws.com webview-assets.aws-cloud9.ap-south-1.amazonaws.com webview-assets.aws-cloud9.ap-southeast-1.amazonaws.com webview-assets.aws-cloud9.ap-southeast-2.amazonaws.com webview-assets.aws-cloud9.ca-central-1.amazonaws.com webview-assets.aws-cloud9.eu-central-1.amazonaws.com webview-assets.aws-cloud9.eu-north-1.amazonaws.com webview-assets.aws-cloud9.eu-south-1.amazonaws.com webview-assets.aws-cloud9.eu-west-1.amazonaws.com webview-assets.aws-cloud9.eu-west-2.amazonaws.com webview-assets.aws-cloud9.eu-west-3.amazonaws.com webview-assets.aws-cloud9.il-central-1.amazonaws.com webview-assets.aws-cloud9.me-south-1.amazonaws.com webview-assets.aws-cloud9.sa-east-1.amazonaws.com webview-assets.aws-cloud9.us-east-1.amazonaws.com webview-assets.aws-cloud9.us-east-2.amazonaws.com webview-assets.aws-cloud9.us-west-1.amazonaws.com webview-assets.aws-cloud9.us-west-2.amazonaws.com webview-assets.cloud9.af-south-1.amazonaws.com webview-assets.cloud9.ap-east-1.amazonaws.com webview-assets.cloud9.ap-northeast-1.amazonaws.com webview-assets.cloud9.ap-northeast-2.amazonaws.com webview-assets.cloud9.ap-northeast-3.amazonaws.com webview-assets.cloud9.ap-south-1.amazonaws.com webview-assets.cloud9.ap-southeast-1.amazonaws.com webview-assets.cloud9.ap-southeast-2.amazonaws.com webview-assets.cloud9.ca-central-1.amazonaws.com webview-assets.cloud9.eu-central-1.amazonaws.com webview-assets.cloud9.eu-north-1.amazonaws.com webview-assets.cloud9.eu-south-1.amazonaws.com webview-assets.cloud9.eu-west-1.amazonaws.com webview-assets.cloud9.eu-west-2.amazonaws.com webview-assets.cloud9.eu-west-3.amazonaws.com webview-assets.cloud9.me-south-1.amazonaws.com webview-assets.cloud9.sa-east-1.amazonaws.com webview-assets.cloud9.us-east-1.amazonaws.com webview-assets.cloud9.us-east-2.amazonaws.com webview-assets.cloud9.us-west-1.amazonaws.com webview-assets.cloud9.us-west-2.amazonaws.com weebly.com weeklylottery.org.uk wegrow.pl west1-us.cloudjiffy.net westcentralus-01.azurewebsites.net westeurope-01.azurewebsites.net westeurope.azurestaticapps.net westindia-01.azurewebsites.net westus-01.azurewebsites.net westus2-01.azurewebsites.net westus2.azurestaticapps.net westus3-01.azurewebsites.net whitesnow.jp whm.fr-par.scw.cloud whm.nl-ams.scw.cloud wi.us wielun.pl wien.funkfeuer.at wif.gov.pl wiih.gov.pl wiki.bo wiki.br winb.gov.pl windsurf.app windsurf.build wios.gov.pl wirechunk.site wiredbladehosting.com witd.gov.pl with.playit.plus withamp.app withgoogle.com withyoutube.com wiw.gov.pl wix.run wixsite.com wixstudio.com wixstudio.io wjg.jp wkz.gov.pl wlocl.pl wloclawek.pl wmcloud.org wmflabs.org wnext.app wodzislaw.pl wolkie.dev wolomin.pl woltlab-demo.com wordpress.com wordsmithmcpcontent.com workers.dev workinggroup.aero workisboring.com works.aero worse-than.tv wp2.host wpdevcloud.com wpenginepowered.com wphostedmail.com wpmucdn.com wpmudev.host wpsquared.site writesthisblog.com wroc.pl wroclaw.pl wsa.gov.pl wskr.gov.pl wsse.gov.pl wuoz.gov.pl wv.us www.ro wwxx.uk wy.us wz.io wz.org wzmiuw.gov.pl x.bg x.mythic-beasts.com x.se x0.com x0.to x443.pw xen.prgmr.com xii.jp xj.cn xmit.dev xn--0trq7p7nn.jp xn--12c1fe0br.xn--o3cw4h xn--12cfi8ixb8l.xn--o3cw4h xn--12co0c3b4eva.xn--o3cw4h xn--1ctwo.jp xn--1lqs03n.jp xn--1lqs71d.jp xn--2m4a15e.jp xn--32vp30h.jp xn--41a.xn--p1acf xn--4dbgdty6c.xn--4dbrk0ce xn--4it168d.jp xn--4it797k.jp xn--4pvxs.jp xn--55qx5d.cn xn--55qx5d.hk xn--55qx5d.xn--j6w193g xn--5dbhl8d.xn--4dbrk0ce xn--5js045d.jp xn--5rtp49c.jp xn--5rtq34k.jp xn--6btw5a.jp xn--6orx2r.jp xn--7t0a264c.jp xn--80aaa0cvac.xn--p1acf xn--80au.xn--90a3ac xn--8dbq2a.xn--4dbrk0ce xn--8ltr62k.jp xn--8pvr4u.jp xn--90a1af.xn--p1acf xn--90amc.xn--p1acf xn--90azh.xn--90a3ac xn--9tfky.id xn--andy-ira.no xn--aroport-bya.ci xn--asky-ira.no xn--aurskog-hland-jnb.no xn--avery-yua.no xn--b-5ga.nordland.no xn--b-5ga.telemark.no xn--balsan-sdtirol-nsb.it xn--bdddj-mrabd.no xn--bearalvhki-y4a.no xn--berlevg-jxa.no xn--bhcavuotna-s4a.no xn--bhccavuotna-k7a.no xn--bidr-5nac.no xn--bievt-0qa.no xn--bjddar-pta.no xn--blt-elab.no xn--bmlo-gra.no xn--bod-2na.no xn--bozen-sdtirol-2ob.it xn--brnny-wuac.no xn--brnnysund-m8ac.no xn--brum-voa.no xn--btsfjord-9za.no xn--bulsan-sdtirol-nsb.it xn--c1avg.xn--90a3ac xn--c1avg.xn--p1acf xn--c3s14m.jp xn--cesena-forl-mcb.it xn--cesenaforl-i8a.it xn--ciqpn.hk xn--d1at.xn--90a3ac xn--d5qv7z876c.jp xn--davvenjrga-y4a.no xn--djrs72d6uy.jp xn--djty4k.jp xn--dnna-gra.no xn--drbak-wua.no xn--dyry-ira.no xn--efvn9s.jp xn--ehqz56n.jp xn--elqq16h.jp xn--eveni-0qa01ga.no xn--f6qx53a.jp xn--finny-yua.no xn--fjord-lra.no xn--fl-zia.no xn--flor-jra.no xn--forl-cesena-fcb.it xn--forlcesena-c8a.it xn--frde-gra.no xn--frna-woa.no xn--frya-hra.no xn--ggaviika-8ya47h.no xn--gildeskl-g0a.no xn--givuotna-8ya.no xn--gjvik-wua.no xn--gls-elac.no xn--gmq050i.hk xn--gmqw5a.hk xn--gmqw5a.xn--j6w193g xn--gnstigbestellen-zvb.de xn--gnstigliefern-wob.de xn--h-2fa.no xn--h1ahn.xn--p1acf xn--h1aliz.xn--p1acf xn--h3cuzk1di.xn--o3cw4h xn--hamary-fya.no xn--hbmer-xqa.no xn--hcesuolo-7ya35b.no xn--hebda8b.xn--4dbrk0ce xn--hery-ira.nordland.no xn--hery-ira.xn--mre-og-romsdal-qqb.no xn--hgebostad-g3a.no xn--hkkinen-5wa.fi xn--hmmrfeasta-s4ac.no xn--hnefoss-q1a.no xn--hobl-ira.no xn--holtlen-hxa.no xn--hpmir-xqa.no xn--hyanger-q1a.no xn--hylandet-54a.no xn--indery-fya.no xn--io0a7i.cn xn--io0a7i.hk xn--j1adp.xn--p1acf xn--j1aef.xn--p1acf xn--j1ael8b.xn--p1acf xn--jlster-bya.no xn--jrpeland-54a.no xn--k7yn95e.jp xn--karlsy-fya.no xn--karmy-yua.no xn--kbrq7o.jp xn--kfjord-iua.no xn--klbu-woa.no xn--klt787d.jp xn--kltp7d.jp xn--kltx9a.jp xn--klty5x.jp xn--koluokta-7ya57h.no xn--krager-gya.no xn--kranghke-b0a.no xn--krdsherad-m8a.no xn--krehamn-dxa.no xn--krjohka-hwab49j.no xn--ksnes-uua.no xn--kvfjord-nxa.no xn--kvitsy-fya.no xn--kvnangen-k0a.no xn--l-1fa.no xn--laheadju-7ya.no xn--langevg-jxa.no xn--lcvr32d.hk xn--ldingen-q1a.no xn--leagaviika-52b.no xn--lesund-hua.no xn--lgrd-poac.no xn--lhppi-xqa.no xn--linds-pra.no xn--loabt-0qa.no xn--lrdal-sra.no xn--lrenskog-54a.no xn--lt-liac.no xn--lten-gra.no xn--lury-ira.no xn--m3ch0j3a.xn--o3cw4h xn--mely-ira.no xn--merker-kua.no xn--mgba3a4f16a.ir xn--mgba3a4fra.ir xn--mjndalen-64a.no xn--mk0axi.hk xn--mkru45i.jp xn--mlatvuopmi-s4a.no xn--mli-tla.no xn--mlselv-iua.no xn--moreke-jua.no xn--mori-qsa.nz xn--mosjen-eya.no xn--mot-tla.no xn--msy-ula0h.no xn--mtta-vrjjat-k7af.no xn--muost-0qa.no xn--mxtq1m.hk xn--mxtq1m.xn--j6w193g xn--nit225k.jp xn--nmesjevuemie-tcba.no xn--nry-yla5g.no xn--ntso0iqx3a.jp xn--ntsq17g.jp xn--nttery-byae.no xn--nvuotna-hwa.no xn--o1ac.xn--90a3ac xn--o1ach.xn--90a3ac xn--o3cyx2a.xn--o3cw4h xn--od0alg.cn xn--od0alg.hk xn--od0alg.xn--j6w193g xn--od0aq3b.hk xn--oppegrd-ixa.no xn--ostery-fya.no xn--osyro-wua.no xn--porsgu-sta26f.no xn--pssu33l.jp xn--qqqt11m.jp xn--rady-ira.no xn--rdal-poa.no xn--rde-ula.no xn--rdy-0nab.no xn--rennesy-v1a.no xn--rhkkervju-01af.no xn--rholt-mra.no xn--rht27z.jp xn--rht3d.jp xn--rht61e.jp xn--risa-5na.no xn--risr-ira.no xn--rland-uua.no xn--rlingen-mxa.no xn--rmskog-bya.no xn--rny31h.jp xn--rros-gra.no xn--rskog-uua.no xn--rst-0na.no xn--rsta-fra.no xn--ryken-vua.no xn--ryrvik-bya.no xn--s-1fa.no xn--sandnessjen-ogb.no xn--sandy-yua.no xn--sdtirol-n2a.it xn--seral-lra.no xn--sgne-gra.no xn--skierv-uta.no xn--skjervy-v1a.no xn--skjk-soa.no xn--sknit-yqa.no xn--sknland-fxa.no xn--slat-5na.no xn--slt-elab.no xn--smla-hra.no xn--smna-gra.no xn--snase-nra.no xn--sndre-land-0cb.no xn--snes-poa.no xn--snsa-roa.no xn--sr-aurdal-l8a.no xn--sr-fron-q1a.no xn--sr-odal-q1a.no xn--sr-varanger-ggb.no xn--srfold-bya.no xn--srreisa-q1a.no xn--srum-gra.no xn--stjrdal-s1a.no xn--stjrdalshalsen-sqb.no xn--stre-toten-zcb.no xn--tjme-hra.no xn--tn0ag.hk xn--tnsberg-q1a.no xn--tor131o.jp xn--trany-yua.no xn--trentin-sd-tirol-rzb.it xn--trentin-sdtirol-7vb.it xn--trentino-sd-tirol-c3b.it xn--trentino-sdtirol-szb.it xn--trentinosd-tirol-rzb.it xn--trentinosdtirol-7vb.it xn--trentinsd-tirol-6vb.it xn--trentinsdtirol-nsb.it xn--trgstad-r1a.no xn--trna-woa.no xn--troms-zua.no xn--tysvr-vra.no xn--uc0atv.hk xn--uc0atv.xn--j6w193g xn--uc0ay4a.hk xn--uist22h.jp xn--uisz3g.jp xn--unjrga-rta.no xn--uuwu58a.jp xn--vads-jra.no xn--valle-aoste-ebb.it xn--valle-d-aoste-ehb.it xn--valleaoste-e7a.it xn--valledaoste-ebb.it xn--vard-jra.no xn--vegrshei-c0a.no xn--vestvgy-ixa6o.no xn--vg-yiab.no xn--vgan-qoa.no xn--vgsy-qoa0j.no xn--vgu402c.jp xn--vler-qoa.hedmark.no xn--vler-qoa.xn--stfold-9xa.no xn--vre-eiker-k8a.no xn--vrggt-xqad.no xn--vry-yla5g.no xn--wcvs22d.hk xn--wcvs22d.xn--j6w193g xn--yer-zna.no xn--ygarden-p1a.no xn--ystre-slidre-ujb.no xn--zbx025d.jp xn--zf0avx.hk xport.free xport.host xport.sh xs4all.space xtooldevice.com xwx.me xx.kg xxx.ec xyz.br xyz.ci xz.cn y.bg y.se yabu.hyogo.jp yabuki.fukushima.jp yachimata.chiba.jp yachiyo.chiba.jp yachiyo.ibaraki.jp yaese.okinawa.jp yahaba.iwate.jp yahiko.niigata.jp yaita.tochigi.jp yaizu.shizuoka.jp yakage.okayama.jp yakumo.hokkaido.jp yakumo.shimane.jp yali.mythic-beasts.com yalta.ua yamada.fukuoka.jp yamada.iwate.jp yamada.toyama.jp yamaga.kumamoto.jp yamagata.gifu.jp yamagata.ibaraki.jp yamagata.jp yamagata.nagano.jp yamagata.yamagata.jp yamaguchi.jp yamakita.kanagawa.jp yamamoto.miyagi.jp yamanakako.yamanashi.jp yamanashi.jp yamanashi.yamanashi.jp yamanobe.yamagata.jp yamanouchi.nagano.jp yamashina.kyoto.jp yamato.fukushima.jp yamato.kanagawa.jp yamato.kumamoto.jp yamatokoriyama.nara.jp yamatotakada.nara.jp yamatsuri.fukushima.jp yamazoe.nara.jp yame.fukuoka.jp yanagawa.fukuoka.jp yanaizu.fukushima.jp yandexcloud.net yao.osaka.jp yaotsu.gifu.jp yarrow-point.wa.us yasaka.nagano.jp yashio.saitama.jp yashiro.hyogo.jp yasu.shiga.jp yasuda.kochi.jp yasugi.shimane.jp yasuoka.nagano.jp yatomi.aichi.jp yatsuka.shimane.jp yatsushiro.kumamoto.jp yawara.ibaraki.jp yawata.kyoto.jp yawatahama.ehime.jp yazu.tottori.jp yenbai.vn yicp.fun yk.ca yn.cn ynh.fr yoichi.hokkaido.jp yoita.niigata.jp yoka.hyogo.jp yokaichiba.chiba.jp yokawa.hyogo.jp yokkaichi.mie.jp yokoshibahikari.chiba.jp yokosuka.kanagawa.jp yokote.akita.jp yokoze.saitama.jp yolasite.com yomitan.okinawa.jp yonabaru.okinawa.jp yonago.tottori.jp yonaguni.okinawa.jp yonezawa.yamagata.jp yono.saitama.jp yorii.saitama.jp yoro.gifu.jp yoshida.saitama.jp yoshida.shizuoka.jp yoshikawa.saitama.jp yoshimi.saitama.jp yoshino.nara.jp yoshinogari.saga.jp yoshioka.gunma.jp yotsukaido.chiba.jp you2.pl yuasa.wakayama.jp yufu.oita.jp yugawa.fukushima.jp yugawara.kanagawa.jp yuki.ibaraki.jp yukuhashi.fukuoka.jp yura.wakayama.jp yurihonjo.akita.jp yusuhara.kochi.jp yusui.kagoshima.jp yuu.yamaguchi.jp yuza.yamagata.jp yuzawa.niigata.jp z.bg z.se za.bz za.com za.net za.org zabc.net zachpomor.pl zagan.pl zakarpattia.ua zakopane.pl zama.kanagawa.jp zamami.okinawa.jp zao.miyagi.jp zap.cloud zaporizhzhe.ua zaporizhzhia.ua zapto.org zarow.pl zeabur.app zentsuji.kagawa.jp zgierz.pl zgora.pl zgorzelec.pl zhitomir.ua zhytomyr.ua zicp.fun zite.so zj.cn zlg.br zombie.jp zone.id zp.gov.pl zp.ua zpisdn.gov.pl zt.ua zushi.kanagawa.jp zz.ac zzo.kr";
  var PSL_EXTRA = ["weebly.com", "wordpress.com", "glitch.me", "surge.sh", "amazonaws.com", "storage.googleapis.com", "ipfs.io", "000webhostapp.com", "godaddysites.com", "mystrikingly.com", "loca.lt", "serveo.net", "blogspot.co.uk", "blogspot.de", "blogspot.fr", "blogspot.in", "blogspot.com.br"];

  // src/domain/net/host.js
  function stripWww(host) {
    return String(host || "").replace(/^www\./, "");
  }
  var _PSL = new Set((PSL_RULES + " " + (PSL_EXTRA || []).join(" ")).split(/\s+/).filter(Boolean));
  function registrableDomain(host) {
    if (!host) return "";
    const h = stripWww(String(host).toLowerCase());
    if (!h) return "";
    const labels = h.split(".");
    if (labels.length <= 2) return h;
    for (let i = 0; i < labels.length; i++) {
      const cand = labels.slice(i).join(".");
      if (_PSL.has("!" + cand)) return cand;
      const next = i + 1 < labels.length ? labels.slice(i + 1).join(".") : "";
      if (_PSL.has(cand) || next && _PSL.has("*." + next)) {
        return i === 0 ? h : labels.slice(i - 1).join(".");
      }
    }
    return labels.slice(-2).join(".");
  }

  // src/domain/net/safe-bloom.js
  var _B64_ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var _B64_MAP = (function() {
    const m = /* @__PURE__ */ Object.create(null);
    for (let i = 0; i < _B64_ALPHA.length; i++) m[_B64_ALPHA.charAt(i)] = i;
    m["-"] = 62;
    m["_"] = 63;
    return m;
  })();

  // src/domain/entry-audit/index.js
  var WRAPPER_ROLE_RE = new RegExp(ENTRY_WRAPPER_ROLE_RE_SRC, "i");
  var WRAPPER_CTA_RE = new RegExp(ENTRY_WRAPPER_CTA_RE_SRC, "i");
  var WRAPPER_SOFTWARE_CTX_RE = new RegExp(ENTRY_WRAPPER_SOFTWARE_CTX_RE_SRC, "i");
  var CLEAN_LABEL_RE = new RegExp(ENTRY_CLEAN_LABEL_RE_SRC, "i");
  var WRAPPER_PATH_RE = new RegExp(ENTRY_WRAPPER_PATH_RE_SRC, "i");
  var FILE_EXT_RE = new RegExp(ENTRY_FILE_EXT_RE_SRC, "i");
  var _VENDORS = (ENTRY_WRAPPER_VENDORS || []).map(function(v) {
    return {
      key: String(v.key || ""),
      hosts: (v.hosts || []).map(function(h) {
        return String(h).toLowerCase();
      }),
      words: (v.words || []).map(function(w) {
        return String(w).toLowerCase();
      })
    };
  });
  var _AD_HOSTS = (ENTRY_AD_HOSTS || []).map(function(h) {
    return String(h).toLowerCase();
  });
  var _SERP_HOSTS = (ENTRY_SERP_HOSTS || []).map(function(h) {
    return String(h).toLowerCase();
  });
  var _SERP_PATH_RE = new RegExp(ENTRY_SERP_PATH_RE_SRC, "i");
  var _OAUTH_PATH_RE = new RegExp(ENTRY_OAUTH_PATH_RE_SRC, "i");
  var _OAUTH_PARAMS = (ENTRY_OAUTH_PARAMS || []).map(function(k) {
    return String(k).toLowerCase();
  });
  var _STORE_HOSTS = (ENTRY_STORE_HOSTS || []).map(function(o) {
    return { host: String(o.host || "").toLowerCase(), path: String(o.path || "/").toLowerCase() };
  });
  function cleanHost(host) {
    return String(host || "").toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  }
  function hostUnder(host, domain) {
    if (!host || !domain) return false;
    return host === domain || host.slice(-(domain.length + 1)) === "." + domain;
  }
  function registrable(host) {
    return registrableDomain(cleanHost(host));
  }
  function sameSite(a, b) {
    if (!a || !b) return false;
    return a === b || registrable(a) === registrable(b) || hostUnder(a, b) || hostUnder(b, a);
  }
  function vendorOfHost(host) {
    const h = cleanHost(host);
    if (!h) return null;
    for (let i = 0; i < _VENDORS.length; i++) {
      const v = _VENDORS[i];
      for (let j = 0; j < v.hosts.length; j++) {
        if (hostUnder(h, v.hosts[j])) return v;
      }
    }
    return null;
  }
  function vendorMentions(textLower, vendor) {
    if (!vendor) return false;
    for (let i = 0; i < vendor.words.length; i++) {
      if (textLower.indexOf(vendor.words[i]) !== -1) return true;
    }
    return false;
  }
  function isAdHost(host) {
    const h = cleanHost(host);
    if (!h) return false;
    for (let i = 0; i < _AD_HOSTS.length; i++) {
      if (hostUnder(h, _AD_HOSTS[i])) return true;
    }
    return false;
  }
  function pathOf(raw) {
    let s = String(raw || "");
    if (!s) return "/";
    if (/^https?:\/\//i.test(s)) {
      try {
        const u = new URL(s);
        return (u.pathname || "/") + (u.search || "");
      } catch (e) {
      }
    }
    return s.charAt(0) === "/" ? s : "/" + s;
  }
  function entryPathOf(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    try {
      const u = new URL(s, "https://local.invalid/");
      const path = String(u.pathname || "/");
      const query = String(u.search || "").replace(/^\?/, "");
      if (!query) return path.slice(0, 160);
      const keys = [];
      const pairs = query.split("&").slice(0, 8);
      for (let i = 0; i < pairs.length; i++) {
        const eq = pairs[i].indexOf("=");
        let k = eq === -1 ? pairs[i] : pairs[i].slice(0, eq);
        try {
          k = decodeURIComponent(k);
        } catch (e) {
        }
        k = String(k || "").toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 20);
        if (k && keys.indexOf(k) === -1) keys.push(k);
      }
      keys.sort();
      return (path + (keys.length ? "?" + keys.slice(0, 4).join("&") : "")).slice(0, 160);
    } catch (e) {
      return "";
    }
  }
  var _DL_ACTION_SEG_RE = /^(?:download|down|dl)$/;
  var _DL_ACTION_FILE_RE = /^(?:download|down)\.(?:php|html?|aspx?|ashx|jsp|cgi|do|action)$/;
  var _DL_QUERY_KEYS = { module: 1, action: 1, act: 1, do: 1, op: 1, cmd: 1, method: 1, type: 1, task: 1 };
  var _DL_QUERY_VAL_RE = /(?:^|[-_])(?:download|down)(?:$|[-_])/;
  function isDownloadActionUrl(raw) {
    const s = String(raw || "").trim();
    if (!s) return false;
    let u = null;
    try {
      u = new URL(s, "https://local.invalid/");
    } catch (e) {
      return false;
    }
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    const path = String(u.pathname || "/").toLowerCase();
    const segs = path.split("/").filter(Boolean);
    const last = segs.length ? segs[segs.length - 1] : "";
    if (_DL_ACTION_SEG_RE.test(last) || _DL_ACTION_FILE_RE.test(last)) return true;
    for (let i = 0; i < segs.length; i++) {
      if (!_DL_ACTION_SEG_RE.test(segs[i]) && !_DL_ACTION_FILE_RE.test(segs[i])) continue;
      if (i === segs.length - 1) return true;
      if (i === segs.length - 2 && /^(?:\d+|[0-9a-f][0-9a-f-]{7,})$/.test(segs[i + 1])) return true;
    }
    const q = u.search ? u.search.slice(1).toLowerCase() : "";
    if (!q) return false;
    const pairs = q.split("&");
    for (let i = 0; i < pairs.length; i++) {
      const eq = pairs[i].indexOf("=");
      let k = eq === -1 ? pairs[i] : pairs[i].slice(0, eq);
      let v = eq === -1 ? "" : pairs[i].slice(eq + 1);
      try {
        k = decodeURIComponent(k);
        v = decodeURIComponent(v);
      } catch (e) {
      }
      if ((k === "download" || k === "dl") && v !== "" && v !== "0" && v !== "false" && v !== "no") return true;
      if (_DL_QUERY_KEYS[k] && _DL_QUERY_VAL_RE.test(v)) return true;
    }
    return false;
  }
  function isSerpPage(hostname, pathOrHref) {
    const h = cleanHost(hostname);
    if (!h) return false;
    for (let i = 0; i < _SERP_HOSTS.length; i++) {
      if (!hostUnder(h, _SERP_HOSTS[i])) continue;
      if (_SERP_PATH_RE.test(pathOf(pathOrHref))) return true;
      if ((_SERP_HOSTS[i] === "duckduckgo.com" || _SERP_HOSTS[i] === "search.brave.com" || _SERP_HOSTS[i] === "search.yahoo.com") && pathOf(pathOrHref).split("?")[0] === "/") return true;
    }
    return false;
  }
  function isOAuthPage(hostname, pathOrHref) {
    const pq = pathOf(pathOrHref);
    const qi = pq.indexOf("?");
    const path = qi === -1 ? pq : pq.slice(0, qi);
    const query = qi === -1 ? "" : pq.slice(qi + 1).toLowerCase();
    if (_OAUTH_PATH_RE.test(path)) return true;
    if (!query) return false;
    let hits = 0;
    const pairs = query.split("&");
    for (let i = 0; i < pairs.length; i++) {
      const eq = pairs[i].indexOf("=");
      const k = eq === -1 ? pairs[i] : pairs[i].slice(0, eq);
      if (k && _OAUTH_PARAMS.indexOf(k) !== -1) hits++;
      if (hits >= 2) return true;
    }
    return false;
  }
  function isStoreDetail(host, pathQuery) {
    const h = cleanHost(host);
    const p = String(pathQuery || "").toLowerCase();
    if (!h || !p) return false;
    for (let i = 0; i < _STORE_HOSTS.length; i++) {
      const t = _STORE_HOSTS[i];
      if (!hostUnder(h, t.host)) continue;
      if (t.path === "/" || p === t.path || p.indexOf(t.path + "/") === 0 || p.indexOf(t.path + "?") === 0) return true;
    }
    return false;
  }
  function auditEntry(input) {
    const s = input || {};
    const flags = s.flags || {};
    const label = String(s.label || "").toLowerCase();
    const ctx = String(s.ctx || "").toLowerCase();
    const labelAndCtx = label + " " + ctx;
    const rawHref = String(s.href || "").trim();
    const pageHost = cleanHost(s.pageHost);
    const pageTitle = String(s.pageTitle || "").toLowerCase();
    let host = "";
    let pathQuery = "";
    if (rawHref) {
      try {
        const u = new URL(rawHref);
        if (u.protocol === "http:" || u.protocol === "https:") {
          host = cleanHost(u.hostname);
          pathQuery = (u.pathname + u.search).toLowerCase();
        }
      } catch (e) {
      }
    }
    const lowerHref = rawHref.toLowerCase();
    const linkClass = String(s.linkClass || "other");
    const destVendor = vendorOfHost(host);
    const pageVendor = vendorOfHost(pageHost);
    const titleAndLabel = pageTitle + " " + label;
    const vendorSelf = !!destVendor && (!!pageVendor && pageVendor.key === destVendor.key || vendorMentions(titleAndLabel, destVendor));
    const adHost = isAdHost(host);
    const evidence = [];
    let labelKind = "other";
    if (CLEAN_LABEL_RE.test(label)) labelKind = "clean";
    else if (WRAPPER_CTA_RE.test(label)) labelKind = "cta";
    else if (WRAPPER_ROLE_RE.test(label)) labelKind = "role";
    else if (/下载|download|安装|install|setup/i.test(label)) labelKind = "download";
    let labelWrapperVendor = false;
    if (!host) {
      for (let i = 0; i < _VENDORS.length; i++) {
        if (vendorMentions(labelAndCtx, _VENDORS[i])) {
          labelWrapperVendor = true;
          break;
        }
      }
    }
    const wrapperCtx = /通过|使用|管家|卫士|毒霸|软件管理|软件市场|下载器/.test(labelAndCtx);
    const ctaSoftDisclose = WRAPPER_CTA_RE.test(label) && (labelWrapperVendor || WRAPPER_SOFTWARE_CTX_RE.test(labelAndCtx)) && wrapperCtx;
    if (flags.hidden) evidence.push("hidden_element");
    if (flags.zeroOpacity) evidence.push("zero_opacity");
    if (flags.overlayCovered) evidence.push("overlay_covered");
    if (flags.adContainer) evidence.push("ad_container");
    if (adHost) evidence.push("ad_host");
    if (evidence.length) {
      return { category: "fake", evidence, host, destVendor: destVendor ? destVendor.key : "", labelKind };
    }
    const directFile = linkClass === "exec" || linkClass === "archive" || FILE_EXT_RE.test(pathQuery) || FILE_EXT_RE.test(lowerHref);
    const wrapperPath = !!pathQuery && WRAPPER_PATH_RE.test(pathQuery) && !vendorSelf;
    const wrapperHost = !!destVendor && !vendorSelf;
    const storeDetail = isStoreDetail(host, pathQuery) && !wrapperPath && !wrapperHost;
    const roleLabel = !storeDetail && WRAPPER_ROLE_RE.test(label);
    const ctaLabel = WRAPPER_CTA_RE.test(label);
    const cleanLabel = CLEAN_LABEL_RE.test(label);
    const crossSite = !!host && !sameSite(host, pageHost);
    if (wrapperPath) evidence.push("wrapper_path");
    if (wrapperHost) evidence.push("wrapper_host");
    if (cleanLabel && (wrapperPath || wrapperHost)) evidence.push("label_dest_mismatch");
    if (roleLabel && !directFile) evidence.push("wrapper_label");
    if (ctaLabel && !directFile && crossSite && !vendorSelf && !wrapperPath && !wrapperHost) {
      evidence.push("wrapper_cta_cross_domain");
    }
    const isWrapper = wrapperPath || wrapperHost || roleLabel && !directFile && (wrapperPath || wrapperHost || ctaLabel || crossSite) || ctaLabel && !directFile && crossSite && !vendorSelf;
    if (isWrapper) {
      return { category: "wrapper", evidence, host, destVendor: destVendor ? destVendor.key : "", labelKind };
    }
    if (vendorSelf && (directFile || linkClass === "download" || linkClass === "other")) {
      evidence.push("vendor_official");
      if (directFile) evidence.push("direct_file");
      return { category: "direct", evidence, host, destVendor: destVendor ? destVendor.key : "", labelKind };
    }
    if (directFile) {
      evidence.push("direct_file");
      if (!crossSite) evidence.push("same_site");
      return { category: "direct", evidence, host, destVendor: destVendor ? destVendor.key : "", labelKind };
    }
    if (!host) {
      if (ctaLabel && (labelWrapperVendor || ctaSoftDisclose) && wrapperCtx) {
        evidence.push("wrapper_cta_js");
        return { category: "fake", evidence, host: "", destVendor: "", labelKind };
      }
      if (cleanLabel) evidence.push("clean_label_unresolved");
      evidence.push(flags.jsPseudo ? "js_pseudo" : "no_href");
      return { category: "unknown", evidence, host: "", destVendor: "", labelKind };
    }
    if (linkClass === "download" && !crossSite && isDownloadActionUrl(rawHref)) {
      evidence.push("same_site_download");
      return { category: "direct", evidence, host, destVendor: destVendor ? destVendor.key : "", labelKind };
    }
    return { category: "unknown", evidence, host, destVendor: destVendor ? destVendor.key : "", labelKind };
  }
  function promotePseudoCleanDirect(results) {
    const arr = Array.isArray(results) ? results : [];
    let hasPseudoBad = false;
    for (let i = 0; i < arr.length; i++) {
      const a = arr[i] && arr[i].audit;
      if (a && a.category === "fake" && Array.isArray(a.evidence) && a.evidence.indexOf("wrapper_cta_js") !== -1) {
        hasPseudoBad = true;
        break;
      }
    }
    if (!hasPseudoBad) return arr;
    for (let i = 0; i < arr.length; i++) {
      const r = arr[i];
      const a = r && r.audit;
      if (!a || a.category !== "unknown" || a.labelKind !== "clean") continue;
      if (!Array.isArray(a.evidence) || a.evidence.indexOf("js_pseudo") === -1) continue;
      r.audit = { category: "direct", evidence: ["clean_pair_direct"], host: "", destVendor: "", labelKind: "clean" };
    }
    return arr;
  }
  function summarize(results) {
    const arr = Array.isArray(results) ? results : [];
    let direct = 0, wrapper = 0, fake = 0, unknown = 0, maybeClean = 0;
    const hosts = [];
    const evidence = {};
    const labels = { clean: 0, role: 0, cta: 0, download: 0, other: 0 };
    const entries = [];
    for (let i = 0; i < arr.length; i++) {
      const r = arr[i] || {};
      const c = r.category;
      if (c === "direct") direct++;
      else if (c === "wrapper") wrapper++;
      else if (c === "fake") fake++;
      else {
        unknown++;
        const ev = r.evidence || [];
        if (ev.indexOf("clean_label_unresolved") !== -1) maybeClean++;
      }
      if (entries.length < 12) {
        const cat = c === "direct" || c === "wrapper" || c === "fake" || c === "unknown" ? c : "unknown";
        entries.push({ category: cat, path: entryPathOf(r.href) });
      }
      const lk = String(r.labelKind || "other");
      if (labels[lk] == null) labels.other++;
      else labels[lk]++;
      const h = String(r.host || "");
      if (h && hosts.indexOf(h) === -1 && hosts.length < 8) hosts.push(h);
      const evs = Array.isArray(r.evidence) ? r.evidence : [];
      for (let k = 0; k < evs.length; k++) {
        const code = String(evs[k] || "");
        if (!code) continue;
        evidence[code] = (evidence[code] || 0) + 1;
      }
    }
    const total = arr.length;
    const bad = wrapper + fake;
    const clean = direct;
    const allBad = total > 0 && clean === 0 && maybeClean === 0 && (bad >= 2 || bad >= 1 && bad === total);
    return {
      total,
      direct,
      clean,
      wrapper,
      fake,
      unknown,
      bad,
      allBad,
      hosts,
      evidence,
      labels,
      entries
    };
  }

  // src/app/content/entry-audit/index.js
  var MAX_CANDIDATES2 = 40;
  var MAX_LABEL = 80;
  var CONFIRM_TIMEOUT_MS = 3e4;
  var CAT_ATTR = "data-sf-entry-cat";
  var BADGE_ATTR = "data-sf-entry-badge";
  var CANDIDATE_RE = /下载|download|安装包|安装程序|客户端|电脑版|pc版|setup|install/i;
  var URL_HINT_RE = /\.exe|\.msi|\.dmg|\.apk|\.zip|\.rar|\.7z|\.tgz|\.tar\.gz|installer|setup/i;
  var ATTR_URLS = ["data-url", "data-href", "data-download", "data-link", "data-src", "data-file", "formaction"];
  var AD_CONTAINER_RE = /(?:^|[-_\s])(?:ads?|advert|advertisement|sponsor|sponsored|guanggao)(?:[-_\s]|$)|adsbygoogle/i;
  function createEntryAudit(env) {
    const e = env || {};
    const doc = e.doc;
    const win = e.win || {};
    const loc = e.loc || {};
    const classify = typeof e.classify === "function" ? e.classify : function() {
      return "other";
    };
    const isSfUiElement = typeof e.isSfUiElement === "function" ? e.isSfUiElement : function() {
      return false;
    };
    const t = typeof e.t === "function" ? e.t : function(zh) {
      return zh;
    };
    const setTO = typeof e.setTimeout === "function" ? e.setTimeout : function(fn, ms) {
      return setTimeout(fn, ms);
    };
    const clrTO = typeof e.clearTimeout === "function" ? e.clearTimeout : function(id) {
      clearTimeout(id);
    };
    const onConfirmTimeout = typeof e.onConfirmTimeout === "function" ? e.onConfirmTimeout : function() {
    };
    const MO = e.MutationObserver || win.MutationObserver || null;
    const baseHref = String(loc.href || "");
    let installed = false;
    let observer = null;
    let mutateTimer = null;
    let scanning = false;
    let hasScanned = false;
    let decoratePref = true;
    let mutateCount = 0;
    let attrMutateCount = 0;
    let marked = [];
    let lastSummary = null;
    let confirmEl = null;
    let confirmTimer = null;
    let pendingEntry = null;
    let allowReplay = null;
    function textOf(el) {
      let s = "";
      try {
        s += (el.innerText || el.textContent || "") + " ";
        s += (el.getAttribute("title") || "") + " ";
        s += (el.getAttribute("aria-label") || "") + " ";
        s += (el.getAttribute("alt") || "") + " ";
        if (String(el.tagName || "").toUpperCase() === "INPUT") s += (el.value || el.getAttribute("value") || "") + " ";
      } catch (err) {
      }
      return s.toLowerCase().replace(/\s+/g, " ").trim();
    }
    function resolveUrl(raw) {
      if (!raw) return "";
      const s = String(raw).trim();
      if (!s || /^(?:javascript:|#|mailto:|tel:|data:|blob:)/i.test(s)) return "";
      try {
        return new URL(s, baseHref || void 0).href;
      } catch (err) {
        return "";
      }
    }
    function contextOf(el) {
      try {
        const p = el && el.parentElement;
        if (!p || !p.children) return "";
        const kids = p.children;
        if (kids.length > 8) return "";
        let out = "";
        for (let i = 0; i < kids.length && out.length < 100; i++) {
          const k = kids[i];
          if (!k || k === el) continue;
          const tag = String(k.tagName || "").toUpperCase();
          if (tag === "A" || tag === "BUTTON" || tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") continue;
          try {
            if (k.getAttribute && (k.getAttribute("onclick") || k.getAttribute("role") === "button")) continue;
          } catch (err) {
          }
          let txt = "";
          try {
            txt = String(k.textContent || "");
          } catch (err) {
          }
          txt = txt.replace(/\s+/g, " ").trim().toLowerCase();
          if (!txt || txt.length > 60) continue;
          out += " " + txt;
        }
        return out.trim().slice(0, 120);
      } catch (err) {
        return "";
      }
    }
    function extractHref(el) {
      let rawAttr = "";
      try {
        rawAttr = String(el.getAttribute("href") || "");
      } catch (err) {
      }
      const absHref = resolveUrl(rawAttr);
      if (absHref) return { raw: rawAttr, abs: absHref, jsPseudo: false };
      for (let i = 0; i < ATTR_URLS.length; i++) {
        let v = "";
        try {
          v = String(el.getAttribute(ATTR_URLS[i]) || "");
        } catch (err) {
        }
        const abs = resolveUrl(v);
        if (abs) return { raw: v, abs, jsPseudo: false };
      }
      try {
        const oc = String(el.getAttribute("onclick") || "");
        if (oc) {
          let m = oc.match(/https?:\/\/[^\s'"`<>]+/i);
          let candidate = m ? m[0] : "";
          if (!candidate) {
            const m2 = oc.match(/(?:location(?:\.href)?|location\.assign|location\.replace|window\.open)\s*\(?\s*['"]([^'"]+)['"]/i);
            if (m2) candidate = m2[1];
          }
          const abs = resolveUrl(candidate);
          if (abs) return { raw: candidate, abs, jsPseudo: false };
        }
      } catch (err) {
      }
      try {
        if (el.href && typeof el.href === "string" && !/^javascript:/i.test(el.href)) {
          const abs = resolveUrl(el.href);
          if (abs) return { raw: el.href, abs, jsPseudo: false };
        }
      } catch (err) {
      }
      const isPseudo = /^(?:javascript:|#)/i.test(rawAttr) || !rawAttr;
      return { raw: rawAttr, abs: "", jsPseudo: isPseudo };
    }
    function inspectDom(el) {
      const out = {
        visible: false,
        inNav: false,
        adContainer: false,
        overlayCovered: false,
        zeroOpacity: false
      };
      let rect = null;
      try {
        rect = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
      } catch (err) {
      }
      let cs = null;
      try {
        cs = win.getComputedStyle ? win.getComputedStyle(el) : null;
      } catch (err) {
      }
      const opacity = cs && cs.opacity !== "" && cs.opacity != null ? parseFloat(cs.opacity) : 1;
      const display = cs ? String(cs.display || "") : "";
      const visibility = cs ? String(cs.visibility || "") : "";
      const w = rect ? Number(rect.width) || 0 : 0;
      const h = rect ? Number(rect.height) || 0 : 0;
      if (display === "none" || visibility === "hidden" || visibility === "collapse") {
        return out;
      }
      if (w < 2 || h < 2) return out;
      if (opacity < 0.05) {
        out.zeroOpacity = true;
        return out;
      }
      out.visible = true;
      try {
        let nv = el, nd = 0;
        while (nv && nv.nodeType === 1 && nd < 8) {
          const tag = String(nv.tagName || "").toLowerCase();
          if (tag === "nav" || tag === "header" || tag === "footer") {
            out.inNav = true;
            break;
          }
          let ncls = String(nv.getAttribute && nv.getAttribute("class") || nv.className || "") + " " + String(nv.id || "");
          if (/(?:^|[-_\s])(?:nav|navbar|menu|footer|header|breadcrumb|breadcrumbs|crumb)(?:[-_\s]|$)/i.test(ncls)) {
            out.inNav = true;
            break;
          }
          nv = nv.parentElement;
          nd++;
        }
      } catch (err) {
      }
      if (out.inNav) return out;
      let p = el, depth = 0;
      while (p && p.nodeType === 1 && depth < 6) {
        let cls = "";
        try {
          cls = String(p.getAttribute && p.getAttribute("class") || p.className || "") + " " + String(p.id || "");
        } catch (err) {
        }
        cls = cls.toLowerCase();
        if (cls && AD_CONTAINER_RE.test(cls)) {
          out.adContainer = true;
          break;
        }
        p = p.parentElement;
        depth++;
      }
      try {
        const vw = Number(win.innerWidth) || 0;
        const vh = Number(win.innerHeight) || 0;
        if (doc.elementFromPoint && vw > 0 && vh > 0) {
          const cx = (Number(rect.left) || 0) + w / 2;
          const cy = (Number(rect.top) || 0) + h / 2;
          if (cx >= 0 && cy >= 0 && cx <= vw && cy <= vh) {
            const topEl = doc.elementFromPoint(cx, cy);
            if (topEl && topEl !== el && !el.contains(topEl)) {
              let clickTarget = null, q = topEl, d2 = 0;
              while (q && q.nodeType === 1 && d2 < 3) {
                const tag = String(q.tagName || "").toUpperCase();
                const role = q.getAttribute && q.getAttribute("role");
                if (tag === "A" || tag === "BUTTON" || role === "button") {
                  clickTarget = q;
                  break;
                }
                q = q.parentElement;
                d2++;
              }
              if (clickTarget && !isSfUiElement(clickTarget)) {
                const myHref = String(el.getAttribute && el.getAttribute("href") || "");
                const topHref = String(clickTarget.getAttribute && clickTarget.getAttribute("href") || "");
                if (clickTarget.tagName === "BUTTON" || myHref !== topHref && topHref !== "") {
                  out.overlayCovered = true;
                }
              }
            }
          }
        }
      } catch (err) {
      }
      return out;
    }
    function removeOneMark(m) {
      if (!m) return;
      try {
        if (m.badge && m.badge.parentNode) m.badge.parentNode.removeChild(m.badge);
      } catch (err) {
      }
      try {
        if (m.el && m.el.removeAttribute) {
          m.el.removeAttribute(CAT_ATTR);
        }
      } catch (err) {
      }
    }
    function cleanupMarks() {
      for (let i = 0; i < marked.length; i++) removeOneMark(marked[i]);
      marked = [];
      try {
        const strayBadges = doc.querySelectorAll("[" + BADGE_ATTR + '="1"]');
        for (let i = 0; i < strayBadges.length; i++) {
          const b = strayBadges[i];
          if (b && b.parentNode) b.parentNode.removeChild(b);
        }
        const strayMarks = doc.querySelectorAll("[" + CAT_ATTR + "]");
        for (let i = 0; i < strayMarks.length; i++) {
          try {
            strayMarks[i].removeAttribute(CAT_ATTR);
          } catch (err) {
          }
        }
      } catch (err) {
      }
    }
    function closeConfirm() {
      if (confirmTimer) {
        clrTO(confirmTimer);
        confirmTimer = null;
      }
      try {
        if (confirmEl && confirmEl.parentNode) confirmEl.parentNode.removeChild(confirmEl);
      } catch (err) {
      }
      confirmEl = null;
      pendingEntry = null;
    }
    function verifyConfirmStillValid() {
      if (!confirmEl) return;
      const el = pendingEntry;
      let ok = false;
      let cat = "";
      try {
        ok = !!(el && el.nodeType === 1 && el.isConnected !== false);
        if (ok) cat = String(el.getAttribute && el.getAttribute(CAT_ATTR) || "");
      } catch (err) {
        ok = false;
      }
      if (!ok || cat !== "wrapper" && cat !== "fake") closeConfirm();
    }
    function onSerpPage() {
      try {
        return isSerpPage(loc.hostname, String(loc.pathname || "/") + String(loc.search || ""));
      } catch (err) {
        return false;
      }
    }
    function onOAuthPage() {
      try {
        return isOAuthPage(loc.hostname, String(loc.pathname || "/") + String(loc.search || ""));
      } catch (err) {
        return false;
      }
    }
    function onSkipPage() {
      return onSerpPage() || onOAuthPage();
    }
    function scan(opts) {
      if (onSkipPage()) {
        try {
          cleanupMarks();
        } catch (err) {
        }
        try {
          closeConfirm();
        } catch (err) {
        }
        lastSummary = null;
        return null;
      }
      if (!doc || scanning) return lastSummary;
      if (opts && typeof opts.decorate === "boolean") decoratePref = opts.decorate;
      scanning = true;
      try {
        if (observer) observer.disconnect();
      } catch (err) {
      }
      cleanupMarks();
      const pageHost = String(loc.hostname || "").toLowerCase();
      const pageTitle = String(doc.title || "");
      const results = [];
      let candidates = [];
      try {
        const nodes = doc.querySelectorAll ? doc.querySelectorAll('a, button, input[type="button"], input[type="submit"], [role="button"]') : [];
        const limit = Math.min(nodes.length, 3e3);
        for (let i = 0; i < limit && candidates.length < MAX_CANDIDATES2; i++) {
          const el = nodes[i];
          if (!el || el.nodeType !== 1) continue;
          if (isSfUiElement(el)) continue;
          const label = textOf(el);
          const hrefInfo = extractHref(el);
          const downloadish = CANDIDATE_RE.test(label) || hrefInfo.abs && (URL_HINT_RE.test(hrefInfo.abs) || isDownloadActionUrl(hrefInfo.abs));
          if (!downloadish) continue;
          candidates.push({ el, label: label.slice(0, MAX_LABEL), hrefInfo });
        }
      } catch (err) {
        candidates = [];
      }
      if (candidates.length > 1) {
        const outer = [];
        for (let i = 0; i < candidates.length; i++) {
          const c = candidates[i];
          let dup = false;
          let anc = c.el.parentElement, g = 0;
          while (anc && g++ < 6) {
            for (let j = 0; j < candidates.length; j++) {
              if (candidates[j].el === anc) {
                dup = true;
                break;
              }
            }
            if (dup) break;
            anc = anc.parentElement;
          }
          if (!dup) outer.push(c);
        }
        candidates = outer;
      }
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        const dom = inspectDom(c.el);
        if (!dom.visible || dom.inNav) continue;
        const linkClass = c.hrefInfo.abs ? String(classify(c.hrefInfo.abs) || "other") : "other";
        const audit = auditEntry({
          pageHost,
          pageTitle,
          label: c.label,
          ctx: contextOf(c.el),
          href: c.hrefInfo.abs || "",
          linkClass,
          flags: {
            overlayCovered: dom.overlayCovered,
            adContainer: dom.adContainer,
            zeroOpacity: dom.zeroOpacity,
            jsPseudo: c.hrefInfo.jsPseudo,
            noHref: !c.hrefInfo.abs
          }
        });
        results.push({ el: c.el, label: c.label, href: c.hrefInfo.abs, audit, linkClass });
      }
      promotePseudoCleanDirect(results);
      const summary = summarize(results.map(function(r) {
        const a = r.audit || {};
        return Object.assign({}, a, { href: r.href || "" });
      }));
      lastSummary = summary;
      if (decoratePref) decorate(results, summary);
      verifyConfirmStillValid();
      scanning = false;
      mutateCount = 0;
      hasScanned = true;
      try {
        if (observer) observer.observe(doc.documentElement || doc, OBSERVE_OPTS);
      } catch (err) {
      }
      return summary;
    }
    function makeBadge(cat, labelText, titleText) {
      let b;
      try {
        b = doc.createElement("span");
      } catch (err) {
        return null;
      }
      b.className = "sf-entry-badge sf-entry-badge-" + cat;
      b.setAttribute("data-sf-ui", "1");
      b.setAttribute(BADGE_ATTR, "1");
      b.textContent = labelText;
      if (titleText) b.title = titleText;
      return b;
    }
    function decorate(results, summary) {
      const hasBad = summary.bad > 0;
      for (let i = 0; i < results.length; i++) {
        const r = results[i];
        const cat = r.audit && r.audit.category;
        if (cat !== "wrapper" && cat !== "fake" && !(cat === "direct" && hasBad)) continue;
        if (!r.el || !r.el.parentNode) continue;
        let badge = null;
        if (cat === "wrapper") {
          badge = makeBadge(
            "wrapper",
            t("第三方下载器", "Third-party downloader"),
            t(
              "该按钮经第三方下载器或安全软件分发，可能捆绑安装其他软件；点击前会再次确认。",
              "This button goes through a third-party downloader or security suite and may bundle other software. You will be asked before proceeding."
            )
          );
        } else if (cat === "fake") {
          badge = makeBadge(
            "fake",
            t("疑似虚假下载", "Suspicious button"),
            t(
              "该按钮疑似广告或虚假下载入口，点击可能被引向第三方下载器或无关内容。",
              "This button looks like an ad or fake download entry. Clicking may lead to a third-party downloader or unrelated content."
            )
          );
        } else if (cat === "direct") {
          badge = makeBadge(
            "direct",
            t("直链下载", "Direct link"),
            t("该入口指向直接下载地址，不经过第三方下载器。", "This entry points directly to the download.")
          );
        }
        try {
          r.el.setAttribute(CAT_ATTR, cat);
          if (badge) r.el.parentNode.insertBefore(badge, r.el.nextSibling);
          marked.push({ el: r.el, badge, cat });
          if (marked.length >= MAX_CANDIDATES2 * 2) break;
        } catch (err) {
        }
      }
    }
    function findMarkedEntry(target) {
      let p = target, guard = 0;
      while (p && p.nodeType === 1 && guard++ < 10) {
        try {
          if (p.getAttribute && p.getAttribute(CAT_ATTR)) return p;
        } catch (err) {
        }
        p = p.parentElement;
      }
      return null;
    }
    function findResult(el) {
      try {
        if (!el) return null;
        for (let i = 0; i < marked.length; i++) if (marked[i].el === el) return marked[i];
      } catch (err) {
      }
      return null;
    }
    function hostOf3(el) {
      const info = extractHref(el);
      if (!info.abs) return "";
      try {
        return new URL(info.abs).hostname.toLowerCase();
      } catch (err) {
        return "";
      }
    }
    function showConfirm(entry, cat) {
      closeConfirm();
      const host = doc.documentElement || doc.body;
      if (!host || !doc.createElement) return;
      const box = doc.createElement("div");
      box.className = "sf-entry-confirm sf-entry-confirm-" + cat;
      box.setAttribute("data-sf-ui", "1");
      box.setAttribute("role", "dialog");
      const title = doc.createElement("div");
      title.className = "sf-ec-title";
      const desc = doc.createElement("div");
      desc.className = "sf-ec-desc";
      const hostLine = doc.createElement("div");
      hostLine.className = "sf-ec-host";
      const note = doc.createElement("div");
      note.className = "sf-ec-note";
      note.textContent = t(
        "30 秒内未选择将自动取消本次下载；需要时请重新点击下载。",
        "Without a choice within 30 seconds this download is cancelled automatically; click download again if you still need it."
      );
      const row = doc.createElement("div");
      row.className = "sf-ec-row";
      const cancel = doc.createElement("button");
      cancel.type = "button";
      cancel.className = "sf-ec-cancel";
      cancel.textContent = t("取消", "Cancel");
      const go = doc.createElement("button");
      go.type = "button";
      go.className = "sf-ec-go";
      go.textContent = t("仍要继续", "Continue anyway");
      if (cat === "fake") {
        title.textContent = t("疑似虚假/广告下载按钮", "Likely fake or ad download button");
        desc.textContent = t(
          "该按钮可能是广告或虚假下载入口，点击后可能被引向第三方下载器、无关页面或其他软件。",
          "This button may be an ad or fake download entry. It could lead to a third-party downloader, unrelated page, or other software."
        );
      } else {
        title.textContent = t("此按钮经第三方下载器分发", "This button uses a third-party downloader");
        desc.textContent = t(
          "该入口通过第三方下载器或安全软件下载，可能在未经你确认的情况下安装其他软件。建议改用本地直链下载。",
          "This entry downloads through a third-party downloader or security suite and may install other software without your consent. Prefer a local direct download link."
        );
      }
      const h = hostOf3(entry);
      hostLine.textContent = h ? t("目标主机：", "Target host: ") + h : "";
      if (!h) hostLine.style.display = "none";
      cancel.addEventListener("click", function(ev) {
        try {
          ev.preventDefault();
          ev.stopPropagation();
        } catch (err) {
        }
        closeConfirm();
      });
      go.addEventListener("click", function(ev) {
        try {
          ev.preventDefault();
          ev.stopPropagation();
        } catch (err) {
        }
        const targetEl = pendingEntry;
        closeConfirm();
        if (!targetEl) return;
        allowReplay = targetEl;
        try {
          targetEl.click();
        } catch (err) {
          allowReplay = null;
        }
        setTO(function() {
          if (allowReplay === targetEl) allowReplay = null;
        }, 600);
      });
      row.appendChild(cancel);
      row.appendChild(go);
      box.appendChild(title);
      box.appendChild(desc);
      box.appendChild(hostLine);
      box.appendChild(note);
      box.appendChild(row);
      try {
        host.appendChild(box);
      } catch (err) {
        return;
      }
      confirmEl = box;
      pendingEntry = entry;
      confirmTimer = setTO(function() {
        closeConfirm();
        try {
          onConfirmTimeout();
        } catch (err) {
        }
      }, CONFIRM_TIMEOUT_MS);
    }
    function onClickCapture(ev) {
      if (!decoratePref) return;
      const target = ev.target;
      if (!target || target.nodeType !== 1) return;
      if (isSfUiElement(target)) return;
      if (allowReplay) {
        let p = target, guard = 0;
        while (p && p.nodeType === 1 && guard++ < 10) {
          if (p === allowReplay) {
            allowReplay = null;
            return;
          }
          p = p.parentElement;
        }
      }
      const entry = findMarkedEntry(target);
      if (!entry) return;
      let cat = "";
      try {
        cat = String(entry.getAttribute(CAT_ATTR) || "");
      } catch (err) {
      }
      if (cat !== "wrapper" && cat !== "fake") return;
      try {
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
      } catch (err) {
      }
      showConfirm(entry, cat);
      return false;
    }
    const OBSERVE_OPTS = { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden"] };
    const ATTR_RESCAN_MAX = 20;
    function scheduleRescan(isAttr) {
      if (onSerpPage()) return;
      if (scanning || !hasScanned || mutateTimer) return;
      if (isAttr) {
        if (attrMutateCount >= ATTR_RESCAN_MAX) return;
      } else if (mutateCount >= 12) return;
      mutateTimer = setTO(function() {
        mutateTimer = null;
        if (scanning || !hasScanned) return;
        if (isAttr) attrMutateCount++;
        else mutateCount++;
        try {
          scan({ decorate: decoratePref });
        } catch (err) {
        }
      }, 900);
    }
    function install() {
      if (installed) return;
      installed = true;
      if (onSkipPage()) return;
      try {
        doc.addEventListener("click", onClickCapture, true);
      } catch (err) {
      }
      try {
        if (MO) {
          observer = new MO(function(muts) {
            if (scanning) return;
            let hasAttr = false, hasOther = false;
            if (muts && muts.length) {
              for (let i = 0; i < muts.length; i++) {
                if (muts[i] && muts[i].type === "attributes") hasAttr = true;
                else hasOther = true;
                if (hasAttr && hasOther) break;
              }
            } else {
              hasOther = true;
            }
            scheduleRescan(hasAttr && !hasOther);
          });
          observer.observe(doc.documentElement || doc, OBSERVE_OPTS);
        }
      } catch (err) {
      }
    }
    function rescan() {
      return scan({ decorate: decoratePref });
    }
    function getSummary() {
      return lastSummary || { total: 0, direct: 0, clean: 0, wrapper: 0, fake: 0, unknown: 0, bad: 0, allBad: false };
    }
    return {
      install,
      scan,
      rescan,
      getSummary
    };
  }

  // src/data/serp-labels-config.js
  var SERP_BADGE_ENGINES = [
    {
      id: "bing",
      hosts: ["bing.com"],
      prefixes: [],
      results: "#b_results > li.b_algo",
      heading: "h2",
      cite: "cite",
      ads: ".b_ad, .b_adLastChild, .b_adTop, .b_adBottom"
    },
    {
      id: "google",
      hosts: ["google.com"],
      prefixes: ["google."],
      results: "#search div.g, #rso div.g, #search div.MjjYud",
      heading: "h3",
      cite: "cite",
      ads: "[data-text-ad], .uEierd, #tads, .commercial-unit-desktop-top"
    },
    {
      id: "baidu",
      hosts: ["baidu.com"],
      prefixes: [],
      results: "#content_left .result, #content_left .c-container",
      heading: "h3",
      cite: ".c-showurl, .citeurl, cite",
      ads: ".ec_tuiguang, .ec_tuiguang_pp, .ec-tuiguang, [data-tuiguang], .ad"
    },
    {
      id: "sogou",
      hosts: ["sogou.com"],
      prefixes: [],
      results: ".results .vrwrap, .results .rb",
      heading: "h3",
      cite: ".citeurl, .citeurl_new, cite",
      ads: ".ec_tuiguang, [data-tuiguang], .ad"
    },
    {
      id: "so",
      hosts: ["so.com"],
      prefixes: [],
      results: "#main .res-list, #main .result",
      heading: "h3",
      cite: "cite, .citeurl",
      ads: ".ec_tuiguang, [data-tuiguang], .ad"
    },
    {
      id: "ddg",
      hosts: ["duckduckgo.com"],
      prefixes: [],
      rootOk: true,
      results: 'article[data-testid="result"]',
      heading: "h2",
      cite: '.result__url, [data-result="url"]',
      ads: '[data-testid="ad"], .result--ad'
    },
    {
      id: "yandex",
      hosts: ["yandex.com", "yandex.ru", "yandex.com.tr", "ya.ru"],
      prefixes: [],
      results: ".serp-item",
      heading: "h2",
      cite: "cite",
      ads: '[data-bem*="ad"], .serp-item_card_adv'
    },
    {
      id: "yahoo",
      hosts: ["search.yahoo.com"],
      prefixes: [],
      rootOk: true,
      results: "div.algo, li div.dd.algo",
      heading: "h3, h2",
      cite: "cite, .d-ib",
      ads: '.ads-ad, [data-beacon*="ad"]'
    },
    {
      id: "ecosia",
      hosts: ["ecosia.org"],
      prefixes: [],
      results: "#main .result, article.result",
      heading: "h2, h3",
      cite: "cite, .result__url",
      ads: '[data-test-id="ad"], .result--ad'
    },
    {
      id: "startpage",
      hosts: ["startpage.com"],
      prefixes: [],
      results: ".w-gl__result",
      heading: "h2, h3",
      cite: "cite, .w-gl__result-url",
      ads: '.w-gl__result--ad, [data-testid="ad"]'
    },
    {
      id: "brave",
      hosts: ["search.brave.com"],
      prefixes: [],
      results: '#results .snippet[data-type="web"], #results .snippet',
      heading: "h2, h3",
      cite: "cite",
      ads: '[data-type="ad"], .snippet--ad'
    }
  ];
  var SERP_BADGE_PATH_RE_SRC = "^/(?:search|web|s|html|sp/search|results?)(?:[/?]|$)";
  var SERP_REPORT_ENDPOINT_CODES = [104, 116, 116, 112, 115, 58, 47, 47, 97, 112, 105, 46, 115, 105, 108, 118, 101, 114, 102, 111, 120, 98, 108, 111, 99, 107, 101, 114, 46, 100, 112, 100, 110, 115, 46, 111, 114, 103];
  var SERP_REPORT_SECRET_CODES = [100, 101, 102, 51, 50, 98, 54, 101, 50, 101, 50, 52, 54, 51, 54, 98, 99, 101, 50, 49, 101, 101, 102, 97, 101, 52, 101, 97, 53, 48, 53, 99, 53, 54, 49, 54, 48, 50, 53, 51, 48, 102, 52, 102, 50, 101, 101, 48, 97, 98, 57, 56, 51, 51, 49, 98, 49, 55, 50, 98, 49, 55, 49, 97];

  // src/app/content/serp-labels/feedback.js
  var FEEDBACK_MAX = 3e3;
  var TS_TIMEOUT_MS = 12e4;
  var POST_TIMEOUT_MS = 15e3;
  function decodeCodes(arr) {
    if (!Array.isArray(arr) || !arr.length) return "";
    return arr.map(function(c) {
      return String.fromCharCode(c);
    }).join("");
  }
  function bytesToHex(buf) {
    const bytes = new Uint8Array(buf);
    let out = "";
    for (let i = 0; i < bytes.length; i++) out += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
    return out;
  }
  function createSerpFeedback(env) {
    const e = env || {};
    const endpoint = decodeCodes(SERP_REPORT_ENDPOINT_CODES);
    const secret = decodeCodes(SERP_REPORT_SECRET_CODES);
    const t = typeof e.t === "function" ? e.t : function(zh) {
      return zh;
    };
    const fetchFn = e.fetchFn || (typeof fetch === "function" ? fetch.bind(globalThis) : null);
    const cryptoObj = e.crypto || (typeof crypto !== "undefined" ? crypto : null);
    const TextEncoderCtor = e.TextEncoder || (typeof TextEncoder !== "undefined" ? TextEncoder : null);
    const AbortCtor = e.AbortController || (typeof AbortController !== "undefined" ? AbortController : null);
    const winObj = e.win || (typeof window !== "undefined" ? window : null);
    const docObj = e.doc || (typeof document !== "undefined" ? document : null);
    const runtime2 = e.runtime || null;
    const setTimeoutFn = e.setTimeout || setTimeout;
    const clearTimeoutFn = e.clearTimeout || clearTimeout;
    const now = typeof e.now === "function" ? e.now : function() {
      return Date.now();
    };
    function signError(msg) {
      const er = new Error(msg);
      er.sfbStage = "sign";
      return er;
    }
    function hmacHex(msg) {
      if (!cryptoObj || !cryptoObj.subtle || !TextEncoderCtor) {
        return Promise.reject(signError("crypto.subtle unavailable"));
      }
      const enc = new TextEncoderCtor();
      return cryptoObj.subtle.importKey(
        "raw",
        enc.encode(secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
      ).then(function(key) {
        return cryptoObj.subtle.sign("HMAC", key, enc.encode(msg));
      }).then(bytesToHex);
    }
    function signHeaders(bodyText) {
      if (!secret) return Promise.reject(signError("feedback signing key missing"));
      let path = "/";
      try {
        path = new URL(endpoint).pathname || "/";
      } catch (err) {
      }
      const ts = String(now());
      return hmacHex(path + "\n" + ts + "\n" + bodyText).then(function(sig) {
        return { "X-SF-Ts": ts, "X-SF-Sig": sig };
      });
    }
    function postFeedback(payload) {
      const bodyText = JSON.stringify(payload);
      return signHeaders(bodyText).then(function(signHeaders2) {
        if (!fetchFn) {
          const er = new Error("fetch unavailable");
          er.sfbStage = "network";
          throw er;
        }
        let ctrl = null;
        let timer = null;
        try {
          if (AbortCtor) ctrl = new AbortCtor();
          timer = setTimeoutFn(function() {
            try {
              if (ctrl) ctrl.abort();
            } catch (err) {
            }
          }, POST_TIMEOUT_MS);
        } catch (err) {
          ctrl = null;
        }
        const headers = { "Content-Type": "application/json" };
        Object.keys(signHeaders2).forEach(function(k) {
          headers[k] = signHeaders2[k];
        });
        const opts = { method: "POST", headers, body: bodyText };
        if (ctrl) opts.signal = ctrl.signal;
        return fetchFn(endpoint, opts).then(function(res) {
          if (res && res.ok) {
            if (timer) clearTimeoutFn(timer);
            return res;
          }
          const status = res ? res.status : 0;
          return res.text().then(function(text) {
            if (timer) clearTimeoutFn(timer);
            let code = "";
            let detail = "";
            try {
              const j = JSON.parse(text);
              code = j && j.error || "";
              const extra = j && j.detail || "";
              detail = extra ? code ? code + ": " + extra : extra : code;
            } catch (err2) {
              detail = String(text || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 180);
            }
            const er = new Error("HTTP " + status);
            er.sfbStage = "http";
            er.sfbStatus = status;
            er.sfbCode = String(code || "");
            er.sfbDetail = String(detail || "").trim();
            throw er;
          }, function() {
            if (timer) clearTimeoutFn(timer);
            const er = new Error("HTTP " + status);
            er.sfbStage = "http";
            er.sfbStatus = status;
            er.sfbCode = "";
            er.sfbDetail = "";
            throw er;
          });
        }, function(err) {
          if (timer) clearTimeoutFn(timer);
          err.sfbStage = err.sfbStage || "network";
          throw err;
        });
      });
    }
    function challengeUrl() {
      try {
        const u = new URL("/challenge", endpoint);
        u.searchParams.set("theme", "light");
        u.searchParams.set("v", "20261128");
        return u.toString();
      } catch (err) {
        return "";
      }
    }
    function tsError(reason, detail) {
      const er = new Error(detail || "challenge failed");
      er.sfbStage = "turnstile";
      er.sfbReason = String(reason || "");
      return er;
    }
    function waitTurnstile(mount) {
      return new Promise(function(resolve, reject) {
        const src = challengeUrl();
        if (!mount || !docObj || !winObj || !src) {
          reject(tsError("mount", "no mount"));
          return;
        }
        const origin = new URL(src).origin;
        let iframe = null;
        try {
          iframe = docObj.createElement("iframe");
          iframe.setAttribute("title", t("人机验证", "Human verification"));
          iframe.setAttribute("referrerpolicy", "no-referrer");
        } catch (err) {
          reject(tsError("mount", "no iframe"));
          return;
        }
        let settled = false;
        let timer = null;
        function cleanup() {
          if (timer) {
            clearTimeoutFn(timer);
            timer = null;
          }
          try {
            winObj.removeEventListener("message", onMsg);
          } catch (err) {
          }
          try {
            if (iframe && iframe.parentNode) iframe.parentNode.removeChild(iframe);
          } catch (err) {
          }
          try {
            mount.innerHTML = "";
          } catch (err) {
          }
          try {
            mount.hidden = true;
          } catch (err) {
          }
          try {
            if (mount.style) mount.style.setProperty("display", "none", "important");
          } catch (err) {
          }
        }
        function finish(err, token) {
          if (settled) return;
          settled = true;
          cleanup();
          if (err) reject(err);
          else resolve(token || "");
        }
        function onMsg(ev) {
          if (!ev || ev.origin !== origin) return;
          if (ev.source !== iframe.contentWindow) return;
          const d = ev.data;
          if (!d || typeof d !== "object" || d.source !== "sfb-challenge") return;
          if (d.type === "token" && typeof d.token === "string" && d.token) {
            finish(null, d.token);
            return;
          }
          if (d.type === "off") {
            finish(null, "");
            return;
          }
          if (d.type === "error") {
            finish(tsError(String(d.reason || ""), "challenge error"));
            return;
          }
        }
        try {
          winObj.addEventListener("message", onMsg);
        } catch (err) {
        }
        try {
          iframe.src = src;
        } catch (err) {
          finish(tsError("load", "assign failed"));
          return;
        }
        try {
          mount.hidden = false;
        } catch (err) {
        }
        try {
          if (mount.style) mount.style.setProperty("display", "block", "important");
        } catch (err) {
        }
        try {
          mount.appendChild(iframe);
        } catch (err) {
          finish(tsError("mount", "append failed"));
          return;
        }
        iframe.addEventListener("error", function() {
          finish(tsError("load", "iframe error"));
        });
        timer = setTimeoutFn(function() {
          finish(tsError("timeout", "challenge timeout"));
        }, TS_TIMEOUT_MS);
      });
    }
    function buildTag() {
      let version = "";
      let channelId = "unknown";
      let basis = "unknown";
      try {
        const mf = runtime2 && runtime2.getManifest ? runtime2.getManifest() : null;
        version = mf && mf.version || "";
        const bg = mf && mf.background || {};
        if (bg.service_worker) {
          channelId = "chromium";
          basis = "background.service_worker";
        } else if (Array.isArray(bg.scripts) && bg.scripts.length) {
          channelId = "firefox";
          basis = "background.scripts";
        }
      } catch (err) {
      }
      const line = channelId === "firefox" ? "Firefox 线" : "Chromium 专用线";
      return {
        client: channelId === "unknown" ? "chromium" : channelId,
        text: [
          "—— 构建标识（扩展自动附加，不可关闭）——",
          "渠道：" + line,
          "扩展版本：" + (version || "未知"),
          "判据：" + basis
        ].join("\n")
      };
    }
    function stampBuild(message) {
      const body = String(message == null ? "" : message);
      const tag = buildTag().text;
      const room = FEEDBACK_MAX - tag.length - 3;
      if (room <= 0) return body.slice(0, FEEDBACK_MAX);
      return (body.length > room ? body.slice(0, room) + "…" : body) + "\n\n" + tag;
    }
    function send(message, ui) {
      const opts = ui || {};
      const tag = buildTag();
      function post(token, fallback) {
        const payload = {
          message: stampBuild(message),
          contact: "",
          client: tag.client,
          clientVersion: (function() {
            try {
              return String(runtime2 && runtime2.getManifest && runtime2.getManifest().version || "");
            } catch (err) {
              return "";
            }
          })()
        };
        if (token) payload.turnstileToken = token;
        if (fallback) payload.turnstileFallback = true;
        return postFeedback(payload);
      }
      return post("", false).catch(function(err) {
        if (!err || err.sfbCode !== "TURNSTILE_REQUIRED") throw err;
        if (typeof opts.onChallenge === "function") {
          try {
            opts.onChallenge();
          } catch (e2) {
          }
        }
        return waitTurnstile(opts.mount).then(function(token) {
          return post(token, false);
        }, function(tsErr) {
          if (typeof opts.onFallback === "function") {
            try {
              opts.onFallback(tsErr);
            } catch (e2) {
            }
          }
          return post("", true);
        });
      });
    }
    return { send, endpointConfigured: !!(endpoint && secret) };
  }

  // src/domain/serp-labels/index.js
  var PATH_RE = new RegExp(SERP_BADGE_PATH_RE_SRC, "i");
  function normalizeHost(raw) {
    let h = String(raw || "").trim().toLowerCase();
    if (!h) return "";
    h = h.replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
    const at = h.lastIndexOf("@");
    if (at !== -1) h = h.slice(at + 1);
    h = h.split("/")[0].split("?")[0].split("#")[0];
    if (h.startsWith("[")) return "";
    h = h.replace(/:\d+$/, "").replace(/\.$/, "").replace(/^www\./, "");
    if (!/^[a-z0-9.-]+$/.test(h) || h.indexOf(".") === -1) return "";
    if (h.indexOf("..") !== -1) return "";
    return h;
  }
  function hostUnder2(host, base) {
    return host === base || host.endsWith("." + base);
  }
  function engineForHost(hostRaw) {
    const h = normalizeHost(hostRaw);
    if (!h) return null;
    for (let i = 0; i < SERP_BADGE_ENGINES.length; i++) {
      const e = SERP_BADGE_ENGINES[i];
      const hosts = e.hosts || [];
      for (let j = 0; j < hosts.length; j++) if (hostUnder2(h, hosts[j])) return e;
      const prefixes = e.prefixes || [];
      for (let j = 0; j < prefixes.length; j++) if (h.indexOf(prefixes[j]) === 0) return e;
    }
    return null;
  }
  function pathOf2(raw) {
    let s = String(raw || "");
    if (!s) return "/";
    if (/^https?:\/\//i.test(s)) {
      try {
        const u = new URL(s);
        return u.pathname || "/";
      } catch (e) {
        return "/";
      }
    }
    const q = s.indexOf("?");
    const h = s.indexOf("#");
    let end = s.length;
    if (q !== -1 && q < end) end = q;
    if (h !== -1 && h < end) end = h;
    s = s.slice(0, end);
    if (!s) return "/";
    if (s.charAt(0) !== "/") s = "/" + s;
    return s;
  }
  function isSerpResultPage(hostRaw, pathOrHref) {
    const h = normalizeHost(hostRaw);
    const rule = engineForHost(h);
    if (!h || !rule) return false;
    const path = pathOf2(pathOrHref);
    if (PATH_RE.test(path)) return true;
    return !!(rule.rootOk && path === "/");
  }
  var B64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function base64UrlToUtf8(input) {
    let s = String(input || "").replace(/-/g, "+").replace(/_/g, "/");
    let out = "";
    let buffer = 0;
    let bits = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s.charAt(i);
      if (ch === "=") break;
      const v = B64_ALPHABET.indexOf(ch);
      if (v < 0) continue;
      buffer = (buffer << 6 | v) & 16777215;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        const b = buffer >> bits & 255;
        out += "%" + (b < 16 ? "0" : "") + b.toString(16);
        buffer &= (1 << bits) - 1;
      }
    }
    try {
      return decodeURIComponent(out);
    } catch (e) {
      return "";
    }
  }
  function decodeLoose(v) {
    const s = String(v || "");
    try {
      return decodeURIComponent(s);
    } catch (e) {
      return s;
    }
  }
  function toTarget(rawUrl) {
    if (!rawUrl) return null;
    let url;
    try {
      url = new URL(rawUrl);
    } catch (e) {
      return null;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const host = normalizeHost(url.hostname);
    if (!host) return null;
    const rawHost = String(url.hostname || "").trim().toLowerCase().replace(/\.$/, "");
    return { url: url.href, host, rawHost: rawHost || host, path: url.pathname || "/" };
  }
  function decodeRedirectHref(href) {
    const s = String(href || "").trim();
    if (!/^https?:\/\//i.test(s)) return "";
    let u;
    try {
      u = new URL(s);
    } catch (e) {
      return "";
    }
    const paramNames = ["u", "q", "url", "uddg", "ru", "target", "dest", "to", "redirect", "redir", "redirect_url", "redirect_uri"];
    for (let i = 0; i < paramNames.length; i++) {
      const name = paramNames[i];
      let v = "";
      try {
        v = u.searchParams.get(name) || "";
      } catch (e) {
        v = "";
      }
      if (!v) continue;
      const candidates = [];
      if (name === "u") {
        if (/^a1/i.test(v)) candidates.push(base64UrlToUtf8(v.slice(2)));
        candidates.push(decodeLoose(v));
        candidates.push(base64UrlToUtf8(v));
      } else {
        candidates.push(decodeLoose(v));
      }
      for (let j = 0; j < candidates.length; j++) {
        const c = String(candidates[j] || "").trim();
        if (/^https?:\/\//i.test(c)) return c;
        if (/^(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#]|$)/i.test(c)) return "https://" + c;
      }
    }
    const m = s.match(/[?&/]RU=([^/&]+)/i);
    if (m) {
      const c = decodeLoose(m[1]);
      if (/^https?:\/\//i.test(c)) return c;
    }
    return "";
  }
  function parseDisplayTarget(displayText, pageHost) {
    const t = String(displayText || "").replace(/\u203a/g, " ").replace(/\u00bb/g, " ").trim();
    if (!t) return null;
    const m = t.match(/(https?:\/\/[^\s]+)|((?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:\/[^\s]*)?)/i);
    if (!m) return null;
    let raw = (m[1] || m[2] || "").replace(/[),.;]+$/, "");
    if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
    const target = toTarget(raw);
    if (!target) return null;
    if (pageHost && target.host === pageHost) return null;
    if (engineForHost(target.host)) return null;
    return target;
  }
  function resolveResultTarget(input) {
    const s = input || {};
    const pageHost = normalizeHost(s.pageHost);
    const href = String(s.href || "").trim();
    if (/^https?:\/\//i.test(href)) {
      let u = null;
      try {
        u = new URL(href);
      } catch (e) {
        u = null;
      }
      if (u) {
        const hrefHost = normalizeHost(u.hostname);
        const isEngineLink = !!engineForHost(hrefHost);
        const decoded = decodeRedirectHref(href);
        if (decoded) {
          const t = toTarget(decoded);
          if (t && t.host !== pageHost && !(isEngineLink && t.host === hrefHost)) return t;
        }
        if (hrefHost && hrefHost !== pageHost && !isEngineLink) {
          if (u.protocol === "http:" || u.protocol === "https:") {
            const rawHost = String(u.hostname || "").trim().toLowerCase().replace(/\.$/, "");
            return { url: u.href, host: hrefHost, rawHost: rawHost || hrefHost, path: u.pathname || "/" };
          }
        }
      }
    }
    const fromDisplay = parseDisplayTarget(s.displayText, pageHost);
    if (fromDisplay) return fromDisplay;
    return null;
  }
  function normalizeLandingPath(rawPath) {
    let p = String(rawPath || "/");
    const q = p.indexOf("?");
    const h = p.indexOf("#");
    let end = p.length;
    if (q !== -1 && q < end) end = q;
    if (h !== -1 && h < end) end = h;
    p = p.slice(0, end);
    if (!p || p.charAt(0) !== "/") p = "/" + p;
    if (p.length > 120) p = p.slice(0, 117) + "...";
    return p;
  }
  function classifyBadge(input) {
    const f = input || {};
    const kind = String(f.tierKind || "");
    if (kind === "bad") return { level: "red", code: "blacklist", key: String(f.tierKey || "") };
    if (kind === "white" || kind === "exc") {
      return { level: "green", code: kind === "exc" ? "exception" : "white", key: String(f.tierKey || "") };
    }
    if (f.spoof && f.spoof.brand) {
      return {
        level: "yellow",
        code: "spoof",
        brand: String(f.spoof.brand),
        matchType: String(f.spoof.matchType || "")
      };
    }
    if (f.claim && f.claim.brand) {
      return {
        level: "yellow",
        code: "claim",
        brand: String(f.claim.brand),
        domain: String(f.claim.officialDomain || "")
      };
    }
    return null;
  }
  function shouldFoldVerdict(verdict, settings) {
    if (settings && settings.serpFoldRisky === false) return false;
    return !!(verdict && verdict.level === "red" && verdict.code === "blacklist");
  }

  // src/app/content/serp-labels/index.js
  var L4_TIMEOUT_MS = 11e3;
  var MAX_CONTAINERS = 240;
  var LEVEL_META = {
    red: { cls: "sf-serp-badge-risk", zh: "存在风险信号", en: "Risk signals present" },
    yellow: { cls: "sf-serp-badge-susp", zh: "存在可疑信号", en: "Suspicious signals present" },
    green: { cls: "sf-serp-badge-ok", zh: "暂未发现异常信号", en: "No abnormal signals found yet" }
  };
  function createSerpLabels(env) {
    const e = env || {};
    const doc = e.doc;
    const win = e.win || null;
    const loc = e.loc || {};
    const MO = e.MutationObserver;
    const t = typeof e.t === "function" ? e.t : function(zh) {
      return zh;
    };
    const setTimeoutFn = typeof e.setTimeout === "function" ? e.setTimeout : setTimeout;
    const clearTimeoutFn = typeof e.clearTimeout === "function" ? e.clearTimeout : clearTimeout;
    const now = typeof e.now === "function" ? e.now : function() {
      return Date.now();
    };
    const isSfUiElement = typeof e.isSfUiElement === "function" ? e.isSfUiElement : function() {
      return false;
    };
    const runtime2 = e.runtime || null;
    let installed = false;
    let observer = null;
    let scanTimer = null;
    let scanning = false;
    let settings = null;
    let processed = /* @__PURE__ */ new WeakSet();
    let clickHooked = false;
    let panelSeq = 0;
    let foldSeq = 0;
    const foldIdPrefix = "sfp" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36) + "_";
    let panel = null;
    let pvEl = null;
    let msgEl = null;
    let goBtn = null;
    let cancelBtn = null;
    let closeBtn = null;
    let hostEl = null;
    let challengeEl = null;
    let titleEl = null;
    let cur = null;
    const feedback = createSerpFeedback({
      fetchFn: e.fetchFn,
      crypto: e.crypto,
      TextEncoder: e.TextEncoder,
      AbortController: e.AbortController,
      win: e.win,
      doc,
      runtime: e.runtime,
      // 端口必须包一层（宿主方法依赖调用对象；裸传会 Illegal invocation）
      setTimeout: function(fn, ms) {
        return setTimeoutFn(fn, ms);
      },
      clearTimeout: function(id) {
        return clearTimeoutFn(id);
      },
      now,
      t
    });
    function pagePathQuery() {
      return String(loc.pathname || "/") + (loc.search ? String(loc.search) : "");
    }
    function isSerpNow() {
      try {
        return isSerpResultPage(loc.hostname, pagePathQuery());
      } catch (err) {
        return false;
      }
    }
    function foldEnabled() {
      return !(settings && settings.serpFoldRisky === false);
    }
    function sourceKeyLabel(key) {
      const k = String(key || "");
      if (k === "builtinBlack") return t("内置黑名单", "built-in blacklist");
      if (k === "cloudBlack" || k === "cloudBlackPath") return t("云端黑名单", "cloud blacklist");
      if (k === "customBlack") return t("自定义黑名单", "custom blacklist");
      return t("黑名单", "blacklist");
    }
    function foldBarText(info, folded) {
      const f = info || {};
      const host = String(f.host || "");
      const label = sourceKeyLabel(f.verdict && f.verdict.key);
      if (folded) {
        return t(
          "已折叠 1 条已知风险结果 · " + host + "（" + label + "）",
          "Folded 1 known-risk result · " + host + " (" + label + ")"
        );
      }
      return t(
        "已展开 1 条已知风险结果 · " + host + "（" + label + "）",
        "Expanded 1 known-risk result · " + host + " (" + label + ")"
      );
    }
    function setAttrIfChanged(el, name, val) {
      try {
        if (el && el.getAttribute && el.getAttribute(name) !== val) el.setAttribute(name, val);
      } catch (err) {
      }
    }
    function setTextIfChanged(el, text) {
      try {
        if (el && el.textContent !== text) el.textContent = text;
      } catch (err) {
      }
    }
    function setClassIfChanged(el, cls, on) {
      try {
        if (!el || !el.classList) return;
        const has = el.classList.contains(cls);
        if (on && !has) el.classList.add(cls);
        else if (!on && has) el.classList.remove(cls);
      } catch (err) {
      }
    }
    function makeFoldLogo(cls) {
      const img = doc.createElement("img");
      img.className = cls;
      img.setAttribute("alt", "SilverFoxBlocker");
      try {
        img.setAttribute("title", t("由 SilverFoxBlocker 折叠，不是浏览器折叠", "Folded by SilverFoxBlocker, not by the browser"));
      } catch (err) {
      }
      try {
        if (runtime2 && typeof runtime2.getURL === "function") {
          const url = runtime2.getURL("icons/icon48.png");
          if (url) img.src = url;
        }
      } catch (err) {
      }
      return img;
    }
    function barInfoFromBar(bar) {
      if (!bar || !bar.getAttribute) return null;
      const host = String(bar.getAttribute("data-sf-serp-host") || "");
      if (!host) return null;
      return { host, verdict: { key: String(bar.getAttribute("data-sf-serp-key") || "") } };
    }
    function barTarget(bar) {
      if (!bar || !doc) return null;
      const id = (function() {
        try {
          return bar.getAttribute("data-sf-serp-fold-for") || "";
        } catch (err) {
          return "";
        }
      })();
      try {
        const next = bar.nextElementSibling;
        if (next && next.nodeType === 1 && (!id || next.getAttribute("data-sf-serp-fold-id") === id)) return next;
      } catch (err) {
      }
      if (!id) return null;
      try {
        const el = doc.querySelector('[data-sf-serp-fold-id="' + id + '"]');
        if (el) return el;
      } catch (err) {
      }
      return null;
    }
    function setBarState(bar, folded) {
      if (!bar) return;
      const container = barTarget(bar);
      if (!container) return;
      const info = barInfoFromBar(bar);
      setAttrIfChanged(container, "data-sf-serp-folded", folded ? "1" : "0");
      setClassIfChanged(container, "sf-serp-result-folded", !!folded);
      setAttrIfChanged(bar, "data-sf-serp-fold-state", folded ? "folded" : "expanded");
      try {
        const txt = bar.querySelector(".sf-serp-fold-text");
        if (txt) setTextIfChanged(txt, foldBarText(info, folded));
        const btn = bar.querySelector("[data-sf-serp-fold-toggle]");
        if (btn) {
          setTextIfChanged(btn, folded ? t("展开", "Show") : t("折叠", "Fold"));
          setAttrIfChanged(btn, "aria-expanded", folded ? "false" : "true");
          setAttrIfChanged(btn, "title", folded ? t("展开这条结果", "Show this result") : t("重新折叠这条结果", "Fold this result again"));
        }
      } catch (err) {
      }
    }
    function makeFoldBar(container, info, initialFolded) {
      if (!container || !container.parentNode) return null;
      const parent = container.parentNode;
      const tag = parent.tagName === "UL" || parent.tagName === "OL" ? "section" : "div";
      const bar = doc.createElement(tag);
      bar.className = "sf-serp-fold";
      bar.setAttribute("data-sf-ui", "1");
      bar.setAttribute("data-sf-serp-foldbar", "1");
      bar.setAttribute("data-sf-serp-fold-state", "folded");
      const id = foldIdPrefix + ++foldSeq;
      bar.setAttribute("data-sf-serp-fold-for", id);
      bar.setAttribute("data-sf-serp-host", String(info && info.host || ""));
      bar.setAttribute("data-sf-serp-key", String(info && info.verdict && info.verdict.key || ""));
      setAttrIfChanged(container, "data-sf-serp-fold-id", id);
      bar.appendChild(makeFoldLogo("sf-serp-fold-logo"));
      const brand = doc.createElement("span");
      brand.className = "sf-serp-fold-brand";
      brand.textContent = "SilverFoxBlocker";
      bar.appendChild(brand);
      const txt = doc.createElement("span");
      txt.className = "sf-serp-fold-text";
      txt.textContent = foldBarText(info, true);
      bar.appendChild(txt);
      const btn = doc.createElement("button");
      btn.type = "button";
      btn.className = "sf-serp-fold-btn";
      btn.setAttribute("data-sf-serp-fold-toggle", "1");
      btn.textContent = t("展开", "Show");
      btn.setAttribute("aria-expanded", "false");
      btn.setAttribute("title", t("展开这条结果", "Show this result"));
      bar.appendChild(btn);
      try {
        parent.insertBefore(bar, container);
      } catch (err) {
        return null;
      }
      setBarState(bar, initialFolded !== false);
      return bar;
    }
    function ensureFoldFor(container, info) {
      if (!foldEnabled() || !shouldFoldVerdict(info && info.verdict, settings)) return null;
      if (!container || container.nodeType !== 1) return null;
      let bar = null;
      let wasExpanded = false;
      try {
        wasExpanded = container.getAttribute("data-sf-serp-folded") === "0";
        const id = container.getAttribute("data-sf-serp-fold-id") || "";
        if (id) {
          const prev = container.previousElementSibling;
          if (prev && prev.getAttribute && prev.getAttribute("data-sf-serp-foldbar") === "1") bar = prev;
          if (!bar) bar = doc.querySelector('[data-sf-serp-foldbar="1"][data-sf-serp-fold-for="' + id + '"]');
        }
      } catch (err) {
      }
      if (bar) {
        var barSt = "";
        try {
          barSt = bar.getAttribute("data-sf-serp-fold-state") || "";
        } catch (err) {
          barSt = "";
        }
        if (barSt === "expanded" || barSt === "folded") setBarState(bar, barSt === "folded");
        return bar;
      }
      return makeFoldBar(container, info, !wasExpanded);
    }
    function hasHandledResultAncestor(el) {
      let n = el && el.parentElement;
      for (let i = 0; n && i < 12; i++) {
        try {
          if (n.getAttribute && n.getAttribute("data-sf-serp-result") === "1") return true;
        } catch (err) {
        }
        n = n.parentElement;
      }
      return false;
    }
    function clearFoldUi() {
      if (!doc || !doc.querySelectorAll) return;
      try {
        const bars = doc.querySelectorAll("[data-sf-serp-foldbar], [data-sf-serp-fold-summary]");
        for (let i = 0; i < bars.length; i++) {
          const el = bars[i];
          if (el && el.parentNode) el.parentNode.removeChild(el);
        }
      } catch (err) {
      }
      try {
        const marks = doc.querySelectorAll("[data-sf-serp-folded], [data-sf-serp-fold-id]");
        for (let i = 0; i < marks.length; i++) {
          const el = marks[i];
          try {
            el.removeAttribute("data-sf-serp-folded");
            el.removeAttribute("data-sf-serp-fold-id");
            if (el.classList) el.classList.remove("sf-serp-result-folded");
          } catch (err2) {
          }
        }
      } catch (err) {
      }
    }
    function allFoldBars() {
      const out = [];
      if (!doc || !doc.querySelectorAll) return out;
      try {
        const list = doc.querySelectorAll("[data-sf-serp-foldbar]");
        for (let i = 0; i < list.length; i++) out.push(list[i]);
      } catch (err) {
      }
      return out;
    }
    function createFoldSummary(tag) {
      const el = doc.createElement(tag);
      el.className = "sf-serp-fold-summary";
      el.setAttribute("data-sf-ui", "1");
      el.setAttribute("data-sf-serp-fold-summary", "1");
      el.appendChild(makeFoldLogo("sf-serp-fold-logo"));
      const brand = doc.createElement("span");
      brand.className = "sf-serp-fold-brand";
      brand.textContent = "SilverFoxBlocker";
      el.appendChild(brand);
      const txt = doc.createElement("span");
      txt.className = "sf-serp-fold-text";
      txt.setAttribute("data-sf-serp-fold-summary-text", "1");
      el.appendChild(txt);
      const btn = doc.createElement("button");
      btn.type = "button";
      btn.className = "sf-serp-fold-btn";
      btn.setAttribute("data-sf-serp-fold-all", "1");
      el.appendChild(btn);
      return el;
    }
    function syncSummary(rule) {
      if (!doc || !doc.querySelector) return;
      const raw = allFoldBars();
      for (let i = 0; i < raw.length; i++) {
        if (!barTarget(raw[i])) {
          try {
            if (raw[i].parentNode) raw[i].parentNode.removeChild(raw[i]);
          } catch (err) {
          }
        }
      }
      const bars = allFoldBars();
      let summary = null;
      try {
        summary = doc.querySelector("[data-sf-serp-fold-summary]");
      } catch (err) {
      }
      if (!bars.length) {
        if (summary && summary.parentNode) {
          try {
            summary.parentNode.removeChild(summary);
          } catch (err2) {
          }
        }
        return;
      }
      let foldedCount = 0;
      for (let i = 0; i < bars.length; i++) {
        const tgt = barTarget(bars[i]);
        if (tgt && tgt.getAttribute("data-sf-serp-folded") === "1") foldedCount++;
      }
      let top = null;
      if (rule && rule.results) {
        try {
          top = doc.querySelector(rule.results);
        } catch (err) {
        }
      }
      const parent = top && top.parentNode || bars[0] && bars[0].parentNode || null;
      if (!parent) return;
      let anchor = top && top.parentNode === parent ? top : null;
      for (let i = 0; i < bars.length; i++) {
        if (!bars[i] || bars[i].parentNode !== parent) continue;
        try {
          if (!anchor || bars[i].compareDocumentPosition(anchor) & 4) anchor = bars[i];
        } catch (err) {
        }
      }
      if (!anchor) anchor = parent.firstChild;
      if (!anchor) return;
      if (!summary || summary.parentNode !== parent) {
        if (summary && summary.parentNode) {
          try {
            summary.parentNode.removeChild(summary);
          } catch (err) {
          }
        }
        summary = createFoldSummary(parent.tagName === "UL" || parent.tagName === "OL" ? "section" : "div");
        try {
          parent.insertBefore(summary, anchor);
        } catch (err) {
          try {
            parent.appendChild(summary);
          } catch (err2) {
          }
        }
      } else {
        try {
          if (summary.nextElementSibling !== anchor) parent.insertBefore(summary, anchor);
        } catch (err) {
        }
      }
      const txt = summary.querySelector("[data-sf-serp-fold-summary-text]");
      const btn = summary.querySelector("[data-sf-serp-fold-all]");
      const total = bars.length;
      if (foldedCount > 0) {
        if (txt) setTextIfChanged(txt, t("已折叠 " + foldedCount + " 条已知风险结果", "Folded " + foldedCount + " known-risk results"));
        if (btn) {
          setTextIfChanged(btn, t("全部展开", "Show all"));
          setAttrIfChanged(btn, "data-sf-serp-fold-action", "expand");
          setAttrIfChanged(btn, "title", t("展开本页全部已折叠的已知风险结果", "Show all folded known-risk results on this page"));
        }
      } else {
        if (txt) setTextIfChanged(txt, t("已展开全部 " + total + " 条已知风险结果", "All " + total + " known-risk results shown"));
        if (btn) {
          setTextIfChanged(btn, t("全部折叠", "Fold all"));
          setAttrIfChanged(btn, "data-sf-serp-fold-action", "fold");
          setAttrIfChanged(btn, "title", t("重新折叠本页全部已知风险结果", "Fold all known-risk results on this page again"));
        }
      }
    }
    function foldLayoutRule() {
      try {
        return engineForHost(loc && loc.hostname);
      } catch (err) {
        return null;
      }
    }
    function toggleFoldBar(bar) {
      if (!bar) return;
      const tgt = barTarget(bar);
      if (!tgt) return;
      const isFolded = tgt.getAttribute("data-sf-serp-folded") === "1";
      setBarState(bar, !isFolded);
      syncSummary(foldLayoutRule());
    }
    function toggleAllFolds(action) {
      const bars = allFoldBars();
      const fold = action === "fold";
      for (let i = 0; i < bars.length; i++) {
        const tgt = barTarget(bars[i]);
        if (tgt) setBarState(bars[i], fold);
      }
      syncSummary(foldLayoutRule());
    }
    function scheduleScan(delay) {
      if (scanTimer) return;
      scanTimer = setTimeoutFn(function() {
        scanTimer = null;
        scan();
      }, typeof delay === "number" ? delay : 220);
    }
    function ensureObserver() {
      if (observer || !MO || !doc) return;
      try {
        observer = new MO(function() {
          if (scanning) return;
          scheduleScan(250);
        });
        const root = doc.documentElement || doc.body;
        if (root) observer.observe(root, { childList: true, subtree: true });
      } catch (err) {
        observer = null;
      }
    }
    function reportBtnFrom(node) {
      let n = node;
      for (let i = 0; n && i < 4; i++) {
        if (n.nodeType === 1) {
          try {
            if (n.getAttribute && n.getAttribute("data-sf-serp-report") === "1") return n;
          } catch (err) {
          }
        }
        n = n.parentNode;
      }
      return null;
    }
    function foldToggleBtnFrom(node) {
      let n = node;
      for (let i = 0; n && i < 5; i++) {
        if (n.nodeType === 1) {
          try {
            if (n.getAttribute && n.getAttribute("data-sf-serp-fold-toggle") === "1") return n;
          } catch (err) {
          }
        }
        n = n.parentNode;
      }
      return null;
    }
    function foldBarFromNode(node) {
      let n = node;
      for (let i = 0; n && i < 6; i++) {
        if (n.nodeType === 1) {
          try {
            if (n.getAttribute && n.getAttribute("data-sf-serp-foldbar") === "1") return n;
          } catch (err) {
          }
        }
        n = n.parentNode;
      }
      return null;
    }
    function foldAllBtnFrom(node) {
      let n = node;
      for (let i = 0; n && i < 6; i++) {
        if (n.nodeType === 1) {
          try {
            if (n.getAttribute && n.getAttribute("data-sf-serp-fold-all") === "1") return n;
          } catch (err) {
          }
        }
        n = n.parentNode;
      }
      return null;
    }
    function infoFromReportBtn(btn) {
      let b = btn;
      for (let i = 0; b && i < 3; i++) {
        if (b.nodeType === 1 && b.getAttribute && b.getAttribute("data-sf-serp-badge")) break;
        b = b.parentNode;
      }
      if (!b || b.nodeType !== 1 || !b.getAttribute) return null;
      const host = String(b.getAttribute("data-sf-serp-host") || "");
      if (!host) return null;
      return {
        host,
        url: String(b.getAttribute("data-sf-serp-url") || "https://" + host + "/"),
        path: String(b.getAttribute("data-sf-serp-path") || "/"),
        verdict: {
          level: String(b.getAttribute("data-sf-serp-badge") || ""),
          code: String(b.getAttribute("data-sf-serp-code") || ""),
          key: String(b.getAttribute("data-sf-serp-key") || ""),
          brand: String(b.getAttribute("data-sf-serp-brand") || ""),
          claimedBrand: String(b.getAttribute("data-sf-serp-claimed") || "")
        }
      };
    }
    function swallow(ev) {
      try {
        ev.preventDefault();
      } catch (err) {
      }
      try {
        ev.stopPropagation();
      } catch (err) {
      }
      try {
        if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
      } catch (err) {
      }
    }
    function onWinMouseDown(ev) {
      const target = ev && ev.target;
      if (!target) return;
      if (!reportBtnFrom(target) && !foldToggleBtnFrom(target) && !foldAllBtnFrom(target)) return;
      swallow(ev);
    }
    function onWinClick(ev) {
      const target = ev && ev.target;
      const btn = reportBtnFrom(target);
      if (btn) {
        swallow(ev);
        const info = infoFromReportBtn(btn);
        if (info) openPanel(info);
        return;
      }
      const foldBtn = foldToggleBtnFrom(target);
      if (foldBtn) {
        swallow(ev);
        toggleFoldBar(foldBarFromNode(foldBtn));
        return;
      }
      const allBtn = foldAllBtnFrom(target);
      if (allBtn) {
        swallow(ev);
        toggleAllFolds(String(allBtn.getAttribute("data-sf-serp-fold-action") || "expand"));
      }
    }
    function ensureClickCapture() {
      if (clickHooked || !win || !win.addEventListener) return;
      clickHooked = true;
      try {
        win.addEventListener("mousedown", onWinMouseDown, true);
        win.addEventListener("click", onWinClick, true);
      } catch (err) {
        clickHooked = false;
      }
    }
    function removeStaleSerpUi() {
      if (!doc || !doc.querySelectorAll) return;
      clearFoldUi();
      try {
        const stale = doc.querySelectorAll("[data-sf-serp-badge], [data-sf-serp-panel]");
        for (let i = 0; i < stale.length; i++) {
          const el = stale[i];
          if (el && el.parentNode) el.parentNode.removeChild(el);
        }
      } catch (err) {
      }
      try {
        const marks = doc.querySelectorAll("[data-sf-serp-done], [data-sf-serp-result]");
        for (let i = 0; i < marks.length; i++) {
          try {
            marks[i].removeAttribute("data-sf-serp-done");
            marks[i].removeAttribute("data-sf-serp-result");
          } catch (err) {
          }
        }
      } catch (err) {
      }
    }
    function install() {
      if (installed) return;
      installed = true;
      if (!doc || !loc) return;
      if (engineForHost(loc.hostname)) {
        removeStaleSerpUi();
        ensureClickCapture();
      }
      if (!isSerpNow()) return;
      ensureObserver();
      scheduleScan(0);
      try {
        if (doc.readyState === "loading") {
          doc.addEventListener("DOMContentLoaded", function() {
            scheduleScan(120);
          }, { once: true });
        } else {
          scheduleScan(120);
        }
      } catch (err) {
      }
    }
    function activate(nextSettings) {
      settings = nextSettings || {};
      if (!doc || !isSerpNow()) return;
      ensureClickCapture();
      ensureObserver();
      if (!foldEnabled()) clearFoldUi();
      scan();
    }
    function closestAnchor(el) {
      let n = el;
      for (let i = 0; n && i < 4; i++) {
        if (n.tagName === "A") return n;
        n = n.parentElement;
      }
      return null;
    }
    function extractResult(container, rule) {
      if (!container || container.nodeType !== 1) return null;
      if (rule.ads) {
        try {
          if (container.matches && container.matches(rule.ads)) return null;
          if (container.closest && container.closest(rule.ads)) return null;
        } catch (err) {
        }
      }
      let hEl = null;
      try {
        hEl = container.querySelector(rule.heading || "h3");
      } catch (err) {
        hEl = null;
      }
      if (!hEl) return null;
      let anchor = closestAnchor(hEl);
      if (!anchor) {
        try {
          anchor = hEl.querySelector("a[href]");
        } catch (err) {
          anchor = null;
        }
      }
      if (!anchor) {
        try {
          anchor = container.querySelector("h3 a[href], h2 a[href]");
        } catch (err) {
          anchor = null;
        }
      }
      if (!anchor || !anchor.parentNode) return null;
      if (isSfUiElement(anchor)) return null;
      let href = "";
      try {
        href = anchor.getAttribute("href") || anchor.href || "";
      } catch (err) {
        href = "";
      }
      try {
        const mu = anchor.getAttribute("mu") || anchor.getAttribute("data-url") || "";
        if (/^https?:\/\//i.test(mu)) href = mu;
      } catch (err) {
      }
      const title = String(hEl.textContent || anchor.textContent || "").replace(/\s+/g, " ").trim();
      if (!title) return null;
      let displayText = "";
      if (rule.cite) {
        try {
          const cs = container.querySelectorAll(rule.cite);
          for (let i = 0; i < cs.length && i < 3; i++) displayText += " " + String(cs[i].textContent || "");
        } catch (err) {
        }
      }
      return { anchor, title: title.slice(0, 300), href, displayText: displayText.trim().slice(0, 300) };
    }
    function insertBadge(anchor, info, rule) {
      const v = info && info.verdict || {};
      const meta = LEVEL_META[v.level];
      if (!meta) return null;
      try {
        const sib = anchor.nextElementSibling;
        if (sib && sib.getAttribute && sib.getAttribute("data-sf-serp-badge")) return null;
      } catch (err) {
      }
      const badge = doc.createElement("span");
      badge.className = "sf-serp-badge " + meta.cls;
      badge.setAttribute("data-sf-serp-badge", v.level);
      badge.setAttribute("data-sf-serp-host", info.host);
      badge.setAttribute("data-sf-serp-url", info.url || "https://" + info.host + "/");
      badge.setAttribute("data-sf-serp-path", info.path || "/");
      badge.setAttribute("data-sf-serp-code", v.code || "");
      badge.setAttribute("data-sf-serp-key", v.key || "");
      badge.setAttribute("data-sf-serp-brand", v.brand || "");
      badge.setAttribute("data-sf-serp-claimed", v.claimedBrand || "");
      badge.setAttribute("title", t(
        "基于本地名单、域名与搜索结果标题的只读评估，不构成安全担保；点击“上报此站点”可提交给维护者确认。",
        'Read-only assessment from local lists, domain and result title; not a security guarantee. Click "Report this site" to submit for review.'
      ));
      const dot = doc.createElement("span");
      dot.className = "sf-serp-badge-dot";
      dot.setAttribute("aria-hidden", "true");
      const txt = doc.createElement("span");
      txt.className = "sf-serp-badge-text";
      txt.textContent = t(meta.zh, meta.en);
      const btn = doc.createElement("button");
      btn.type = "button";
      btn.className = "sf-serp-report-btn";
      btn.setAttribute("data-sf-serp-report", "1");
      btn.textContent = t("上报此站点", "Report this site");
      btn.setAttribute("title", t("上报此站点（不会自动发送，需再次确认）", "Report this site (nothing is sent until you confirm)"));
      badge.appendChild(dot);
      badge.appendChild(txt);
      badge.appendChild(btn);
      try {
        anchor.parentNode.insertBefore(badge, anchor.nextSibling);
      } catch (err) {
        return null;
      }
      return badge;
    }
    function infoFromBadgeEl(b) {
      if (!b || b.nodeType !== 1 || !b.getAttribute) return null;
      const host = String(b.getAttribute("data-sf-serp-host") || "");
      if (!host) return null;
      return {
        host,
        url: String(b.getAttribute("data-sf-serp-url") || "https://" + host + "/"),
        path: String(b.getAttribute("data-sf-serp-path") || "/"),
        verdict: {
          level: String(b.getAttribute("data-sf-serp-badge") || ""),
          code: String(b.getAttribute("data-sf-serp-code") || ""),
          key: String(b.getAttribute("data-sf-serp-key") || ""),
          brand: String(b.getAttribute("data-sf-serp-brand") || ""),
          claimedBrand: String(b.getAttribute("data-sf-serp-claimed") || "")
        }
      };
    }
    function scan() {
      if (scanning || !doc || !settings) return;
      if (!isSerpNow()) return;
      const rule = engineForHost(loc.hostname);
      if (!rule) return;
      let list = [];
      try {
        list = doc.querySelectorAll(rule.results);
      } catch (err) {
        return;
      }
      scanning = true;
      try {
        const pageHost = String(loc.hostname || "").toLowerCase();
        const max = Math.min(list.length, MAX_CONTAINERS);
        const foldOn = foldEnabled();
        for (let i = 0; i < max; i++) {
          const container = list[i];
          if (!container) continue;
          if (hasHandledResultAncestor(container)) continue;
          let existingBadge = null;
          try {
            existingBadge = container.querySelector("[data-sf-serp-badge]");
          } catch (err) {
          }
          if (existingBadge) {
            try {
              container.setAttribute("data-sf-serp-result", "1");
            } catch (err) {
            }
            if (foldOn) {
              const oldInfo = infoFromBadgeEl(existingBadge);
              if (oldInfo) ensureFoldFor(container, oldInfo);
            }
            continue;
          }
          const r = extractResult(container, rule);
          if (!r) continue;
          let done = "";
          try {
            done = r.anchor.getAttribute("data-sf-serp-done") || "";
          } catch (err) {
            done = "";
          }
          if (done === "2") continue;
          if (done === "1" || processed.has(r.anchor)) {
            try {
              r.anchor.removeAttribute("data-sf-serp-done");
            } catch (err) {
            }
            processed.delete(r.anchor);
          }
          processed.add(r.anchor);
          try {
            r.anchor.setAttribute("data-sf-serp-done", "1");
          } catch (err) {
          }
          try {
            container.setAttribute("data-sf-serp-result", "1");
          } catch (err) {
          }
          const target = resolveResultTarget({ href: r.href, displayText: r.displayText, pageHost });
          if (!target) {
            try {
              r.anchor.setAttribute("data-sf-serp-done", "2");
            } catch (err) {
            }
            continue;
          }
          let verdict = null;
          try {
            verdict = e.classify({
              host: String(target.rawHost || target.host || ""),
              href: target.url,
              title: r.title,
              settings
            });
          } catch (err) {
            verdict = null;
          }
          if (!verdict || !verdict.level) {
            try {
              r.anchor.setAttribute("data-sf-serp-done", "2");
            } catch (err) {
            }
            continue;
          }
          const info = {
            host: target.host,
            url: target.url,
            path: normalizeLandingPath(target.path),
            title: r.title,
            verdict,
            pageHost
          };
          insertBadge(r.anchor, info, rule);
          if (foldOn && shouldFoldVerdict(verdict, settings)) ensureFoldFor(container, info);
        }
      } finally {
        scanning = false;
      }
      syncSummary(rule);
    }
    function mkEl(tag, cls, text) {
      const el = doc.createElement(tag);
      if (cls) el.className = cls;
      if (text != null) el.textContent = text;
      return el;
    }
    function ensurePanel() {
      if (panel) return;
      panel = mkEl("div", "sf-serp-panel");
      panel.setAttribute("data-sf-serp-panel", "1");
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-label", t("上报此站点", "Report this site"));
      panel.style.setProperty("display", "none", "important");
      const head = mkEl("div", "sf-serp-panel-head");
      const left = mkEl("div", "sf-serp-panel-headleft");
      titleEl = mkEl("div", "sf-serp-panel-title", t("上报此站点", "Report this site"));
      hostEl = mkEl("div", "sf-serp-panel-host", "");
      left.appendChild(titleEl);
      left.appendChild(hostEl);
      closeBtn = mkEl("button", "sf-serp-panel-close", "×");
      closeBtn.type = "button";
      closeBtn.setAttribute("aria-label", t("关闭", "Close"));
      closeBtn.addEventListener("click", function(ev) {
        try {
          ev.preventDefault();
        } catch (err) {
        }
        closePanel();
      });
      head.appendChild(left);
      head.appendChild(closeBtn);
      pvEl = mkEl("pre", "sf-serp-panel-preview", "");
      msgEl = mkEl("div", "sf-serp-panel-msg", "");
      msgEl.style.setProperty("display", "none", "important");
      const actions = mkEl("div", "sf-serp-panel-actions");
      cancelBtn = mkEl("button", "sf-serp-panel-cancel", t("取消", "Cancel"));
      cancelBtn.type = "button";
      cancelBtn.addEventListener("click", function(ev) {
        try {
          ev.preventDefault();
        } catch (err) {
        }
        closePanel();
      });
      goBtn = mkEl("button", "sf-serp-panel-go", t("上报此站点", "Report this site"));
      goBtn.type = "button";
      goBtn.addEventListener("click", function(ev) {
        try {
          ev.preventDefault();
        } catch (err) {
        }
        confirmReport();
      });
      actions.appendChild(cancelBtn);
      actions.appendChild(goBtn);
      challengeEl = mkEl("div", "sf-serp-panel-challenge", "");
      challengeEl.style.setProperty("display", "none", "important");
      panel.appendChild(head);
      panel.appendChild(pvEl);
      panel.appendChild(msgEl);
      panel.appendChild(actions);
      panel.appendChild(challengeEl);
      try {
        (doc.documentElement || doc.body || doc).appendChild(panel);
      } catch (err) {
      }
    }
    function ageReasonText(code) {
      if (code === "timeout") return t("查询超时", "query timed out");
      if (code === "network") return t("网络不可达或请求被拦截", "network unreachable or request blocked");
      if (code === "no_record") return t("无公开 RDAP 注册记录，或该后缀不支持 RDAP", "no public RDAP record or unsupported suffix");
      if (code === "no_registration") return t("RDAP 记录中缺少注册时间", "registration date missing from the RDAP record");
      if (code === "unavailable") return t("RDAP 查询服务暂不可用", "RDAP lookup service temporarily unavailable");
      if (code === "bad_response") return t("RDAP 响应异常，无法解析", "invalid RDAP response");
      if (code === "invalid") return t("无法识别注册域", "registrable domain not recognized");
      if (code === "error") return t("查询出错", "lookup error");
      return t("未返回具体原因", "no reason provided");
    }
    function ageText(st) {
      if (!st) return "";
      if (st.ageState === "loading") return t("查询中…", "querying…");
      if (st.ageState === "done") {
        if (typeof st.ageDays === "number" && isFinite(st.ageDays)) {
          return t(String(st.ageDays) + " 天", String(st.ageDays) + " days");
        }
        const why = ageReasonText(st.ageReason);
        return t("未查到（" + why + "）", "not found (" + why + ")");
      }
      if (st.ageState === "timeout") return t("未查到（查询超时）", "not found (query timed out)");
      return t("未查到（查询失败）", "not found (lookup failed)");
    }
    function icpText(st) {
      if (!st) return "";
      if (st.icpState === "loading") return t("查询中…", "querying…");
      if (st.icpState === "done") {
        const icp = st.icp || {};
        if (icp.queried === false) return t("未查询（未启用或不可用）", "not queried (disabled or unavailable)");
        if (!icp.hasIcp) return t("未查询到备案", "no ICP record found");
        const clean = function(s, max) {
          return String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, max);
        };
        const num = clean(icp.icpNumber, 80);
        const unit = clean(icp.unitName, 80);
        if (num && unit) return num + "（" + unit + "）";
        if (num) return num;
        if (unit) return unit;
        return t("已查询到备案", "ICP record found");
      }
      return t("查询失败或超时", "lookup failed or timed out");
    }
    function verdictLine(v) {
      if (!v) return "";
      const meta = LEVEL_META[v.level];
      return meta ? t(meta.zh, meta.en) : "";
    }
    function reportText(st) {
      const info = st && st.info ? st.info : {};
      const v = info.verdict || {};
      const claimedBrand = String(v.claimedBrand || v.brand || "");
      const reg = (function() {
        try {
          return e.regDomain ? String(e.regDomain(info.host) || info.host) : info.host;
        } catch (err) {
          return info.host;
        }
      })();
      const lines = [
        t("【站点上报】", "[Site report]"),
        t("注册域：", "Registrable domain: ") + String(reg || ""),
        t("落地页：", "Landing page: ") + normalizeLandingPath(info.path || "/"),
        t("信号：", "Signal: ") + verdictLine(v),
        t("声称品牌：", "Claimed brand: ") + (claimedBrand || t("（未识别）", "(not identified)")),
        t("域名注册时间：", "Domain registration time: ") + ageText(st),
        t("ICP 备案：", "ICP filing: ") + icpText(st),
        t(
          "说明：以上仅含主机 / 路径（不含查询串）/ 信号类别 / 品牌标识 / 域名注册时间与 ICP 备案查询结果；不含标题、摘要、HTML、Cookie 或任何个人标识。",
          "Note: the above contains only host / path (without query string) / signal category / brand identifier / domain registration time and ICP filing lookup results; no title, snippet, HTML, Cookie or any personal identifier."
        )
      ];
      return lines.join("\n");
    }
    function renderPanel() {
      if (!panel || !cur) return;
      const info = cur.info;
      if (hostEl) hostEl.textContent = String(info.host || "") + normalizeLandingPath(info.path || "/");
      if (pvEl) pvEl.textContent = reportText(cur);
      if (goBtn) {
        goBtn.disabled = !!(cur.busy || cur.done || !cur.settled);
        goBtn.textContent = t("上报此站点", "Report this site");
      }
      if (cancelBtn) cancelBtn.disabled = !!cur.busy;
      if (closeBtn) closeBtn.disabled = !!cur.busy;
    }
    function setMsg(text, kind) {
      if (!msgEl) return;
      msgEl.textContent = text || "";
      msgEl.style.setProperty("display", text ? "block" : "none", "important");
      msgEl.setAttribute("data-kind", kind || "");
    }
    function finishL4(st) {
      if (!st || st.settled) return;
      st.settled = true;
      if (st.timer) {
        try {
          clearTimeoutFn(st.timer);
        } catch (err) {
        }
        st.timer = null;
      }
      if (cur === st) {
        renderPanel();
        if (st.ageState === "loading" || st.icpState === "loading") {
          if (st.ageState === "loading") st.ageState = "timeout";
          if (st.icpState === "loading") st.icpState = "timeout";
          renderPanel();
        }
      }
    }
    function startL4(st) {
      const id = st.id;
      st.left = 2;
      let finished = false;
      function settleOne() {
        if (!st || st.id !== id) return;
        st.left--;
        if (st.left <= 0 && !finished) {
          finished = true;
          finishL4(st);
        }
      }
      st.timer = setTimeoutFn(function() {
        if (cur !== st || finished) return;
        if (st.ageState === "loading") st.ageState = "timeout";
        if (st.icpState === "loading") st.icpState = "timeout";
        finished = true;
        finishL4(st);
      }, L4_TIMEOUT_MS);
      let ageP, icpP;
      try {
        ageP = Promise.resolve(e.lookupAge(st.info.host));
      } catch (err) {
        ageP = Promise.reject(err);
      }
      try {
        icpP = Promise.resolve(e.lookupIcp(st.info.host));
      } catch (err) {
        icpP = Promise.reject(err);
      }
      Promise.resolve(ageP).then(function(r) {
        if (cur !== st) return;
        st.ageState = "done";
        st.ageDays = r && typeof r.days === "number" && isFinite(r.days) ? r.days : null;
        st.ageReason = r && typeof r === "object" && typeof r.reason === "string" ? r.reason : r ? "" : "error";
        renderPanel();
      }, function() {
        if (cur !== st) return;
        st.ageState = "error";
        renderPanel();
      }).then(settleOne);
      Promise.resolve(icpP).then(function(r) {
        if (cur !== st) return;
        st.icpState = "done";
        st.icp = r || {};
        renderPanel();
      }, function() {
        if (cur !== st) return;
        st.icpState = "error";
        renderPanel();
      }).then(settleOne);
    }
    function openPanel(info) {
      if (!doc || !info) return;
      ensurePanel();
      if (panel && !panel.isConnected) {
        try {
          (doc.documentElement || doc.body || doc).appendChild(panel);
        } catch (err) {
        }
      }
      panelSeq++;
      if (cur && cur.timer) {
        try {
          clearTimeoutFn(cur.timer);
        } catch (err) {
        }
      }
      cur = {
        id: panelSeq,
        info,
        ageState: "loading",
        ageDays: null,
        ageReason: "",
        icpState: "loading",
        icp: null,
        left: 2,
        settled: false,
        busy: false,
        done: false,
        timer: null
      };
      try {
        challengeEl.innerHTML = "";
        challengeEl.style.setProperty("display", "none", "important");
      } catch (err) {
      }
      setMsg("", "");
      renderPanel();
      try {
        panel.style.setProperty("display", "flex", "important");
      } catch (err) {
      }
      startL4(cur);
    }
    function closePanel() {
      if (cur && cur.busy) return;
      if (cur && cur.timer) {
        try {
          clearTimeoutFn(cur.timer);
        } catch (err) {
        }
      }
      cur = null;
      try {
        if (panel) panel.style.setProperty("display", "none", "important");
      } catch (err) {
      }
    }
    function describeSendError(err) {
      const stage = err && err.sfbStage;
      if (stage === "turnstile") return t("人机验证未完成，请稍后重试。", "Human verification was not completed; please try again.");
      if (err && err.sfbCode === "DEGRADED_QUOTA_EXCEEDED") {
        return t("今日「免验证发送」额度已用完，请明天再试或到设置页发送反馈。", "The no-verification quota for today is used up; try again tomorrow or send feedback from the options page.");
      }
      if (err && err.sfbStatus) {
        const detail = err.sfbDetail ? "（" + err.sfbDetail + "）" : "";
        return t("发送失败：HTTP " + err.sfbStatus, "Send failed: HTTP " + err.sfbStatus) + detail;
      }
      return t("发送失败：网络不可达或被拦截，请稍后重试。", "Send failed: network unreachable or blocked; please try again.");
    }
    function confirmReport() {
      if (!cur || cur.busy || cur.done || !cur.settled) return;
      const st = cur;
      st.busy = true;
      setMsg(t("正在发送…", "Sending…"), "info");
      renderPanel();
      const body = reportText(st);
      let p;
      try {
        p = feedback.send(body, {
          mount: challengeEl,
          onChallenge: function() {
            if (cur !== st) return;
            setMsg(t(
              "为防止垃圾信息，本次上报需要先完成一次人机验证；通过后会自动发出。",
              "To prevent spam, this report needs one human verification; it will be sent automatically afterwards."
            ), "info");
          },
          onFallback: function() {
            if (cur !== st) return;
            setMsg(t(
              "人机验证没能完成，已改用「免验证通道」发送；该通道每天次数很少。",
              "Human verification could not be completed, so the no-verification fallback channel was used; that channel has a very small daily quota."
            ), "warn");
          }
        });
      } catch (err) {
        p = Promise.reject(err);
      }
      Promise.resolve(p).then(function() {
        if (cur !== st) return;
        st.busy = false;
        st.done = true;
        setMsg(t(
          "已上报，感谢你的贡献！维护者确认后会加入云端名单。",
          "Reported — thank you! It will be added to the cloud list after the maintainer confirms."
        ), "ok");
        renderPanel();
      }, function(err) {
        if (cur !== st) return;
        st.busy = false;
        renderPanel();
        setMsg(describeSendError(err), "warn");
      });
    }
    return {
      install,
      activate,
      scan,
      // 以下是给测试 / 诊断的纯函数转发（不参与运行逻辑）
      _internal: { reportText, verdictLine }
    };
  }

  // src/app/content/behavior-trace/index.js
  var MAX_EVENTS = 192;
  var PERF_WORK_BUDGET_MS = 120;
  var PERF_MIN_CALLS = 20;
  var MAX_DT = 6e4;
  var LIMITS = {
    click: 36,
    dom_insert: 48,
    resource: 28,
    visibility: 12,
    blur: 6,
    focus: 6,
    form_submit: 8
  };
  var DOM_FLUSH_MS = 140;
  var MAX_BASELINE_ANCHORS = 120;
  var MAX_BASELINE_TEXT = 4e3;
  var MAX_MUTATION_RECORDS = 60;
  var MAX_ADDED_PER_RECORD = 30;
  var MAX_DESC_ANCHORS = 6;
  var MAX_URL_HOST = 80;
  var DL_EXT_RE = /\.(exe|msi|zip|rar|7z|dmg|pkg|apk|tar|gz|bat|cmd|scr|iso)([?#]|$)/i;
  var DL_TEXT_RE = /(下载|安装|更新|立即|免费|获取|电脑版|客户端|download|install|update|setup)/i;
  var BAD_HREF_RE = /^\s*(javascript:|#|data:|blob:)/i;
  var OBS_RES_TYPES = { fetch: 1, xmlhttprequest: 1, script: 1, iframe: 1, other: 1 };
  function createBehaviorTrace(env) {
    const e = env || {};
    const doc = e.doc || null;
    const win = e.win || null;
    const loc = e.loc || {};
    const MO = e.MutationObserver || null;
    const perf = e.performance || (typeof performance !== "undefined" ? performance : null);
    const PO = e.PerformanceObserver || (typeof PerformanceObserver !== "undefined" ? PerformanceObserver : null);
    const setTimeoutFn = typeof e.setTimeout === "function" ? e.setTimeout : setTimeout;
    const clearTimeoutFn = typeof e.clearTimeout === "function" ? e.clearTimeout : clearTimeout;
    const now = typeof e.now === "function" ? e.now : function() {
      return Date.now();
    };
    const classifyLink = typeof e.classifyLink === "function" ? e.classifyLink : function() {
      return "";
    };
    const onChange = typeof e.onChange === "function" ? e.onChange : null;
    const pageHost = String(e.host || loc && loc.hostname || "").toLowerCase().replace(/^www\./, "");
    const locHref = String(loc && loc.href || "");
    const startTs = (function() {
      try {
        return now();
      } catch (err) {
        return 0;
      }
    })();
    let installed = false;
    let seq = 0;
    let revision = 0;
    let truncated = false;
    let events = [];
    let baseline = null;
    let observer = null;
    let po = null;
    let domTimer = null;
    let pending = { added: 0, hidden: 0, iframes: 0, scripts: 0, anchors: 0, dlAnchors: 0 };
    let lastDomAt = -9999;
    let lastNotifyAt = -9999;
    const counts = { observerCalls: 0, dropped: 0, skippedCap: 0, totalAdded: 0, workMs: 0, degraded: false };
    const insertedAt = /* @__PURE__ */ new WeakMap();
    function dtNow() {
      try {
        const v = Math.round(now() - startTs);
        return Math.max(0, Math.min(MAX_DT, v));
      } catch (err) {
        return 0;
      }
    }
    function notify() {
      revision++;
      if (!onChange) return;
      const t = dtNow();
      if (t - lastNotifyAt < 40) return;
      lastNotifyAt = t;
      try {
        onChange();
      } catch (err) {
      }
    }
    function push(kind, ev) {
      try {
        const cap2 = LIMITS[kind] || 0;
        let used = 0;
        for (let i = 0; i < events.length; i++) if (events[i] && events[i].kind === kind) used++;
        if (cap2 > 0 && used >= cap2) {
          truncated = true;
          counts.skippedCap++;
          return false;
        }
        ev.seq = ++seq;
        events.push(ev);
        while (events.length > MAX_EVENTS) {
          events.shift();
          counts.dropped++;
          truncated = true;
        }
        notify();
        return true;
      } catch (err) {
        return false;
      }
    }
    function parseUrl(raw) {
      const s = String(raw || "").trim();
      if (!s || BAD_HREF_RE.test(s)) return null;
      try {
        const u = new URL(s, locHref || void 0);
        if (u.protocol !== "http:" && u.protocol !== "https:") return null;
        const h = String(u.hostname || "").toLowerCase().replace(/^www\./, "");
        if (!h) return null;
        const path = String(u.pathname || "/");
        const seg = path.split("/");
        const last = seg[seg.length - 1] || "";
        const em = /\.([a-z0-9]{1,8})$/i.exec(last);
        let depth = 0;
        for (let i = 0; i < seg.length; i++) if (seg[i]) depth++;
        return {
          abs: u.href,
          host: h.slice(0, MAX_URL_HOST),
          ext: em ? em[1].toLowerCase() : "",
          pathDepth: Math.min(8, depth),
          sameSite: !!(pageHost && (h === pageHost || h.endsWith("." + pageHost) || pageHost.endsWith("." + h)))
        };
      } catch (err) {
        return null;
      }
    }
    function isDlHref(abs, raw, el) {
      try {
        if (el && typeof el.hasAttribute === "function" && el.hasAttribute("download")) return true;
        if (raw && DL_EXT_RE.test(String(raw))) return true;
        if (abs) {
          const c = String(classifyLink(abs) || "").toLowerCase();
          if (c === "exec" || c === "archive" || c === "cloud" || c === "download") return true;
        }
      } catch (err) {
      }
      return false;
    }
    function isHiddenEl(el, wantRect) {
      try {
        if (!el) return false;
        if (typeof el.hasAttribute === "function") {
          if (el.hasAttribute("hidden")) return true;
          if (el.getAttribute("aria-hidden") === "true") return true;
          const st = el.getAttribute("style");
          if (st && /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\.0+)?\s*(?:;|$))/i.test(st)) return true;
        }
        if (wantRect && typeof el.getBoundingClientRect === "function") {
          const r = el.getBoundingClientRect();
          if (r && (r.width <= 1 || r.height <= 1)) return true;
        }
      } catch (err) {
      }
      return false;
    }
    function elText(el) {
      try {
        if (!el) return "";
        const s = el.innerText || el.textContent || (typeof el.getAttribute === "function" ? el.getAttribute("aria-label") || el.getAttribute("title") || "" : "");
        return String(s || "").slice(0, 40);
      } catch (err) {
        return "";
      }
    }
    function insertedAgo(el) {
      try {
        const t = insertedAt.get(el);
        if (typeof t === "number" && isFinite(t)) return Math.max(0, Math.round(now() - t));
      } catch (err) {
      }
      return -1;
    }
    function buildTargetInfo(ev) {
      if (!ev) return null;
      let el = ev.target || null;
      try {
        if (el && typeof el.closest === "function") {
          const hit = el.closest('a,button,[role="button"],input[type="submit"],input[type="button"]');
          if (hit) el = hit;
        }
      } catch (err) {
      }
      if (!el) return null;
      const tag = String(el.tagName || "").toUpperCase().slice(0, 12);
      let rawHref = "";
      try {
        if (typeof el.getAttribute === "function") rawHref = el.getAttribute("href") || el.getAttribute("data-href") || "";
        if (!rawHref && typeof el.closest === "function") {
          const a = el.closest("a[href]");
          if (a && typeof a.getAttribute === "function") rawHref = a.getAttribute("href") || "";
        }
      } catch (err) {
      }
      const u = rawHref ? parseUrl(rawHref) : null;
      const txt = elText(el);
      return {
        tag,
        hidden: isHiddenEl(el, true),
        dlText: DL_TEXT_RE.test(txt),
        isDownload: !!(u && isDlHref(u.abs, rawHref, el)) || !u && !!(el && typeof el.hasAttribute === "function" && el.hasAttribute("download")),
        sameSite: u ? u.sameSite !== false : true,
        ext: u ? u.ext : "",
        insertedAgoMs: insertedAgo(el)
      };
    }
    function handleClick(ev) {
      if (!ev) return;
      try {
        if (ev.target === doc) return;
        const info = buildTargetInfo(ev);
        if (!info) return;
        if (!info.isDownload && !info.dlText && info.tag !== "A" && info.tag !== "BUTTON") return;
        push("click", {
          dt: dtNow(),
          kind: "click",
          trust: ev.isTrusted !== false,
          visible: !(doc && doc.visibilityState === "hidden"),
          target: info
        });
      } catch (err) {
      }
    }
    function countAnchorDelta(el) {
      try {
        if (!el || typeof el.getAttribute !== "function") return { anchors: 0, dl: 0 };
        let raw = el.getAttribute("href") || "";
        if (!raw) return { anchors: 0, dl: 0 };
        const u = parseUrl(raw);
        const dl = isDlHref(u ? u.abs : "", raw, el) ? 1 : 0;
        const txt = elText(el);
        return { anchors: 1, dl: dl || /下载|download/i.test(txt) && DL_EXT_RE.test(raw) ? 1 : 0 };
      } catch (err) {
        return { anchors: 0, dl: 0 };
      }
    }
    function degrade() {
      try {
        if (counts.degraded) return;
        counts.degraded = true;
        if (observer && typeof observer.disconnect === "function") {
          try {
            observer.disconnect();
          } catch (err) {
          }
        }
        observer = null;
      } catch (err) {
      }
    }
    function handleMutations(records) {
      if (counts.degraded) return;
      const _t0 = now();
      try {
        counts.observerCalls++;
        const arr = records || [];
        const nRec = Math.min(arr.length, MAX_MUTATION_RECORDS);
        for (let i = 0; i < nRec; i++) {
          const rec = arr[i];
          const nodes = rec && rec.addedNodes || [];
          const nNodes = Math.min(nodes.length, MAX_ADDED_PER_RECORD);
          for (let j = 0; j < nNodes; j++) {
            const n = nodes[j];
            if (!n || n.nodeType !== 1) continue;
            pending.added++;
            counts.totalAdded++;
            try {
              insertedAt.set(n, now());
            } catch (err) {
            }
            if (isHiddenEl(n, false)) pending.hidden++;
            const tag = String(n.tagName || "").toLowerCase();
            if (tag === "iframe" || tag === "frame" || tag === "object" || tag === "embed") pending.iframes++;
            if (tag === "script") pending.scripts++;
            if (tag === "a") {
              const a = countAnchorDelta(n);
              pending.anchors += a.anchors;
              pending.dlAnchors += a.dl;
            }
            if (tag === "a" || tag === "button") continue;
            try {
              if (typeof n.querySelectorAll === "function") {
                const as = n.querySelectorAll("a[href]");
                const m = Math.min(as.length, MAX_DESC_ANCHORS);
                for (let k = 0; k < m; k++) {
                  const aEl = as[k];
                  try {
                    insertedAt.set(aEl, now());
                  } catch (err) {
                  }
                  const a = countAnchorDelta(aEl);
                  pending.anchors += a.anchors;
                  pending.dlAnchors += a.dl;
                }
              }
            } catch (err) {
            }
          }
        }
        if (pending.added > 0) scheduleDomFlush();
      } catch (err) {
      }
      try {
        const _cost = now() - _t0;
        if (typeof _cost === "number" && isFinite(_cost) && _cost >= 0) counts.workMs += Math.min(_cost, 1e3);
        if (counts.observerCalls >= PERF_MIN_CALLS && counts.workMs > PERF_WORK_BUDGET_MS) degrade();
      } catch (err) {
      }
    }
    function flushDom() {
      try {
        if (domTimer) {
          clearTimeoutFn(domTimer);
          domTimer = null;
        }
        if (!(pending.added > 0)) return;
        const delta = pending;
        pending = { added: 0, hidden: 0, iframes: 0, scripts: 0, anchors: 0, dlAnchors: 0 };
        lastDomAt = dtNow();
        push("dom_insert", {
          dt: lastDomAt,
          kind: "dom_insert",
          visible: !(doc && doc.visibilityState === "hidden"),
          delta: {
            added: Math.min(delta.added, 999),
            hidden: Math.min(delta.hidden, 999),
            iframes: Math.min(delta.iframes, 99),
            scripts: Math.min(delta.scripts, 99),
            anchors: Math.min(delta.anchors, 99),
            dlAnchors: Math.min(delta.dlAnchors, 99)
          }
        });
      } catch (err) {
      }
    }
    function scheduleDomFlush() {
      try {
        const t = dtNow();
        if (t - lastDomAt >= DOM_FLUSH_MS) {
          flushDom();
          return;
        }
        if (domTimer) return;
        domTimer = setTimeoutFn(function() {
          domTimer = null;
          flushDom();
        }, DOM_FLUSH_MS);
      } catch (err) {
      }
    }
    function handleResourceEntries(entries) {
      try {
        const arr = entries || [];
        const n = Math.min(arr.length, 12);
        for (let i = 0; i < n; i++) {
          const it = arr[i];
          if (!it || typeof it.name !== "string") continue;
          const typ = String(it.initiatorType || "").toLowerCase();
          if (!OBS_RES_TYPES[typ]) continue;
          const u = parseUrl(it.name);
          if (!u) continue;
          if (typ === "script" && u.ext && u.ext !== "js" && u.ext !== "mjs" && u.ext !== "json") continue;
          if (typ === "other" && u.ext !== "json") continue;
          push("resource", {
            dt: dtNow(),
            kind: "resource",
            resource: {
              initiatorType: typ,
              host: u.host,
              pathDepth: u.pathDepth,
              ext: u.ext,
              sameSite: u.sameSite,
              durationMs: Math.max(0, Math.min(6e4, Math.round(Number(it.duration) || 0)))
            }
          });
        }
      } catch (err) {
      }
    }
    function handleVisibility(kind, ev) {
      try {
        const visible = !(doc && doc.visibilityState === "hidden");
        push(kind, { dt: dtNow(), kind, visible, trust: ev ? ev.isTrusted !== false : true });
      } catch (err) {
      }
    }
    function handleSubmit(ev) {
      try {
        const form = ev && ev.target;
        let raw = "";
        if (form && typeof form.getAttribute === "function") raw = form.getAttribute("action") || "";
        const u = raw ? parseUrl(raw) : null;
        push("form_submit", {
          dt: dtNow(),
          kind: "form_submit",
          trust: ev ? ev.isTrusted !== false : true,
          sameSite: u ? u.sameSite !== false : true,
          host: u ? u.host : ""
        });
      } catch (err) {
      }
    }
    function captureBaseline() {
      if (baseline) return;
      try {
        if (!doc || typeof doc.querySelectorAll !== "function") return;
        const all = doc.querySelectorAll("*");
        const elements = Math.min(all ? all.length : 0, 9999);
        const links = doc.querySelectorAll("a[href]");
        const linkCount = Math.min(links ? links.length : 0, 999);
        let dlEntries = 0;
        if (links) {
          const m = Math.min(links.length, MAX_BASELINE_ANCHORS);
          for (let i = 0; i < m; i++) {
            const a = links[i];
            let raw = "";
            try {
              raw = a.getAttribute("href") || "";
            } catch (err) {
            }
            if (!raw) continue;
            const u = parseUrl(raw);
            if (isDlHref(u ? u.abs : "", raw, a)) dlEntries++;
          }
        }
        let textLen = 0;
        try {
          const body = doc.body || doc.documentElement;
          const txt = String(body && (body.textContent || "") || "").slice(0, MAX_BASELINE_TEXT);
          textLen = txt.replace(/\s+/g, " ").trim().length;
        } catch (err) {
        }
        baseline = {
          at: dtNow(),
          elements,
          links: linkCount,
          dlEntries,
          textLen
        };
      } catch (err) {
      }
    }
    function install() {
      if (installed) return;
      installed = true;
      try {
        if (doc && typeof doc.addEventListener === "function") {
          doc.addEventListener("click", handleClick, true);
          doc.addEventListener("visibilitychange", function() {
            handleVisibility("visibility", null);
          }, true);
          doc.addEventListener("submit", handleSubmit, true);
          if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", function() {
            captureBaseline();
          }, { once: true });
          else setTimeoutFn(captureBaseline, 0);
        }
        if (win && typeof win.addEventListener === "function") {
          win.addEventListener("blur", function(ev) {
            handleVisibility("blur", ev);
          }, true);
          win.addEventListener("focus", function(ev) {
            handleVisibility("focus", ev);
          }, true);
        }
        if (win && typeof win.addEventListener === "function" && !(doc && typeof doc.addEventListener === "function")) {
          win.addEventListener("click", handleClick, true);
        }
      } catch (err) {
      }
      try {
        if (MO && doc) {
          observer = new MO(function(records) {
            handleMutations(records);
          });
          const root = doc.documentElement || doc;
          observer.observe(root, { childList: true, subtree: true });
        }
      } catch (err) {
        observer = null;
      }
      try {
        if (PO && perf) {
          po = new PO(function(list) {
            try {
              handleResourceEntries(list && typeof list.getEntries === "function" ? list.getEntries() : []);
            } catch (err) {
            }
          });
          po.observe({ entryTypes: ["resource"] });
        }
      } catch (err) {
        po = null;
      }
    }
    function snapshot() {
      try {
        const outEv = [];
        for (let i = 0; i < events.length; i++) {
          try {
            outEv.push(JSON.parse(JSON.stringify(events[i])));
          } catch (err) {
          }
        }
        let baseCopy = null;
        if (baseline) baseCopy = { at: baseline.at, elements: baseline.elements, links: baseline.links, dlEntries: baseline.dlEntries, textLen: baseline.textLen };
        return {
          v: 1,
          host: pageHost,
          baseline: baseCopy,
          events: outEv,
          truncated: !!truncated,
          degraded: !!counts.degraded,
          stats: { events: outEv.length, dropped: counts.dropped, skippedCap: counts.skippedCap, observerCalls: counts.observerCalls, added: counts.totalAdded, workMs: Math.round(counts.workMs), degraded: !!counts.degraded }
        };
      } catch (err) {
        return { v: 1, host: pageHost, baseline: null, events: [], truncated: true };
      }
    }
    function reset() {
      try {
        if (domTimer) {
          clearTimeoutFn(domTimer);
          domTimer = null;
        }
        events = [];
        pending = { added: 0, hidden: 0, iframes: 0, scripts: 0, anchors: 0, dlAnchors: 0 };
        baseline = null;
        truncated = false;
        seq = 0;
        revision++;
        counts.dropped = 0;
        counts.skippedCap = 0;
        counts.observerCalls = 0;
        counts.totalAdded = 0;
        counts.workMs = 0;
        counts.degraded = false;
        lastDomAt = -9999;
      } catch (err) {
      }
    }
    return {
      install,
      snapshot,
      reset,
      revision: function() {
        try {
          return revision;
        } catch (err) {
          return 0;
        }
      },
      captureBaseline,
      _handleClick: handleClick,
      _handleMutations: handleMutations,
      _flushDom: flushDom,
      _handleResourceEntries: handleResourceEntries,
      _handleVisibility: handleVisibility,
      _handleSubmit: handleSubmit
    };
  }

  // src/app/content/behavior-probe/index.js
  var KEY2 = "sfBehaviorProbe";
  var FLAG = "sfBehaviorProbeOn";
  var MAX_SHADOWS = 20;
  var SAME_SIG_MS = 8e3;
  var MAX_HOST = 80;
  function createBehaviorProbe(env) {
    const e = env || {};
    const storage2 = e.storageLocal || null;
    const now = typeof e.now === "function" ? e.now : function() {
      return Date.now();
    };
    let lastSig = "";
    let lastAt = -1e15;
    let busy = false;
    let pending = null;
    function writeOne(info, done) {
      try {
        const shadow = Array.isArray(info.shadow) ? info.shadow : [];
        const stats = info.stats && typeof info.stats === "object" ? info.stats : {};
        const degraded = info.degraded === true || stats.degraded === true;
        const truncated = info.truncated === true || stats.truncated === true;
        const host = String(info.host || "").toLowerCase().slice(0, MAX_HOST);
        const sig = shadow.map(function(s) {
          return String(s && s.id || "");
        }).sort().join(",") + "|" + (degraded ? "D" : "") + (truncated ? "T" : "");
        const t = now();
        if (sig === lastSig && t - lastAt < SAME_SIG_MS) {
          done();
          return;
        }
        lastSig = sig;
        lastAt = t;
        storage2.get({ [KEY2]: null, [FLAG]: false }, function(r) {
          try {
            const flagOn = !!(r && r[FLAG] === true);
            const hasShadow = shadow.length > 0;
            if (!flagOn && !hasShadow && !degraded && !truncated) {
              done();
              return;
            }
            const rec = r && r[KEY2] && typeof r[KEY2] === "object" ? r[KEY2] : {};
            const perf = rec.perf && typeof rec.perf === "object" ? rec.perf : {};
            const nextPerf = {
              samples: (Number(perf.samples) || 0) + 1,
              shadowSamples: (Number(perf.shadowSamples) || 0) + (hasShadow ? 1 : 0),
              degraded: (Number(perf.degraded) || 0) + (degraded ? 1 : 0),
              truncated: (Number(perf.truncated) || 0) + (truncated ? 1 : 0),
              maxEvents: Math.max(Number(perf.maxEvents) || 0, Number(stats.events) || 0),
              maxWorkMs: Math.max(Number(perf.maxWorkMs) || 0, Number(stats.workMs) || 0),
              maxObserverCalls: Math.max(Number(perf.maxObserverCalls) || 0, Number(stats.observerCalls) || 0),
              last: t
            };
            let list = Array.isArray(rec.shadows) ? rec.shadows.slice() : [];
            for (let i = 0; i < shadow.length; i++) {
              const id = String(shadow[i] && shadow[i].id || "");
              if (!id) continue;
              const hit = list.filter(function(it) {
                return it && it.id === id && it.host === host;
              })[0];
              if (hit) {
                hit.count = (Number(hit.count) || 1) + 1;
                hit.last = t;
              } else {
                list.unshift({ id, host, count: 1, first: t, last: t });
              }
            }
            list.sort(function(a, b) {
              return (Number(b.last) || 0) - (Number(a.last) || 0);
            });
            storage2.set({ [KEY2]: { v: 1, perf: nextPerf, shadows: list.slice(0, MAX_SHADOWS) } });
          } catch (err) {
          }
          done();
        });
      } catch (err) {
        try {
          done();
        } catch (e2) {
        }
      }
    }
    function note(info) {
      if (!storage2 || !info) return;
      if (busy) {
        pending = info;
        return;
      }
      busy = true;
      writeOne(info, function() {
        busy = false;
        if (pending) {
          const p = pending;
          pending = null;
          note(p);
        }
      });
    }
    return { note, KEY: KEY2, FLAG };
  }

  // src/data/oss-endpoints.js
  var OSS_PUBLIC_ENDPOINTS = [
    // ── 公共云 · 亚太-中国（外网）──
    "oss-cn-hangzhou.aliyuncs.com",
    "oss-cn-shanghai.aliyuncs.com",
    "oss-cn-wuhan-lr.aliyuncs.com",
    "oss-cn-qingdao.aliyuncs.com",
    "oss-cn-beijing.aliyuncs.com",
    "oss-cn-zhangjiakou.aliyuncs.com",
    "oss-cn-huhehaote.aliyuncs.com",
    "oss-cn-wulanchabu.aliyuncs.com",
    "oss-cn-shenzhen.aliyuncs.com",
    "oss-cn-heyuan.aliyuncs.com",
    "oss-cn-guangzhou.aliyuncs.com",
    "oss-cn-chengdu.aliyuncs.com",
    "oss-cn-zhongwei.aliyuncs.com",
    "oss-cn-hongkong.aliyuncs.com",
    // 无地域属性
    "oss-rg-china-mainland.aliyuncs.com",
    // ── 公共云 · 双栈（<region>.oss.aliyuncs.com；无该列的地域不列）──
    "cn-hangzhou.oss.aliyuncs.com",
    "cn-shanghai.oss.aliyuncs.com",
    "cn-qingdao.oss.aliyuncs.com",
    "cn-beijing.oss.aliyuncs.com",
    "cn-zhangjiakou.oss.aliyuncs.com",
    "cn-huhehaote.oss.aliyuncs.com",
    "cn-wulanchabu.oss.aliyuncs.com",
    "cn-shenzhen.oss.aliyuncs.com",
    "cn-heyuan.oss.aliyuncs.com",
    "cn-guangzhou.oss.aliyuncs.com",
    "cn-chengdu.oss.aliyuncs.com",
    "cn-hongkong.oss.aliyuncs.com",
    // ── 公共云 · 亚太-其他（外网）──
    "oss-ap-northeast-1.aliyuncs.com",
    "oss-ap-northeast-2.aliyuncs.com",
    "oss-ap-southeast-1.aliyuncs.com",
    "oss-ap-southeast-3.aliyuncs.com",
    "oss-ap-southeast-5.aliyuncs.com",
    "oss-ap-southeast-6.aliyuncs.com",
    "oss-ap-southeast-7.aliyuncs.com",
    "oss-ap-southeast-8.aliyuncs.com",
    // ── 公共云 · 欧洲与美洲、中东（外网）──
    "oss-sa-east-1.aliyuncs.com",
    "oss-eu-central-1.aliyuncs.com",
    "oss-eu-west-1.aliyuncs.com",
    "oss-us-west-1.aliyuncs.com",
    "oss-us-east-1.aliyuncs.com",
    "oss-na-south-1.aliyuncs.com",
    "oss-eu-west-2.aliyuncs.com",
    "oss-eu-west-3.aliyuncs.com",
    "oss-me-east-1.aliyuncs.com",
    // 海外双栈（截图仅 eu-central-1 有）
    "eu-central-1.oss.aliyuncs.com",
    // ── 金融云 · 外网 ──
    "oss-cn-hzfinance.aliyuncs.com",
    "oss-cn-shanghai-finance-1-pub.aliyuncs.com",
    "oss-cn-szfinance.aliyuncs.com",
    "oss-cn-beijing-finance-1-pub.aliyuncs.com",
    // 金融云双栈
    "cn-hangzhou-finance.oss.aliyuncs.com",
    "cn-shanghai-finance.oss.aliyuncs.com",
    "cn-shenzhen-finance.oss.aliyuncs.com",
    // ── 政务云 · 外网 ──
    "oss-cn-north-2-gov-1.aliyuncs.com",
    "cn-north-2-gov-1.oss.aliyuncs.com"
  ];
  var OSS_INTERNAL_ENDPOINTS = [
    // 公共云 · 中国
    "oss-cn-hangzhou-internal.aliyuncs.com",
    "oss-cn-shanghai-internal.aliyuncs.com",
    "oss-cn-wuhan-lr-internal.aliyuncs.com",
    "oss-cn-qingdao-internal.aliyuncs.com",
    "oss-cn-beijing-internal.aliyuncs.com",
    "oss-cn-zhangjiakou-internal.aliyuncs.com",
    "oss-cn-huhehaote-internal.aliyuncs.com",
    "oss-cn-wulanchabu-internal.aliyuncs.com",
    "oss-cn-shenzhen-internal.aliyuncs.com",
    "oss-cn-heyuan-internal.aliyuncs.com",
    "oss-cn-guangzhou-internal.aliyuncs.com",
    "oss-cn-chengdu-internal.aliyuncs.com",
    "oss-cn-zhongwei-internal.aliyuncs.com",
    "oss-cn-hongkong-internal.aliyuncs.com",
    // 公共云 · 海外
    "oss-ap-northeast-1-internal.aliyuncs.com",
    "oss-ap-northeast-2-internal.aliyuncs.com",
    "oss-ap-southeast-1-internal.aliyuncs.com",
    "oss-ap-southeast-3-internal.aliyuncs.com",
    "oss-ap-southeast-5-internal.aliyuncs.com",
    "oss-ap-southeast-6-internal.aliyuncs.com",
    "oss-ap-southeast-7-internal.aliyuncs.com",
    "oss-ap-southeast-8-internal.aliyuncs.com",
    "oss-sa-east-1-internal.aliyuncs.com",
    "oss-eu-central-1-internal.aliyuncs.com",
    "oss-eu-west-1-internal.aliyuncs.com",
    "oss-eu-west-2-internal.aliyuncs.com",
    "oss-eu-west-3-internal.aliyuncs.com",
    "oss-us-west-1-internal.aliyuncs.com",
    "oss-us-east-1-internal.aliyuncs.com",
    "oss-na-south-1-internal.aliyuncs.com",
    "oss-me-east-1-internal.aliyuncs.com",
    // 金融云 · 外网对应的内网
    "oss-cn-hzfinance-internal.aliyuncs.com",
    "oss-cn-shanghai-finance-1-pub-internal.aliyuncs.com",
    "oss-cn-szfinance-internal.aliyuncs.com",
    "oss-cn-beijing-finance-1-pub-internal.aliyuncs.com",
    // 金融云 · 内网环境
    "oss-cn-hzjbp-a-internal.aliyuncs.com",
    "oss-cn-hzjbp-b-internal.aliyuncs.com",
    "oss-cn-shanghai-finance-1-internal.aliyuncs.com",
    "oss-cn-shenzhen-finance-1-internal.aliyuncs.com",
    "oss-cn-beijing-finance-1-internal.aliyuncs.com",
    // 政务云 · 内网
    "oss-cn-north-2-gov-1-internal.aliyuncs.com"
  ];

  // src/data/oss-lure-terms.js
  var OSS_LURE_BRAND_TERMS = [
    "wechat",
    "weixin",
    "wx",
    "wxwork",
    "wecom",
    "dingtalk",
    "ding",
    "dingding",
    "qq",
    "tencent",
    "tencentmeeting",
    "wemeet",
    "feishu",
    "lark",
    "bytedance",
    "chrome",
    "google",
    "edge",
    "microsoft",
    "firefox",
    "mozilla",
    "360",
    "huorong",
    "wps",
    "office",
    "kingdee",
    "yonyou",
    "erp",
    "todesk",
    "sunlogin",
    "anydesk",
    "teamviewer",
    "alipay",
    "unionpay",
    "icbc",
    "ccb",
    "boc",
    "abchina",
    "cmb",
    "bank",
    "chrome-update",
    "wechat-setup"
  ];
  var OSS_LURE_ACTION_TERMS = [
    "update",
    "upgrade",
    "setup",
    "install",
    "installer",
    "download",
    "dl",
    "client",
    "driver",
    "patch",
    "full",
    "latest",
    "new"
  ];
  var OSS_LURE_SCENARIO_TERMS = [
    "invoice",
    "fapiao",
    "duizhang",
    "bill",
    "statement",
    "report",
    "salary",
    "wage",
    "bonus",
    "tax",
    "subsidy",
    "notice",
    "tongzhi",
    "contract",
    "resume",
    "claim",
    "reimburse",
    "payment",
    "finance",
    "account",
    "center",
    "erp",
    "oa"
  ];

  // src/domain/engine/temp-bucket.js
  var MAX_CANDIDATES3 = 240;
  var MAX_LINKS2 = 200;
  var MAX_SCRIPTS3 = 30;
  var MAX_SCRIPT_CHARS2 = 2e4;
  var MAX_HTML_CHARS = 3e5;
  var ENDPOINTS = OSS_PUBLIC_ENDPOINTS.map((s) => String(s).toLowerCase()).sort((a, b) => b.length - a.length);
  var BRAND_SET = new Set(OSS_LURE_BRAND_TERMS.map((s) => String(s).toLowerCase()));
  var ACTION_SET = new Set(OSS_LURE_ACTION_TERMS.map((s) => String(s).toLowerCase()));
  var SCENARIO_SET = new Set(OSS_LURE_SCENARIO_TERMS.map((s) => String(s).toLowerCase()));
  var BRAND_LONG = OSS_LURE_BRAND_TERMS.filter((s) => String(s).length >= 4).map((s) => String(s).toLowerCase());
  var ACTION_LONG = OSS_LURE_ACTION_TERMS.filter((s) => String(s).length >= 4).map((s) => String(s).toLowerCase());
  var PAYLOAD_EXT_RE2 = /\.(?:exe|msi|msix|scr|com|pif|bat|cmd|vbs|js|hta|lnk|ps1|jar|apk|zip|rar|7z|tar|gz|tgz|iso|img|dmg|pkg|bin)$/i;
  var RESOURCE_EXT_RE = /\.(?:jpe?g|png|gif|webp|svg|ico|css|js|map|mp3|mp4|m4a|ogg|wav|flac|woff2?|ttf|otf|eot)$/i;
  var DL_TEXT_RE2 = /下载|download|安装|安装包|电脑版|客户端|立即获取/i;
  var DL_SRC_DL_RE = /download|dl\/|\/dl(?:[/?]|$)|dsluc|dsnw|type=download|action=download|setup|install/i;
  var DL_PATH_RE2 = /(?:^|\/)(?:download|downloads|dl|go|goto|jump|redirect|redir|out|link|click|event|transfer)(?:\/|$)|dsluc|dsnw|download\.php|type=download|action=download/i;
  var GOTO_PATH_RE = /(?:^|\/)(?:go|goto|jump|redirect|redir|out|link|click|event|transfer)(?:\/|$)/i;
  var GOTO_QUERY_RE = /(?:^|[?&])(?:url|u|target|to|redirect|redir|jump|link|t)=(?:https?%3a|https?:|%2f|\/)/i;
  function _decodeSafe(s) {
    try {
      return decodeURIComponent(String(s || ""));
    } catch (e) {
      return String(s || "");
    }
  }
  function _parseHttp(raw, base) {
    let s = String(raw || "").trim();
    if (!s) return null;
    s = s.replace(/&amp;/gi, "&");
    if (/[\\\u0000-\u001f\u007f]/.test(s) || /\s/.test(s)) return null;
    let u = null;
    try {
      u = new URL(s, base);
    } catch (e) {
      return null;
    }
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    try {
      if (u.username || u.password) return null;
    } catch (e) {
      return null;
    }
    return u;
  }
  var B64_ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function _b64Decode(str) {
    let s = String(str || "").replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
    if (!s || s.length < 8 || /[^A-Za-z0-9+/]/.test(s)) return "";
    let out = "", bits = 0, acc = 0;
    for (let i = 0; i < s.length; i++) {
      const v = B64_ALPHA.indexOf(s.charAt(i));
      if (v < 0) return "";
      acc = acc << 6 | v;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        out += String.fromCharCode(acc >> bits & 255);
      }
    }
    return out;
  }
  function _urlsInText(txt, out, cap2) {
    const re = /https?:\/\/[^\s"'<>\\]+/ig;
    let m, guard = 0;
    while ((m = re.exec(String(txt || ""))) && guard++ < 200 && out.length < cap2) {
      out.push(m[0].replace(/[.,;]+$/, ""));
    }
  }
  function _isGotoUrl(u) {
    const p = u.pathname || "";
    if (GOTO_PATH_RE.test(p)) return true;
    if (GOTO_QUERY_RE.test(u.search || "")) return true;
    const h = (u.hash || "").replace(/^#\/?[^?]*\??/, "");
    if (h && /(?:^|[&])(?:url|u|target|to|redirect|redir|jump|link|t)=/i.test(h)) return true;
    return false;
  }
  function _gotoTargets(u) {
    const out = [];
    const add = function(x) {
      const v = String(x || "").trim();
      if (!v || out.length >= 8) return;
      if (out.indexOf(v) === -1) out.push(v);
    };
    const scan = function(rawVal) {
      const v = String(rawVal || "");
      if (!v || out.length >= 8) return;
      const dv = _decodeSafe(v);
      if (/^https?:\/\//i.test(dv)) {
        add(dv);
        return;
      }
      if (/^https?:\/\//i.test(v)) {
        add(v);
        return;
      }
      const pieces = v.indexOf(".") >= 0 ? v.split(".") : [v];
      for (let i = 0; i < pieces.length && out.length < 8; i++) {
        const p = pieces[i];
        if (p.length < 12 || p.length > 4096) continue;
        const txt = _b64Decode(p);
        if (!txt) continue;
        _urlsInText(txt, out, 8);
      }
    };
    try {
      u.searchParams.forEach(function(val) {
        scan(val);
      });
    } catch (e) {
    }
    if (u.hash && u.hash.length > 1) {
      const h = u.hash.replace(/^#\/?[^?]*\??/, "");
      try {
        new URLSearchParams(h).forEach(function(val) {
          scan(val);
        });
      } catch (e) {
      }
    }
    return out;
  }
  function _extractFromText(text, kind, out, cap2) {
    const s = String(text || "");
    const reAbs = /https?:\/\/[^\s"'<>\\)\]}]+/ig;
    let m, guard = 0;
    while ((m = reAbs.exec(s)) && guard++ < 300 && out.length < cap2) {
      out.push({ raw: m[0].replace(/[.,;]+$/, ""), kind, text: "" });
    }
    const reRel = /['"](\/(?:go|goto|jump|redirect|redir|out|link|click|event|transfer|dl|download)(?:\/[^'"\s<>]{0,200})?)['"]/gi;
    guard = 0;
    while ((m = reRel.exec(s)) && guard++ < 200 && out.length < cap2) {
      out.push({ raw: m[1], kind, text: "" });
    }
  }
  function _collectCandidates(data) {
    const out = [];
    const push = function(raw, kind, text) {
      if (!raw || out.length >= MAX_CANDIDATES3) return;
      const s = String(raw).trim();
      if (!s) return;
      out.push({ raw: s, kind, text: String(text || "") });
    };
    const links = data.links || [];
    for (let i = 0; i < links.length && i < MAX_LINKS2; i++) {
      const l = links[i] || {};
      push(l.href, "link", l.text || "");
    }
    const iframes = data.iframeSrcs || [];
    for (let i = 0; i < iframes.length && i < 20; i++) push(iframes[i], "iframe", "");
    const metas = data.metaRefreshUrls || [];
    for (let i = 0; i < metas.length && i < 20; i++) {
      const it = metas[i];
      push(it && typeof it === "object" ? it.url : it, "meta", "");
    }
    const scripts = data.scripts || [];
    const fromScript = [];
    for (let i = 0; i < scripts.length && i < MAX_SCRIPTS3; i++) {
      _extractFromText(String(scripts[i] || "").slice(0, MAX_SCRIPT_CHARS2), "script", fromScript, MAX_CANDIDATES3);
    }
    fromScript.forEach(function(x) {
      push(x.raw, x.kind, "");
    });
    const html = String(data.html || "").slice(0, MAX_HTML_CHARS);
    if (html && (/aliyuncs\.com/i.test(html) || /(?:go|goto|jump|redirect|dsluc|dsnw)/i.test(html))) {
      const fromHtml = [];
      _extractFromText(html, "html", fromHtml, 120);
      fromHtml.forEach(function(x) {
        push(x.raw, x.kind, "");
      });
    }
    return out;
  }
  function _dlEligibleFilename(u, cand) {
    const decodedPath = _decodeSafe(u.pathname || "");
    const segs = decodedPath.split("/").filter(Boolean);
    const filename = segs.length ? segs[segs.length - 1] : "";
    const srcDl = DL_TEXT_RE2.test(cand.text || "") || DL_SRC_DL_RE.test(cand.sourcePath || "");
    if (filename && RESOURCE_EXT_RE.test(filename)) {
      if (!PAYLOAD_EXT_RE2.test(filename)) return null;
      if (!srcDl) return null;
    }
    const targetDl = PAYLOAD_EXT_RE2.test(filename) || PAYLOAD_EXT_RE2.test(decodedPath) || DL_PATH_RE2.test(decodedPath + _decodeSafe(u.search || ""));
    if (!targetDl && !srcDl) return null;
    return filename;
  }
  var PUBLIC_EP_SET = new Set(OSS_PUBLIC_ENDPOINTS.map((x) => String(x).toLowerCase()));
  var INTERNAL_EP_SET = new Set(OSS_INTERNAL_ENDPOINTS.map((x) => String(x).toLowerCase()));
  function _broadUnlistedOss(host) {
    const h = String(host || "").toLowerCase().replace(/\.$/, "");
    if (!h.endsWith(".aliyuncs.com")) return null;
    const labels = h.split(".");
    if (labels.length < 4) return null;
    const bucket = labels[0];
    if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket)) return null;
    const epLabels = labels.slice(1, -2);
    if (!epLabels.length) return null;
    const normal = epLabels.length === 1 && /^oss-[a-z0-9-]+$/.test(epLabels[0]);
    const dual = epLabels.length === 2 && epLabels[1] === "oss" && /^[a-z0-9-]+$/.test(epLabels[0]);
    if (!normal && !dual) return null;
    const endpoint = labels.slice(1).join(".");
    if (PUBLIC_EP_SET.has(endpoint) || INTERNAL_EP_SET.has(endpoint)) return null;
    if (/-internal$/.test(endpoint) || /\.internal\./.test(endpoint)) return null;
    return { host: h, bucket, endpoint };
  }
  function findUnlistedOssTargets(data) {
    const d = data || {};
    const base = "https://" + (String(d.hostname || "") || "example.invalid") + "/";
    const cands = _collectCandidates(d);
    const out = [];
    const seen = /* @__PURE__ */ new Set();
    for (let i = 0; i < cands.length; i++) {
      const c = cands[i];
      if (!c || !c.raw) continue;
      let found = null;
      try {
        const u = _parseHttp(c.raw, base);
        if (!u) continue;
        const host = (u.hostname || "").toLowerCase().replace(/\.$/, "");
        const direct = _broadUnlistedOss(host);
        if (direct) {
          if (_dlEligibleFilename(u, c) !== null) found = direct;
        } else if (_isGotoUrl(u)) {
          const targets = _gotoTargets(u);
          for (let j = 0; j < targets.length; j++) {
            const tu = _parseHttp(targets[j], base);
            if (!tu) continue;
            const th = (tu.hostname || "").toLowerCase().replace(/\.$/, "");
            const info = _broadUnlistedOss(th);
            if (!info) continue;
            if (_dlEligibleFilename(tu, { text: c.text, sourcePath: (u.pathname || "") + (u.search || "") }) !== null) {
              found = info;
              break;
            }
          }
        }
      } catch (e) {
        found = null;
      }
      if (!found) continue;
      const key = found.host + "|" + found.endpoint;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(found);
      if (out.length >= 12) break;
    }
    return out;
  }

  // src/data/brand-pool.js
  var BRAND_POOL_CATALOG = [
    // ---------- 国内常见软件（模板站最常仿冒的下载类产品） ----------
    {
      id: "netease-music",
      vendor: "netease",
      zh: "网易云音乐",
      en: "NetEase Cloud Music",
      terms: ["网易云音乐", "网易云", "163音乐", "cloudmusic", "music163", "netease cloud music", "wangyiyun", "163music"]
    },
    {
      id: "netease-mail",
      vendor: "netease",
      zh: "网易邮箱",
      en: "NetEase Mail",
      terms: ["网易邮箱", "网易邮箱大师", "163邮箱", "网易免费邮箱"]
    },
    {
      id: "netease-uu",
      vendor: "netease",
      zh: "网易UU加速器",
      en: "NetEase UU",
      terms: ["网易uu", "uu加速器", "网易uu加速器", "网易uu远程"]
    },
    {
      id: "netease-mumu",
      vendor: "netease",
      zh: "MuMu模拟器",
      en: "MuMu Player",
      terms: ["mumu模拟器", "mumu", "网易模拟器"]
    },
    {
      id: "netease-youdao",
      vendor: "netease",
      zh: "有道词典",
      en: "Youdao Dictionary",
      terms: ["有道词典", "有道翻译", "网易有道", "youdao"]
    },
    { id: "todesk", vendor: "todesk", zh: "ToDesk", en: "ToDesk", terms: ["todesk"] },
    {
      id: "sunlogin",
      vendor: "oray",
      zh: "向日葵远程控制",
      en: "Sunlogin",
      terms: ["向日葵远程控制", "向日葵远程", "向日葵", "sunlogin", "oray"]
    },
    { id: "wechat", vendor: "tencent", zh: "微信", en: "WeChat", terms: ["微信", "wechat", "weixin"] },
    { id: "wecom", vendor: "tencent", zh: "企业微信", en: "WeCom", terms: ["企业微信", "wecom"] },
    { id: "qq", vendor: "tencent", zh: "QQ", en: "QQ", terms: ["qq音乐", "qq浏览器", "qq影音", "qq电脑管家", "qq输入法", "qq拼音", "腾讯qq", "qq游戏"] },
    { id: "tencent-meeting", vendor: "tencent", zh: "腾讯会议", en: "Tencent Meeting", terms: ["腾讯会议", "tencent meeting", "vooV meeting"] },
    { id: "tencent-video", vendor: "tencent", zh: "腾讯视频", en: "Tencent Video", terms: ["腾讯视频", "qq视频", "tencent video"] },
    { id: "tencent-docs", vendor: "tencent", zh: "腾讯文档", en: "Tencent Docs", terms: ["腾讯文档", "tencent docs"] },
    { id: "tencent-pc-manager", vendor: "tencent", zh: "腾讯电脑管家", en: "Tencent PC Manager", terms: ["腾讯电脑管家", "腾讯管家", "电脑管家"] },
    { id: "wegame", vendor: "tencent", zh: "WeGame", en: "WeGame", terms: ["wegame", "腾讯游戏平台"] },
    { id: "tencent-appstore", vendor: "tencent", zh: "应用宝", en: "Yingyongbao", terms: ["应用宝", "yingyongbao"] },
    { id: "taobao", vendor: "alibaba", zh: "淘宝", en: "Taobao", terms: ["淘宝", "taobao", "天猫", "tmall"] },
    { id: "alipay", vendor: "alibaba", zh: "支付宝", en: "Alipay", terms: ["支付宝", "alipay"] },
    { id: "dingtalk", vendor: "alibaba", zh: "钉钉", en: "DingTalk", terms: ["钉钉", "dingtalk", "dingding"] },
    { id: "aliyundrive", vendor: "alibaba", zh: "阿里云盘", en: "Aliyun Drive", terms: ["阿里云盘", "aliyundrive", "阿里云"] },
    { id: "quark", vendor: "alibaba", zh: "夸克网盘", en: "Quark", terms: ["夸克网盘", "夸克云盘", "夸克", "quark"] },
    { id: "baidupan", vendor: "baidu", zh: "百度网盘", en: "Baidu Netdisk", terms: ["百度网盘", "百度云盘", "百度云", "baidupan", "baiduyun"] },
    { id: "baidu-input", vendor: "baidu", zh: "百度输入法", en: "Baidu Input", terms: ["百度输入法", "百度拼音"] },
    { id: "baidu-map", vendor: "baidu", zh: "百度地图", en: "Baidu Maps", terms: ["百度地图", "baidu map"] },
    { id: "baidu", vendor: "baidu", zh: "百度", en: "Baidu", terms: ["百度", "baidu"] },
    { id: "douyin", vendor: "bytedance", zh: "抖音", en: "Douyin", terms: ["抖音", "douyin", "抖音音乐"] },
    { id: "feishu", vendor: "bytedance", zh: "飞书", en: "Feishu", terms: ["飞书", "feishu", "lark"] },
    { id: "jianying", vendor: "bytedance", zh: "剪映", en: "CapCut", terms: ["剪映", "capcut"] },
    { id: "xigua", vendor: "bytedance", zh: "西瓜视频", en: "Xigua Video", terms: ["西瓜视频", "ixigua"] },
    { id: "toutiao", vendor: "bytedance", zh: "今日头条", en: "Toutiao", terms: ["今日头条", "toutiao", "头条"] },
    {
      id: "wps",
      vendor: "kingsoft",
      zh: "WPS Office",
      en: "WPS Office",
      terms: ["wps office", "wps", "金山办公", "金山文档", "金山打字通"]
    },
    { id: "kingsoft-antivirus", vendor: "kingsoft", zh: "金山毒霸", en: "Kingsoft Antivirus", terms: ["金山毒霸", "毒霸", "duba", "ijinshan"] },
    {
      id: "360-safe",
      vendor: "360",
      zh: "360安全卫士",
      en: "360 Total Security",
      terms: ["360安全卫士", "360杀毒", "360安全中心", "360系统急救箱", "360急救箱", "360手机卫士", "360驱动大师", "360沙箱", "360sandbox"]
    },
    { id: "360-browser", vendor: "360", zh: "360浏览器", en: "360 Browser", terms: ["360浏览器", "360安全浏览器", "360极速浏览器"] },
    { id: "360-zip", vendor: "360", zh: "360压缩", en: "360 Zip", terms: ["360压缩", "360yasuo"] },
    { id: "xunlei", vendor: "xunlei", zh: "迅雷", en: "Xunlei", terms: ["迅雷", "xunlei", "thunder"] },
    { id: "ludashi", vendor: "ludashi", zh: "鲁大师", en: "LuDaShi", terms: ["鲁大师", "ludashi"] },
    { id: "drivergenius", vendor: "drivergenius", zh: "驱动精灵", en: "DriverGenius", terms: ["驱动精灵", "drivergenius"] },
    { id: "drivelife", vendor: "drivelife", zh: "驱动人生", en: "DriveTheLife", terms: ["驱动人生", "drivethelife"] },
    { id: "qudongzongcai", vendor: "qudongzongcai", zh: "驱动总裁", en: "Driver CEO", terms: ["驱动总裁"] },
    { id: "2345", vendor: "2345", zh: "2345软件", en: "2345", terms: ["2345浏览器", "2345好压", "2345看图王", "2345软件管家"] },
    { id: "sogou-input", vendor: "sogou", zh: "搜狗输入法", en: "Sogou Input", terms: ["搜狗输入法", "搜狗拼音", "搜狗输入", "sogou"] },
    { id: "sogou-browser", vendor: "sogou", zh: "搜狗浏览器", en: "Sogou Browser", terms: ["搜狗浏览器", "搜狗翻译"] },
    { id: "iflytek-input", vendor: "iflytek", zh: "讯飞输入法", en: "iFlytek Input", terms: ["讯飞输入法", "讯飞语音", "科大讯飞", "讯飞星火", "xunfei"] },
    { id: "huorong", vendor: "huorong", zh: "火绒安全", en: "Huorong Security", terms: ["火绒安全", "火绒", "huorong"] },
    { id: "kaspersky", vendor: "kaspersky", zh: "卡巴斯基", en: "Kaspersky", terms: ["卡巴斯基", "kaspersky"] },
    { id: "115drive", vendor: "115", zh: "115网盘", en: "115 Cloud", terms: ["115网盘", "115云盘"] },
    { id: "tianyi-drive", vendor: "chinatelecom", zh: "天翼云盘", en: "Tianyi Cloud", terms: ["天翼云盘", "天翼云", "tianyi"] },
    { id: "lanzou", vendor: "lanzou", zh: "蓝奏云", en: "Lanzou Cloud", terms: ["蓝奏云", "lanzou"] },
    { id: "jianguoyun", vendor: "jianguoyun", zh: "坚果云", en: "Nutstore", terms: ["坚果云", "jianguoyun"] },
    { id: "youku", vendor: "youku", zh: "优酷", en: "Youku", terms: ["优酷", "youku"] },
    { id: "iqiyi", vendor: "iqiyi", zh: "爱奇艺", en: "iQIYI", terms: ["爱奇艺", "iqiyi", "奇艺"] },
    { id: "bilibili", vendor: "bilibili", zh: "哔哩哔哩", en: "Bilibili", terms: ["哔哩哔哩", "bilibili", "b站"] },
    { id: "mgtv", vendor: "mgtv", zh: "芒果TV", en: "Mango TV", terms: ["芒果tv", "芒果台", "mangguo", "mgtv"] },
    { id: "kugou", vendor: "kugou", zh: "酷狗音乐", en: "Kugou Music", terms: ["酷狗音乐", "酷狗", "kugou"] },
    { id: "kuwo", vendor: "kuwo", zh: "酷我音乐", en: "Kuwo Music", terms: ["酷我音乐", "酷我", "kuwo"] },
    { id: "kuaishou", vendor: "kuaishou", zh: "快手", en: "Kuaishou", terms: ["快手", "kuaishou"] },
    { id: "ldplayer", vendor: "ldplayer", zh: "雷电模拟器", en: "LDPlayer", terms: ["雷电模拟器", "ldplayer"] },
    { id: "bluestacks", vendor: "bluestacks", zh: "蓝叠模拟器", en: "BlueStacks", terms: ["蓝叠模拟器", "蓝叠", "bluestacks"] },
    { id: "tbtool", vendor: "tbtool", zh: "图吧工具箱", en: "Tuba Toolbox", terms: ["图吧工具箱", "tbtool", "图拉丁吧工具箱"] },
    { id: "wepe", vendor: "wepe", zh: "微PE工具箱", en: "WePE", terms: ["微pe工具箱", "微pe", "weipe"] },
    // ---------- 海外常见软件 / 工具 ----------
    {
      id: "ms-office",
      vendor: "microsoft",
      zh: "Microsoft Office",
      en: "Microsoft Office",
      terms: ["microsoft office", "ms office", "office", "word", "excel", "powerpoint", "outlook", "onenote", "onedrive", "microsoft 365", "office365"]
    },
    {
      id: "ms-edge",
      vendor: "microsoft",
      zh: "Microsoft Edge",
      en: "Microsoft Edge",
      terms: ["microsoft edge", "edge浏览器", "微软edge", "微软edge浏览器"]
    },
    { id: "ms-teams", vendor: "microsoft", zh: "Microsoft Teams", en: "Microsoft Teams", terms: ["microsoft teams", "微软teams"] },
    { id: "ms-windows", vendor: "microsoft", zh: "Windows", en: "Windows", terms: ["windows 11", "windows 10", "windows系统", "win11", "win10"] },
    {
      id: "chrome",
      vendor: "google",
      zh: "Google Chrome",
      en: "Google Chrome",
      terms: ["google chrome", "chrome浏览器", "chrome", "谷歌浏览器", "谷歌"]
    },
    // 2026-12-25：移除泛称 android / 安卓系统（下载站列表常见「安卓版」，会被误识别为声称品牌）
    { id: "firefox", vendor: "mozilla", zh: "Firefox", en: "Firefox", terms: ["firefox", "火狐浏览器", "火狐", "mozilla"] },
    { id: "adobe-ps", vendor: "adobe", zh: "Photoshop", en: "Photoshop", terms: ["photoshop", "premiere", "after effects", "acrobat", "illustrator", "lightroom", "adobe"] },
    { id: "autocad", vendor: "autodesk", zh: "AutoCAD", en: "AutoCAD", terms: ["autocad", "autodesk", "3ds max", "3dmax", "maya"] },
    { id: "jetbrains", vendor: "jetbrains", zh: "JetBrains IDE", en: "JetBrains IDE", terms: ["pycharm", "intellij", "webstorm", "datagrip", "jetbrains"] },
    { id: "teamviewer", vendor: "teamviewer", zh: "TeamViewer", en: "TeamViewer", terms: ["teamviewer"] },
    { id: "anydesk", vendor: "anydesk", zh: "AnyDesk", en: "AnyDesk", terms: ["anydesk"] },
    { id: "rustdesk", vendor: "rustdesk", zh: "RustDesk", en: "RustDesk", terms: ["rustdesk"] },
    { id: "idm", vendor: "idm", zh: "IDM 下载器", en: "Internet Download Manager", terms: ["internet download manager", "idm下载"] },
    { id: "qbittorrent", vendor: "qbittorrent", zh: "qBittorrent", en: "qBittorrent", terms: ["qbittorrent"] },
    { id: "bitcomet", vendor: "bitcomet", zh: "比特彗星", en: "BitComet", terms: ["比特彗星", "bitcomet"] },
    { id: "winrar", vendor: "winrar", zh: "WinRAR", en: "WinRAR", terms: ["winrar", "winzip"] },
    { id: "7zip", vendor: "7zip", zh: "7-Zip", en: "7-Zip", terms: ["7-zip", "7zip", "7z压缩"] },
    { id: "bandizip", vendor: "bandizip", zh: "Bandizip", en: "Bandizip", terms: ["bandizip"] },
    { id: "vlc", vendor: "vlc", zh: "VLC", en: "VLC", terms: ["vlc播放器", "vlc media player", "vlc"] },
    { id: "potplayer", vendor: "potplayer", zh: "PotPlayer", en: "PotPlayer", terms: ["potplayer"] },
    { id: "zoom", vendor: "zoom", zh: "Zoom", en: "Zoom", terms: ["zoom会议", "zoom视频"] },
    { id: "telegram", vendor: "telegram", zh: "Telegram", en: "Telegram", terms: ["telegram", "纸飞机"] },
    { id: "whatsapp", vendor: "whatsapp", zh: "WhatsApp", en: "WhatsApp", terms: ["whatsapp"] },
    { id: "steam", vendor: "valve", zh: "Steam", en: "Steam", terms: ["steam平台", "steam中国", "steam官方", "蒸汽平台"] },
    { id: "clash", vendor: "clash", zh: "Clash", en: "Clash", terms: ["clash verge", "clash for windows", "clash客户端", "clash"] },
    { id: "v2rayn", vendor: "v2rayn", zh: "v2rayN", en: "v2rayN", terms: ["v2rayn", "v2ray"] },
    { id: "flash-player", vendor: "flash", zh: "Flash Player", en: "Flash Player", terms: ["flash player", "flash中心", "flash大厅"] },
    { id: "cc-switch", vendor: "ccswitch", zh: "CC Switch", en: "CC Switch", terms: ["cc switch"] },
    { id: "pdf24", vendor: "pdf24", zh: "PDF24", en: "PDF24", terms: ["pdf24", "福昕pdf", "福昕阅读器", "foxit"] },
    { id: "everything", vendor: "voidtools", zh: "Everything", en: "Everything", terms: ["everything搜索", "voidtools", "everything文件搜索"] },
    { id: "geek", vendor: "geek", zh: "Geek Uninstaller", en: "Geek Uninstaller", terms: ["geek uninstaller"] },
    { id: "obs", vendor: "obs", zh: "OBS Studio", en: "OBS Studio", terms: ["obs studio", "obs直播"] },
    { id: "snipaste", vendor: "snipaste", zh: "Snipaste", en: "Snipaste", terms: ["snipaste"] },
    { id: "utools", vendor: "utools", zh: "uTools", en: "uTools", terms: ["utools"] }
  ];
  var BRAND_POOL_INSTALLER_EXT = [
    "exe",
    "msi",
    "msix",
    "apk",
    "dmg",
    "pkg",
    "zip",
    "rar",
    "7z",
    "tar",
    "gz"
  ];
  var BRAND_POOL_DOWNLOAD_TEXT_SRC = "下载|安装包|安装程序|客户端|电脑版|pc版|安装器|download|installer|setup";

  // src/domain/brand-pool/index.js
  var INSTALLER_RE = new RegExp("\\.(?:" + BRAND_POOL_INSTALLER_EXT.join("|") + ")(?:[?#]|$)", "i");
  var DOWNLOAD_TEXT_RE = new RegExp(BRAND_POOL_DOWNLOAD_TEXT_SRC, "i");
  var HEADING_RE = /<h[1-3]\b[^>]*>([\s\S]{0,240}?)<\/h[1-3]>/gi;
  var TAG_RE = /<[^>]*>/g;
  function isAsciiWordChar(ch) {
    if (!ch) return false;
    const c = ch.charCodeAt(0);
    return c >= 48 && c <= 57 || c >= 65 && c <= 90 || c >= 97 && c <= 122;
  }
  function termInText(tLower, termLower) {
    if (!tLower || !termLower) return false;
    let idx = tLower.indexOf(termLower);
    while (idx !== -1) {
      const before = idx > 0 ? tLower[idx - 1] : "";
      const after = idx + termLower.length < tLower.length ? tLower[idx + termLower.length] : "";
      const needB = isAsciiWordChar(termLower[0]);
      const needA = isAsciiWordChar(termLower[termLower.length - 1]);
      const okB = !needB || !isAsciiWordChar(before);
      const okA = !needA || !isAsciiWordChar(after);
      if (okB && okA) return true;
      idx = tLower.indexOf(termLower, idx + 1);
    }
    return false;
  }
  function matchCatalog(text, catalog) {
    const t = String(text || "").toLowerCase();
    if (!t) return null;
    let best = null;
    for (let i = 0; i < catalog.length; i++) {
      const e = catalog[i];
      const terms = e.terms || [];
      for (let j = 0; j < terms.length; j++) {
        const term = String(terms[j] || "").toLowerCase();
        if (!term) continue;
        if (termInText(t, term)) {
          if (!best || term.length > best.len) best = { brand: e.id, vendor: e.vendor, len: term.length };
        }
      }
    }
    return best;
  }
  function headingsOf(html) {
    const out = [];
    const s = String(html || "");
    if (!s) return out;
    HEADING_RE.lastIndex = 0;
    let m;
    while ((m = HEADING_RE.exec(s)) !== null && out.length < 6) {
      const text = String(m[1] || "").replace(TAG_RE, " ").replace(/\s+/g, " ").trim();
      if (text && text.length <= 120) out.push(text);
      if (m.index > 12e4) break;
    }
    return out;
  }
  function hrefBasename(href) {
    const s = String(href || "");
    if (!s) return "";
    let path = s.split("#")[0].split("?")[0];
    path = path.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/[^/]*/, "");
    const segs = path.split("/");
    for (let i = segs.length - 1; i >= 0; i--) {
      if (segs[i]) return segs[i];
    }
    return "";
  }
  function extractBrandClaim(facts) {
    const f = facts || {};
    const sources = [];
    if (f.title) sources.push({ text: f.title, weight: 4 });
    const hs = headingsOf(f.html);
    for (let i = 0; i < hs.length; i++) sources.push({ text: hs[i], weight: 3 });
    const links = Array.isArray(f.links) ? f.links : [];
    let dlLinkCount = 0;
    for (let i = 0; i < links.length && i < 200; i++) {
      const l = links[i] || {};
      const text = String(l.text || "");
      const href = String(l.href || "");
      if (DOWNLOAD_TEXT_RE.test(text) || INSTALLER_RE.test(href)) dlLinkCount++;
    }
    if (dlLinkCount <= 2) {
      for (let i = 0; i < links.length && i < 200; i++) {
        const l = links[i] || {};
        const text = String(l.text || "");
        const href = String(l.href || "");
        const isDl = DOWNLOAD_TEXT_RE.test(text) || INSTALLER_RE.test(href);
        if (!isDl) continue;
        if (text) sources.push({ text, weight: 2 });
        const base = hrefBasename(href);
        if (base) sources.push({ text: base, weight: 1 });
      }
    }
    let best = null;
    let bestScore = -1;
    for (let i = 0; i < sources.length; i++) {
      const s = sources[i];
      const m = matchCatalog(s.text, BRAND_POOL_CATALOG);
      if (!m) continue;
      const score = s.weight * 1e3 + m.len;
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    return best ? { brand: best.brand, vendor: best.vendor } : null;
  }
  function hasDownloadEntry(links) {
    const arr = Array.isArray(links) ? links : [];
    for (let i = 0; i < arr.length && i < 400; i++) {
      const l = arr[i] || {};
      const href = String(l.href || "");
      if (href && INSTALLER_RE.test(href)) return true;
      if (href && DOWNLOAD_TEXT_RE.test(String(l.text || ""))) return true;
    }
    return false;
  }
  function brandLabel(id, en) {
    for (let i = 0; i < BRAND_POOL_CATALOG.length; i++) {
      const e = BRAND_POOL_CATALOG[i];
      if (e.id === id) return en ? e.en || e.id : e.zh || e.id;
    }
    return String(id || "");
  }
  function brandTerms(id) {
    const key = String(id || "");
    if (!key) return [];
    for (let i = 0; i < BRAND_POOL_CATALOG.length; i++) {
      const e = BRAND_POOL_CATALOG[i];
      if (e.id !== key) continue;
      const out = [];
      const add = function(v) {
        const s = String(v == null ? "" : v).trim();
        if (s && out.indexOf(s) === -1) out.push(s);
      };
      add(e.id);
      add(e.zh);
      add(e.en);
      const terms = Array.isArray(e.terms) ? e.terms : [];
      for (let j = 0; j < terms.length; j++) add(terms[j]);
      return out;
    }
    return [key];
  }

  // src/domain/fingerprint/index.js
  var FP_SCHEMA = "sf-fp-4";
  var MAX_SKELETON_TOKENS = 240;
  var MAX_SCRIPT_PATHS = 8;
  var MAX_API_TEMPLATES = 10;
  var MAX_REDIRECT_PATHS = 8;
  var MAX_CDN_HOSTS = 10;
  var MAX_ITEMS2 = 6;
  var MAX_TEMPLATE_LEN = 48;
  var MAX_DOM_TAGS = 8;
  var MAX_NET_HOSTS = 8;
  var MAX_CLASS_TOKENS = 20;
  var SKIP_SKELETON_TAGS = {
    SCRIPT: 1,
    STYLE: 1,
    NOSCRIPT: 1,
    TEMPLATE: 1,
    SVG: 1,
    PATH: 1,
    LINK: 1,
    META: 1,
    BASE: 1,
    TITLE: 1
  };
  var ENDPOINT_RE = /(?:^|\/)api(?:\/|\.|$)|\.(?:php|asp|aspx|ashx|jsp|do|cgi)(?:\?|$)|\/(?:download|dl|go|redirect|link|get|file|soft|update|ajax)(?:\/|\?|$)/i;
  var DL_PATH_RE3 = /\.(?:exe|msi|scr|bat|cmd|ps1|vbs|zip|rar|7z|dmg|pkg|apk|iso|tar|gz)(?:\?|$)|\/(?:download|dl|down|go|out|link|redirect|file|soft)(?:\/|\?|$)/i;
  function toHex8(n) {
    let s = (n >>> 0).toString(16);
    while (s.length < 8) s = "0" + s;
    return s;
  }
  function fpHash(input) {
    const s = String(input == null ? "" : input);
    let a = 2166136261 >>> 0;
    let b = 2654435769 >>> 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      a ^= c;
      a = Math.imul(a, 16777619) >>> 0;
      b ^= c + i * 31 & 65535;
      b = Math.imul(b, 2246822507) >>> 0;
    }
    return toHex8(a) + toHex8(b);
  }
  function cap(n) {
    const v = Number(n);
    if (!isFinite(v) || v <= 0) return 0;
    return Math.min(9999, Math.floor(v));
  }
  function safeDecode(seg) {
    try {
      return decodeURIComponent(seg);
    } catch (e) {
      return seg;
    }
  }
  function normHashedFile(s) {
    const m = /^(.*?)([._-])([0-9a-f]{6,32})(\.[a-z0-9]{1,8}(?:\.[a-z0-9]{1,8})?)$/.exec(s);
    if (!m || !m[1]) return "";
    if (!/[a-f]/.test(m[3]) || !/[0-9]/.test(m[3])) return "";
    return m[1] + m[2] + ":hex" + m[4];
  }
  function normSegment(seg) {
    let s = safeDecode(seg).toLowerCase();
    if (!s) return "";
    const hashed = normHashedFile(s);
    if (hashed) return hashed;
    if (/^\d+$/.test(s)) return ":n";
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s)) return ":uuid";
    if (/^[0-9a-f]{12,}$/.test(s)) return ":hex";
    if (s.length >= 16 && /[a-z]/.test(s) && /\d/.test(s)) return ":rand";
    if (/^[a-z0-9_-]{24,}$/.test(s)) return ":rand";
    return s.replace(/[^a-z0-9._-]/g, "-").replace(/-+/g, "-").slice(0, 32) || "-";
  }
  function fpPathTemplate(raw) {
    let s = String(raw == null ? "" : raw).trim();
    if (!s) return "";
    if (/^(?:javascript:|mailto:|tel:|data:|blob:|about:)/i.test(s)) return "";
    s = s.replace(/^[a-z][a-z0-9+.-]*:\/\/[^\/?#]*/i, "").replace(/^\/\/[^\/?#]*/, "");
    s = s.split("#")[0];
    let query = "";
    const qi = s.indexOf("?");
    if (qi >= 0) {
      query = s.slice(qi + 1);
      s = s.slice(0, qi);
    }
    if (!s) s = "/";
    if (s.charAt(0) !== "/") s = "/" + s;
    const rawParts = s.split("/");
    const parts = [];
    for (let i = 0; i < rawParts.length; i++) {
      if (!rawParts[i]) continue;
      const n = normSegment(rawParts[i]);
      if (n) parts.push(n);
    }
    let out = "/" + parts.slice(0, 8).join("/");
    if (query) {
      const keys = [];
      const pairs = query.split("&").slice(0, 8);
      for (let i = 0; i < pairs.length; i++) {
        const k = safeDecode(pairs[i].split("=")[0]).toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 20);
        if (k && keys.indexOf(k) === -1) keys.push(k);
      }
      if (keys.length) out += "?" + keys.sort().slice(0, 4).join("&");
    }
    return out.slice(0, 96) || "/";
  }
  function shortTpl(t) {
    const s = String(t == null ? "" : t);
    return s.length > MAX_TEMPLATE_LEN ? s.slice(0, MAX_TEMPLATE_LEN) : s;
  }
  function fpHost(raw) {
    let h = String(raw == null ? "" : raw).trim().toLowerCase();
    if (!h) return "";
    h = h.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").replace(/^\/\//, "");
    h = h.split(/[\/?#]/)[0];
    h = h.split(":")[0];
    h = h.replace(/^www\./, "");
    return /^[a-z0-9.-]{1,80}$/.test(h) ? h : "";
  }
  function _htmlSlice(data) {
    const html = data && typeof data.html === "string" ? data.html : "";
    return html.length > 2e5 ? html.slice(0, 2e5) : html;
  }
  function _skeletonFromHtml(html) {
    let s = String(html || "");
    if (!s) return [];
    s = s.replace(/<!--[\s\S]*?-->/g, " ").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
    const out = [];
    const re = /<([a-z][a-z0-9:-]*)\b[^>]*>/gi;
    let m;
    while ((m = re.exec(s)) && out.length < MAX_SKELETON_TOKENS) {
      const tag = m[1].toLowerCase();
      if (SKIP_SKELETON_TAGS[tag.toUpperCase()]) continue;
      out.push(tag);
    }
    return out;
  }
  function _skeleton(data) {
    let tokens = data && Array.isArray(data.skeletonTokens) ? data.skeletonTokens.slice() : [];
    if (!tokens.length) tokens = _skeletonFromHtml(data && data.html);
    const clean = [];
    for (let i = 0; i < tokens.length && clean.length < MAX_SKELETON_TOKENS; i++) {
      const t = String(tokens[i] == null ? "" : tokens[i]).toLowerCase();
      if (/^[a-z][a-z0-9:-]{0,23}$/.test(t)) clean.push(t);
    }
    return {
      hash: fpHash(clean.join(",")),
      n: clean.length,
      seq: clean.slice(0, 36).join(">")
    };
  }
  function _scriptPaths(data) {
    const out = [];
    const add = function(raw) {
      if (out.length >= MAX_SCRIPT_PATHS) return;
      const t = fpPathTemplate(raw);
      if (t && out.indexOf(t) === -1) out.push(t);
    };
    const srcs = data && Array.isArray(data.scriptSrcs) ? data.scriptSrcs : [];
    for (let i = 0; i < srcs.length; i++) add(srcs[i]);
    if (!out.length) {
      const html = _htmlSlice(data);
      const re = /<script[^>]+src\s*=\s*["']([^"']+)["']/gi;
      let m;
      while ((m = re.exec(html)) && out.length < MAX_SCRIPT_PATHS) add(m[1]);
    }
    out.sort();
    return out;
  }
  function _apiTemplates(data) {
    const all = [];
    const add = function(raw) {
      const t = fpPathTemplate(raw);
      if (!t || all.indexOf(t) !== -1) return;
      all.push(t);
    };
    const probes = data && Array.isArray(data.apiProbes) ? data.apiProbes : [];
    for (let i = 0; i < probes.length && i < 20; i++) {
      if (probes[i] && probes[i].url) add(probes[i].url);
    }
    const links = data && Array.isArray(data.links) ? data.links : [];
    for (let i = 0; i < links.length && i < 200; i++) {
      const href = links[i] && typeof links[i].href === "string" ? links[i].href : "";
      if (!href) continue;
      const t = fpPathTemplate(href);
      if (t && ENDPOINT_RE.test(t) && all.indexOf(t) === -1) all.push(t);
    }
    const html = _htmlSlice(data);
    if (html) {
      const re = /<form\b[^>]*\baction\s*=\s*["']([^"']+)["']/gi;
      let m;
      while (m = re.exec(html)) add(m[1]);
    }
    all.sort();
    return all.slice(0, MAX_API_TEMPLATES);
  }
  function _redirectShape(data) {
    const all = [];
    const add = function(raw) {
      const t = fpPathTemplate(raw);
      if (t && all.indexOf(t) === -1) all.push(t);
    };
    const probes = data && Array.isArray(data.apiProbes) ? data.apiProbes : [];
    for (let i = 0; i < probes.length && i < 20; i++) {
      if (probes[i] && probes[i].url) add(probes[i].url);
    }
    const mrs = data && Array.isArray(data.metaRefreshUrls) ? data.metaRefreshUrls : [];
    for (let i = 0; i < mrs.length && i < 8; i++) {
      const u = mrs[i] && (mrs[i].url || (typeof mrs[i] === "string" ? mrs[i] : ""));
      if (u) add(u);
    }
    const links = data && Array.isArray(data.links) ? data.links : [];
    for (let i = 0; i < links.length && i < 200; i++) {
      const href = links[i] && typeof links[i].href === "string" ? links[i].href : "";
      if (!href) continue;
      const t = fpPathTemplate(href);
      if (t && DL_PATH_RE3.test(t) && all.indexOf(t) === -1) all.push(t);
    }
    all.sort();
    const items = all.slice(0, MAX_REDIRECT_PATHS);
    const meta = mrs.length > 0;
    const rewrite = cap(data && data.hrefRewrites) > 0;
    const probesN = probes.length;
    return {
      hash: fpHash((meta ? "1" : "0") + (rewrite ? "1" : "0") + probesN + "|" + items.join("|")),
      meta,
      rewrite,
      probes: cap(probesN),
      n: items.length,
      items: items.slice(0, MAX_ITEMS2)
    };
  }
  function _cdnHosts(data, pageHost) {
    const hosts = [];
    const add = function(raw) {
      if (hosts.length >= MAX_CDN_HOSTS * 3) return;
      let s = String(raw == null ? "" : raw).trim();
      if (!s || s.length > 300) return;
      if (/^(?:data:|javascript:|mailto:|tel:|blob:|about:|#)/i.test(s)) return;
      if (s.indexOf("//") === 0) s = "https:" + s;
      if (!/^https?:\/\//i.test(s)) return;
      let h = "";
      try {
        h = new URL(s).hostname.toLowerCase();
      } catch (e) {
        const m = /^https?:\/\/([^\/?#:]+)/i.exec(s);
        if (m) h = m[1].toLowerCase();
      }
      h = h.replace(/^www\./, "");
      if (!h || !/^[a-z0-9.-]{1,80}$/.test(h)) return;
      if (pageHost && h === pageHost) return;
      if (hosts.indexOf(h) !== -1) return;
      hosts.push(h);
    };
    const srcs = data && Array.isArray(data.scriptSrcs) ? data.scriptSrcs : [];
    for (let i = 0; i < srcs.length; i++) add(srcs[i]);
    const frames = data && Array.isArray(data.iframeSrcs) ? data.iframeSrcs : [];
    for (let i = 0; i < frames.length; i++) add(frames[i]);
    const html = _htmlSlice(data);
    if (html) {
      const re = /<(?:script|img|link|iframe|source|video|audio|embed|object)\b[^>]*?\b(?:src|href|data-src)\s*=\s*["']([^"']+)["']/gi;
      let m;
      let n = 0;
      while ((m = re.exec(html)) && n < 120) {
        add(m[1]);
        n++;
      }
    }
    hosts.sort();
    const list = hosts.slice(0, MAX_CDN_HOSTS);
    return { hash: fpHash(list.join("|")), n: list.length, hosts: list.slice(0, MAX_ITEMS2) };
  }
  function _countForms(data) {
    const html = _htmlSlice(data);
    if (!html) return 0;
    const m = html.match(/<form\b/gi);
    return m ? m.length : 0;
  }
  function _frameworkToken(v) {
    const s = String(v == null ? "" : v).toLowerCase();
    return /^[a-z]{1,16}$/.test(s) ? s : "";
  }
  function _domSection(data) {
    const st = data && data.domStats && typeof data.domStats === "object" ? data.domStats : null;
    let nodes = 0, maxDepth = 0;
    let tagMap = {};
    if (st) {
      nodes = cap(st.nodes);
      maxDepth = cap(st.maxDepth);
      if (st.tags && typeof st.tags === "object") {
        const ks = Object.keys(st.tags);
        for (let i = 0; i < ks.length; i++) {
          const k = String(ks[i]).toLowerCase();
          if (!/^[a-z][a-z0-9:-]{0,23}$/.test(k)) continue;
          const v = cap(st.tags[ks[i]]);
          if (v > 0) tagMap[k] = v;
        }
      }
    } else {
      const toks = _skeletonFromHtml(_htmlSlice(data));
      for (let i = 0; i < toks.length; i++) tagMap[toks[i]] = (tagMap[toks[i]] || 0) + 1;
      nodes = toks.length;
    }
    const entries = Object.keys(tagMap).map(function(k) {
      return [k, tagMap[k]];
    });
    entries.sort(function(a, b) {
      return b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
    });
    const full = entries.map(function(e) {
      return e[0] + ":" + e[1];
    }).join("|");
    return {
      hash: fpHash(full),
      nodes,
      maxDepth,
      nTags: entries.length,
      top: entries.slice(0, MAX_DOM_TAGS).map(function(e) {
        return e[0] + ":" + e[1];
      })
    };
  }
  function _classSection(data) {
    const counts = /* @__PURE__ */ Object.create(null);
    const pre = data && data.domStats && data.domStats.classes && typeof data.domStats.classes === "object" ? data.domStats.classes : null;
    if (pre) {
      const ks = Object.keys(pre);
      for (let i = 0; i < ks.length; i++) {
        const tok = String(ks[i]).toLowerCase();
        if (!/^[a-z][a-z0-9_-]{1,24}$/.test(tok)) continue;
        if (/^[0-9a-f]{6,}$/.test(tok)) continue;
        const digits = (tok.match(/[0-9]/g) || []).length;
        if (digits >= 4) continue;
        counts[tok] = cap(pre[ks[i]]);
      }
    } else {
      const html = _htmlSlice(data);
      let seen = 0;
      const re = /\bclass\s*=\s*(?:"([^"]{0,4000})"|'([^']{0,4000})')/gi;
      let m;
      while ((m = re.exec(html)) && seen < 2500) {
        seen++;
        const raw = m[1] != null ? m[1] : m[2] || "";
        const parts = raw.split(/\s+/);
        for (let i = 0; i < parts.length && i < 60; i++) {
          const tok = parts[i].toLowerCase();
          if (!/^[a-z][a-z0-9_-]{1,24}$/.test(tok)) continue;
          if (/^[0-9a-f]{6,}$/.test(tok)) continue;
          const digits = (tok.match(/[0-9]/g) || []).length;
          if (digits >= 4) continue;
          counts[tok] = (counts[tok] || 0) + 1;
        }
      }
    }
    const keys = Object.keys(counts);
    keys.sort(function(a, b) {
      return counts[b] - counts[a] || (a < b ? -1 : a > b ? 1 : 0);
    });
    const top = keys.slice(0, MAX_CLASS_TOKENS);
    return { hash: fpHash(top.join("|")), n: keys.length };
  }
  function _generator(data) {
    const html = _htmlSlice(data);
    if (!html) return "";
    const re = /<meta\b[^>]*>/gi;
    let m, n = 0;
    while ((m = re.exec(html)) && n < 120) {
      n++;
      const tag = m[0];
      if (!/\bname\s*=\s*["']?generator(?:["'\s>])/i.test(tag)) continue;
      const cm = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
      if (!cm) continue;
      const raw = String(cm[1] != null ? cm[1] : (cm[2] != null ? cm[2] : cm[3]) || "");
      const s = raw.toLowerCase().replace(/[^a-z0-9 ._+()/-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
      if (s) return s;
    }
    return "";
  }
  var _CMS_KEYS = [
    "wordpress",
    "shopify",
    "nextjs",
    "wix",
    "squarespace",
    "webflow",
    "drupal",
    "joomla",
    "ghost",
    "hexo",
    "hugo",
    "discuz",
    "typecho",
    "zblog"
  ];
  function _cmsFlags(data, generator) {
    const g = String(generator || "").toLowerCase();
    const h = _htmlSlice(data).toLowerCase();
    const fw = _frameworkToken(data && data.metrics && data.metrics.framework);
    const flags = {};
    for (let i = 0; i < _CMS_KEYS.length; i++) flags[_CMS_KEYS[i]] = false;
    if (g.indexOf("wordpress") !== -1 || /\/wp-(?:content|includes)\/|wp-json|wp-content\//.test(h)) flags.wordpress = true;
    if (g.indexOf("shopify") !== -1 || /cdn\.shopify\.com|shopify\.theme/.test(h)) flags.shopify = true;
    if (g.indexOf("next") !== -1 || /__next_data__|\/_next\/static\/|next-route-announcer|data-nextjs/.test(h) || fw === "next") flags.nextjs = true;
    if (g.indexOf("wix") !== -1 || /wixstatic\.com|\/wix\/|wix\.com/.test(h)) flags.wix = true;
    if (g.indexOf("squarespace") !== -1 || /squarespace\.com|static\d*\.squarespace\.com/.test(h)) flags.squarespace = true;
    if (g.indexOf("webflow") !== -1 || /webflow\.(?:com|io)|assets\.website-files\.com/.test(h)) flags.webflow = true;
    if (g.indexOf("drupal") !== -1 || /\/sites\/default\/files\/|drupal-settings-json/.test(h)) flags.drupal = true;
    if (g.indexOf("joomla") !== -1 || /\/media\/jui\/|option=com_/.test(h)) flags.joomla = true;
    if (g.indexOf("ghost") !== -1 || /ghost(?:-url)?\.(?:com|org)|\/ghost\/assets\//.test(h)) flags.ghost = true;
    if (g.indexOf("hexo") !== -1) flags.hexo = true;
    if (g.indexOf("hugo") !== -1) flags.hugo = true;
    if (/discuz/.test(h) || /forum\.php\?mod=|\/static\/image\/common\//.test(h)) flags.discuz = true;
    if (/typecho/.test(h) || /\/usr\/themes\//.test(h)) flags.typecho = true;
    if (/z-blog|\/zb_system\//.test(h)) flags.zblog = true;
    return flags;
  }
  function _isAsciiWordChar(ch) {
    if (!ch) return false;
    const c = ch.charCodeAt(0);
    return c >= 48 && c <= 57 || c >= 65 && c <= 90 || c >= 97 && c <= 122;
  }
  function _termInText(tLower, termLower) {
    if (!tLower || !termLower) return false;
    let idx = tLower.indexOf(termLower);
    while (idx !== -1) {
      const before = idx > 0 ? tLower[idx - 1] : "";
      const after = idx + termLower.length < tLower.length ? tLower[idx + termLower.length] : "";
      const needB = _isAsciiWordChar(termLower[0]);
      const needA = _isAsciiWordChar(termLower[termLower.length - 1]);
      const okB = !needB || !_isAsciiWordChar(before);
      const okA = !needA || !_isAsciiWordChar(after);
      if (okB && okA) return true;
      idx = tLower.indexOf(termLower, idx + 1);
    }
    return false;
  }
  function _brandTermList(data) {
    const out = [];
    const add = function(raw) {
      if (out.length >= 16) return;
      const s = String(raw == null ? "" : raw).trim().toLowerCase().slice(0, 40);
      if (s.length < 2 || out.indexOf(s) !== -1) return;
      out.push(s);
    };
    const terms = data && Array.isArray(data.brandTerms) ? data.brandTerms : [];
    for (let i = 0; i < terms.length && out.length < 16; i++) add(terms[i]);
    if (!out.length) {
      const ids = data && data.brandPool && Array.isArray(data.brandPool.brands) ? data.brandPool.brands : [];
      for (let i = 0; i < ids.length && out.length < 16; i++) add(ids[i]);
    }
    return out;
  }
  function _anyTermIn(text, terms) {
    const t = String(text == null ? "" : text).toLowerCase();
    if (!t) return false;
    for (let i = 0; i < terms.length; i++) if (_termInText(t, terms[i])) return true;
    return false;
  }
  function _stripTags(s) {
    return String(s || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  }
  function _brandSlots(data) {
    const slots = { title: false, heading: false, logo: false, button: false, jsonld: false };
    const terms = _brandTermList(data);
    if (!terms.length) return slots;
    const html = _htmlSlice(data);
    if (_anyTermIn(data && data.title, terms)) slots.title = true;
    if (!slots.title && html) {
      const tm = /<title[^>]*>([\s\S]{0,500}?)<\/title>/i.exec(html);
      if (tm && _anyTermIn(_stripTags(tm[1]), terms)) slots.title = true;
    }
    if (html) {
      const hre = /<h[12]\b[^>]*>([\s\S]{0,400}?)<\/h[12]>/gi;
      let hm, hn = 0;
      while ((hm = hre.exec(html)) && hn < 12) {
        hn++;
        if (_anyTermIn(_stripTags(hm[1]), terms)) {
          slots.heading = true;
          break;
        }
      }
      if (!slots.logo) {
        const ire = /<img\b[^>]*>/gi;
        let im, in_ = 0;
        while ((im = ire.exec(html)) && in_ < 80) {
          in_++;
          const tag = im[0];
          const am = /\b(?:alt|title|aria-label)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
          let x;
          while (x = am.exec(tag)) {
            const v = x[1] != null ? x[1] : x[2];
            if (_anyTermIn(v, terms)) {
              slots.logo = true;
              break;
            }
          }
          if (slots.logo) break;
        }
      }
      if (!slots.logo) {
        const lre = /<(?:a|div|span|section|header)\b[^>]*(?:class|id)\s*=\s*["'][^"']*(?:logo|brand)[^"']*["'][^>]*>([\s\S]{0,200}?)<\//gi;
        let lm, ln = 0;
        while ((lm = lre.exec(html)) && ln < 30) {
          ln++;
          if (_anyTermIn(_stripTags(lm[1]), terms)) {
            slots.logo = true;
            break;
          }
        }
      }
      if (!slots.button) {
        const bre = /<(?:button|a)\b[^>]*>([\s\S]{0,200}?)<\/(?:button|a)>/gi;
        let bm, bn = 0;
        while ((bm = bre.exec(html)) && bn < 120) {
          bn++;
          if (_anyTermIn(_stripTags(bm[1]), terms)) {
            slots.button = true;
            break;
          }
        }
      }
      if (!slots.button) {
        const vre = /<input\b[^>]*>/gi;
        let vm, vn = 0;
        while ((vm = vre.exec(html)) && vn < 60) {
          vn++;
          const tag = vm[0];
          if (!/\btype\s*=\s*["']?(?:submit|button)["'\s>]/i.test(tag)) continue;
          const vmatch = /\bvalue\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
          if (vmatch && _anyTermIn(vmatch[1] != null ? vmatch[1] : vmatch[2] != null ? vmatch[2] : vmatch[3], terms)) {
            slots.button = true;
            break;
          }
        }
      }
    }
    if (!slots.button) {
      const links = data && Array.isArray(data.links) ? data.links : [];
      for (let i = 0; i < links.length && i < 200; i++) {
        const l = links[i] || {};
        if (_anyTermIn(l.text, terms)) {
          slots.button = true;
          break;
        }
      }
    }
    const jd = data && Array.isArray(data.jsonLd) ? data.jsonLd : [];
    for (let i = 0; i < jd.length && !slots.jsonld; i++) {
      const rec = jd[i] || {};
      const arrs = [rec.publishers, rec.authors];
      for (let k = 0; k < arrs.length && !slots.jsonld; k++) {
        const arr = Array.isArray(arrs[k]) ? arrs[k] : [];
        for (let j = 0; j < arr.length && j < 8; j++) {
          if (_anyTermIn(arr[j], terms)) {
            slots.jsonld = true;
            break;
          }
        }
      }
    }
    if (!slots.jsonld && html) {
      const lre = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]{0,20000}?)<\/script>/gi;
      let lm, ln = 0;
      while ((lm = lre.exec(html)) && ln < 5) {
        ln++;
        if (_anyTermIn(lm[1], terms)) {
          slots.jsonld = true;
          break;
        }
      }
    }
    return slots;
  }
  function _templateSection(data, generator) {
    const cms = _cmsFlags(data, generator);
    const brandSlots = _brandSlots(data);
    const framework = _frameworkToken(data && data.metrics && data.metrics.framework);
    const generatorHash = generator ? fpHash(generator) : "";
    const sig = JSON.stringify({ g: generator || "", h: generatorHash, cms, fw: framework, slots: brandSlots });
    return {
      generatorPresent: !!generator,
      generatorHash,
      cms,
      framework,
      brandSlots,
      hash: fpHash(sig)
    };
  }
  var _TOKEN_MAX = 32;
  var _TOKEN_GENERIC = {
    "ext:js": 1,
    "ext:css": 1,
    "dir:public": 1,
    "dir:static": 1,
    "dir:js": 1,
    "dir:css": 1,
    "dir:assets": 1,
    "dir:images": 1,
    "dir:img": 1,
    "dir:fonts": 1,
    "q:id": 1,
    "q:v": 1,
    "q:ver": 1,
    "q:version": 1
  };
  function _topTokens(list) {
    const counts = /* @__PURE__ */ Object.create(null);
    for (let i = 0; i < list.length; i++) {
      const tk = String(list[i] || "");
      if (!tk || tk.length > 64) continue;
      counts[tk] = (counts[tk] || 0) + 1;
    }
    const keys = Object.keys(counts);
    keys.sort(function(a, b) {
      return counts[b] - counts[a] || (a < b ? -1 : a > b ? 1 : 0);
    });
    return keys.slice(0, _TOKEN_MAX);
  }
  function _filterGeneric(tokens) {
    if (!tokens.length) return tokens;
    let specific = false;
    for (let i = 0; i < tokens.length; i++) {
      if (!_TOKEN_GENERIC[tokens[i]]) {
        specific = true;
        break;
      }
    }
    return specific ? tokens : [];
  }
  function _queryKeysOf(tpl) {
    const qi = tpl.indexOf("?");
    if (qi === -1) return [];
    const out = [];
    const parts = tpl.slice(qi + 1).split("&").slice(0, 8);
    for (let i = 0; i < parts.length; i++) {
      const k = String(parts[i] || "").split("=")[0].toLowerCase();
      if (k && out.indexOf(k) === -1) out.push(k);
    }
    return out;
  }
  function _scriptTokensFromTemplate(tpl) {
    const t = String(tpl || "");
    if (!t) return [];
    const qi = t.indexOf("?");
    const path = qi === -1 ? t : t.slice(0, qi);
    const segs = path.split("/").filter(Boolean);
    if (!segs.length) return [];
    const out = [];
    const last = segs[segs.length - 1];
    const isFile = /\.[a-z0-9]{1,8}(?:\.[a-z0-9]{1,8})?$/i.test(last);
    const dirs = isFile ? segs.slice(0, -1) : segs;
    for (let i = 0; i < dirs.length && i < 8; i++) {
      const s = dirs[i];
      if (/^:[a-z]+$/i.test(s)) out.push("dir:" + s.slice(1).toLowerCase());
      else out.push("dir:" + s.slice(0, 24));
    }
    if (isFile) {
      const f = last.slice(0, 48);
      out.push("file:" + f);
      const extm = /\.([a-z0-9]{1,8})(?:\.[a-z0-9]{1,8})?$/i.exec(f);
      if (extm) out.push("ext:" + extm[1].toLowerCase());
    }
    const qk = _queryKeysOf(t);
    for (let i = 0; i < qk.length; i++) out.push("q:" + qk[i]);
    return _filterGeneric(out);
  }
  function _apiTokensFromTemplate(tpl) {
    const t = String(tpl || "");
    if (!t) return [];
    const qi = t.indexOf("?");
    const path = qi === -1 ? t : t.slice(0, qi);
    let segs = path.split("/").filter(Boolean);
    if (segs.length > 1 && segs[0].toLowerCase() === "api") segs = segs.slice(1);
    if (!segs.length) return [];
    const out = [];
    for (let i = 0; i < segs.length && i < 8; i++) {
      const s = segs[i];
      if (/^:[a-z]+$/i.test(s)) out.push("api:param_id");
      else out.push("api:" + s.slice(0, 32));
    }
    const qk = _queryKeysOf(t);
    for (let i = 0; i < qk.length; i++) out.push("q:" + qk[i]);
    return _filterGeneric(out);
  }
  function _entryTokens(data) {
    const ea = data && data.entryAudit && typeof data.entryAudit === "object" ? data.entryAudit : {};
    const entries = Array.isArray(ea.entries) ? ea.entries : [];
    const out = [];
    for (let i = 0; i < entries.length && i < 12; i++) {
      const e = entries[i] || {};
      const rawCat = String(e.category || "unknown").toLowerCase();
      const cat = rawCat === "direct" || rawCat === "wrapper" || rawCat === "fake" ? rawCat : "unknown";
      out.push("dl:" + cat);
      const tpl = fpPathTemplate(e.path || "");
      if (!tpl) continue;
      const qi = tpl.indexOf("?");
      const path = qi === -1 ? tpl : tpl.slice(0, qi);
      const segs = path.split("/").filter(Boolean);
      const shape = [];
      let hasId = false;
      for (let j = 0; j < segs.length && j < 8; j++) {
        const s = segs[j];
        if (/^:(?:n|hex|uuid|rand)$/i.test(s)) {
          hasId = true;
          shape.push(":id");
        } else if (j === segs.length - 1 && /\.[a-z0-9]{1,8}$/i.test(s)) shape.push(":file");
        else shape.push(s.slice(0, 24));
      }
      if (shape.length) out.push("dl:path:" + shape.join("/"));
      if (hasId) out.push("dl:path::id");
      const lower = path.toLowerCase();
      let redir = cat === "wrapper" || cat === "fake" || /(?:^|\/)(?:go|redirect|jump|out|link|url)(?:\/|$)/.test(lower);
      if (!redir && qi !== -1) {
        const qk = _queryKeysOf(tpl);
        for (let k = 0; k < qk.length; k++) {
          if (qk[k] === "url" || qk[k] === "u" || qk[k] === "target" || qk[k] === "to" || qk[k] === "redirect" || qk[k] === "goto" || qk[k] === "link") {
            redir = true;
            break;
          }
        }
      }
      if (redir) out.push("dl:redirect");
    }
    return _topTokens(out);
  }
  function _basenamePattern(entryPath) {
    const raw = String(entryPath || "");
    if (!raw) return null;
    const tpl = fpPathTemplate(raw);
    if (!tpl) return null;
    const path = tpl.split("?")[0];
    const segs = path.split("/").filter(Boolean);
    if (!segs.length) return null;
    const tplSeg = segs[segs.length - 1];
    const extm = /\.([a-z0-9]{1,8})$/i.exec(tplSeg);
    if (!extm) return null;
    const ext = "." + extm[1].toLowerCase();
    const rawPath = raw.split("?")[0];
    const rsegs = rawPath.split("/").filter(Boolean);
    let rawBase = "";
    try {
      rawBase = safeDecode(rsegs[rsegs.length - 1] || "").toLowerCase();
    } catch (e) {
    }
    if (!rawBase) return null;
    const stem = rawBase.slice(-ext.length) === ext ? rawBase.slice(0, -ext.length) : rawBase;
    const len = stem.length;
    const lenBucket = len <= 8 ? "short" : len <= 20 ? "med" : "long";
    const randomSeg = /:(?:hex|rand|uuid|n)\b/.test(tplSeg) || /\d{4,}/.test(stem) || /^(?=.*[a-z])(?=.*\d)[a-z0-9_-]{12,}$/.test(stem);
    return { ext, lenBucket, randomSeg };
  }
  function _filenamePattern(data) {
    const ea = data && data.entryAudit && typeof data.entryAudit === "object" ? data.entryAudit : {};
    const entries = Array.isArray(ea.entries) ? ea.entries : [];
    const counts = /* @__PURE__ */ Object.create(null);
    const first = /* @__PURE__ */ Object.create(null);
    for (let i = 0; i < entries.length && i < 12; i++) {
      const p = _basenamePattern(entries[i] && entries[i].path);
      if (!p) continue;
      const key = p.ext + "|" + p.lenBucket + "|" + (p.randomSeg ? "1" : "0");
      counts[key] = (counts[key] || 0) + 1;
      if (!first[key]) first[key] = p;
    }
    const keys = Object.keys(counts);
    if (!keys.length) return { ext: "", lenBucket: "", randomSeg: false };
    keys.sort(function(a, b) {
      return counts[b] - counts[a] || (a < b ? -1 : a > b ? 1 : 0);
    });
    return first[keys[0]];
  }
  var _NET_AD_RE = /(?:doubleclick|googlesyndication|googleadservices|adsystem|adservice|adsterra|propellerads|popads|popcash|exoclick|clickadu|mgid|taboola|outbrain|adnxs|pubmatic|rubicon|criteo|amazon-adsystem)/i;
  var _NET_AN_RE = /(?:google-analytics|googletagmanager|\/gtm|clarity\.ms|hotjar|mixpanel|segment|amplitude|matomo|piwik|sentry|umami|plausible|cnzz|umeng|statcounter|quantserve|scorecardresearch|analytics)/i;
  var _NET_CDN_RE = /(?:^(?:cdn|static|assets?|img|images?|js|css|fonts?)\.|cdn|cloudfront|akamai|jsdelivr|unpkg|cloudflare|fastly|gstatic|sftcdn|bdstatic|alicdn|qpic|gtimg|hdslb|byteimg|jsdelivr|bunny\.net)/i;
  function _netSection(data) {
    const perf = data && data.perf && typeof data.perf === "object" ? data.perf : {};
    const redirects = cap(perf.redirects);
    const raw = Array.isArray(perf.resHosts) ? perf.resHosts : [];
    const seen = /* @__PURE__ */ Object.create(null);
    const hosts = [];
    for (let i = 0; i < raw.length && hosts.length < 24; i++) {
      let h = String(raw[i] == null ? "" : raw[i]).trim().toLowerCase().replace(/^www\./, "");
      if (!h || !/^[a-z0-9.-]{1,80}$/.test(h)) continue;
      if (seen[h]) continue;
      seen[h] = 1;
      hosts.push(h);
    }
    hosts.sort();
    let ad = 0, analytics = 0, cdn = 0, other = 0;
    for (let i = 0; i < hosts.length; i++) {
      const h = hosts[i];
      if (_NET_AD_RE.test(h)) ad++;
      else if (_NET_AN_RE.test(h)) analytics++;
      else if (_NET_CDN_RE.test(h)) cdn++;
      else other++;
    }
    const list = hosts.slice(0, MAX_NET_HOSTS);
    return {
      hash: fpHash(list.join("|")),
      redirects,
      hostsN: hosts.length,
      ad,
      analytics,
      cdn,
      other,
      hosts: list
    };
  }
  function _entrySection(data) {
    const ea = data && data.entryAudit && typeof data.entryAudit === "object" ? data.entryAudit : {};
    const labels = { clean: 0, role: 0, cta: 0, download: 0, other: 0 };
    const srcLabels = ea.labels && typeof ea.labels === "object" ? ea.labels : null;
    if (srcLabels) {
      const ks = Object.keys(srcLabels).sort();
      for (let i = 0; i < ks.length; i++) {
        const k = String(ks[i]);
        if (labels[k] == null) continue;
        labels[k] = cap(srcLabels[k]);
      }
    }
    const evidence = {};
    const srcEv = ea.evidence && typeof ea.evidence === "object" ? ea.evidence : null;
    if (srcEv) {
      const ks = Object.keys(srcEv).sort().slice(0, 20);
      for (let i = 0; i < ks.length; i++) {
        const k = String(ks[i]).slice(0, 40);
        if (!/^[a-z0-9_]+$/.test(k)) continue;
        evidence[k] = cap(srcEv[ks[i]]);
      }
    }
    const sig = JSON.stringify({ labels, evidence });
    return { hash: fpHash(sig), labels, evidence };
  }
  function buildFingerprint(data) {
    const src = data && typeof data === "object" ? data : {};
    const pageHost = fpHost(src.hostname || "");
    const skeleton = _skeleton(src);
    const scripts = _scriptPaths(src);
    const apis = _apiTemplates(src);
    const cdn = _cdnHosts(src, pageHost);
    const redir = _redirectShape(src);
    const dom = _domSection(src);
    const classes = _classSection(src);
    const generator = _generator(src);
    const template = _templateSection(src, generator);
    const net = _netSection(src);
    const entrySec = _entrySection(src);
    const scriptTokenList = [];
    for (let i = 0; i < scripts.length; i++) {
      const ts = _scriptTokensFromTemplate(scripts[i]);
      for (let j = 0; j < ts.length; j++) scriptTokenList.push(ts[j]);
    }
    const apiTokenList = [];
    for (let i = 0; i < apis.length; i++) {
      const ts = _apiTokensFromTemplate(apis[i]);
      for (let j = 0; j < ts.length; j++) apiTokenList.push(ts[j]);
    }
    const tokens = {
      scriptTokens: _topTokens(scriptTokenList),
      apiTokens: _topTokens(apiTokenList),
      entryTokens: _entryTokens(src),
      hash: ""
    };
    tokens.hash = fpHash(JSON.stringify({ s: tokens.scriptTokens, a: tokens.apiTokens, e: tokens.entryTokens }));
    const filenamePattern = _filenamePattern(src);
    const metrics = src.metrics && typeof src.metrics === "object" ? src.metrics : {};
    const entry = src.entryAudit && typeof src.entryAudit === "object" ? src.entryAudit : {};
    const brands = src.brandPool && Array.isArray(src.brandPool.brands) ? src.brandPool.brands.length : 0;
    const counts = {
      links: cap(Array.isArray(src.links) ? src.links.length : 0),
      scripts: cap(Array.isArray(src.scripts) ? src.scripts.length : 0),
      scriptSrcs: cap(Array.isArray(src.scriptSrcs) ? src.scriptSrcs.length : 0),
      iframes: cap(Array.isArray(src.iframeSrcs) ? src.iframeSrcs.length : 0),
      metaRefresh: cap(Array.isArray(src.metaRefreshUrls) ? src.metaRefreshUrls.length : 0),
      forms: cap(_countForms(src)),
      apiProbes: cap(Array.isArray(src.apiProbes) ? src.apiProbes.length : 0),
      jsonLd: cap(Array.isArray(src.jsonLd) ? src.jsonLd.length : 0),
      downloads: cap(entry.total || 0),
      brands: cap(brands),
      skeleton: cap(skeleton.n),
      hrefRewrites: cap(src.hrefRewrites || 0),
      framework: _frameworkToken(metrics.framework)
    };
    const digest = fpHash([
      FP_SCHEMA,
      skeleton.hash,
      fpHash(scripts.join("|")),
      fpHash(apis.join("|")),
      redir.hash,
      cdn.hash,
      dom.hash,
      classes.hash,
      generator || "",
      template.hash,
      net.hash,
      entrySec.hash,
      tokens.hash,
      JSON.stringify(filenamePattern),
      JSON.stringify(counts)
    ].join("|"));
    return {
      schema: FP_SCHEMA,
      shadow: true,
      digest,
      skeleton,
      scriptPaths: {
        hash: fpHash(scripts.join("|")),
        n: scripts.length,
        items: scripts.slice(0, MAX_ITEMS2).map(shortTpl)
      },
      apiTemplates: {
        hash: fpHash(apis.join("|")),
        n: apis.length,
        items: apis.slice(0, MAX_ITEMS2).map(shortTpl)
      },
      redirectShape: redir,
      cdnSet: cdn,
      dom,
      classes,
      generator,
      template,
      tokens,
      filenamePattern,
      net,
      entry: entrySec,
      counts
    };
  }

  // src/domain/cluster-snapshot/index.js
  var CLUSTER_SCHEMA = "sf-cluster-2";
  var MAX_CLUSTERS = 200;
  var MAX_TOKENS = 96;
  var MAX_HASH_LIST = 16;
  var MAX_BOILERPLATE = 64;
  var MAX_REVOKED = 200;
  var MIN_COVERAGE = 0.6;
  var MIN_OVERLAP = 2;
  var HEX_RE = /^[0-9a-f]{8,32}$/;
  var ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
  function hexList(v, max) {
    const out = [];
    const seen = /* @__PURE__ */ Object.create(null);
    const list = Array.isArray(v) ? v : [];
    for (let i = 0; i < list.length && out.length < max; i++) {
      const h = String(list[i] == null ? "" : list[i]).trim().toLowerCase();
      if (!HEX_RE.test(h) || seen[h]) continue;
      seen[h] = 1;
      out.push(h);
    }
    return out;
  }
  function strList(v, max) {
    const list = Array.isArray(v) ? v : [];
    const out = [];
    for (let i = 0; i < list.length && out.length < max; i++) {
      const s = String(list[i] == null ? "" : list[i]).trim();
      if (!s) continue;
      const x = s.slice(0, 80);
      if (out.indexOf(x) === -1) out.push(x);
    }
    return out;
  }
  function parseIsoMs(v) {
    if (typeof v !== "string") return 0;
    const s = v.trim();
    if (!ISO_RE.test(s)) return 0;
    const ms = Date.parse(s);
    return isFinite(ms) ? ms : 0;
  }
  function parseSnapshot(raw, now) {
    let j = raw;
    if (typeof j === "string") {
      try {
        j = JSON.parse(j);
      } catch (e) {
        return null;
      }
    }
    if (!j || typeof j !== "object" || Array.isArray(j) || !Array.isArray(j.clusters)) return null;
    if (String(j.schema || "").trim() !== CLUSTER_SCHEMA) return null;
    const reviewedAt = String(j.reviewedAt == null ? "" : j.reviewedAt).trim().slice(0, 40);
    const expiresAt = String(j.expiresAt == null ? "" : j.expiresAt).trim().slice(0, 40);
    const revMs = parseIsoMs(reviewedAt);
    const expMs = parseIsoMs(expiresAt);
    if (!revMs || !expMs || expMs <= revMs) return null;
    const t = typeof now === "number" && isFinite(now) ? now : Date.now();
    if (expMs <= t) return null;
    const revoked = strList(j.revoked, MAX_REVOKED);
    const revokedSet = /* @__PURE__ */ Object.create(null);
    for (let i = 0; i < revoked.length; i++) revokedSet[revoked[i].toLowerCase()] = 1;
    const boilerplate = hexList(j.boilerplate, MAX_BOILERPLATE);
    const clusters = [];
    for (let i = 0; i < j.clusters.length && clusters.length < MAX_CLUSTERS; i++) {
      const c = j.clusters[i];
      if (!c || typeof c !== "object") continue;
      const skeletons = hexList(c.skeletons || (c.skeleton ? [c.skeleton] : []), MAX_HASH_LIST);
      const doms = hexList(c.doms || (c.dom ? [c.dom] : []), MAX_HASH_LIST);
      const classes = hexList(c.classes || (c.cls ? [c.cls] : []), MAX_HASH_LIST);
      const tokens = hexList(c.tokens || c.tokenHashes, MAX_TOKENS);
      if (!skeletons.length) continue;
      if (!doms.length && !classes.length && tokens.length < MIN_OVERLAP) continue;
      const id = String(c.id || "c" + (clusters.length + 1)).slice(0, 32);
      if (revokedSet[id.toLowerCase()]) continue;
      let isRevoked = false;
      for (let k = 0; k < skeletons.length; k++) {
        if (revokedSet[skeletons[k].toLowerCase()]) {
          isRevoked = true;
          break;
        }
      }
      if (isRevoked) continue;
      const cRev = c.reviewedAt !== void 0 ? parseIsoMs(c.reviewedAt) : revMs;
      const cExp = c.expiresAt !== void 0 ? parseIsoMs(c.expiresAt) : expMs;
      if (!cRev || !cExp || cExp <= cRev) continue;
      if (cExp <= t) continue;
      clusters.push({
        id,
        size: Math.max(1, Math.min(9999, Math.floor(Number(c.size) || 1))),
        confidence: String(c.confidence || "").slice(0, 16),
        mode: String(c.mode || "") === "shadow" ? "shadow" : "warn",
        skeletons,
        doms,
        classes,
        tokens,
        reviewedAt: c.reviewedAt !== void 0 ? String(c.reviewedAt).trim().slice(0, 40) : reviewedAt,
        expiresAt: c.expiresAt !== void 0 ? String(c.expiresAt).trim().slice(0, 40) : expiresAt
      });
    }
    if (!clusters.length) return null;
    return {
      schema: CLUSTER_SCHEMA,
      version: String(j.version || j.updated || "").slice(0, 64),
      reviewedAt,
      expiresAt,
      revoked,
      boilerplate,
      clusters
    };
  }
  function hasHit(list, v) {
    return !!v && Array.isArray(list) && list.indexOf(v) !== -1;
  }
  function matchSignature(snap, sig) {
    if (!snap || !Array.isArray(snap.clusters) || !snap.clusters.length) return null;
    if (!sig || typeof sig !== "object") return null;
    const boiler = /* @__PURE__ */ Object.create(null);
    const bl = Array.isArray(snap.boilerplate) ? snap.boilerplate : [];
    for (let i = 0; i < bl.length; i++) boiler[bl[i]] = 1;
    const pageTokens = [];
    const seen = /* @__PURE__ */ Object.create(null);
    const pt = Array.isArray(sig.tokens) ? sig.tokens : [];
    for (let i = 0; i < pt.length; i++) {
      const h = String(pt[i] == null ? "" : pt[i]).toLowerCase();
      if (!HEX_RE.test(h) || seen[h] || boiler[h]) continue;
      seen[h] = 1;
      pageTokens.push(h);
    }
    let best = null;
    for (let i = 0; i < snap.clusters.length; i++) {
      const c = snap.clusters[i];
      if (hasHit(c.skeletons, sig.skeleton) && (hasHit(c.doms, sig.dom) || hasHit(c.classes, sig.classes))) {
        const cand = { hit: true, id: c.id, size: c.size, mode: c.mode || "warn", matchedBy: "structure", coverage: 1, tokens: 0 };
        if (!best || best.matchedBy !== "structure" || c.size > best.size) best = cand;
        continue;
      }
      const ct = c.tokens || [];
      if (ct.length < MIN_OVERLAP || !pageTokens.length) continue;
      let overlap = 0;
      for (let j = 0; j < ct.length; j++) if (seen[ct[j]]) overlap++;
      const coverage = overlap / ct.length;
      if (overlap >= MIN_OVERLAP && coverage >= MIN_COVERAGE) {
        const cand = { hit: true, id: c.id, size: c.size, mode: c.mode || "warn", matchedBy: "tokens", coverage: Math.round(coverage * 100) / 100, tokens: overlap };
        if (!best || best.matchedBy !== "structure" && (cand.coverage > best.coverage || cand.coverage === best.coverage && c.size > best.size)) best = cand;
      }
    }
    return best;
  }

  // src/app/content/cluster-match/index.js
  var SNAPSHOT_KEY = "sfCloudCluster";
  function hashItems(arr) {
    const out = [];
    const list = Array.isArray(arr) ? arr : [];
    for (let i = 0; i < list.length; i++) {
      const s = String(list[i] == null ? "" : list[i]).trim();
      if (!s) continue;
      const h = fpHash(s);
      if (out.indexOf(h) === -1) out.push(h);
    }
    return out;
  }
  function signatureOf(fp, entryHosts) {
    const f = fp || {};
    const tokens = [];
    const groups = [
      f.scriptPaths && f.scriptPaths.items,
      f.apiTemplates && f.apiTemplates.items,
      f.redirectShape && f.redirectShape.items,
      f.cdnSet && f.cdnSet.hosts,
      f.net && f.net.hosts,
      entryHosts
    ];
    for (let g = 0; g < groups.length; g++) {
      const hs = hashItems(groups[g]);
      for (let i = 0; i < hs.length; i++) if (tokens.indexOf(hs[i]) === -1) tokens.push(hs[i]);
    }
    return {
      skeleton: String(f.skeleton && f.skeleton.hash || ""),
      dom: String(f.dom && f.dom.hash || ""),
      classes: String(f.classes && f.classes.hash || ""),
      tokens
    };
  }
  function createClusterMatcher(env) {
    const storageLocal = env && env.storageLocal || null;
    const runtime2 = env && env.runtime || null;
    let snap = null;
    let loading = null;
    function nowMs() {
      try {
        return typeof env.now === "function" ? Number(env.now()) : Date.now();
      } catch (e) {
        return Date.now();
      }
    }
    function alive() {
      if (!snap || !Array.isArray(snap.clusters) || !snap.clusters.length) return false;
      const exp = parseIsoMs(snap.expiresAt);
      return exp > 0 && exp > nowMs();
    }
    function load() {
      if (loading) return loading;
      loading = new Promise(function(resolve) {
        try {
          if (!storageLocal || typeof storageLocal.get !== "function") {
            resolve();
            return;
          }
          storageLocal.get({ [SNAPSHOT_KEY]: null }, function(o) {
            try {
              if (runtime2) void runtime2.lastError;
            } catch (e) {
            }
            try {
              snap = parseSnapshot(o && o[SNAPSHOT_KEY], nowMs());
            } catch (e) {
              snap = null;
            }
            resolve();
          });
        } catch (e) {
          resolve();
        }
      });
      return loading;
    }
    function ensure() {
      return load();
    }
    function invalidate() {
      snap = null;
      loading = null;
    }
    function hasSnapshot() {
      return alive();
    }
    function version() {
      return snap && snap.version || "";
    }
    function match(fp, entryHosts) {
      if (!alive()) return null;
      try {
        return matchSignature(snap, signatureOf(fp, entryHosts));
      } catch (e) {
        return null;
      }
    }
    return {
      ensure,
      invalidate,
      hasSnapshot,
      version,
      match
    };
  }

  // src/domain/report-policy/index.js
  var POLICY_VERSION = "sf-rp-1";
  var AUTO_SCHEMA = "sf-auto-1";
  var STATE_LOCAL = 0;
  var STATE_AS_IS = 1;
  var STATE_TRANSFORM = 2;
  var RAW_FIELDS = [
    /* ---- 上报样本：身份与判定 ---- */
    ["reportType", 1],
    ["host", 0],
    ["landing", 0],
    ["brands", 0],
    ["vendors", 0],
    ["pool", 1],
    ["cloudGray", 1],
    ["grayVersion", 1],
    ["level", 1],
    ["score", 1],
    ["weakSignals", 1],
    ["reasonCodes", 1],
    /* ---- 入口审计 ---- */
    ["entryAudit.total", 1],
    ["entryAudit.direct", 1],
    ["entryAudit.clean", 1],
    ["entryAudit.wrapper", 1],
    ["entryAudit.fake", 1],
    ["entryAudit.unknown", 1],
    ["entryAudit.bad", 1],
    ["entryAudit.allBad", 1],
    ["entryAudit.hosts", 2, "hashList", "entryAudit.hostHashes"],
    ["entryAudit.evidence", 1],
    ["entryAudit.labels", 1],
    /* ---- JSON-LD 结构化摘要 ---- */
    ["structuredData.types", 1],
    ["structuredData.ratingCount", 1],
    ["structuredData.publishers", 0],
    ["structuredData.downloadHosts", 2, "hashList", "structuredData.downloadHostHashes"],
    /* ---- 行为摘要 ---- */
    ["behavior.events", 1],
    ["behavior.domAdded", 1],
    ["behavior.baselineLinks", 1],
    ["behavior.baselineDlEntries", 1],
    ["behavior.truncated", 1],
    ["behavior.degraded", 1],
    /* ---- 结构指纹：元信息 ---- */
    ["fingerprint.schema", 1],
    ["fingerprint.shadow", 1],
    ["fingerprint.digest", 1],
    /* ---- 骨架 ---- */
    ["fingerprint.skeleton.hash", 1],
    ["fingerprint.skeleton.n", 1],
    ["fingerprint.skeleton.seq", 1],
    /* ---- 脚本路径模板 ---- */
    ["fingerprint.scriptPaths.hash", 1],
    ["fingerprint.scriptPaths.n", 1],
    ["fingerprint.scriptPaths.items", 2, "hashList", "fingerprint.scriptPaths.itemHashes"],
    /* ---- 接口路径模板 ---- */
    ["fingerprint.apiTemplates.hash", 1],
    ["fingerprint.apiTemplates.n", 1],
    ["fingerprint.apiTemplates.items", 2, "hashList", "fingerprint.apiTemplates.itemHashes"],
    /* ---- 跳转形态 ---- */
    ["fingerprint.redirectShape.hash", 1],
    ["fingerprint.redirectShape.meta", 1],
    ["fingerprint.redirectShape.rewrite", 1],
    ["fingerprint.redirectShape.probes", 1],
    ["fingerprint.redirectShape.n", 1],
    ["fingerprint.redirectShape.items", 2, "hashList", "fingerprint.redirectShape.itemHashes"],
    /* ---- CDN / 静态资源主机 ---- */
    ["fingerprint.cdnSet.hash", 1],
    ["fingerprint.cdnSet.n", 1],
    ["fingerprint.cdnSet.hosts", 2, "hashList", "fingerprint.cdnSet.hostHashes"],
    /* ---- DOM 结构 ---- */
    ["fingerprint.dom.hash", 1],
    ["fingerprint.dom.nodes", 1],
    ["fingerprint.dom.maxDepth", 1],
    ["fingerprint.dom.nTags", 1],
    ["fingerprint.dom.top", 1],
    /* ---- class 哈希 ---- */
    ["fingerprint.classes.hash", 1],
    ["fingerprint.classes.n", 1],
    /* ---- generator 原文：只留哈希（见 template.generatorHash），原文不离机 ---- */
    ["fingerprint.generator", 0],
    /* ---- 模板特征 ---- */
    ["fingerprint.template.generatorPresent", 1],
    ["fingerprint.template.generatorHash", 1],
    ["fingerprint.template.cms", 1],
    ["fingerprint.template.framework", 1],
    ["fingerprint.template.brandSlots", 1],
    ["fingerprint.template.hash", 1],
    /* ---- 语义 token 集合 ---- */
    ["fingerprint.tokens.scriptTokens", 1],
    ["fingerprint.tokens.apiTokens", 1],
    ["fingerprint.tokens.entryTokens", 1],
    ["fingerprint.tokens.hash", 1],
    /* ---- 下载文件名模式（仅 ext / 长度桶 / 随机段） ---- */
    ["fingerprint.filenamePattern.ext", 1],
    ["fingerprint.filenamePattern.lenBucket", 1],
    ["fingerprint.filenamePattern.randomSeg", 1],
    /* ---- 资源域分类 ---- */
    ["fingerprint.net.hash", 1],
    ["fingerprint.net.redirects", 1],
    ["fingerprint.net.hostsN", 1],
    ["fingerprint.net.ad", 1],
    ["fingerprint.net.analytics", 1],
    ["fingerprint.net.cdn", 1],
    ["fingerprint.net.other", 1],
    ["fingerprint.net.hosts", 2, "hashList", "fingerprint.net.hostHashes"],
    /* ---- 入口审计在指纹里的汇总 ---- */
    ["fingerprint.entry.hash", 1],
    ["fingerprint.entry.labels", 1],
    ["fingerprint.entry.evidence", 1],
    /* ---- 结构计数 ---- */
    ["fingerprint.counts.links", 1],
    ["fingerprint.counts.scripts", 1],
    ["fingerprint.counts.scriptSrcs", 1],
    ["fingerprint.counts.iframes", 1],
    ["fingerprint.counts.metaRefresh", 1],
    ["fingerprint.counts.forms", 1],
    ["fingerprint.counts.apiProbes", 1],
    ["fingerprint.counts.jsonLd", 1],
    ["fingerprint.counts.downloads", 1],
    ["fingerprint.counts.brands", 1],
    ["fingerprint.counts.skeleton", 1],
    ["fingerprint.counts.hrefRewrites", 1],
    ["fingerprint.counts.framework", 1]
  ];
  var META_AS_IS = ["extVersion", "sensitivity", "trigger"];
  var MAX_HASH_LIST2 = 24;
  var FIELDS = RAW_FIELDS.map(function(r) {
    return {
      path: String(r[0]),
      state: Number(r[1]) || STATE_LOCAL,
      transform: r[2] ? String(r[2]) : "",
      out: r[3] ? String(r[3]) : String(r[0])
    };
  });
  function rpHash(input) {
    const s = String(input == null ? "" : input);
    let a = 2166136261 >>> 0;
    let b = 2654435769 >>> 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      a ^= c;
      a = Math.imul(a, 16777619) >>> 0;
      b ^= c + i * 31 & 65535;
      b = Math.imul(b, 2246822507) >>> 0;
    }
    function hex8(n) {
      let x = (n >>> 0).toString(16);
      while (x.length < 8) x = "0" + x;
      return x;
    }
    return hex8(a) + hex8(b);
  }
  function _get(obj, path) {
    const parts = path.split(".");
    let cur = obj;
    for (let i = 0; i < parts.length; i++) {
      if (cur == null || typeof cur !== "object") return void 0;
      cur = cur[parts[i]];
    }
    return cur;
  }
  function _set(obj, path, val) {
    const parts = path.split(".");
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      const k = parts[i];
      if (!cur[k] || typeof cur[k] !== "object" || Array.isArray(cur[k])) cur[k] = {};
      cur = cur[k];
    }
    cur[parts[parts.length - 1]] = val;
  }
  function _clone(v) {
    if (Array.isArray(v)) {
      const a = [];
      for (let i = 0; i < v.length; i++) a.push(_clone(v[i]));
      return a;
    }
    if (v && typeof v === "object") {
      const o = {};
      const ks = Object.keys(v);
      for (let i = 0; i < ks.length; i++) o[ks[i]] = _clone(v[ks[i]]);
      return o;
    }
    return v;
  }
  function _transform(kind, v) {
    if (kind === "hashList") {
      if (!Array.isArray(v)) return [];
      const seen = /* @__PURE__ */ Object.create(null);
      const out = [];
      for (let i = 0; i < v.length && out.length < MAX_HASH_LIST2; i++) {
        const s = String(v[i] == null ? "" : v[i]).trim();
        if (!s) continue;
        const h = rpHash(s);
        if (seen[h]) continue;
        seen[h] = 1;
        out.push(h);
      }
      out.sort();
      return out;
    }
    if (kind === "hash") {
      const s = String(v == null ? "" : v).trim();
      return s ? rpHash(s) : "";
    }
    return "";
  }
  function _dayBucket(ms) {
    try {
      if (typeof ms !== "number" || !isFinite(ms)) return "";
      return new Date(ms).toISOString().slice(0, 10);
    } catch (e) {
      return "";
    }
  }
  function policySummary() {
    let a = 0, b = 0, c = 0;
    for (let i = 0; i < FIELDS.length; i++) {
      const s = FIELDS[i].state;
      if (s === STATE_AS_IS) b++;
      else if (s === STATE_TRANSFORM) c++;
      else a++;
    }
    return { version: POLICY_VERSION, schema: AUTO_SCHEMA, total: FIELDS.length, local: a, asIs: b, transform: c };
  }
  function buildAutoReport(report, ctx) {
    const src = report && typeof report === "object" ? report : {};
    const c = ctx && typeof ctx === "object" ? ctx : {};
    const out = { schema: AUTO_SCHEMA, policyVersion: POLICY_VERSION };
    for (let i = 0; i < META_AS_IS.length; i++) {
      const k = META_AS_IS[i];
      const v = c[k];
      if (typeof v === "string" && v) out[k] = v.slice(0, 40);
    }
    if (typeof c.nonce === "string" && c.nonce) out.nonce = c.nonce.slice(0, 64);
    if (typeof c.now === "number" && isFinite(c.now)) {
      const d = _dayBucket(c.now);
      if (d) out.day = d;
    }
    for (let i = 0; i < FIELDS.length; i++) {
      const f = FIELDS[i];
      if (f.state === STATE_LOCAL) continue;
      const v = _get(src, f.path);
      if (v === void 0 || v === null) continue;
      let ov;
      if (f.state === STATE_AS_IS) ov = _clone(v);
      else if (f.state === STATE_TRANSFORM) ov = _transform(f.transform, v);
      else continue;
      if (ov === void 0 || ov === null) continue;
      if (Array.isArray(ov) && !ov.length) continue;
      if (typeof ov === "string" && !ov) continue;
      _set(out, f.out, ov);
    }
    return out;
  }

  // src/app/content/inbox/index.js
  function createInbox(env) {
    const runtime2 = env.runtime;
    const toast = env.toast;
    const bilingual = env.bilingual;
    const HANDLERS = {
      /* 弹窗问「本页现在什么结论」——唯一一个同步回话、且必须 return true 的分支。 */
      "sf-getStatus": function(msg, sendResponse) {
        sendResponse(env.getLastResult());
        return true;
      },
      /* 后台已取消这次下载（判危 / 自动下载）→ 页面挂拦截卡 */
      "sf-download-blocked": function(msg) {
        env.downloadBlocked(env.hostname(), { url: msg.url || "", fromBackground: true });
      },
      /* 后台判为「高危扩展名下载」→ 页面挂「先暂停，再问一次」确认条 */
      "sf-dl-ext-blocked": function(msg) {
        env.extDlConfirm(env.hostname(), { url: msg.url || "", filename: msg.filename || "" });
      },
      /* 放行失败（站点第一次下载的豁免没走通）→ 让用户手动再点一次 */
      "sf-download-allow-failed": function() {
        toast("⚠️ 请手动在站内点击下载，已临时放行该链接");
      },
      /* ★ 2026-11-23：分析期间有一个下载被暂时按住了 —— 先给个「正在检查」的回执，
           避免用户以为点了下载毫无反应（旧实现是静默取消，等 11s 超时后什么都不弹）。 */
      "sf-dl-checking": function(msg) {
        try {
          const nm = msg.filename ? String(msg.filename).slice(0, 80) : "";
          toast(bilingual(
            "⏳ 已暂停" + (nm ? "「" + nm + "」" : "一个下载") + "，正在做安全检查（通常 1–3 秒），完成后会给出结果。",
            "⏳ Paused " + (nm ? "“" + nm + "”" : "a download") + ". Running a safety check (usually 1–3 s); the result will follow."
          ));
        } catch (e) {
        }
      },
      /* ★ 2026-11-23：后台拦截了「没有用户手势却自己开始」的自动下载 */
      "sf-auto-dl-blocked": function(msg) {
        try {
          const nm = msg.filename ? String(msg.filename).slice(0, 80) : "";
          const fZh = nm ? "「" + nm + "」" : "该文件";
          const fEn = nm ? "“" + nm + "”" : "this file";
          const isAnalysis = msg.reason === "analysis";
          toast(bilingual(
            "🛑 已拦截自动下载" + (isAnalysis ? "（页面还在安全分析中）" : "") + "：" + fZh + " 可能不是由你的点击触发的。如确需下载，请回到页面手动点击一次。",
            "🛑 Automatic download blocked" + (isAnalysis ? " (this page is still being analysed)" : "") + ": " + fEn + " was probably not triggered by your click. If you really need it, go back to the page and click once manually."
          ));
        } catch (e) {
        }
      },
      /* ★ 2026-11-26（二）：高危下载在我们来得及暂停之前，就已被别的下载器（IDM / 迅雷 / NDM / FDM /
            BitComet / Ghost / ABDM）cancel + erase 接走了。后台此时**不挂确认条**，只告知一声 ——
            挂了也没用：条目已不在，「继续下载」只能按 URL 重放，会和下载器里那份撞成重复下载。 */
      "sf-dl-taken-over": function(msg) {
        try {
          const nm = msg.filename ? String(msg.filename).slice(0, 80) : "";
          const fZh = nm ? "「" + nm + "」" : "该文件";
          const fEn = nm ? "“" + nm + "”" : "this file";
          if (msg.stage === "complete") {
            toast(bilingual(
              "⚠️ " + fZh + " 已完成下载，扩展未能拦截。请自行检查，必要时删除。",
              "⚠️ " + fEn + " finished downloading and the extension could not stop it. Check it yourself and delete it if needed."
            ));
          } else if (msg.stage === "interrupted") {
            toast(bilingual(
              "⚠️ " + fZh + " 的下载已中断（可能已取消或连接断开），未继续拦截；如仍需下载，请回到页面重新点击。",
              "⚠️ The download of " + fEn + " was interrupted (cancelled or connection dropped) and was not blocked further; click download again on the page if you still need it."
            ));
          } else if (msg.stage === "unpaused") {
            toast(bilingual(
              "⚠️ 未能暂停 " + fZh + "（可能仍在下载），扩展已尝试取消；请到浏览器下载栏检查并手动取消或删除。",
              "⚠️ Could not pause " + fEn + " (it may still be downloading); the extension tried to cancel it — check your browser downloads and cancel or delete it manually."
            ));
          } else {
            toast(bilingual(
              "⚠️ " + fZh + " 未被拦截：请优先在下载器中取消；点击「继续下载」会重复下载相同的文件。",
              "⚠️ " + fEn + " was not blocked: cancel it in your download manager first; choosing “Resume” downloads the same file again."
            ));
          }
        } catch (e) {
        }
      },
      /* ★ 2026-11-24：高危文件「暂停 + 询问」——后台已取消本次下载，这里挂非阻塞确认条。
            为什么不是 toast：toast 2.6s 就消失、也没法点；这个场景必须留出「继续下载」的出口，
            同时把来源域名与文件名摆明，让用户自己判断是不是页面在偷推安装包。 */
      "sf-exe-confirm": function(msg) {
        try {
          env.exeConfirm({ url: msg.url || "", host: msg.host || env.hostname(), filename: msg.filename || "", reason: msg.reason || "guard", siteFirst: !!msg.siteFirst });
        } catch (e) {
        }
      },
      /* ★ 2026-11-23：判定为「用户意图」而放行 → 只告知、不拦截的轻提示（10s 自动关，可点「知道了」） */
      "sf-allow-note": function(msg) {
        try {
          env.allowNote({ host: msg.host || "", filename: msg.filename || "", reason: msg.reason || "" });
        } catch (e) {
        }
      },
      /* ★ 2026-11-22：分析期间被取消的下载不会自动恢复，明确告知用户要重新点击 */
      "sf-held-dropped": function(msg) {
        try {
          const n = Number(msg.count) || 0;
          toast("分析已完成，刚才被拦下的 " + n + " 个下载已取消，不会自动重试；如仍需下载请重新点击。");
        } catch (e) {
        }
      },
      /* ★ 2026-12-14：暂停确认条 30 秒到点后的结果（后台真的取消了，不是只收条）。
           三种结果要分开说：真取消了 / 其实已经下完了 / 被下载器接走了（后者只能提醒）。 */
      "sf-dl-timeout-cancelled": function(msg) {
        try {
          const nm = msg.filename ? String(msg.filename).slice(0, 80) : "";
          const fZh = nm ? "「" + nm + "」" : "该下载";
          const fEn = nm ? "“" + nm + "”" : "The download";
          if (msg.stage === "complete") {
            toast(bilingual(
              "⚠️ 30 秒内未选择，「" + (nm || "该文件") + "」其实已经下载完成，扩展未能取消。请自行检查，必要时删除。",
              "⚠️ No choice was made within 30 s, but " + fEn + " had already finished downloading and could not be cancelled. Check it yourself and delete it if needed."
            ));
            return;
          }
          if (msg.stage && msg.stage !== "cancelled") {
            toast(bilingual(
              "⚠️ 30 秒内未选择，但 " + fZh + " 未能取消（可能已被下载器接管）。请到下载器中检查并取消任务。",
              "⚠️ No choice was made within 30 s, but " + fEn + " could not be cancelled (a download manager may have taken it). Check and cancel it in your download manager."
            ));
            return;
          }
          toast(bilingual(
            "⏱ 30 秒内未选择，已自动取消 " + fZh + "（已计入拦截次数）。需要时请回到页面重新点击下载。",
            "⏱ No choice within 30 s, so " + fEn + " was cancelled automatically (counted as a block). Click download again on the page if you still need it."
          ));
        } catch (e) {
        }
      },
      /* ★ 2026-11-26：分析期挂起方式改为「暂停」——
            safe → 后台 resume 同一条下载（不再新建请求），这里只做轻提示；
            timeout（判不出结论）→ 保持暂停，告诉用户可以去下载栏自行恢复或删除。 */
      "sf-held-resumed": function(msg) {
        try {
          const n = Number(msg.count) || 0;
          toast("安全检查通过，已继续刚才暂停的 " + n + " 个下载。");
        } catch (e) {
        }
      },
      "sf-held-timeout": function(msg) {
        try {
          const n = Number(msg.count) || 0;
          toast("安全检查未在预期时间内完成，" + n + " 个下载仍处于暂停状态；可在浏览器下载栏手动恢复或删除。");
        } catch (e) {
        }
      },
      /* ★ 2026-11-20：后台跟随跳转端点后推回的「隐藏分发域」，已同时写入自动学习黑名单 */
      "sf-resolver-hit": function(msg) {
        try {
          toast("🔎 已识别隐藏分发域名：" + (msg.host || "") + "，已加入下载黑名单", true);
        } catch (e) {
        }
      },
      /* ★ 2026-11-24：危险页「按钮背后的载荷地址」静态嗅探结果 → 后台已写入下载黑名单，这里只告知。
            与解析器跟随的差异：这条完全不需要联网，地址本来就写在页面里（href / data-* / 内联脚本）。 */
      "sf-payload-learned": function(msg) {
        try {
          const hs = (msg.hosts || []).filter(Boolean).slice(0, 4);
          if (hs.length) {
            toast("🔎 已记录 " + hs.length + " 个分发域名：" + hs.join(bilingual("、", ", ")) + "（已加入下载黑名单）", true);
          }
        } catch (e) {
        }
      },
      /* ★ 2026-11-29（v1.16.16）：被拦下载的「入库」提示。
            路径是 cancelDownload → _dlLearn，发生在点击之后、下载项已建时（比嗅探晚，但会兜住
            「探测没启动 / 下载器接管导致 onCreated 不触发」的情况）。文案里点明「来自本次下载」，
            以免和上面两条「未点击就识别到」的提示混淆。 */
      "sf-dl-learned": function(msg) {
        try {
          toast("🔎 已记录分发域名：" + (msg.host || "") + "，已加入下载黑名单（来自本次下载）", true);
        } catch (e) {
        }
      },
      /* ★ 2026-11-22：云端名单同步完成 → 作废本页的旧名单副本，并挂一条「建议重判」横幅。
            为什么要在这里作废缓存：本页的 analyzer 名单集合是页面加载时灌进去的，
            只弹横幅不换名单的话，用户点「确认」也还是拿旧名单重判，等于白重判。
            注意这里只换名单、不自动重判 —— 重判会清掉本页现有的拦截/解锁状态，
            必须由用户显式点「确认（重判）」触发（自动重判的效果与代价见 README 讨论）。
            ★ 2026-11-22（四）：页面在后台时不再就地挂横幅 —— 只记下待处理，等它被真正
            看到（visibilitychange / focus）时再由 installCloudUpdateLazyWatch 消费。
            这样「打开了但没在看」的标签页不会产生任何横幅和重判负载。
            5.25 起「条数整理 + 页面在后台就先攒着」在 cloud-lists/watch.js 的 receive()，
            本模块只负责把消息转给它。 */
      "sf-cloud-lists-updated": function(msg) {
        env.cloudUpdate(msg);
      },
      /* 2027-01-01 P2：右键「扫描二维码」——后台要这张图片在视口里的位置（截图裁剪回退用）。
         同步回话、保持通道（return true）。 */
      "sf-qr-rect": function(msg, sendResponse) {
        if (typeof env.qrRect !== "function") return;
        env.qrRect(msg, sendResponse);
        return true;
      },
      /* 2027-01-01 P2：二维码解码完成（后台本地解码）→ 主流程决定是否并入本页链接并重判。 */
      "sf-qr-result": function(msg) {
        if (typeof env.qrResult === "function") env.qrResult(msg);
      }
    };
    return {
      install: function() {
        runtime2.onMessage.addListener(function(msg, sender, sendResponse) {
          if (!msg || typeof msg.type !== "string") return;
          if (!Object.prototype.hasOwnProperty.call(HANDLERS, msg.type)) return;
          return HANDLERS[msg.type](msg, sendResponse, sender);
        });
      },
      // 测试用：把表暴露出来，才能断言「未知 type 不被吞、getStatus 一定回话」
      _handlers: HANDLERS
    };
  }

  // src/app/content/lockdown/index.js
  function createLockdown(env) {
    let observer = null;
    function neutralizeAll() {
      try {
        env.doc.querySelectorAll("a[href]").forEach(env.neutralize);
        env.doc.querySelectorAll("button, div, span, img, section, article, li").forEach(env.neutralize);
      } catch (e) {
      }
    }
    function hijackWindowOpen() {
      try {
        const _open = env.win.open;
        env.win.open = function(url) {
          if (!env.dangerNavBlocked(url)) return _open.apply(env.win, arguments);
          return null;
        };
      } catch (e) {
      }
    }
    function hijackAnchorClick() {
      try {
        const proto = env.win.HTMLAnchorElement && env.win.HTMLAnchorElement.prototype;
        if (proto && proto.click && !proto._sfClick) {
          const _click = proto.click;
          proto._sfClick = _click;
          proto.click = function() {
            const a = this;
            if (env.isUnblocked() || env.isNextAllowed()) return _click.call(a);
            const href = a.getAttribute("href") || a.href || "";
            const navHref = href && !/^(javascript:|#|mailto:|tel:|about:)/i.test(href) ? href : null;
            if (navHref && (env.isNavBlock() || env.isDownloadUrl(navHref) || a.dataset && a.dataset.sfBlocked || env.isDownloadEntry(a))) {
              if (env.isDangerActive()) {
                if (!env.byId("sf-overlay")) env.showDownloadBlocked(env.hostname(), { url: navHref });
                return;
              }
              if (env.isAnalyzing()) {
                env.showAnalyzingHint();
                return;
              }
            }
            return _click.call(a);
          };
        }
      } catch (e) {
      }
    }
    function hookChannelEvents() {
      env.installLocationGuard();
      env.doc.addEventListener("click", env.globalClickGuard, true);
      env.doc.addEventListener("mousedown", env.globalClickGuard, true);
      env.doc.addEventListener("pointerdown", env.globalClickGuard, true);
      env.doc.addEventListener("submit", function(e) {
        if (env.isUnblocked() || !env.isDangerActive() || env.isNextAllowed()) return;
        const f = e.target;
        const action = f && f.getAttribute && f.getAttribute("action") || "";
        if (env.isDownloadUrl(action)) {
          e.preventDefault();
          env.showDownloadBlocked(env.hostname(), { url: action });
        }
      }, true);
    }
    function watchInjectedNodes() {
      if (observer) return;
      observer = new env.MutationObserver(function(muts) {
        if (env.isUnblocked()) return;
        let touched = false;
        muts.forEach(function(m) {
          if (m && m.type === "attributes") {
            if (env.isNextAllowed && env.isNextAllowed()) return;
            const target = m.target;
            if (target && target.nodeType === 1 && m.attributeName === "href" && target.hasAttribute && target.hasAttribute("href")) {
              try {
                if (target.dataset && target.dataset.sfBlocked || env.isDownloadEntry && env.isDownloadEntry(target)) {
                  env.neutralize(target);
                }
              } catch (e) {
              }
            }
            return;
          }
          if (!m.addedNodes) return;
          m.addedNodes.forEach(function(n) {
            if (n.nodeType === 1) {
              touched = true;
              env.neutralize(n);
              try {
                if (n.querySelectorAll) n.querySelectorAll("a[href],button,div,span,img,section,article,li").forEach(env.neutralize);
              } catch (e) {
              }
            }
          });
        });
        if (touched) env.scheduleHarvestPayloads(500, false);
      });
      observer.observe(env.doc.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["href"] });
    }
    function startDiscovery() {
      env.probeHiddenDownloadResolvers();
      env.harvestPayloadTargets(true);
      try {
        if (env.doc.readyState === "loading") {
          env.doc.addEventListener("DOMContentLoaded", function() {
            env.scheduleHarvestPayloads(200, true);
            env.probeHiddenDownloadResolvers();
          }, { once: true });
        }
        env.win.addEventListener("load", function() {
          env.scheduleHarvestPayloads(200, true);
          env.probeHiddenDownloadResolvers();
        }, { once: true });
      } catch (e) {
      }
      env.setTimeout(function() {
        env.harvestPayloadTargets(true);
        env.probeHiddenDownloadResolvers();
      }, 2500);
      env.setTimeout(function() {
        env.harvestPayloadTargets(true);
      }, 6e3);
    }
    return {
      engage: function() {
        if (env.isUnblocked()) return;
        neutralizeAll();
        hijackWindowOpen();
        hijackAnchorClick();
        hookChannelEvents();
        watchInjectedNodes();
        startDiscovery();
      },
      // 测试用：观察器句柄（重复 engage 不得装第二个）
      _observer: function() {
        return observer;
      }
    };
  }

  // src/app/content/warn-overlay/mount.js
  function createOverlayMount(env) {
    const doc = env.doc;
    const win = env.win;
    const native = env.native;
    let dispatcherInstalled = false;
    let escInstalled = false;
    function installDispatcher() {
      if (dispatcherInstalled) return;
      dispatcherInstalled = true;
      const dispatch = function(e) {
        let el = e.target;
        if (!el || el.nodeType !== 1) return;
        let act = null, guard = 0;
        while (el && guard++ < 16) {
          const a = native.attr(el, "data-sf-act");
          if (a) {
            act = a;
            break;
          }
          el = el.parentElement;
        }
        if (!act) return;
        let root = el, g2 = 0;
        while (root && !root.__sfActions && g2++ < 16) root = root.parentElement;
        if (!root || !root.__sfActions) return;
        const fn = root.__sfActions[act];
        if (typeof fn !== "function") return;
        try {
          e.preventDefault();
        } catch (err) {
        }
        try {
          e.stopPropagation();
        } catch (err) {
        }
        try {
          fn(e, el);
        } catch (err) {
        }
      };
      native.on(win, "click", dispatch, true);
    }
    function installEscExit() {
      if (escInstalled) return;
      escInstalled = true;
      native.on(win, "keydown", function(e) {
        if (!e || e.key !== "Escape" && e.key !== "Esc") return;
        const ov = native.byId("sf-overlay");
        if (!ov) return;
        const fn = ov.__sfActions && ov.__sfActions.__escape;
        if (typeof fn === "function") {
          try {
            e.preventDefault();
          } catch (err) {
          }
          try {
            fn(e);
          } catch (err) {
          }
        }
      }, true);
    }
    function bind(root, map) {
      if (!root) return false;
      try {
        root.__sfActions = map || {};
      } catch (e) {
        return false;
      }
      installDispatcher();
      installEscExit();
      return true;
    }
    function buildFallbackExit(root, label) {
      let bar = null;
      try {
        bar = native.mk("div");
        if (!bar) return null;
        bar.className = "sf-fallback";
        try {
          native.setAttribute.call(bar, "data-sf-fallback", "1");
        } catch (e) {
        }
        const btn = native.mk("button");
        const span = native.mk("span");
        if (!btn || !span) return null;
        try {
          native.setAttribute.call(btn, "type", "button");
        } catch (e) {
        }
        btn.className = "sf-btn sf-btn-leave";
        btn.textContent = label || "离开此网站";
        try {
          native.setAttribute.call(btn, "data-sf-act", "leave");
        } catch (e) {
        }
        try {
          native.setAttribute.call(btn, "data-sf-fb", "1");
        } catch (e) {
        }
        span.className = "sf-fb-text";
        span.textContent = "🛡 SilverFoxBlocker：检测到高风险站点";
        native.put(bar, span);
        native.put(bar, btn);
        native.put(root, bar);
        try {
          bar.style.display = "none";
        } catch (e) {
        }
        return bar;
      } catch (e) {
        return null;
      }
    }
    function revealFallback(bar) {
      if (!bar) return;
      try {
        bar.style.display = "";
      } catch (e) {
      }
    }
    function watchdog(root, onFail) {
      setTimeout(function() {
        try {
          if (!root) return;
          if (!root.parentNode) return;
          const map = root.__sfActions;
          const acts = native.qsAll(root, "[data-sf-act]");
          let real = 0;
          if (acts) for (let i = 0; i < acts.length; i++) {
            if (!native.attr(acts[i], "data-sf-fb")) {
              real++;
            }
          }
          const fbBar = native.qs(root, "[data-sf-fallback]");
          let fbVisible = false;
          if (fbBar) {
            try {
              fbVisible = fbBar.style.display !== "none";
            } catch (e) {
            }
          }
          if (dispatcherInstalled && map && Object.keys(map).length && (real > 0 || fbVisible)) return;
          try {
            root.style.pointerEvents = "none";
          } catch (e) {
          }
          native.rm(root);
          if (typeof onFail === "function") {
            try {
              onFail();
            } catch (e) {
            }
          }
        } catch (e) {
        }
      }, 4e3);
    }
    function host() {
      return doc.documentElement || doc.body || null;
    }
    function mount(opts) {
      opts = opts || {};
      let overlay = null, fb = null;
      try {
        overlay = native.mk("div");
        if (!overlay) return null;
        overlay.id = opts.id || "";
        overlay.className = opts.className || "sf-overlay";
        bind(overlay, opts.actions || {});
        if (opts.html) overlay.innerHTML = opts.html;
        try {
          if (env.localize) env.localize(overlay, true);
        } catch (e) {
        }
        fb = buildFallbackExit(overlay, opts.fallbackLabel);
        native.put(host(), overlay);
        watchdog(overlay, opts.onFail);
        return { overlay, fb };
      } catch (e) {
        try {
          if (overlay) {
            if (!overlay.parentNode) {
              const fb2 = buildFallbackExit(overlay, opts.fallbackLabel);
              revealFallback(fb2);
              native.put(host(), overlay);
              fb = fb2;
            } else if (fb) {
              revealFallback(fb);
            } else {
              native.rm(overlay);
            }
          }
        } catch (e2) {
        }
        return overlay ? { overlay, fb, degraded: true } : null;
      }
    }
    function finish(fb) {
      try {
        if (fb && fb.parentNode) fb.parentNode.removeChild(fb);
      } catch (e) {
      }
    }
    function forceWhiteText(root, keepTitleGradient) {
      if (!root) return;
      try {
        const items = root.querySelectorAll("*");
        for (let i = 0; i < items.length; i++) {
          const el = items[i];
          if (el.nodeType !== 1) continue;
          if (keepTitleGradient && el.classList && el.classList.contains("sf-title")) {
            el.style.setProperty("-webkit-text-fill-color", "transparent", "important");
            continue;
          }
          el.style.setProperty("color", "#fff", "important");
          el.style.setProperty("-webkit-text-fill-color", "#fff", "important");
        }
        root.style.setProperty("color", "#fff", "important");
      } catch (e) {
      }
    }
    function close(el) {
      if (!el) return;
      if (!el.parentNode) {
        try {
          el.remove();
        } catch (e) {
        }
        return;
      }
      el.classList.add("sf-closing");
      let done = false;
      const finish2 = () => {
        if (done) return;
        done = true;
        try {
          el.style.pointerEvents = "none";
        } catch (e) {
        }
        try {
          el.style.display = "none";
        } catch (e) {
        }
        try {
          el.remove();
        } catch (e) {
        }
      };
      try {
        el.addEventListener("animationend", finish2, { once: true });
        el.addEventListener("transitionend", finish2, { once: true });
      } catch (e) {
      }
      setTimeout(finish2, 420);
    }
    return {
      bind,
      mount,
      finish,
      revealFallback,
      forceWhiteText,
      close,
      host,
      dispatcherInstalled: function() {
        return dispatcherInstalled;
      }
    };
  }

  // src/app/content/warn-overlay/index.js
  function createWarnOverlay(env) {
    const ui = env.ui || null;
    const mount = createOverlayMount(env);
    let warningOverlay = null;
    let keepAliveObserver = null;
    function byId(id) {
      return env.native.byId(id);
    }
    function dismissHint() {
      const h = byId("sf-hint");
      if (!h) return;
      try {
        env.native.rm(h);
      } catch (e) {
        try {
          h.remove();
        } catch (e2) {
        }
      }
    }
    function mainActions(card, result) {
      const base = env.actionsFor(card, result) || {};
      base.continue = function() {
        try {
          showContinue(result);
        } catch (e) {
        }
      };
      return base;
    }
    function rerenderDanger(result) {
      const root = byId("sf-overlay");
      if (!root) return false;
      const card = env.native.qs(root, ".sf-card");
      if (!card) return false;
      renderDangerCard(card, result);
      try {
        mount.forceWhiteText(card, true);
      } catch (e) {
      }
      mount.bind(root, mainActions(card, result));
      return true;
    }
    function renderDangerCard(card, result) {
      if (ui) {
        try {
          card.innerHTML = ui.warningHtml({
            host: env.hostname(),
            reasons: result && result.reasons || [],
            score: result && result.score || 0,
            threshold: result && result.threshold || 0
          });
        } catch (e) {
          card.innerHTML = '<h2 class="sf-title">SF</h2>';
        }
      } else {
        card.innerHTML = '<h2 class="sf-title">SF</h2>';
      }
      try {
        env.syncBlacklistButton(card);
      } catch (e) {
      }
    }
    function keepAlive(el, shouldKeep) {
      if (!el || keepAliveObserver) return;
      try {
        const hostNode = mount.host();
        if (!hostNode) return;
        let tries = 0;
        const MO = env.MutationObserver;
        if (typeof MO !== "function") return;
        keepAliveObserver = new MO(function() {
          try {
            if (tries >= 3) {
              teardownKeepAlive();
              return;
            }
            if (!el.isConnected && shouldKeep()) {
              tries++;
              env.native.put(mount.host(), el);
            }
          } catch (e) {
          }
        });
        keepAliveObserver.observe(hostNode, { childList: true });
      } catch (e) {
        keepAliveObserver = null;
      }
    }
    function teardownKeepAlive() {
      try {
        if (keepAliveObserver) keepAliveObserver.disconnect();
      } catch (e) {
      }
      keepAliveObserver = null;
    }
    function showDanger(result) {
      dismissHint();
      if (env.acknowledged()) return false;
      const existing = byId("sf-overlay");
      if (existing) {
        try {
          const card2 = env.native.qs(existing, ".sf-card");
          if (card2 && env.native.qs(card2, "#sf-blocklist")) rerenderDanger(result);
        } catch (e) {
        }
        return true;
      }
      let card = null;
      try {
        card = env.native.mk("div");
        if (!card) throw new Error("createElement failed");
        card.className = "sf-card";
      } catch (e) {
        try {
          env.toast("⚠️ SilverFoxBlocker：检测到高风险站点（弹窗渲染异常，请离开该网站）");
        } catch (e2) {
        }
        return false;
      }
      const mounted = mount.mount({
        id: "sf-overlay",
        className: "sf-overlay" + (env.fontMode() === "smiley" ? " sf-font-smiley" : ""),
        html: "",
        fallbackLabel: "离开此网站",
        actions: mainActions(card, result),
        onFail: function() {
          try {
            env.toast("⚠️ 拦截弹窗异常，已自动移除遮罩，请离开该网站");
          } catch (e) {
          }
        }
      });
      if (!mounted || !mounted.overlay) return false;
      const overlay = mounted.overlay;
      warningOverlay = overlay;
      try {
        env.native.put(overlay, card);
        renderDangerCard(card, result);
        mount.forceWhiteText(card, true);
        mount.finish(mounted.fb);
      } catch (e) {
        try {
          mount.revealFallback(mounted.fb);
        } catch (e2) {
        }
        try {
          env.toast("⚠️ 拦截弹窗渲染异常，已切换为简易提示，请离开该网站");
        } catch (e2) {
        }
      }
      keepAlive(overlay, function() {
        if (env.acknowledged()) return false;
        try {
          if (overlay.classList.contains("sf-closing")) return false;
        } catch (e) {
        }
        return true;
      });
      return true;
    }
    function showContinue(result) {
      const overlay = warningOverlay || byId("sf-overlay");
      const card = overlay ? env.native.qs(overlay, ".sf-card") : null;
      if (!card) return;
      card.innerHTML = ui ? ui.continueHtml({ host: env.hostname() }) : '<h2 class="sf-title">SF</h2>';
      const ccActions = mainActions(card, result);
      ccActions["cc-back"] = function() {
        try {
          rerenderDanger(result);
        } catch (e) {
        }
      };
      ccActions["cc-go"] = function() {
        try {
          env.markAcknowledged();
        } catch (e) {
        }
        teardownKeepAlive();
        try {
          mount.close(overlay);
        } catch (e) {
        }
        try {
          env.onContinue(result);
        } catch (e) {
        }
      };
      mount.bind(overlay, ccActions);
    }
    function showBanner(result) {
      dismissHint();
      if (byId("sf-banner")) return false;
      let banner = null;
      try {
        banner = env.native.mk("div");
        if (!banner) return false;
        banner.id = "sf-banner";
        banner.className = "sf-banner" + (env.fontMode() === "smiley" ? " sf-font-smiley" : "");
        mount.bind(banner, env.bannerActions());
        env.native.put(mount.host(), banner);
        renderBanner(banner, result);
        return true;
      } catch (e) {
        try {
          if (banner) env.native.rm(banner);
        } catch (e2) {
        }
        return false;
      }
    }
    function renderBanner(banner, result) {
      banner.innerHTML = ui ? ui.bannerHtml({ count: env.countBlocked() }) : "";
      mount.forceWhiteText(banner, false);
      try {
        if (env.localize) env.localize(banner, true);
      } catch (e) {
      }
    }
    function rerenderBanner(result) {
      const b = byId("sf-banner");
      if (b) renderBanner(b, result);
    }
    function updateBannerCount() {
      const b = byId("sf-bcount");
      if (b) b.textContent = env.countBlocked();
    }
    function showReleaseConfirm() {
      const banner = byId("sf-banner");
      if (!banner) return;
      banner.innerHTML = ui ? ui.releaseConfirmHtml() : "";
      try {
        if (env.localize) env.localize(banner, true);
      } catch (e) {
      }
    }
    function showWarnHint(result) {
      if (byId("sf-overlay") || byId("sf-banner")) return false;
      if (byId("sf-hint")) return false;
      let hint = null;
      try {
        hint = env.native.mk("div");
        if (!hint) return false;
        hint.id = "sf-hint";
        hint.className = "sf-hint" + (env.fontMode() === "smiley" ? " sf-font-smiley" : "");
        mount.bind(hint, { hclose: function() {
          mount.close(hint);
        } });
        env.native.put(mount.host(), hint);
        hint.innerHTML = ui ? ui.warnHintHtml({ host: env.hostname(), score: result && result.score || 0 }) : "";
        mount.forceWhiteText(hint, false);
        try {
          if (env.localize) env.localize(hint, true);
        } catch (e) {
        }
        return true;
      } catch (e) {
        try {
          if (hint) env.native.rm(hint);
        } catch (e2) {
        }
        return false;
      }
    }
    return {
      // 视图
      showDanger,
      rerenderDanger,
      showContinue,
      showBanner,
      rerenderBanner,
      showReleaseConfirm,
      showWarnHint,
      updateBannerCount,
      // 动作表（黑色单里的「返回主卡」也要用它，保证两处永远同一份）
      mainActions,
      // 装配原语：下载弹窗等**不属于本模块**的视图直接复用，避免第二份看门狗
      mount: mount.mount,
      bind: mount.bind,
      finish: mount.finish,
      revealFallback: mount.revealFallback,
      forceWhiteText: mount.forceWhiteText,
      close: mount.close,
      root: function() {
        return warningOverlay;
      },
      teardownKeepAlive
    };
  }

  // src/app/content/dl-dialogs/index.js
  function createDownloadDialogs(env) {
    const doc = env.doc;
    const ui = env.ui || null;
    const after = env.setTimeout;
    function showBlocked(host, opts) {
      opts = opts || {};
      if (env.byId("sf-dl-blocked")) return false;
      const html = ui ? ui.downloadBlockedHtml({ host, dlMgrNoticeOn: env.dlMgrNoticeOn() }) : "";
      let overlayRef = null;
      const mounted = env.mount({
        id: "sf-dl-blocked",
        className: "sf-overlay" + (env.fontMode() === "smiley" ? " sf-font-smiley" : ""),
        html,
        fallbackLabel: "保持拦截",
        actions: {
          "dl-keep": function() {
            env.close(overlayRef);
          },
          "dl-allow": function() {
            allowAndReplay(host, opts, overlayRef);
          },
          __escape: function() {
            env.close(overlayRef);
          }
        },
        onFail: function() {
          try {
            env.toast("⚠️ 下载拦截弹窗异常，已自动移除遮罩");
          } catch (e) {
          }
        }
      });
      if (!mounted || !mounted.overlay) return false;
      overlayRef = mounted.overlay;
      if (!opts.fromBackground) {
        try {
          env.recordBlocked(host, env.extractBlockUrl(opts));
        } catch (e) {
        }
      }
      env.forceWhiteText(overlayRef, true);
      env.finish(mounted.fb);
      return true;
    }
    function allowAndReplay(host, opts, overlayRef) {
      env.close(overlayRef);
      const url = (env.absolutizeUrl(opts.url) || env.getEntryDownloadUrl(opts.target) || "").trim();
      const trigger = function() {
        env.allowNextAction(1500);
        const t = opts.target;
        if (t) {
          try {
            env.restoreEntryHandlers(t);
          } catch (e) {
          }
          const fn = typeof t.click === "function" ? t.click : null;
          if (fn) {
            try {
              fn.call(t);
              return;
            } catch (e) {
            }
          }
        }
        if (url) {
          const a = doc.createElement("a");
          a.href = url;
          a.download = "";
          a.target = "_blank";
          a.style.display = "none";
          doc.body.appendChild(a);
          a.click();
          after(function() {
            try {
              a.remove();
            } catch (e) {
            }
          }, 100);
          return;
        }
        try {
          env.toast("无法获取该下载地址，请在页面内手动重新点击下载");
        } catch (e) {
        }
      };
      const sent = env.msg(
        { type: "sf-allow-download", url, hostname: host, fromPage: true },
        function(resp) {
          if (resp && resp.resumed) {
            try {
              env.toast("已继续下载");
            } catch (e) {
            }
            return;
          }
          trigger();
        }
      );
      if (!sent) trigger();
    }
    function showExt(host, opts) {
      opts = opts || {};
      if (env.byId("sf-dl-ext")) return false;
      const html = ui ? ui.extDownloadHtml({ host, filename: opts.filename || "" }) : "";
      let overlayRef = null;
      const mounted = env.mount({
        id: "sf-dl-ext",
        className: "sf-overlay" + (env.fontMode() === "smiley" ? " sf-font-smiley" : ""),
        html,
        fallbackLabel: "保持拦截",
        actions: {
          "dl-ext-keep": function() {
            env.close(overlayRef);
          },
          "dl-ext-allow": function() {
            env.close(overlayRef);
            env.msg({ type: "sf-allow-download", url: opts.url || "", hostname: host });
            try {
              env.toast("已放行，正在重新下载该文件");
            } catch (e) {
            }
          },
          __escape: function() {
            env.close(overlayRef);
          }
        },
        onFail: function() {
          try {
            env.toast("⚠️ 下载拦截弹窗异常，已自动移除遮罩");
          } catch (e) {
          }
        }
      });
      if (!mounted || !mounted.overlay) return false;
      overlayRef = mounted.overlay;
      env.forceWhiteText(overlayRef, true);
      env.finish(mounted.fb);
      return true;
    }
    return { showBlocked, showExt };
  }

  // src/app/content/verdict-render/index.js
  function createVerdictRender(env) {
    function render(result) {
      const r = result || {};
      if (!r.analyzed || r.disabled) return "none";
      if (env.isUnblocked() || env.isRevoked()) return "none";
      if (r.level === "danger") {
        if (env.isAcknowledged()) {
          env.showBanner(r);
          return "banner";
        }
        env.showDanger(r);
        return "danger";
      }
      if (r.level === "warn") {
        env.showHint(r);
        return "hint";
      }
      return "none";
    }
    return { render };
  }

  // src/app/content/host-inherit/index.js
  var PURGED_BLOCKED_HOSTS = ["malware-filter.gitlab.io"];
  var MAX_HOSTS = 500;
  function createHostInherit(env) {
    const storageLocal = env.storageLocal;
    const PromiseCtor = env.promise || Promise;
    let blockedHosts = null;
    function normalize(host) {
      return String(host || "").toLowerCase().replace(/^www\./, "");
    }
    function isPurged(host) {
      const h = normalize(host);
      if (!h) return false;
      return PURGED_BLOCKED_HOSTS.some((p) => h === p || h.endsWith("." + p));
    }
    function ancestorsOf(host) {
      const h = normalize(host);
      const out = [h];
      let idx = h.indexOf(".");
      while (idx !== -1) {
        out.push(h.slice(idx + 1));
        idx = h.indexOf(".", idx + 1);
      }
      return out;
    }
    function sevOf(level) {
      return level === "danger" ? 2 : 1;
    }
    function ensureLoaded() {
      if (blockedHosts) return PromiseCtor.resolve(blockedHosts);
      return new PromiseCtor(function(resolve) {
        try {
          storageLocal.get({ sfBlockedHosts: [], sfBlockedHostsCleared: false }, function(o) {
            if (!o || !o.sfBlockedHostsCleared) {
              try {
                storageLocal.set({ sfBlockedHosts: [], sfBlockedHostsCleared: true });
              } catch (e) {
              }
              blockedHosts = /* @__PURE__ */ new Map();
              resolve(blockedHosts);
              return;
            }
            const m = /* @__PURE__ */ new Map();
            let purged = 0;
            (Array.isArray(o.sfBlockedHosts) ? o.sfBlockedHosts : []).forEach(function(s) {
              if (typeof s !== "string") return;
              const i = s.lastIndexOf("|");
              const hostKey = (i === -1 ? s : s.slice(0, i)).toLowerCase();
              if (isPurged(hostKey)) {
                purged++;
                return;
              }
              if (i === -1) m.set(hostKey, "danger");
              else m.set(hostKey, s.slice(i + 1) === "warn" ? "warn" : "danger");
            });
            if (purged) {
              const arr = Array.from(m.entries()).map(([k, v]) => k + "|" + v);
              try {
                storageLocal.set({ sfBlockedHosts: arr });
              } catch (e) {
              }
            }
            blockedHosts = m;
            resolve(blockedHosts);
          });
        } catch (e) {
          blockedHosts = /* @__PURE__ */ new Map();
          resolve(blockedHosts);
        }
      });
    }
    function inheritedLevel(host) {
      if (!blockedHosts) return null;
      let best = null, bestSev = 0;
      const list = ancestorsOf(host);
      for (let i = 0; i < list.length; i++) {
        const lv = blockedHosts.get(list[i]);
        if (!lv) continue;
        const s = sevOf(lv);
        if (s > bestSev) {
          bestSev = s;
          best = lv;
        }
      }
      return best;
    }
    function clear(host) {
      const h = normalize(host);
      if (!h || !blockedHosts || !blockedHosts.size) return;
      let changed = false;
      const keys = Array.from(blockedHosts.keys());
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (k === h || k.endsWith("." + h)) {
          blockedHosts.delete(k);
          changed = true;
        }
      }
      if (changed) {
        const arr = Array.from(blockedHosts.entries()).map(([k, v]) => k + "|" + v);
        try {
          storageLocal.set({ sfBlockedHosts: arr });
        } catch (e) {
        }
      }
    }
    return {
      ensureLoaded,
      inheritedLevel,
      clear,
      // 只给测试用：差分要逐条比集合内容，而不是只看「有没有命中」
      _hosts: function() {
        return blockedHosts;
      },
      _ancestorsOf: ancestorsOf,
      MAX_HOSTS,
      PURGED: PURGED_BLOCKED_HOSTS.slice()
    };
  }

  // src/app/content/blocklist/index.js
  function createBlocklist(env) {
    const loc = env.loc;
    const queryAll = env.queryAll;
    const classifyLink = env.classifyLink || function() {
      return "";
    };
    const elementText = env.elementText || function() {
      return "";
    };
    const downloadTexts = env.downloadTexts || [];
    const registrableDomain2 = env.registrableDomain;
    const getStore = env.getStore || function() {
      return env.store || null;
    };
    const sync = env.sync;
    const isHostBlacklisted = env.isHostBlacklisted || function() {
      return false;
    };
    const t = env.t || function(zh) {
      return zh;
    };
    const MAX_COLLECT = 8;
    const RX_FILE = /\.(exe|msi|zip|rar|7z|iso|img|apk|bat|cmd|scr|vbs|jar|dmg|pkg|tar|gz)(\?|#|$)/i;
    function readList(cb) {
      const s = getStore();
      if (s) return s.read(cb);
      sync.get({ customBadDomains: [] }, cb);
    }
    function writeList(obj, cb) {
      const s = getStore();
      if (s) return s.write(obj, cb);
      sync.set(obj, cb);
    }
    function collectThirdPartyDownloadHosts() {
      const pageReg = registrableDomain2(loc.hostname);
      const found = /* @__PURE__ */ new Map();
      const add = function(raw, el) {
        if (!raw) return;
        let abs = "";
        try {
          abs = new URL(String(raw).trim(), loc.href).href;
        } catch (e) {
          return;
        }
        if (!/^https?:/i.test(abs)) return;
        let host = "";
        try {
          host = new URL(abs).hostname.toLowerCase();
        } catch (e) {
          return;
        }
        const reg = registrableDomain2(host);
        if (!reg || reg === pageReg) return;
        if (found.size >= MAX_COLLECT || found.has(reg)) return;
        let kind = "";
        try {
          kind = classifyLink(abs);
        } catch (e) {
        }
        const byName = RX_FILE.test(abs);
        const byKind = kind === "exec" || kind === "archive" || kind === "cloud";
        let byText = false;
        try {
          const txt = elementText(el || {});
          byText = !!(txt && downloadTexts.some(function(k) {
            return txt.indexOf(k) !== -1;
          }));
        } catch (e) {
        }
        if (!byName && !byKind && !byText) return;
        found.set(reg, abs);
      };
      try {
        const els = queryAll("a[href],a[data-sf-original-href],[data-url],[data-href],[data-download]");
        for (let i = 0; i < els.length; i++) {
          const el = els[i];
          if (!el || !el.getAttribute) continue;
          add(el.getAttribute("data-sf-original-href"), el);
          add(el.getAttribute("href"), el);
          add(el.getAttribute("data-url"), el);
          add(el.getAttribute("data-href"), el);
          add(el.getAttribute("data-download"), el);
        }
      } catch (e) {
      }
      return Array.from(found.keys());
    }
    function addHosts(hosts, onDone) {
      const list = (Array.isArray(hosts) ? hosts : [hosts]).map(function(h) {
        return String(h || "").toLowerCase().replace(/^www\./, "").trim();
      }).filter(Boolean);
      if (!list.length) {
        if (onDone) onDone(false, []);
        return;
      }
      try {
        readList(function(s) {
          try {
            const arr = Array.isArray(s && s.customBadDomains) ? s.customBadDomains.slice() : [];
            const added = [];
            list.forEach(function(h) {
              if (!isHostBlacklisted(h, arr)) {
                arr.push(h);
                added.push(h);
              }
            });
            if (!added.length) {
              if (onDone) onDone(true, []);
              return;
            }
            writeList({ customBadDomains: arr }, function(err) {
              if (onDone) onDone(!err, err ? [] : added);
            });
          } catch (e) {
            if (onDone) onDone(false, []);
          }
        });
      } catch (e) {
        if (onDone) onDone(false, []);
      }
    }
    function addCurrentHost(onDone) {
      const host = String(loc.hostname || "").toLowerCase().replace(/^www\./, "");
      if (!host) return;
      try {
        readList(function(s) {
          try {
            const arr = Array.isArray(s && s.customBadDomains) ? s.customBadDomains.slice() : [];
            if (!isHostBlacklisted(host, arr)) arr.push(host);
            writeList({ customBadDomains: arr }, function(err) {
              if (err) {
                if (onDone) onDone(false, t("加入自定义恶意域名黑名单失败：", "Failed to add to the custom malicious-domain blocklist: ") + (err.message || err));
                return;
              }
              if (onDone) onDone(true, "已加入自定义恶意域名黑名单：" + host);
            });
          } catch (e) {
            if (onDone) onDone(false, t("加入自定义恶意域名黑名单失败", "Failed to add to the custom malicious-domain blocklist"));
          }
        });
      } catch (e) {
        if (onDone) onDone(false, t("加入自定义恶意域名黑名单失败", "Failed to add to the custom malicious-domain blocklist"));
      }
    }
    return {
      collectThirdPartyDownloadHosts,
      addHosts,
      addCurrentHost,
      MAX_COLLECT
    };
  }

  // src/domain/qr/index.js
  function mergeQrLinks(data, qrLinks) {
    if (!data || !Array.isArray(data.links) || !Array.isArray(qrLinks) || !qrLinks.length) return 0;
    const seen = /* @__PURE__ */ new Set();
    for (let i = 0; i < data.links.length; i++) {
      const l = data.links[i];
      if (l && l.href) seen.add(String(l.href));
    }
    let added = 0;
    for (let i = 0; i < qrLinks.length; i++) {
      const q = qrLinks[i];
      if (!q || !q.href) continue;
      const href = String(q.href);
      if (seen.has(href)) continue;
      seen.add(href);
      data.links.push({ href, text: q.text || "(.qr)" });
      added++;
    }
    return added;
  }

  // src/i18n/lang.js
  var LANG_ZH = "zh_CN";
  var LANG_EN = "en_US";
  var DEFAULT_LANG = LANG_ZH;
  function normalizeLang(v) {
    const s = String(v == null ? "" : v).trim().toLowerCase().replace(/-/g, "_");
    if (!s) return DEFAULT_LANG;
    const head = s.split("_")[0];
    if (head === "en") return LANG_EN;
    if (head === "zh") return LANG_ZH;
    return DEFAULT_LANG;
  }
  function isEnglish(v) {
    return normalizeLang(v) === LANG_EN;
  }

  // src/content/main.js
  (function() {
    "use strict";
    const SF = window.SF_ANALYZER;
    function SFBI(zh, en) {
      try {
        if (typeof window.__sfLang === "function" && isEnglish(window.__sfLang())) return en;
      } catch (e) {
      }
      return zh;
    }
    const ABS_URL_RE = /^(https?:)?\/\//i;
    const DLINK_URL_RE = /https?:\/\/[^\s"'<>（）()【】\[\]{}|\\^`]+/gi;
    const TXT_EXT_RE = /\.txt(?:[?#]|$)/i;
    const _COLLECT = window.SF_COLLECT;
    const RUNTIME_PROBE = createRuntimeProbe(window);
    const EXT_SCRIPT_SCANNER = createExtScriptScanner({
      fetchFn: function(url, init) {
        return fetch(url, init);
      },
      isKnownBad: function(h) {
        return !!(SF && typeof SF.isKnownBad === "function" && SF.isKnownBad(h));
      }
    });
    const ARCHIVE_PROBE = createArchiveProbe({
      probeFn: function(url) {
        return sendMsg({ type: "sf-archive-probe", url });
      },
      classify: function(h) {
        return SF && typeof SF.classifyLink === "function" ? SF.classifyLink(h) : "other";
      }
    });
    const _UI = window.SF_UI;
    function isDlLink(u) {
      return _COLLECT ? _COLLECT.isDownloadLink(u) : false;
    }
    function isExecutableScript(s) {
      return _COLLECT ? _COLLECT.isExecutableScript(s) : true;
    }
    const DEFAULTS = {
      enabledGlobal: true,
      showWarning: true,
      autoBlockDownloads: true,
      notify: true,
      // 敏感度：设置页已无对应控件（2026-11-11），此值恒为 'medium'；保留 key 是因为
      // 评分引擎仍读它（中档阈值 40/80、组合升级 3 项中风险），删掉会退化成同一默认值但失去显式语义。
      sensitivity: "medium",
      enabled: {
        domainImpersonation: true,
        icpMissing: true,
        lowQuality: true,
        execDownload: true,
        cloudDiskDist: true,
        obfuscatedJs: true,
        vmDetection: true,
        socialEngineering: true,
        fakeOfficial: true,
        redirectIframe: true,
        domainStructure: true,
        brandedExe: true,
        passwordArchive: true
      },
      allowlist: [],
      customKeywords: [],
      customBadDomains: [],
      // ★ 2026-11-23：用户自定义「黑名单例外」（可推翻自定义黑名单，不能推翻云端/内置黑名单）
      exceptionDomains: [],
      fontMode: "system",
      // 'system' | 'smiley'
      theme: "dark",
      // 'dark' | 'light'
      fontScale: 1,
      // 0.85 ~ 1.40，界面字号缩放系数
      // 威胁情报 API（可选）：默认关闭；启用后扩展实时查询当前域名在第三方情报库的判定。
      // VirusTotal 需用户自有 Key；URLhaus / NetAPI 无需 Key（免费公开接口）。
      threatIntel: {
        enabled: false,
        providers: { virustotal: { enabled: false, apiKey: "" }, urlhaus: { enabled: false }, netapi: { enabled: false }, googlesafebrowsing: { enabled: false, apiKey: "" }, foxapi: { enabled: false, apiKey: "" } }
      },
      // 合作者官网名单的本地快照（随扩展分发，默认开启；与 threatIntel / FoxAPI 开关相互独立）
      partnerSnapshot: { enabled: true },
      // 社区维护的本地黑名单总开关（默认关）：关着时五个名单一律不查询、不渲染横幅
      communityLists: { enabled: false },
      // OpenPhish 本地钓鱼黑名单：启用后与本地静态域名名单比对，命中即渲染横幅
      openphish: { enabled: false, lastUpdated: 0 },
      // PhishDestroy 本地钓鱼黑名单：同上的第二个静态名单源（独立横幅、独立开关）
      phishdestroy: { enabled: false, lastUpdated: 0 },
      // HaGeZi's Threat Intelligence Feeds：第三个静态名单源（独立横幅、独立开关）
      hagezi: { enabled: false, lastUpdated: 0, variant: "full" },
      // 第四 / 第五个静态名单源（AdBlock 语法，只收录整站域名规则）
      badware: { enabled: false, lastUpdated: 0 },
      dsam: { enabled: false, lastUpdated: 0 },
      // ★ 2026-12-29：自动上报（嵌套 enabled，默认关）。必须列在本表：sync.get(DEFAULTS) 只返回
      //   这里列出的键，漏掉它会让 settings.autoReport 恒为 undefined，内容脚本永远不入队本地记录。
      autoReport: { enabled: false },
      // ★ 2026-12-31：自动上报时是否附带完整页面地址（含查询串）/ 完整主机名；v4.30.16 起默认开
      //   （父开关 autoReport.enabled 仍默认关）；必须列在 DEFAULTS 里才能读回
      autoReportFullUrl: true,
      autoReportHost: true
    };
    let lastResult = { analyzed: false };
    let unblocked = false;
    let dangerActive = false;
    let navBlock = false;
    let fullLockdown = false;
    let dangerReported = false;
    let dangerAcknowledged = false;
    let revoked = false;
    let didRun = false;
    let behaviorRecheckHook = null;
    let _behaviorNavChain = [];
    let qrLinks = [];
    let qrPageHref = "";
    let runGen = 0;
    let lastAnalysisMs = 0;
    let lastRunT0 = 0;
    const JUDGE_BUDGET_MS = 5e3;
    const PORT_TIMEOUT = function(fn, ms) {
      return setTimeout(fn, ms);
    };
    const PORT_CLEAR_TIMEOUT = function(id) {
      clearTimeout(id);
    };
    const PORT_INTERVAL = function(fn, ms) {
      return setInterval(fn, ms);
    };
    const PORT_CLEAR_INTERVAL = function(id) {
      clearInterval(id);
    };
    const BEHAVIOR_TRACE = createBehaviorTrace({
      doc: document,
      win: window,
      loc: location,
      MutationObserver,
      performance: typeof performance !== "undefined" ? performance : null,
      PerformanceObserver: typeof PerformanceObserver !== "undefined" ? PerformanceObserver : null,
      setTimeout: PORT_TIMEOUT,
      clearTimeout: PORT_CLEAR_TIMEOUT,
      now: function() {
        try {
          return typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
        } catch (e) {
          return Date.now();
        }
      },
      host: location && location.hostname || "",
      classifyLink: function(u) {
        try {
          return SF && typeof SF.classifyLink === "function" ? SF.classifyLink(u) : "";
        } catch (e) {
          return "";
        }
      },
      onChange: function() {
        if (typeof behaviorRecheckHook === "function") {
          try {
            behaviorRecheckHook();
          } catch (e) {
          }
        }
      }
    });
    const BEHAVIOR_PROBE = createBehaviorProbe({
      storageLocal: storage && storage.local,
      now: function() {
        return Date.now();
      }
    });
    function noteBehaviorShadow(data) {
      try {
        if (!BEHAVIOR_PROBE || !data || !data.behaviorTrace) return;
        const tr = data.behaviorTrace;
        const host = String(data.hostname || tr.host || "").toLowerCase();
        let shadow = [];
        if (SF && typeof SF.evaluateBehaviorTrace === "function") {
          const bv = SF.evaluateBehaviorTrace(tr, {
            host,
            isOfficialHost: !!(host && typeof SF.isOfficialDomain === "function" && SF.isOfficialDomain(host) && !(typeof SF.isHostedUserContent === "function" && SF.isHostedUserContent(host, data.url || location.href || ""))),
            isTrustedHost: !!(host && typeof SF.isTrustedPlatform === "function" && SF.isTrustedPlatform(host)),
            title: data.title || "",
            apiProbes: data.apiProbes || []
          });
          if (bv && Array.isArray(bv.shadow)) shadow = bv.shadow;
        }
        BEHAVIOR_PROBE.note({
          host,
          stats: tr.stats || {},
          degraded: tr.degraded === true,
          truncated: tr.truncated === true,
          shadow
        });
      } catch (e) {
      }
    }
    const NATIVE = (function() {
      const grab = (obj, name) => {
        try {
          return obj ? obj[name] : void 0;
        } catch (e) {
          return void 0;
        }
      };
      const ET = grab(window, "EventTarget") && EventTarget.prototype;
      const DP = grab(window, "Document") && Document.prototype;
      const EP = grab(window, "Element") && Element.prototype;
      const NP = grab(window, "Node") && Node.prototype;
      return {
        addEventListener: grab(ET, "addEventListener"),
        removeEventListener: grab(ET, "removeEventListener"),
        getElementById: grab(DP, "getElementById"),
        createElement: grab(DP, "createElement"),
        querySelector: grab(EP, "querySelector"),
        querySelectorAll: grab(EP, "querySelectorAll"),
        // Document 侧的同类方法：document 不是 Element，必须分开取，否则 Illegal invocation
        querySelectorDoc: grab(DP, "querySelector"),
        querySelectorAllDoc: grab(DP, "querySelectorAll"),
        closest: grab(EP, "closest"),
        setAttribute: grab(EP, "setAttribute"),
        getAttribute: grab(EP, "getAttribute"),
        remove: grab(EP, "remove"),
        appendChild: grab(NP, "appendChild"),
        // 以原生实现调用（this 固定为指定宿主），绕开页面可能的覆写
        on: function(el, type, fn, opts) {
          if (!el || typeof this.addEventListener !== "function") return false;
          try {
            this.addEventListener.call(el, type, fn, opts);
            return true;
          } catch (e) {
            return false;
          }
        },
        byId: function(id) {
          if (typeof this.getElementById !== "function") return null;
          try {
            return this.getElementById.call(document, id);
          } catch (e) {
            return null;
          }
        },
        mk: function(tag) {
          if (typeof this.createElement !== "function") return null;
          try {
            return this.createElement.call(document, tag);
          } catch (e) {
            return null;
          }
        },
        qs: function(root, sel) {
          if (!root) return null;
          try {
            const isDoc = typeof Document !== "undefined" && root instanceof Document || root === document;
            const fn = isDoc ? this.querySelectorDoc : this.querySelector;
            if (typeof fn === "function") return fn.call(root, sel);
          } catch (e) {
          }
          try {
            return root.querySelector(sel);
          } catch (e) {
          }
          return null;
        },
        // ⚠️ 2026-10-30 修复「放行后页面变白、点不动」：
        //   document 是 Document 实例，不是 Element。用 Element.prototype.querySelectorAll
        //   以 document 为 this 调用会抛 **Illegal invocation**；原实现把异常吞掉返回 null，
        //   于是 doRelease/revokeWarningIfShown 里的「恢复被禁用入口」循环被静默跳过 ——
        //   被 neutralize 灰化 + pointer-events:none 的元素**永远恢复不了**，
        //   大容器被灰化时整页看起来就是"发白且点不动"。
        //   修法：① 按宿主类型选用 Document/Element 的原型方法；② 失败再退回成员方法。
        qsAll: function(root, sel) {
          if (!root) return null;
          try {
            const isDoc = typeof Document !== "undefined" && root instanceof Document || root === document;
            const fn = isDoc ? this.querySelectorAllDoc : this.querySelectorAll;
            if (typeof fn === "function") return fn.call(root, sel);
          } catch (e) {
          }
          try {
            return root.querySelectorAll(sel);
          } catch (e) {
          }
          return null;
        },
        attr: function(el, name) {
          if (!el || typeof this.getAttribute !== "function") return null;
          try {
            return this.getAttribute.call(el, name);
          } catch (e) {
            return null;
          }
        },
        rm: function(el) {
          if (!el) return false;
          try {
            if (typeof this.remove === "function") {
              this.remove.call(el);
              return true;
            }
            if (el.parentNode) el.parentNode.removeChild(el);
            return true;
          } catch (e) {
            return false;
          }
        },
        put: function(parent, child) {
          if (!parent || !child) return false;
          try {
            this.appendChild.call(parent, child);
            return true;
          } catch (e) {
            return false;
          }
        }
      };
    })();
    const NAV_BLOCK_FEATURES = ["domainImpersonation", "obfuscatedJs", "vmDetection", "brandedExe", "doubleExt", "icpStolen", "noahKit", "downloadRedirector", "runtimeDownload"];
    let nextAllowedUntil = 0;
    function isNextAllowed() {
      return Date.now() < nextAllowedUntil;
    }
    function allowNextAction(ms) {
      nextAllowedUntil = Date.now() + (ms || 500);
    }
    let currentFontMode = "system";
    let fontFaceInjected = false;
    let currentScale = 1;
    const CLOUD_STORE = createCloudListStore({
      storageLocal: storage && storage.local,
      runtime,
      // 注册函数从 SF 上现取（不缓存引用）：SF_ANALYZER 由 rules/analyzer.js 挂到 self.SF，
      //   加载顺序上它早于本脚本，但现取总不会错，且缺了也只是「不注入」，不会崩。
      register: {
        official: function(arr, o) {
          if (SF && SF.registerCloudOfficial) SF.registerCloudOfficial(arr, o);
        },
        bad: function(arr, o) {
          if (SF && SF.registerCloudBad) SF.registerCloudBad(arr, o);
        },
        exception: function(arr, o) {
          if (SF && SF.registerCloudException) SF.registerCloudException(arr, o);
        },
        correct: function(arr) {
          if (SF && SF.registerCloudCorrect) SF.registerCloudCorrect(arr);
        }
      }
    });
    const CLUSTER_MATCH = createClusterMatcher({
      storageLocal: storage && storage.local,
      runtime
    });
    function ensureCloudLists() {
      return CLOUD_STORE.ensure();
    }
    function getSettings() {
      return new Promise((resolve) => {
        try {
          storage.sync.get(DEFAULTS, (s) => {
            const merged = Object.assign({}, DEFAULTS, s || {});
            const finish = function() {
              ensureCloudLists().then(() => CLUSTER_MATCH.ensure()).then(() => resolve(merged), () => resolve(merged));
            };
            try {
              if (typeof SFListStore !== "undefined" && SFListStore.read) {
                SFListStore.read(function(lists) {
                  Object.keys(lists || {}).forEach(function(k) {
                    merged[k] = lists[k];
                  });
                  finish();
                });
                return;
              }
            } catch (e) {
            }
            finish();
          });
        } catch (e) {
          resolve(DEFAULTS);
        }
      });
    }
    function sendMsg(msg) {
      return new Promise((resolve) => {
        try {
          runtime.sendMessage(msg, (r) => resolve(r));
        } catch (e) {
          resolve(null);
        }
      });
    }
    function isAllowlisted(hostname, allowlist) {
      try {
        if (SF && typeof SF.matchHostList === "function") return SF.matchHostList(hostname, allowlist, "customWhite");
      } catch (e) {
      }
      hostname = (hostname || "").toLowerCase();
      return (allowlist || []).some((d) => {
        d = (d || "").trim().toLowerCase();
        return d && (hostname === d || hostname.endsWith("." + d));
      });
    }
    const TRUSTED_DISPATCH = [
      // 网盘类
      "123pan.com",
      "123pan.cn",
      // 一二三云盘（分享域名 123pan.cn，如 *.share.123pan.cn）
      "pan.baidu.com",
      "wap.baidu.com",
      "eyun.baidu.com",
      // 百度网盘
      "aliyundrive.com",
      // 阿里云盘
      "weiyun.com",
      // 腾讯微云
      "lanzou.com",
      "lanzous.com",
      "lanzoux.com",
      "lanzoui.com",
      // 蓝奏云（lanzoui.com 官网，避免被误判为投递站而拦截下载）
      "pan.quark.cn",
      // 夸克网盘
      "cloud.189.cn",
      // 天翼云盘
      "115.com",
      "115cache.com",
      // 115 网盘
      "ctfile.com",
      // 城通网盘
      "cowtransfer.com",
      // 奶牛快传
      "wenshushu.cn",
      // 文叔叔
      "ys168.com",
      // 永硕网盘
      "jianguoyun.com",
      // 坚果云
      "quqi.com",
      // 曲奇云盘
      "caiyun.139.com",
      // 和彩云（移动）
      "fangcloud.com",
      // 亿方云
      // GitHub 官方
      "github.com",
      "github.io",
      "github.dev",
      "githubusercontent.com",
      "githubassets.com",
      "github.community",
      "githubstatus.com",
      "github.blog",
      // GitHub 镜像
      "ghproxy.com",
      "mirror.ghproxy.com",
      "ghproxy.net",
      "ghproxy.cfd",
      "kgithub.com",
      "github.moeyy.xyz",
      "github.bibaiyu.com",
      "githubproxy.com",
      "gitclone.com",
      "hub.gitmirror.com",
      "github.coolapk.com",
      "hub.fastgit.xyz",
      "fastgit.org",
      "gh.api.99988866.xyz",
      // 项目官方站点（扩展分发页，永不拦截）
      "silverfoxguard.dpdns.org",
      "silverfoxguard.top"
      // 新主域名（2026-10-11 接入，避免官网被误报）
    ];
    function isTrustedDispatch(hostname) {
      hostname = (hostname || "").toLowerCase();
      return TRUSTED_DISPATCH.some(function(d) {
        d = String(d).trim().toLowerCase();
        return d && (hostname === d || hostname.endsWith("." + d));
      });
    }
    function escapeHtml(s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    }
    let dlMgrNoticeOn = true;
    try {
      storage.sync.get({ dlManagerNotice: true }, function(s) {
        if (s && s.dlManagerNotice === false) dlMgrNoticeOn = false;
      });
    } catch (e) {
    }
    const NOTICES = createNotices({
      doc: document,
      native: NATIVE,
      t: SFBI,
      fontMode: function() {
        return currentFontMode;
      },
      // toast 的文案是运行时拼的整句，交给内容脚本词典的「整串 + 规则 + 片段」三层解析
      translate: function(m) {
        return window.__sfT ? window.__sfT(m) : m;
      },
      setTimeout: PORT_TIMEOUT,
      clearTimeout: PORT_CLEAR_TIMEOUT,
      setInterval: PORT_INTERVAL,
      clearInterval: PORT_CLEAR_INTERVAL,
      now: function() {
        return Date.now();
      },
      // 所有往后台发的消息都吞掉 lastError（后台可能已经睡了，读一下避免控制台噪音）
      send: function(payload, cb) {
        try {
          runtime.sendMessage(payload, function(resp) {
            try {
              void runtime.lastError;
            } catch (e) {
            }
            if (typeof cb === "function") cb(resp);
          });
        } catch (e) {
        }
      },
      origin: function() {
        return location.origin;
      },
      allowNextAction,
      noticeOn: function() {
        return dlMgrNoticeOn;
      }
    });
    function showToast(msg, force) {
      NOTICES.toast(msg, force);
    }
    function showExeConfirmBar(info) {
      NOTICES.exeConfirm(info);
    }
    function showAllowNote(info) {
      NOTICES.allowNote(info);
    }
    let analyzing = true;
    let analyzingHintEl = null;
    let analyzingHintAt = 0;
    let analyzingHintTimer = null;
    let analyzingGuardTimer = null;
    let analyzingShowTimer = null;
    const ANALYZING_HINT_MIN_MS = 1200;
    const ANALYZING_HINT_DELAY_MS = 450;
    const ANALYZING_HINT_SPA_MIN_MS = 600;
    let analyzingHintMinMs = ANALYZING_HINT_MIN_MS;
    const ANALYZING_MAX_MS = 12e3;
    function scheduleAnalyzingHint() {
      if (!analyzing || analyzingHintEl) return;
      if (analyzingShowTimer) return;
      analyzingShowTimer = setTimeout(function() {
        analyzingShowTimer = null;
        if (analyzing) showAnalyzingHint();
      }, ANALYZING_HINT_DELAY_MS);
    }
    function showAnalyzingHint() {
      if (!analyzing) return;
      if (NATIVE.byId("sf-analyzing")) return;
      try {
        const bar = NATIVE.mk("div") || document.createElement("div");
        if (!bar) return;
        bar.id = "sf-analyzing";
        bar.className = "sf-analyzing" + (currentFontMode === "smiley" ? " sf-font-smiley" : "");
        const parts = _UI ? _UI.analyzingHintParts() : [];
        const nodes = parts.map(function(p) {
          const el = NATIVE.mk("div") || document.createElement("div");
          el.className = p.cls;
          el.textContent = p.text;
          return el;
        });
        const put = NATIVE.appendChild;
        if (put) {
          nodes.forEach(function(n) {
            put.call(bar, n);
          });
        } else {
          nodes.forEach(function(n) {
            bar.appendChild(n);
          });
        }
        (document.body || document.documentElement).appendChild(bar);
        if (typeof window.__sfLocalize === "function") window.__sfLocalize(bar);
        analyzingHintEl = bar;
        analyzingHintAt = Date.now();
      } catch (e) {
      }
    }
    function hideAnalyzingHint() {
      const el = analyzingHintEl;
      if (!el) return;
      analyzingHintEl = null;
      const wait = Math.max(0, analyzingHintMinMs - (Date.now() - analyzingHintAt));
      if (analyzingHintTimer) clearTimeout(analyzingHintTimer);
      analyzingHintTimer = setTimeout(function() {
        try {
          NATIVE.rm(el);
        } catch (e) {
          try {
            el.remove();
          } catch (e2) {
          }
        }
      }, wait);
    }
    const _dimEls = [];
    const _dimLedger = /* @__PURE__ */ new WeakSet();
    let _dimTimer = null;
    let _dimObs = null;
    const DIM_MAX = 200;
    function _cleanClonedDim(el) {
      try {
        if (!el || el.nodeType !== 1 || !el.dataset) return false;
        if (!el.dataset.sfDimmed || _dimLedger.has(el)) return false;
        delete el.dataset.sfDimmed;
        el.style.opacity = "";
        el.style.filter = "";
        el.style.cursor = "";
        return true;
      } catch (e) {
        return false;
      }
    }
    function _cleanClonedDimIn(root) {
      try {
        if (!root || root.nodeType !== 1) return;
        _cleanClonedDim(root);
        if (root.querySelectorAll) {
          const list = root.querySelectorAll("[data-sf-dimmed]");
          for (let i = 0; i < list.length; i++) _cleanClonedDim(list[i]);
        }
      } catch (e) {
      }
    }
    function _dimOne(el) {
      try {
        if (!el || el.nodeType !== 1) return;
        if (el.dataset && el.dataset.sfBlocked) return;
        if (el.dataset && el.dataset.sfDimmed) {
          if (!_dimLedger.has(el)) _cleanClonedDim(el);
          else return;
        }
        if (isSfUiElement(el)) return;
        if (!isDownloadEntry(el) && !findDownloadAncestor(el)) return;
        el.dataset.sfDimmed = "1";
        el.style.opacity = "0.42";
        el.style.filter = "grayscale(0.9)";
        el.style.cursor = "not-allowed";
        _dimLedger.add(el);
        _dimEls.push(el);
      } catch (e) {
      }
    }
    function dimDownloadEntries() {
      if (!analyzing) return;
      try {
        if (_dimEls.length >= DIM_MAX) return;
        const els = NATIVE.qsAll(document, 'a[href], button, [role="button"], input[type="button"], input[type="submit"]');
        for (let i = 0; i < els.length && _dimEls.length < DIM_MAX; i++) _dimOne(els[i]);
        const more = NATIVE.qsAll(document, '[class*="download"], [id*="download"], [data-download]');
        for (let i = 0; i < more.length && _dimEls.length < DIM_MAX; i++) _dimOne(more[i]);
      } catch (e) {
      }
    }
    function _scheduleDim() {
      if (_dimTimer) return;
      _dimTimer = setTimeout(function() {
        _dimTimer = null;
        dimDownloadEntries();
      }, 250);
    }
    function startAnalyzingDim() {
      if (_dimObs) return;
      try {
        if (document.readyState === "loading") {
          document.addEventListener("DOMContentLoaded", function() {
            if (analyzing) dimDownloadEntries();
          }, { once: true });
        } else {
          dimDownloadEntries();
        }
        _dimObs = new MutationObserver(function(muts) {
          try {
            for (let i = 0; i < muts.length; i++) {
              const added = muts[i] && muts[i].addedNodes;
              if (!added) continue;
              for (let j = 0; j < added.length; j++) _cleanClonedDimIn(added[j]);
            }
          } catch (e) {
          }
          if (analyzing) _scheduleDim();
        });
        _dimObs.observe(document.documentElement, { childList: true, subtree: true });
      } catch (e) {
      }
    }
    function stopAnalyzingDim() {
      if (_dimObs) {
        try {
          _dimObs.disconnect();
        } catch (e) {
        }
        _dimObs = null;
      }
      if (_dimTimer) {
        clearTimeout(_dimTimer);
        _dimTimer = null;
      }
      for (let i = _dimEls.length - 1; i >= 0; i--) {
        const el = _dimEls[i];
        try {
          el.style.opacity = "";
          el.style.filter = "";
          el.style.cursor = "";
          if (el.dataset) delete el.dataset.sfDimmed;
        } catch (e) {
        }
      }
      _dimEls.length = 0;
      try {
        const left = NATIVE.qsAll(document, "[data-sf-dimmed]");
        for (let i = 0; i < left.length; i++) {
          const el = left[i];
          if (_dimLedger.has(el)) {
            try {
              el.style.opacity = "";
              el.style.filter = "";
              el.style.cursor = "";
              if (el.dataset) delete el.dataset.sfDimmed;
            } catch (e2) {
            }
          } else {
            _cleanClonedDim(el);
          }
        }
      } catch (e) {
      }
    }
    function setAnalyzing(v) {
      analyzing = !!v;
      if (!analyzing) {
        if (analyzingGuardTimer) {
          clearTimeout(analyzingGuardTimer);
          analyzingGuardTimer = null;
        }
        if (analyzingShowTimer) {
          clearTimeout(analyzingShowTimer);
          analyzingShowTimer = null;
        }
        hideAnalyzingHint();
        stopAnalyzingDim();
      } else {
        startAnalyzingDim();
      }
    }
    function beginAnalyzing() {
      analyzing = true;
      startAnalyzingDim();
      if (analyzingGuardTimer) {
        clearTimeout(analyzingGuardTimer);
        analyzingGuardTimer = null;
      }
      if (analyzingShowTimer) {
        clearTimeout(analyzingShowTimer);
        analyzingShowTimer = null;
      }
      try {
        analyzingGuardTimer = setTimeout(function() {
          setAnalyzing(false);
        }, ANALYZING_MAX_MS);
      } catch (e) {
      }
      if (lastAnalysisMs >= 1e3) {
        analyzingHintMinMs = ANALYZING_HINT_SPA_MIN_MS;
        showAnalyzingHint();
      } else {
        analyzingHintMinMs = ANALYZING_HINT_MIN_MS;
        scheduleAnalyzingHint();
      }
    }
    try {
      analyzingGuardTimer = setTimeout(function() {
        setAnalyzing(false);
      }, ANALYZING_MAX_MS);
    } catch (e) {
    }
    try {
      scheduleAnalyzingHint();
    } catch (e) {
    }
    const WARN = createWarnOverlay({
      doc: document,
      win: window,
      native: NATIVE,
      ui: _UI,
      MutationObserver,
      hostname: function() {
        return location.hostname;
      },
      fontMode: function() {
        return currentFontMode;
      },
      t: SFBI,
      toast: showToast,
      localize: function(el, watch) {
        try {
          if (window.__sfLocalize) window.__sfLocalize(el, watch);
        } catch (e) {
        }
      },
      acknowledged: function() {
        return dangerAcknowledged;
      },
      markAcknowledged: function() {
        dangerAcknowledged = true;
      },
      onContinue: function(result) {
        showBanner(result);
      },
      countBlocked: function() {
        return DL_ENTRY.count();
      },
      syncBlacklistButton: function(card) {
        syncBlacklistButton(card);
      },
      /* 主卡上除了「继续访问」（视图切换，在模块里）之外的动作，全部属于编排：
         离开站点 / 拉黑 / 打开说明页 —— 它们要碰判定状态、存储与后台消息。 */
      actionsFor: function(card, result) {
        return {
          leave: function() {
            leaveSite();
          },
          // ★ 用户主动拉黑：判危不再自动写入自定义恶意域名黑名单，避免误报无法复查；只有点这个按钮才永久拉黑
          // ★ 2026-11-19：若本页能找到第三方下载域名，先弹确认页（当前页固定加入 + 勾选载荷域）；
          //   找不到时行为与旧版完全一致 —— 直接写入当前 host，不多一步确认。
          "add-blacklist": function(e, el) {
            try {
              const hosts = collectThirdPartyDownloadHosts();
              if (hosts && hosts.length) {
                showBlacklistConfirm(card, result, hosts);
                return;
              }
            } catch (err) {
            }
            addHostToGlobalBlacklist(el);
          },
          // ★ 2026-11-12：访问被仿冒网站对应的正确官网（见 openCorrectSite）
          "open-correct": function() {
            openCorrectSite();
          },
          __escape: function() {
            leaveSite();
          }
        };
      },
      /* 放行横幅上的动作：放行/关闭/确认放行/再想想 —— 放行要改判定状态并恢复页面，属编排。 */
      bannerActions: function() {
        return {
          release: function() {
            requestRelease();
          },
          bclose: function() {
            const b = NATIVE.byId("sf-banner");
            if (b) WARN.close(b);
          },
          "release-confirm": function() {
            doRelease();
          },
          "release-cancel": function() {
            WARN.rerenderBanner(lastResult);
          }
        };
      }
    });
    function sfMountOverlay(opts) {
      return WARN.mount(opts);
    }
    function sfBindUiActions(root, map) {
      return WARN.bind(root, map);
    }
    function sfFinishOverlay(fb) {
      WARN.finish(fb);
    }
    function sfRevealFallback(bar) {
      WARN.revealFallback(bar);
    }
    function forceWhiteText(root, keepTitleGradient) {
      WARN.forceWhiteText(root, keepTitleGradient);
    }
    function closeEl(el) {
      WARN.close(el);
    }
    function collectMetrics() {
      return _COLLECT ? _COLLECT.collectMetrics() : {};
    }
    function _rememberRouteFrames() {
      if (_COLLECT) _COLLECT.rememberRouteFrames();
    }
    function _snapshotFramesBeforeRoute() {
      if (_COLLECT) _COLLECT.snapshotFramesBeforeRoute();
    }
    function _isStaleFrame(f) {
      return _COLLECT ? _COLLECT.isStaleFrame(f) : false;
    }
    function installDownloadHrefWatch() {
      if (_COLLECT) _COLLECT.installHrefWatch();
    }
    function collectCore() {
      const base = _COLLECT ? _COLLECT.collectCore() : { links: [], scripts: [], iframeSrcs: [], metaRefreshUrls: [], hostname: location.hostname, title: document.title || "", html: "", _seen: /* @__PURE__ */ new Set(), hrefRewrites: 0 };
      try {
        base.apiProbes = RUNTIME_PROBE.snapshot();
      } catch (e) {
      }
      try {
        base.behaviorTrace = BEHAVIOR_TRACE.snapshot();
      } catch (e) {
      }
      try {
        if (base.behaviorTrace && _behaviorNavChain.length >= 2) base.behaviorTrace.navChain = _behaviorNavChain;
      } catch (e) {
      }
      return base;
    }
    function needIcpVerify(settings, data) {
      if (!settings || settings.icpApiVerify === false) return false;
      if (lastResult && (lastResult.allowlisted || lastResult.disabled)) return false;
      const icp = data.icp || {};
      if (icp.hasIcpNumber) return true;
      const isCn = (location.hostname || "").toLowerCase().endsWith(".cn");
      if (isCn && !icp.hasGovIcp) return true;
      if (isCn && lastResult && lastResult.spoof) return true;
      return false;
    }
    function anyLinkInBlacklist(data, domains) {
      const set = new Set(domains);
      for (const l of data.links || []) {
        const href = l && l.href || "";
        if (!href) continue;
        let h = "";
        try {
          h = new URL(href, location.href).hostname.toLowerCase().replace(/^www\./, "");
        } catch (e) {
          continue;
        }
        if (!h) continue;
        if (set.has(h)) return true;
        const parts = h.split(".");
        for (let i = 1; i < parts.length - 1; i++) {
          if (set.has(parts.slice(i).join("."))) return true;
        }
      }
      return false;
    }
    function waitPageSettled(timeoutMs) {
      return new Promise((resolve) => {
        if (document.readyState === "complete") return resolve();
        const start = Date.now();
        const iv = setInterval(() => {
          if (document.readyState === "complete" || Date.now() - start >= timeoutMs) {
            clearInterval(iv);
            resolve();
          }
        }, 200);
      });
    }
    async function collectCriticalEnrichments(settings, data, budgetMs, onLateIcp) {
      const jobs = [];
      if (needIcpVerify(settings, data)) {
        jobs.push(sendMsg({ type: "sf-icp-verify", hostname: location.hostname }).then((ra) => {
          if (!ra || !ra.queried) return;
          data.icpAuth = ra;
          if (!data._judged) return;
          if (data._lateIcpDone) return;
          const icp = data.icp || {};
          if (ra.hasIcp || !(icp.hasIcpNumber || icp.hasBeianLink)) return;
          data._lateIcpDone = true;
          if (typeof onLateIcp === "function") onLateIcp(ra);
        }).catch(() => {
        }));
      }
      jobs.push(sendMsg({ type: "sf-dl-blacklist" }).then((rb) => {
        const domains = rb && rb.domains || [];
        if (domains.length) data.dlBlacklist = domains;
      }).catch(() => {
      }));
      jobs.push(sendMsg({ type: "sf-domain-age", hostname: location.hostname }).then((r) => {
        if (r && typeof r.days === "number") data.domainAgeDays = r.days;
      }).catch(() => {
      }));
      const _psOn = !!(settings && settings.partnerSnapshot && settings.partnerSnapshot.enabled !== false);
      const _fxOn = _psOn || !!(settings && settings.threatIntel && settings.threatIntel.enabled && settings.threatIntel.providers && settings.threatIntel.providers.foxapi && settings.threatIntel.providers.foxapi.enabled);
      if (_fxOn) {
        jobs.push(sendMsg({ type: "sf-foxapi-lookup", hostname: location.hostname }).then((r) => {
          if (r && (r.ok || r.reason === "scope")) data.foxapi = r;
        }).catch(() => {
        }));
      }
      try {
        const _bpClaim = hasDownloadEntry(data.links) ? extractBrandClaim({ title: data.title, html: data.html, links: data.links }) : null;
        const _bpTier = resolveListTier(settings, location.hostname, location.href);
        if (!_bpTier || !_bpTier.kind) {
          jobs.push(sendMsg({
            type: "sf-brand-pool",
            hostname: location.hostname,
            brand: _bpClaim ? _bpClaim.brand : "",
            vendor: _bpClaim ? _bpClaim.vendor : ""
          }).then((r) => {
            if (r && r.ok) data.brandPool = r;
          }).catch(() => {
          }));
        }
      } catch (e) {
      }
      const budget = typeof budgetMs === "number" && isFinite(budgetMs) ? Math.max(0, Math.min(4500, budgetMs)) : 4500;
      if (budget <= 0) return;
      let timer = null;
      const timeout = new Promise((resolve) => {
        timer = setTimeout(resolve, budget);
      });
      try {
        await Promise.race([Promise.all(jobs), timeout]);
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    async function enrichDeepAsync(settings, data, gen, budgetLeft) {
      if (gen != null && gen !== runGen) return false;
      if (!settings || !settings.enabledGlobal) return false;
      const _left = typeof budgetLeft === "function" ? budgetLeft : function() {
        return 5e3;
      };
      if (_left() <= 0) return false;
      let changed = false;
      const seen = data._seen || new Set((data.links || []).map((l) => l.href));
      const txtHrefs = (data.links || []).map((l) => l.href).filter((h) => TXT_EXT_RE.test(h || "")).filter((h) => {
        try {
          return new URL(h, location.href).hostname === location.hostname;
        } catch (e) {
          return false;
        }
      }).slice(0, 3);
      for (const href of txtHrefs) {
        const _rem = _left();
        if (_rem <= 0) break;
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => {
            try {
              ctrl.abort();
            } catch (e) {
            }
          }, Math.min(5e3, Math.max(50, _rem)));
          const rr = await fetch(href, { cache: "no-store", signal: ctrl.signal });
          clearTimeout(timer);
          if (!rr.ok) continue;
          const txt = await rr.text();
          if (gen != null && gen !== runGen || _left() <= 0) return changed;
          DLINK_URL_RE.lastIndex = 0;
          const localSeen = /* @__PURE__ */ new Set();
          let m2;
          while ((m2 = DLINK_URL_RE.exec(txt)) !== null) {
            const u = m2[0];
            if (isDlLink(u) && !seen.has(u) && !localSeen.has(u)) {
              seen.add(u);
              localSeen.add(u);
              data.links.push({ href: u, text: "(.txt 文件内嵌下载链接)" });
              changed = true;
            }
          }
        } catch (e) {
        }
      }
      const _remA = _left();
      if (_remA > 0 && Array.isArray(data.links) && data.links.length) {
        try {
          const _dlA = Date.now() + Math.min(1e3, Math.max(120, _remA));
          const _ap = await ARCHIVE_PROBE.probe(data.links, {
            baseUrl: location.href,
            deadline: _dlA,
            maxCandidates: 3
          });
          if (gen != null && gen !== runGen) return changed;
          if (Array.isArray(_ap) && _ap.length) {
            data.archiveProbes = _ap;
            changed = true;
          }
        } catch (e) {
        }
      }
      const _remS = _left();
      if (_remS > 0 && Array.isArray(data.scriptSrcs) && data.scriptSrcs.length) {
        try {
          const _deadline = Date.now() + Math.min(1500, Math.max(100, _remS));
          const _sres = await EXT_SCRIPT_SCANNER.scan(data.scriptSrcs, {
            pageHost: location.hostname,
            deadline: _deadline,
            maxScripts: 6
          });
          if (gen != null && gen !== runGen) return changed;
          if (_sres && Array.isArray(_sres.hits) && _sres.hits.length) {
            data.extScriptHits = _sres.hits.slice(0, 5);
            changed = true;
          }
        } catch (e) {
        }
      }
      const _rem2 = _left();
      if (_rem2 > 0) {
        try {
          if (typeof SF_RESOLVER !== "undefined" && SF_RESOLVER.resolve) {
            const pageUrl = location.href;
            const initialData = {
              inlineScripts: (data.scripts || []).map((t) => ({ text: t })),
              metaRefreshUrls: data.metaRefreshUrls || [],
              iframeSrcs: data.iframeSrcs || [],
              links: data.links,
              pageText: (data.html || "").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
            };
            const graph = await SF_RESOLVER.resolve(pageUrl, initialData, {
              maxDepth: 3,
              maxTotalResources: 20,
              perResourceTimeout: Math.min(2e3, Math.max(100, _rem2)),
              totalTimeout: Math.min(5e3, Math.max(100, _rem2)),
              maxRedirects: 5,
              maxTxtRecursion: 2
            });
            if (gen != null && gen !== runGen || _left() <= 0) return changed;
            for (const d of graph.downloadLinks || []) {
              const href = d.href;
              if (href && !seen.has(href)) {
                seen.add(href);
                data.links.push({ href, text: d.text || "(.txt 内嵌)" });
                changed = true;
              }
            }
          }
        } catch (e) {
        }
      }
      return changed;
    }
    function extractIcp() {
      return _COLLECT ? _COLLECT.extractIcp() : { hasIcpNumber: false, hasGovIcp: false, hasBeianLink: false, icpNumber: null };
    }
    const DL_ENTRY = createDlEntryGuard({
      doc: document,
      loc: location,
      // 分类能力来自判定引擎（SF_ANALYZER）；它缺失时 isDownloadUrl 只剩 blob:/data: 两条硬判据
      classifyLink: function(u) {
        return SF && typeof SF.classifyLink === "function" ? SF.classifyLink(u) : "";
      },
      // 下面四个是主流程的开关量，必须**调用时**再读（它们是 let，会被反复改写）
      isUnblocked: function() {
        return unblocked;
      },
      isDangerActive: function() {
        return dangerActive;
      },
      isFullLockdown: function() {
        return fullLockdown;
      },
      isNextAllowed,
      // 弹「下载已被拦截」的大弹窗（本文件里定义，函数声明已提升）
      showDownloadBlocked
    });
    function isDownloadUrl(url) {
      return DL_ENTRY.isDownloadUrl(url);
    }
    function elementText(el) {
      return DL_ENTRY.elementText(el);
    }
    function isSfUiElement(el) {
      return DL_ENTRY.isSfUiElement(el);
    }
    function isDownloadEntry(el) {
      return DL_ENTRY.isDownloadEntry(el);
    }
    function findDownloadAncestor(el) {
      return DL_ENTRY.findDownloadAncestor(el);
    }
    function getEntryDownloadUrl(el) {
      return DL_ENTRY.getEntryDownloadUrl(el);
    }
    function neutralize(el) {
      DL_ENTRY.neutralize(el);
    }
    function restoreEntryHandlers(el) {
      DL_ENTRY.restoreEntryHandlers(el);
    }
    function restoreBlockedEntries() {
      DL_ENTRY.restoreBlockedEntries();
    }
    function blockHandler(e) {
      return DL_ENTRY.blockHandler(e);
    }
    const LOCKDOWN = createLockdown({
      doc: document,
      win: window,
      MutationObserver,
      setTimeout: PORT_TIMEOUT,
      hostname: function() {
        return location.hostname;
      },
      byId: function(id) {
        return NATIVE.byId(id);
      },
      isUnblocked: function() {
        return unblocked;
      },
      isNextAllowed,
      isNavBlock: function() {
        return navBlock;
      },
      isDangerActive: function() {
        return dangerActive;
      },
      isAnalyzing: function() {
        return analyzing;
      },
      isDownloadUrl,
      isDownloadEntry,
      neutralize,
      dangerNavBlocked,
      installLocationGuard,
      globalClickGuard,
      showDownloadBlocked,
      showAnalyzingHint,
      scheduleHarvestPayloads,
      harvestPayloadTargets,
      probeHiddenDownloadResolvers
    });
    function blockAllDownloadEntries() {
      LOCKDOWN.engage();
    }
    const PROBE = createResolverProbe({
      storageSync: storage && storage.sync,
      entries: function() {
        return DL_ENTRY.els();
      },
      regDomain: regDomainOf,
      absolutize: absolutizeUrl,
      hostname: function() {
        return location.hostname;
      },
      send: function(payload) {
        try {
          runtime.sendMessage(payload, function() {
            try {
              void runtime.lastError;
            } catch (e) {
            }
          });
        } catch (e) {
        }
      },
      log: function(m) {
        try {
          console.log(m);
        } catch (e) {
        }
      }
    });
    const PAYLOAD = createPayloadHarvest({
      doc: document,
      entries: function() {
        return DL_ENTRY.els();
      },
      regDomain: regDomainOf,
      absolutize: absolutizeUrl,
      hostname: function() {
        return location.hostname;
      },
      pageUrl: function() {
        return location.href;
      },
      // 两个只读开关量，调用时求值
      isBlocked: function() {
        return unblocked;
      },
      isDanger: function() {
        return dangerActive;
      },
      send: function(payload) {
        try {
          runtime.sendMessage(payload, function() {
            try {
              void runtime.lastError;
            } catch (e) {
            }
          });
        } catch (e) {
        }
      },
      now: function() {
        return Date.now();
      },
      setTimeout: PORT_TIMEOUT,
      clearTimeout: PORT_CLEAR_TIMEOUT
    });
    const OSS_UNLISTED = createOssUnlistedProbe({
      storageLocal: storage && storage.local,
      now: function() {
        return Date.now();
      },
      scan: findUnlistedOssTargets
    });
    const ENTRY_AUDIT = createEntryAudit({
      doc: document,
      win: window,
      loc: location,
      MutationObserver,
      classify: function(u) {
        return SF && typeof SF.classifyLink === "function" ? SF.classifyLink(u) : "other";
      },
      isSfUiElement,
      t: SFBI,
      setTimeout: PORT_TIMEOUT,
      clearTimeout: PORT_CLEAR_TIMEOUT,
      now: function() {
        return Date.now();
      },
      // ★ 2026-12-27：入口确认条 30 秒未选择 → 自动取消本次点击，并告知用户可重新点击
      onConfirmTimeout: function() {
        try {
          showToast(SFBI(
            "30 秒内未选择，已取消本次下载；需要时请重新点击下载。",
            "No choice within 30 seconds — this download was cancelled; click download again if you still need it."
          ));
        } catch (e) {
        }
      }
    });
    function installEntryAudit() {
      ENTRY_AUDIT.install();
    }
    function attachEntryAudit(data, settings) {
      try {
        const sum = ENTRY_AUDIT.scan({ decorate: !settings || settings.showWarning !== false });
        if (sum) data.entryAudit = sum;
      } catch (e) {
      }
    }
    function serpClassify(info) {
      const host = String(info && info.host || "");
      let tier = { kind: "", key: "" };
      try {
        tier = resolveListTier(info.settings, host, info.href) || tier;
      } catch (e) {
      }
      let spoof = null;
      let claim = null;
      if (tier.kind !== "bad" && tier.kind !== "white" && tier.kind !== "exc") {
        try {
          spoof = SF && typeof SF.serpHostSpoof === "function" ? SF.serpHostSpoof(host) : null;
        } catch (e) {
          spoof = null;
        }
        if (!spoof) {
          try {
            claim = SF && typeof SF.serpClaimMismatch === "function" ? SF.serpClaimMismatch(host, info.title || "") : null;
          } catch (e) {
            claim = null;
          }
        }
      }
      if (!tier.kind) {
        try {
          if (SF && typeof SF.isOfficialDomain === "function" && SF.isOfficialDomain(host) && !(typeof SF.isHostedUserContentHost === "function" && SF.isHostedUserContentHost(host))) {
            tier = { kind: "white", key: "builtinWhite" };
          }
        } catch (e) {
        }
      }
      const verdict = classifyBadge({ tierKind: tier.kind, tierKey: tier.key, spoof, claim });
      if (verdict) {
        try {
          const cb = SF && typeof SF.serpClaimedBrand === "function" ? SF.serpClaimedBrand(info && info.title || "", info && info.host || "") : "";
          if (cb) verdict.claimedBrand = String(cb);
        } catch (e) {
        }
      }
      return verdict;
    }
    const SERP_LABELS = createSerpLabels({
      doc: document,
      win: window,
      loc: location,
      MutationObserver,
      t: SFBI,
      isSfUiElement,
      fetchFn: function(url, opts) {
        return fetch(url, opts);
      },
      crypto: typeof crypto !== "undefined" ? crypto : null,
      TextEncoder: typeof TextEncoder !== "undefined" ? TextEncoder : null,
      AbortController: typeof AbortController !== "undefined" ? AbortController : null,
      runtime,
      classify: serpClassify,
      lookupAge: function(host) {
        return sendMsg({ type: "sf-domain-age", hostname: host });
      },
      lookupIcp: function(host) {
        return sendMsg({ type: "sf-icp-verify", hostname: host });
      },
      regDomain: function(host) {
        return registrableDomain(host);
      },
      setTimeout: PORT_TIMEOUT,
      clearTimeout: PORT_CLEAR_TIMEOUT,
      now: function() {
        return Date.now();
      }
    });
    function installSerpLabels() {
      SERP_LABELS.install();
    }
    function attachSerpLabels(settings) {
      SERP_LABELS.activate(settings);
    }
    function probeHiddenDownloadResolvers() {
      return PROBE.run();
    }
    function scheduleHarvestPayloads(delay, force) {
      PAYLOAD.schedule(delay, force);
    }
    function harvestPayloadTargets(force) {
      return PAYLOAD.run(force);
    }
    function dangerNavBlocked(url) {
      return HARD_GUARDS.dangerNavBlocked(url);
    }
    function installLocationGuard() {
      HARD_GUARDS.installLocationGuard();
    }
    function globalClickGuard(e) {
      return HARD_GUARDS.globalClickGuard(e);
    }
    const SHIELD_SVG = '<svg class="sf-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2 4 5v6c0 5 3.4 8.5 8 11 4.6-2.5 8-6 8-11V5l-8-3Z" fill="rgba(255,90,90,.16)" stroke="#ff7a7a" stroke-width="1.4"/><path d="M12 8v5" stroke="#ffd36e" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="16.4" r="1.25" fill="#ffd36e"/></svg>';
    function normBlackDomain(d) {
      return String(d || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    }
    function isHostBlacklisted(host, list) {
      try {
        if (SF && typeof SF.matchHostList === "function") return SF.matchHostList(host, list, "customBlack");
      } catch (e) {
      }
      const h = String(host || "").toLowerCase().replace(/^www\./, "");
      if (!h) return false;
      return (Array.isArray(list) ? list : []).some(function(d) {
        d = normBlackDomain(d);
        return d && (h === d || h.endsWith("." + d));
      });
    }
    function isUserException(host, list) {
      try {
        if (SF && typeof SF.matchHostList === "function") return SF.matchHostList(host, list, "customException");
      } catch (e) {
      }
      const h = String(host || "").toLowerCase().replace(/^www\./, "");
      if (!h) return false;
      return (Array.isArray(list) ? list : []).some(function(d) {
        const v = normBlackDomain(d);
        return v && (h === v || h.endsWith("." + v));
      });
    }
    function resolveListTier(settings, host, href) {
      try {
        if (SF && typeof SF.resolveListTier === "function") {
          return SF.resolveListTier(host, href, settings, isTrustedDispatch(host));
        }
      } catch (e) {
      }
      return { kind: "", key: "" };
    }
    function syncBlacklistButton(card) {
      if (!card) return;
      try {
        const readList = typeof SFListStore !== "undefined" && SFListStore.read ? SFListStore.read : function(cb) {
          storage.sync.get({ customBadDomains: [] }, cb);
        };
        readList(function(s) {
          if (!isHostBlacklisted(location.hostname, s && s.customBadDomains)) return;
          let btn = null;
          try {
            btn = card.querySelector(".sf-btn-blocklist") || document.getElementById("sf-blocklist");
          } catch (e) {
          }
          if (!btn) return;
          try {
            btn.textContent = "✓ 已在自定义恶意域名黑名单";
            btn.disabled = true;
            btn.classList.add("sf-btn-done");
          } catch (e) {
          }
        });
      } catch (e) {
      }
    }
    const BLOCKLIST = createBlocklist({
      loc: location,
      queryAll: function(sel) {
        return NATIVE.qsAll(document, sel);
      },
      classifyLink: function(u) {
        return SF && typeof SF.classifyLink === "function" ? SF.classifyLink(u) : "";
      },
      // 与灰化判定共用同一张「像下载」的词表与同一个 elementText —— 两边各写一份就会漂移
      elementText,
      downloadTexts: DL_ENTRY.DOWNLOAD_TEXT,
      registrableDomain,
      getStore: function() {
        return typeof SFListStore !== "undefined" ? SFListStore : null;
      },
      sync: storage.sync,
      isHostBlacklisted,
      t: SFBI
    });
    function regDomainOf(host) {
      return registrableDomain(host);
    }
    function collectThirdPartyDownloadHosts() {
      return BLOCKLIST.collectThirdPartyDownloadHosts();
    }
    function addHostsToGlobalBlacklist(hosts, onDone) {
      BLOCKLIST.addHosts(hosts, onDone);
    }
    function showBlacklistConfirm(card, result, hosts) {
      const pageHost = String(location.hostname || "").toLowerCase().replace(/^www\./, "");
      const rows = hosts.map(function(h) {
        return '<label class="sf-bl-row"><input type="checkbox" data-bl-host="' + escapeHtml(h) + '" checked><span>' + escapeHtml(h) + "</span></label>";
      }).join("");
      card.innerHTML = SHIELD_SVG + '<h2 class="sf-title">加入黑名单</h2><p class="sf-sub">当前页面 <b>' + escapeHtml(pageHost) + '</b> 会加入自定义恶意域名黑名单。<br>下面是从本页找出的第三方下载域名（银狐常换落地页、复用同一个投递域名，拉黑它更有价值），勾选后一并加入：</p><div class="sf-bl-list">' + rows + '</div><div class="sf-actions"><button class="sf-btn sf-btn-leave" id="sf-bl-cancel" data-sf-act="bl-cancel" type="button">返回</button><button class="sf-btn sf-btn-continue" id="sf-bl-commit" data-sf-act="bl-commit" type="button">加入选中</button></div><p class="sf-foot">不确定来源是否恶意时请不要勾选：误加会连坐影响后续访问，可在设置页逐条删除。</p>';
      const root = WARN.root() || card;
      const acts = sfMainActions(card, result);
      acts["bl-cancel"] = function() {
        try {
          sfRenderMainCard(root, card, result);
        } catch (e) {
        }
      };
      acts["bl-commit"] = function() {
        const picked = [];
        try {
          const boxes = NATIVE.qsAll(card, "input[data-bl-host]");
          for (let i = 0; i < boxes.length; i++) {
            if (boxes[i].checked) picked.push(boxes[i].getAttribute("data-bl-host"));
          }
        } catch (e) {
        }
        addHostsToGlobalBlacklist([pageHost].concat(picked), function(ok, added) {
          try {
            if (ok) showToast(added.length ? "已加入黑名单：" + added.join(SFBI("、", ", ")) : "这些域名已在黑名单中");
            else showToast("加入自定义恶意域名黑名单失败，请重试");
          } catch (e) {
          }
          try {
            sfRenderMainCard(root, card, result);
          } catch (e) {
          }
          try {
            syncBlacklistButton(card);
          } catch (e) {
          }
        });
      };
      sfBindUiActions(root, acts);
    }
    function addHostToGlobalBlacklist(btn) {
      BLOCKLIST.addCurrentHost(function(ok, msg) {
        if (!btn) return;
        try {
          if (ok) {
            btn.textContent = "✓ 已加入自定义恶意域名黑名单";
            btn.disabled = true;
            btn.classList.add("sf-btn-done");
          } else {
            btn.textContent = "加入失败，请重试";
          }
        } catch (e) {
        }
        if (msg) {
          try {
            showToast(msg);
          } catch (e) {
          }
        }
      });
    }
    function openCorrectSite() {
      let host = "";
      try {
        host = String(location.hostname || "").toLowerCase().replace(/^www\./, "");
      } catch (e) {
      }
      let target = "";
      try {
        target = runtime.getURL("ui/no-correct-site.html");
      } catch (e) {
        target = "";
      }
      if (!target) {
        try {
          showToast("暂时无法打开说明页，请稍后重试");
        } catch (e) {
        }
        return;
      }
      target += "?host=" + encodeURIComponent(host || "");
      const fallbackOpen = function() {
        try {
          window.open(target, "_blank", "noopener,noreferrer");
        } catch (e) {
        }
      };
      try {
        runtime.sendMessage({ type: "SF_OPEN_TAB", url: target, active: true }, function(res) {
          if (runtime.lastError || !res || !res.ok) fallbackOpen();
        });
      } catch (e) {
        fallbackOpen();
      }
      try {
        showToast("已在新标签页打开说明页，请核对页面列出的官方地址");
      } catch (e) {
      }
    }
    function sfMainActions(card, result) {
      return WARN.mainActions(card, result);
    }
    function sfRenderMainCard(root, card, result) {
      WARN.rerenderDanger(result);
    }
    function showWarning(result) {
      WARN.showDanger(result);
    }
    function showBanner(result) {
      WARN.showBanner(result);
    }
    function renderBanner(banner, result) {
      WARN.rerenderBanner(result);
    }
    function requestRelease() {
      WARN.showReleaseConfirm();
    }
    function updateBannerCount() {
      WARN.updateBannerCount();
    }
    function showWarnHint(result) {
      WARN.showWarnHint(result);
    }
    function doRelease() {
      unblocked = true;
      dangerActive = false;
      navBlock = false;
      fullLockdown = false;
      dangerReported = false;
      try {
        const o = NATIVE.byId("sf-overlay");
        if (o) closeEl(o);
      } catch (e) {
      }
      try {
        const b = NATIVE.byId("sf-banner");
        if (b) closeEl(b);
      } catch (e) {
      }
      restoreBlockedEntries();
      try {
        const rest = NATIVE.qsAll(document, "[data-sf-blocked]");
        if (rest && rest.length) {
          for (let i = 0; i < rest.length; i++) {
            const el = rest[i];
            try {
              el.style.pointerEvents = "";
              el.style.opacity = "";
              el.style.filter = "";
              if (el.dataset && el.dataset.sfOriginalHref) {
                try {
                  el.setAttribute("href", el.dataset.sfOriginalHref);
                } catch (e) {
                }
                delete el.dataset.sfOriginalHref;
              }
              if (el.dataset) delete el.dataset.sfBlocked;
            } catch (e) {
            }
          }
        }
      } catch (e) {
      }
      try {
        if (runtime && runtime.sendMessage)
          runtime.sendMessage({ type: "sf-release", hostname: location.hostname });
      } catch (e) {
      }
      showToast("⚠️ 已完全放行该站下载入口");
    }
    function revokeWarningIfShown(reason) {
      const ov = NATIVE.byId("sf-overlay");
      const bn = NATIVE.byId("sf-banner");
      const hint = NATIVE.byId("sf-hint");
      if (!ov && !bn && !hint) return false;
      try {
        if (ov) closeEl(ov);
      } catch (e) {
      }
      try {
        if (bn) closeEl(bn);
      } catch (e) {
      }
      try {
        if (hint) closeEl(hint);
      } catch (e) {
      }
      dangerActive = false;
      revoked = true;
      navBlock = false;
      fullLockdown = false;
      dangerReported = false;
      dangerAcknowledged = false;
      restoreBlockedEntries();
      try {
        const rest = NATIVE.qsAll(document, "[data-sf-blocked]");
        if (rest && rest.length) {
          for (let i = 0; i < rest.length; i++) {
            const el = rest[i];
            try {
              el.style.pointerEvents = "";
              el.style.opacity = "";
              el.style.filter = "";
              if (el.dataset && el.dataset.sfOriginalHref) {
                try {
                  el.setAttribute("href", el.dataset.sfOriginalHref);
                } catch (e) {
                }
                delete el.dataset.sfOriginalHref;
              }
              if (el.dataset) delete el.dataset.sfBlocked;
            } catch (e) {
            }
          }
        }
      } catch (e) {
      }
      try {
        showToast("✅ " + reason + "，已恢复该页");
      } catch (e) {
      }
      return true;
    }
    function leaveSite() {
      try {
        const o = NATIVE.byId("sf-overlay");
        if (o) closeEl(o);
      } catch (e) {
      }
      try {
        if (runtime && runtime.sendMessage) {
          runtime.sendMessage({ type: "sf-leave" });
        }
      } catch (e) {
      }
      try {
        if (history.length > 1) {
          history.back();
          return;
        }
      } catch (e) {
      }
    }
    function showWarnHint(result) {
      if (NATIVE.byId("sf-hint")) return;
      let hint = null;
      try {
        hint = NATIVE.mk("div");
        if (!hint) return;
        hint.id = "sf-hint";
        hint.className = "sf-hint" + (currentFontMode === "smiley" ? " sf-font-smiley" : "");
        sfBindUiActions(hint, { hclose: function() {
          closeEl(hint);
        } });
        NATIVE.put(document.body || document.documentElement, hint);
        hint.innerHTML = _UI ? _UI.warnHintHtml({ host: location.hostname, score: result && result.score || 0 }) : "";
        forceWhiteText(hint, false);
        try {
          if (window.__sfLocalize) window.__sfLocalize(hint, true);
        } catch (e) {
        }
      } catch (e) {
        try {
          if (hint) NATIVE.rm(hint);
        } catch (e2) {
        }
      }
    }
    function absolutizeUrl(raw) {
      if (!raw) return "";
      try {
        return new URL(String(raw).trim(), location.href).href;
      } catch (e) {
        return "";
      }
    }
    function extractBlockUrl(opts) {
      if (opts && typeof opts.url === "string" && opts.url) {
        const a = absolutizeUrl(opts.url);
        if (a) return a;
      }
      const el = opts && opts.target;
      if (el && el.getAttribute) {
        const u = el.getAttribute("href") || el.getAttribute("src") || el.getAttribute("data-href") || el.getAttribute("data-url") || el.getAttribute("data-sf-original-href") || el.dataset && el.dataset.sfOriginalHref || "";
        if (u) return absolutizeUrl(u);
      }
      return "";
    }
    function recordBlockedDownload(host, url) {
      try {
        if (runtime && runtime.sendMessage)
          runtime.sendMessage({ type: "sf-record-blocked-download", host, url: url || "", pageUrl: location.href });
      } catch (e) {
      }
    }
    const DL_DIALOGS = createDownloadDialogs({
      doc: document,
      ui: _UI,
      byId: function(id) {
        return NATIVE.byId(id);
      },
      mount: function(opts) {
        return WARN.mount(opts);
      },
      finish: function(fb) {
        WARN.finish(fb);
      },
      forceWhiteText: function(el, keepTitleGradient) {
        WARN.forceWhiteText(el, keepTitleGradient);
      },
      close: function(el) {
        WARN.close(el);
      },
      fontMode: function() {
        return currentFontMode;
      },
      // 只发消息、不回执也无所谓（ext 弹窗那条放行通知就是这种）
      msg: function(payload, cb) {
        if (!(runtime && runtime.sendMessage)) return false;
        try {
          runtime.sendMessage(payload, function(resp) {
            try {
              void runtime.lastError;
            } catch (e) {
            }
            if (typeof cb === "function") cb(resp);
          });
          return true;
        } catch (e) {
          return false;
        }
      },
      toast: showToast,
      // 放行窗口、入口恢复、URL 归一、拦截计数 —— 全是判定/存储侧的事，留在本文件
      allowNextAction,
      restoreEntryHandlers,
      getEntryDownloadUrl,
      absolutizeUrl,
      extractBlockUrl,
      recordBlocked: recordBlockedDownload,
      dlMgrNoticeOn: function() {
        return dlMgrNoticeOn;
      },
      setTimeout: PORT_TIMEOUT
    });
    function showDownloadBlocked(host, opts) {
      return DL_DIALOGS.showBlocked(host, opts);
    }
    function showExtDlConfirm(host, opts) {
      return DL_DIALOGS.showExt(host, opts);
    }
    function sfNotify(result) {
      try {
        const host = location && location.hostname || "";
        const tx = _UI ? _UI.notifyText(host) : { title: "⚠️ SilverFoxBlocker", message: host };
        const msg = {
          type: "sf-notify",
          title: tx.title,
          message: tx.message
        };
        if (runtime && runtime.sendMessage) runtime.sendMessage(msg);
      } catch (e) {
      }
    }
    function reportVerdict(level) {
      if (lastRunT0) {
        const _dt = Date.now() - lastRunT0;
        if (_dt > 0 && _dt < 3e4) lastAnalysisMs = _dt;
        lastRunT0 = 0;
      }
      try {
        if (runtime && runtime.sendMessage)
          runtime.sendMessage({ type: "sf-verdict", hostname: location.hostname, level: level || "safe" });
      } catch (e) {
      }
      setAnalyzing(false);
      try {
        _rememberRouteFrames();
      } catch (e) {
      }
    }
    function reportDetection(result) {
      try {
        if (runtime && runtime.sendMessage)
          runtime.sendMessage({ type: "sf-detected", hostname: location.hostname, data: result });
      } catch (e) {
      }
    }
    function pushReason(result, raw) {
      if (!result) return;
      if (!Array.isArray(result.reasons)) result.reasons = [];
      if (!Array.isArray(result.rawReasons)) result.rawReasons = result.reasons.slice();
      result.rawReasons.push(raw);
      try {
        result.reasons.push(SF && SF.narrateReason ? SF.narrateReason(raw) : raw);
      } catch (e) {
        result.reasons.push(raw);
      }
    }
    function recomputeLevel(result, sensitivity) {
      const t = SF.thresholds ? SF.thresholds(sensitivity) : { warn: 40, danger: 80 };
      if (result.score >= t.danger) result.level = "danger";
      else if (result.score >= t.warn) result.level = "warn";
      else result.level = "safe";
      result.detected = result.level === "danger";
      result.threshold = t.danger;
      return result;
    }
    const HOST_INHERIT = createHostInherit({
      storageLocal: storage.local
    });
    function _ensureBlockedHostsLoaded() {
      return HOST_INHERIT.ensureLoaded();
    }
    function _inheritedLevel(host) {
      return HOST_INHERIT.inheritedLevel(host);
    }
    function _clearBlockedHost(host) {
      HOST_INHERIT.clear(host);
    }
    function analyzeAndAct(settings, chained, data, gen) {
      if (gen != null && gen !== runGen) return;
      if (!settings.enabledGlobal) {
        lastResult = { analyzed: true, disabled: true, skip: "disabled" };
        reportVerdict("safe");
        return;
      }
      attachEntryAudit(data, settings);
      const _hostNow = location.hostname;
      const _hrefNow = location.href;
      const _tier = resolveListTier(settings, _hostNow, _hrefNow);
      const _badKey = _tier.kind === "bad" ? _tier.key : "";
      if (_tier.kind === "exc") {
        _clearBlockedHost(_hostNow);
        lastResult = {
          analyzed: true,
          official: true,
          allowlisted: true,
          exception: true,
          skip: _tier.key,
          skipBy: "exception",
          score: 0,
          level: "official",
          reasons: [SF.listReason(_tier.key, 0)]
        };
        reportVerdict("safe");
        return;
      }
      if (_tier.kind === "white") {
        lastResult = {
          analyzed: true,
          official: true,
          skip: _tier.key,
          score: 0,
          level: "official",
          reasons: [SF.listReason(_tier.key, 0)]
        };
        if (_tier.key === "builtinWhite") {
          if (SF.isExceptionHost && SF.isExceptionHost(_hostNow)) _clearBlockedHost(_hostNow);
          lastResult.allowlisted = true;
          lastResult.skipBy = "builtin";
        } else if (_tier.key === "customWhite") {
          lastResult.allowlisted = true;
          lastResult.skipBy = "user";
        }
        reportVerdict("safe");
        return;
      }
      const _inh = _inheritedLevel(location.hostname);
      const _bp = data && data.brandPool;
      const _makeTemplateReport = function() {
        const _ea = data && data.entryAudit || {};
        const _bpOk = !!(_bp && _bp.ok);
        return {
          host: location.hostname,
          landing: String(location.pathname || "/").slice(0, 120),
          brands: _bpOk && Array.isArray(_bp.brands) ? _bp.brands.slice(0, 8) : [],
          vendors: _bpOk && Array.isArray(_bp.vendors) ? _bp.vendors.slice(0, 8) : [],
          pool: !!(_bpOk && (_bp.pool || _bp.cloudGray)),
          cloudGray: !!(_bpOk && _bp.cloudGray),
          grayVersion: String(_bpOk && _bp.grayVersion || ""),
          entryAudit: {
            total: _ea.total || 0,
            direct: _ea.direct || 0,
            clean: _ea.clean || 0,
            wrapper: _ea.wrapper || 0,
            fake: _ea.fake || 0,
            unknown: _ea.unknown || 0,
            bad: _ea.bad || 0,
            allBad: !!_ea.allBad,
            hosts: Array.isArray(_ea.hosts) ? _ea.hosts.slice(0, 8) : [],
            evidence: _ea.evidence && typeof _ea.evidence === "object" ? _ea.evidence : {},
            labels: _ea.labels && typeof _ea.labels === "object" ? _ea.labels : {}
          }
        };
      };
      let result;
      if (_badKey) {
        result = {
          analyzed: true,
          hostname: _hostNow,
          blockedCount: 0,
          score: 100,
          level: "danger",
          detected: true,
          official: false,
          reasons: [SF.listReason(_badKey, 100)],
          features: { knownBad: true },
          threshold: SF.thresholds ? SF.thresholds(settings.sensitivity).danger : 80,
          listKey: _badKey
        };
      } else if (_inh === "danger") {
        result = {
          analyzed: true,
          hostname: location.hostname,
          blockedCount: 0,
          score: 100,
          level: "danger",
          detected: true,
          official: false,
          inherited: true,
          reasons: [{ label: "域名级联动拦截", detail: "该域名（或其父域）此前已被判定为银狐木马投递站，子域名/子页连坐拦截，不重复记录", weight: 100 }],
          features: {},
          threshold: SF.thresholds ? SF.thresholds(settings.sensitivity).danger : 80
        };
      } else {
        data.metrics = collectMetrics();
        data.icp = extractIcp();
        try {
          data.behaviorTrace = BEHAVIOR_TRACE.snapshot();
        } catch (e) {
        }
        try {
          if (data.behaviorTrace && _behaviorNavChain.length >= 2) data.behaviorTrace.navChain = _behaviorNavChain;
        } catch (e) {
        }
        noteBehaviorShadow(data);
        try {
          OSS_UNLISTED.note(data);
        } catch (e) {
        }
        if (qrLinks.length && qrPageHref === location.href) {
          try {
            mergeQrLinks(data, qrLinks);
          } catch (e) {
          }
        }
        result = SF.analyze(data, { enabled: settings.enabled, sensitivity: settings.sensitivity, weights: settings.weights });
        const htmlLower = (data.html || "").toLowerCase();
        if (settings.customKeywords && settings.customKeywords.length) {
          const found = settings.customKeywords.filter((k) => htmlLower.indexOf(String(k).toLowerCase()) !== -1);
          if (found.length) {
            pushReason(result, {
              label: SF.pick("命中自定义风险关键词", "Matched a custom risk keyword"),
              detail: SF.pick(found.join("、"), found.join(", ")),
              weight: 10
            });
            result.score += 10;
          }
        }
        const _fx = data && data.foxapi;
        if (_fx && !_fx.ok && _fx.reason === "scope") {
          result.partnerRef = {
            source: _fx.via === "api" ? "api" : "local",
            version: String(_fx.version || ""),
            ageDays: typeof _fx.ageDays === "number" && isFinite(_fx.ageDays) ? _fx.ageDays : null,
            freshness: _fx.freshness || "expired",
            member: null,
            brandContext: false,
            positiveSources: 0,
            state: "none",
            delta: 0,
            gates: ["scope"]
          };
        }
        if (_fx && _fx.ok) {
          const _pHost = location.hostname || "";
          const _pFeat = result.features || {};
          const _pIcpAuth = !!(data && data.icpAuth && data.icpAuth.hasIcp);
          const _pIcpPage = !!(data && data.icp && data.icp.hasIcpNumber && !_pFeat.icpPlaceholder && !_pFeat.icpStolen && !_pFeat.icpFormat);
          const _pOld = !!(data && typeof data.domainAgeDays === "number" && data.domainAgeDays > 365);
          const _pOfficial = !!(SF.isOfficialDomain && SF.isOfficialDomain(_pHost) && !(typeof SF.isHostedUserContent === "function" && SF.isHostedUserContent(_pHost, location.href || "")));
          const _pPositive = (_pIcpAuth || _pIcpPage ? 1 : 0) + (_pOld ? 1 : 0) + (_pOfficial ? 1 : 0);
          const _pFresh = _fx.via === "api" ? "fresh" : _fx.freshness || "expired";
          const _pBrand = _fx.official !== true && (!!(SF.isBrandClaimHost && SF.isBrandClaimHost(_pHost)) || !!result.spoof || !!(_pFeat.domainImpersonation || _pFeat.fakeOfficial || _pFeat.brandOfficialClaim));
          const _pSig = (SF.partnerSignal ? SF.partnerSignal({
            member: _fx.official === true ? true : _fx.official === false ? false : null,
            scopeOk: !!(SF.partnerScopeAllows && SF.partnerScopeAllows(_pHost)),
            knownBad: !!_pFeat.knownBad,
            brandContext: _pBrand,
            positiveSources: _pPositive,
            level: result.level,
            freshness: _pFresh
          }) : null) || { kind: "none", delta: 0, gates: ["no_signal"] };
          result.partnerRef = {
            source: _fx.via === "api" ? "api" : "local",
            version: String(_fx.version || ""),
            ageDays: typeof _fx.ageDays === "number" && isFinite(_fx.ageDays) ? _fx.ageDays : null,
            freshness: _pFresh,
            member: _fx.official === true ? true : _fx.official === false ? false : null,
            brandContext: !!_pBrand,
            positiveSources: _pPositive,
            state: _pSig.kind,
            // 'penalize' | 'trust' | 'none'
            delta: _pSig.delta || 0,
            gates: Array.isArray(_pSig.gates) ? _pSig.gates.slice() : []
          };
          if (_pSig.kind === "penalize") {
            result.score = (result.score || 0) + _pSig.delta;
            result.foxapiUnlisted = true;
            pushReason(result, {
              label: SF.pick("合作者官网名单未收录", "Partner official list: not listed"),
              detail: SF.pick(
                "未收录（official:false）且本页处于仿冒语境、本地独立正向证据不足两项 → 风险分 +45（未收录本身不等于恶意）。",
                "Not listed (official:false), the page is in an impersonation context and has fewer than two independent local positive signals → +45 risk score (being unlisted alone does not mean malicious)."
              ),
              weight: _pSig.delta
            });
          } else if (_pSig.kind === "trust") {
            result.score = Math.max(0, (result.score || 0) + _pSig.delta);
            result.foxapiTrusted = true;
            pushReason(result, {
              label: SF.pick("合作者官网名单（双源核验）", "Partner official list (two-source verified)"),
              detail: SF.pick(
                "已收录（official:true）、名单新鲜、本页处于可疑区间且本地已有两项独立正向证据 → 仅在可疑区间限幅降分 -12，不改变危险判定。",
                "Listed (official:true), the list is fresh, the page is in the suspicious band and has two independent local positive signals → bounded -12 only within the suspicious band; never overrides a danger verdict."
              ),
              weight: _pSig.delta
            });
          }
        }
        const _preClusterLevel2 = result.level;
        const _preClusterScore2 = typeof result.score === "number" && isFinite(result.score) ? result.score : 0;
        if (CLUSTER_MATCH.hasSnapshot()) {
          try {
            const _csFp = buildFingerprint(data);
            const _csHosts = data && data.entryAudit && Array.isArray(data.entryAudit.hosts) ? data.entryAudit.hosts : [];
            const _csHit = CLUSTER_MATCH.match(_csFp, _csHosts);
            if (_csHit && _csHit.hit) {
              const _csShadow = _csHit.mode === "shadow";
              const _csVer = CLUSTER_MATCH.version();
              result.clusterSnapshot = {
                hit: true,
                id: _csHit.id,
                size: _csHit.size,
                matchedBy: _csHit.matchedBy,
                coverage: _csHit.coverage,
                mode: _csShadow ? "shadow" : "warn",
                version: _csVer
              };
              if (!_csShadow) {
                const _csWarn = SF.thresholds ? SF.thresholds(settings.sensitivity).warn : 40;
                let _csW = 0;
                if (result.level === "safe") {
                  const _csOld = typeof result.score === "number" && isFinite(result.score) ? result.score : 0;
                  _csW = Math.max(0, _csWarn - _csOld);
                  result.score = _csWarn;
                  result.level = "warn";
                  result.detected = true;
                }
                pushReason(result, {
                  label: SF.pick("云端聚类快照：疑似同模板站点", "Cloud cluster snapshot: likely same-template site"),
                  detail: SF.pick(
                    "该页面的结构指纹与云端聚类快照中的簇 " + _csHit.id + "（" + _csHit.size + " 个同类样本" + (_csHit.matchedBy === "structure" ? "，骨架 / DOM 一致" : "，哈希集合相似") + "）相符（快照版本 " + (_csVer || "未知") + "）：该模板此前被多次自动上报为可疑或危险，本页仅作可疑提示，不硬拦截。",
                    "This page's structural fingerprint matches cluster " + _csHit.id + " in the cloud cluster snapshot (" + _csHit.size + " similar samples" + (_csHit.matchedBy === "structure" ? ", same skeleton / DOM" : ", similar hash set") + ", snapshot version " + (_csVer || "unknown") + "): this template was auto-reported as suspicious or dangerous multiple times; shown as a warning only, not hard-blocked."
                  ),
                  weight: _csW
                });
              }
            }
          } catch (e) {
          }
        }
        if (_bp && _bp.ok && (_bp.pool || _bp.cloudGray)) {
          const _bpVendors = Array.isArray(_bp.vendors) ? _bp.vendors.slice(0, 8) : [];
          const _bpBrands = Array.isArray(_bp.brands) ? _bp.brands.slice(0, 8) : [];
          const _bpCloud = !!_bp.cloudGray;
          const _bpVer = String(_bp.grayVersion || "");
          result.brandPool = { pool: true, localPool: !!_bp.pool, cloud: _bpCloud, vendors: _bpVendors, brands: _bpBrands, grayVersion: _bpVer };
          const _bpZh = _bpBrands.map((id) => brandLabel(id, false)).join("、");
          const _bpEn = _bpBrands.map((id) => brandLabel(id, true)).join(", ");
          let _bpW = 0;
          if (result.level === "safe") {
            const _bpWarn = SF.thresholds ? SF.thresholds(settings.sensitivity).warn : 40;
            const _bpOld = typeof result.score === "number" && isFinite(result.score) ? result.score : 0;
            _bpW = Math.max(0, _bpWarn - _bpOld);
            result.score = _bpWarn;
            result.level = "warn";
            result.detected = true;
          }
          if (_bpCloud) {
            pushReason(result, {
              label: SF.pick("云端灰名单：模板站 / 流量池", "Cloud gray list: template site / traffic pool"),
              detail: SF.pick(
                "该主机已被云端灰名单标记为模板站 / 流量池（名单版本 " + (_bpVer || "未知") + "）：同一主机用模板为多个互不相关的品牌提供下载页，下载按钮可能指向第三方下载器或软件市场。",
                "This host is listed in the cloud gray list as a template site / traffic pool (list version " + (_bpVer || "unknown") + "): the same host uses templates to offer download pages for several unrelated brands, and download buttons may lead to third-party downloaders or software markets."
              ),
              weight: _bpW
            });
          } else {
            pushReason(result, {
              label: SF.pick("疑似模板站 / 流量池（灰名单）", "Suspected template site / traffic pool (gray list)"),
              detail: SF.pick(
                "同一主机近期通过不同页面分发多个互不相关的品牌软件（" + _bpZh + "），且存在下载入口；较可能是按关键词批量换皮的模板站 / 第三方软件市场，而非其中任一品牌的官方下载页。",
                "This host has recently distributed several unrelated brands (" + _bpEn + ") across different pages, with download links present; it is likely a keyword-templated site / third-party software market rather than the official download page of any one brand."
              ),
              weight: _bpW
            });
          }
        }
        if (_bp && _bp.ok && Array.isArray(_bp.brands) && _bp.brands.length) {
          result.templateReport = _makeTemplateReport();
        }
        recomputeLevel(result, settings.sensitivity);
        if (chained && result.level !== "danger") {
          const hasDownloadSignal = result.features.execDownload || result.features.cloudDiskDist || result.features.fakeOfficial || result.features.domainImpersonation;
          if (hasDownloadSignal || result.score >= 30) {
            result.level = "danger";
            result.detected = true;
            result.chained = true;
            pushReason(result, {
              label: SF.pick("跳转链污染升级", "Escalated by redirect-chain taint"),
              detail: SF.pick(
                "该页面由已被拦截的银狐站跳转而来，且包含下载入口，强制启用拦截",
                "This page was reached from an intercepted SilverFox site and contains download entries; blocking is enforced."
              ),
              weight: 60
            });
            result.score += 60;
          }
        }
        if (_inh === "warn" && result.level === "safe") {
          result.level = "warn";
          result.detected = true;
          result.inherited = true;
          if (typeof result.score !== "number" || result.score < 44) result.score = 44;
          pushReason(result, {
            label: SF.pick("域名级联动（可疑）", "Domain-level link (suspicious)"),
            detail: SF.pick(
              "该域名（或其父域）此前已被判定为可疑站点，子域名/子页连坐提示，不重复记录",
              "This domain (or its parent) was previously rated suspicious; subdomains and subpages inherit the warning. Not recorded again."
            ),
            weight: 44
          });
        }
      }
      const _prevResult = lastResult;
      result = SF.stabilizeVerdict(_prevResult, result);
      if (Array.isArray(result.rawReasons) && SF && typeof SF.narrateReasons === "function") {
        try {
          result.reasons = SF.narrateReasons(result.rawReasons);
        } catch (e) {
        }
      }
      const establishedDanger = _prevResult && _prevResult.analyzed && _prevResult.level === "danger" && !_prevResult.allowlisted && !_prevResult.disabled && !unblocked && !revoked;
      if (establishedDanger && result.level !== "danger") {
        result.level = "danger";
        result.detected = true;
        result.stabilizedKept = true;
      }
      if (!result.templateReport && result.level === "danger") {
        result.templateReport = _makeTemplateReport();
      }
      try {
        const _fpBrands = result.templateReport && Array.isArray(result.templateReport.brands) ? result.templateReport.brands.length : 0;
        const _fpDownloads = data.entryAudit && typeof data.entryAudit.total === "number" ? data.entryAudit.total : 0;
        const _fpCand = result.level === "warn" || result.level === "danger" || !!result.templateReport || _fpBrands > 0 && _fpDownloads > 0;
        if (_fpCand) {
          let _fpTerms = [];
          try {
            const _fpIds = data && data.brandPool && Array.isArray(data.brandPool.brands) ? data.brandPool.brands : [];
            for (let _bi = 0; _bi < _fpIds.length && _fpTerms.length < 16; _bi++) {
              const _ts = brandTerms(_fpIds[_bi]);
              for (let _tj = 0; _tj < _ts.length && _fpTerms.length < 16; _tj++) {
                if (_fpTerms.indexOf(_ts[_tj]) === -1) _fpTerms.push(_ts[_tj]);
              }
            }
          } catch (e) {
          }
          const _fpData = _fpTerms.length ? Object.assign({}, data, { brandTerms: _fpTerms }) : data;
          const _fp = buildFingerprint(_fpData);
          result.fingerprint = _fp;
          if (result.templateReport) result.templateReport.fingerprint = _fp;
        }
      } catch (e) {
      }
      if (result.templateReport) {
        result.templateReport.level = result.level;
        result.templateReport.score = typeof result.score === "number" ? result.score : 0;
        result.templateReport.reportType = result.level === "danger" ? "false_positive" : result.level === "safe" ? "false_negative" : "template";
        if (result.level === "safe") result.templateReport.weakSignals = ["brand_claim", "download_entry"];
        try {
          const _codes = [];
          const _raw = Array.isArray(result.rawReasons) ? result.rawReasons : [];
          for (let _i = 0; _i < _raw.length && _codes.length < 16; _i++) {
            const _rr = _raw[_i] || {};
            const _d = _rr.detail && _rr.detail.code ? String(_rr.detail.code) : "";
            const _l = _rr.label && _rr.label.code ? String(_rr.label.code) : "";
            if (_d && _codes.indexOf(_d) === -1) _codes.push(_d.slice(0, 48));
            if (_l && _codes.length < 16 && _codes.indexOf(_l) === -1) _codes.push(_l.slice(0, 48));
          }
          result.templateReport.reasonCodes = _codes;
        } catch (e) {
        }
        try {
          const _jd = Array.isArray(data.jsonLd) ? data.jsonLd : [];
          const _jdTypes = [], _jdPubs = [], _jdHosts = [];
          let _jdRating = 0;
          for (let _i = 0; _i < _jd.length; _i++) {
            const _n = _jd[_i] || {};
            const _ts = Array.isArray(_n.types) ? _n.types : [];
            for (let _k = 0; _k < _ts.length && _jdTypes.length < 8; _k++) {
              const _t = String(_ts[_k] || "").slice(0, 40);
              if (_t && _jdTypes.indexOf(_t) === -1) _jdTypes.push(_t);
            }
            const _ps = (Array.isArray(_n.publishers) ? _n.publishers : []).concat(Array.isArray(_n.authors) ? _n.authors : []);
            for (let _k = 0; _k < _ps.length && _jdPubs.length < 5; _k++) {
              const _p = String(_ps[_k] || "").slice(0, 60);
              if (_p && _jdPubs.indexOf(_p) === -1) _jdPubs.push(_p);
            }
            const _hs = Array.isArray(_n.downloadHosts) ? _n.downloadHosts : [];
            for (let _k = 0; _k < _hs.length && _jdHosts.length < 6; _k++) {
              const _h = String(_hs[_k] || "").slice(0, 80);
              if (_h && _jdHosts.indexOf(_h) === -1) _jdHosts.push(_h);
            }
            if (typeof _n.ratingCount === "number" && _n.ratingCount > _jdRating) _jdRating = _n.ratingCount;
          }
          if (_jdTypes.length || _jdPubs.length || _jdHosts.length || _jdRating > 0) {
            result.templateReport.structuredData = {
              types: _jdTypes,
              publishers: _jdPubs,
              downloadHosts: _jdHosts,
              ratingCount: _jdRating
            };
          }
        } catch (e) {
        }
        try {
          const _bt = data.behaviorTrace;
          if (_bt && typeof _bt === "object") {
            const _st = _bt.stats || {};
            const _bl = _bt.baseline || {};
            result.templateReport.behavior = {
              events: Number(_st.events) || 0,
              domAdded: Number(_st.added) || 0,
              baselineLinks: Number(_bl.links) || 0,
              baselineDlEntries: Number(_bl.dlEntries) || 0,
              truncated: !!_bt.truncated,
              degraded: !!_bt.degraded
            };
          }
        } catch (e) {
        }
        try {
          let _extVer = "";
          try {
            _extVer = String(runtime && runtime.getManifest && runtime.getManifest().version || "");
          } catch (e) {
          }
          result.templateReport.autoPolicy = policySummary();
          result.templateReport.autoReport = buildAutoReport(result.templateReport, {
            extVersion: _extVer,
            sensitivity: settings && settings.sensitivity,
            trigger: result.level,
            now: Date.now()
          });
          const _arOut = result.templateReport.autoReport;
          if (_arOut && result.clusterSnapshot && result.clusterSnapshot.hit && result.clusterSnapshot.mode !== "shadow") {
            _arOut.level = _preClusterLevel;
            _arOut.score = _preClusterScore;
            _arOut.trigger = _preClusterLevel;
            _arOut.reportType = _preClusterLevel === "danger" ? "false_positive" : _preClusterLevel === "safe" ? "false_negative" : "template";
          }
        } catch (e) {
        }
      }
      lastResult = Object.assign({ analyzed: true, hostname: location.hostname, blockedCount: 0 }, result);
      try {
        const _apSet = settings && settings.autoReport;
        const _ar = result.templateReport && result.templateReport.autoReport;
        if (_apSet && _apSet.enabled === true && _ar) {
          const _tr = result.templateReport;
          const _eaRec = data.entryAudit || {};
          runtime.sendMessage({
            type: "sf-auto-record",
            record: {
              host: location.hostname,
              // ★ 2026-12-31：明文注册域（eTLD+1）用于云端聚类复核；完整 URL 仅在用户另开
              //   「自动上报附带完整页面地址」开关（autoReportFullUrl，v4.30.16 起默认开）时带，含查询串。
              domain: registrableDomain(location.hostname),
              reviewUrl: settings && settings.autoReportFullUrl === true ? String(location.href).slice(0, 1024) : void 0,
              landing: String(location.pathname || "/").slice(0, 120),
              brands: Array.isArray(_tr.brands) ? _tr.brands : [],
              vendors: Array.isArray(_tr.vendors) ? _tr.vendors : [],
              targetHosts: Array.isArray(_eaRec.hosts) ? _eaRec.hosts : [],
              report: _ar
            }
          }, function() {
            try {
              void runtime.lastError;
            } catch (e) {
            }
          });
        }
      } catch (e) {
      }
      if (result.level === "danger") {
        dangerActive = true;
        navBlock = NAV_BLOCK_FEATURES.some((f) => result.features && result.features[f]) || !!result.chained;
        fullLockdown = navBlock;
        installHardGuards();
        blockAllDownloadEntries();
        updateBannerCount();
        if (settings.showWarning) showWarning(result);
        if (!dangerReported) {
          if (settings.notify && !result.inherited) sfNotify(result);
          reportDetection(result);
          dangerReported = true;
        }
      } else if (result.level === "warn") {
        dangerActive = false;
        navBlock = false;
        fullLockdown = false;
        dangerReported = false;
        const _alreadyDanger = _inheritedLevel(location.hostname) === "danger";
        if (_alreadyDanger) {
          reportDetection(Object.assign({}, result, { level: "danger" }));
        } else {
          reportDetection(result);
        }
        if (settings.showWarning) showWarnHint(result);
        if (chained) {
          try {
            runtime.sendMessage({ type: "sf-clear-chain" });
          } catch (e) {
          }
        }
      } else {
        dangerActive = false;
        navBlock = false;
        fullLockdown = false;
        dangerReported = false;
        if (chained) {
          try {
            runtime.sendMessage({ type: "sf-clear-chain" });
          } catch (e) {
          }
        }
      }
      reportVerdict(result.level);
    }
    async function run() {
      const _runT0 = Date.now();
      if (didRun) return;
      didRun = true;
      lastRunT0 = _runT0;
      const _gen = ++runGen;
      if (!fontFaceInjected) {
        fontFaceInjected = true;
        try {
          const url = runtime.getURL("fonts/SmileySans-Oblique.woff2");
          const st = document.createElement("style");
          st.textContent = "@font-face{font-family:'SmileySans';src:url('" + url + "') format('woff2');font-display:swap;}";
          (document.head || document.documentElement).appendChild(st);
        } catch (e) {
        }
      }
      const proto = (location.protocol || "").toLowerCase();
      if (proto !== "http:" && proto !== "https:") {
        setAnalyzing(false);
        return;
      }
      const _host = (location.hostname || "").toLowerCase();
      if (_host === "localhost" || _host === "127.0.0.1" || _host === "[::1]") {
        setAnalyzing(false);
        return;
      }
      const settings = await getSettings();
      if (_gen !== runGen) return;
      attachSerpLabels(settings);
      currentFontMode = settings.fontMode || "system";
      currentScale = typeof settings.fontScale === "number" ? settings.fontScale : 1;
      if (currentFontMode === "smiley") currentScale *= 1.1;
      try {
        document.documentElement.style.setProperty("--sf-scale", currentScale.toFixed(3));
      } catch (e) {
      }
      try {
        const ti = settings && settings.threatIntel || {};
        const tiEnabled = !!ti.enabled;
        const pro = ti.providers || {};
        const vt = pro.virustotal || {};
        const gsb = pro.googlesafebrowsing || {};
        const vtOn = !!vt.enabled;
        const gsbOn = !!gsb.enabled;
        console.log("[SilverFoxBlocker][情报] run() 已启动，域名=" + _host + "，威胁情报总开关=" + tiEnabled + "，已启用源：VirusTotal=" + vtOn + "，URLhaus=" + !!(pro.urlhaus && pro.urlhaus.enabled) + "，NetAPI=" + !!(pro.netapi && pro.netapi.enabled) + "，GoogleSafeBrowsing=" + gsbOn);
        if (tiEnabled && _host) {
          const needsKey = vtOn || gsbOn;
          console.log("[SilverFoxBlocker][情报] 已勾选总开关，发起威胁情报查询（需 Key 的源=" + (needsKey ? "已启用；Key 仅在后台 service worker 内解密，绝不进入页面脚本" : "无") + "）");
          queryAndShowThreatIntel(_host);
        }
      } catch (e) {
      }
      try {
        const op = settings && settings.openphish || {};
        const clOn = !!(settings && settings.communityLists && settings.communityLists.enabled);
        if (clOn && op.enabled && _host) {
          console.log("[SilverFoxBlocker][OpenPhish] 已启用，向后台查询本地黑名单：" + _host);
          sendMsg({ type: "sf-openphish-check", hostname: _host }).then(function(r) {
            try {
              if (r && r.listed) {
                console.log("[SilverFoxBlocker][OpenPhish] 命中本地黑名单：" + _host + "，渲染横幅");
                renderOpenPhishBanner(_host);
              } else {
                console.log("[SilverFoxBlocker][OpenPhish] 未命中（本地名单数量=" + (r && r.count || 0) + "）");
              }
            } catch (e) {
            }
          }).catch(function() {
          });
        }
      } catch (e) {
      }
      try {
        const pd = settings && settings.phishdestroy || {};
        const clOn = !!(settings && settings.communityLists && settings.communityLists.enabled);
        if (clOn && pd.enabled && _host) {
          console.log("[SilverFoxBlocker][PhishDestroy] 已启用，向后台查询本地黑名单：" + _host);
          sendMsg({ type: "sf-phishdestroy-check", hostname: _host }).then(function(r) {
            try {
              if (r && r.listed) {
                console.log("[SilverFoxBlocker][PhishDestroy] 命中本地黑名单：" + _host + "，渲染横幅");
                renderPhishDestroyBanner(_host);
              } else {
                console.log("[SilverFoxBlocker][PhishDestroy] 未命中（本地名单数量=" + (r && r.count || 0) + "）");
              }
            } catch (e) {
            }
          }).catch(function() {
          });
        }
      } catch (e) {
      }
      try {
        const hg = settings && settings.hagezi || {};
        const clOn = !!(settings && settings.communityLists && settings.communityLists.enabled);
        if (clOn && hg.enabled && _host) {
          console.log("[SilverFoxBlocker][HaGeZi] 已启用，向后台查询本地黑名单：" + _host);
          sendMsg({ type: "sf-hagezi-check", hostname: _host }).then(function(r) {
            try {
              if (r && r.listed) {
                console.log("[SilverFoxBlocker][HaGeZi] 命中本地威胁情报名单：" + _host + "，渲染横幅");
                renderHaGeZiBanner(_host);
              } else {
                console.log("[SilverFoxBlocker][HaGeZi] 未命中（本地名单数量=" + (r && r.count || 0) + "）");
              }
            } catch (e) {
            }
          }).catch(function() {
          });
        }
      } catch (e) {
      }
      try {
        const bw = settings && settings.badware || {};
        const clOn = !!(settings && settings.communityLists && settings.communityLists.enabled);
        if (clOn && bw.enabled && _host) {
          console.log("[SilverFoxBlocker][uBlock] 已启用，向后台查询本地风险名单：" + _host);
          sendMsg({ type: "sf-adlist-check", id: "badware", hostname: _host }).then(function(r) {
            try {
              if (r && r.listed) {
                console.log("[SilverFoxBlocker][uBlock] 命中本地风险名单：" + _host + "，渲染横幅");
                renderAdListBanner("badware", _host);
              } else {
                console.log("[SilverFoxBlocker][uBlock] 未命中（本地名单数量=" + (r && r.count || 0) + "）");
              }
            } catch (e) {
            }
          }).catch(function() {
          });
        }
      } catch (e) {
      }
      try {
        const ds = settings && settings.dsam || {};
        const clOn = !!(settings && settings.communityLists && settings.communityLists.enabled);
        if (clOn && ds.enabled && _host) {
          console.log("[SilverFoxBlocker][Dandelion] 已启用，向后台查询本地风险名单：" + _host);
          sendMsg({ type: "sf-adlist-check", id: "dsam", hostname: _host }).then(function(r) {
            try {
              if (r && r.listed) {
                console.log("[SilverFoxBlocker][Dandelion] 命中本地风险名单：" + _host + "，渲染横幅");
                renderAdListBanner("dsam", _host);
              } else {
                console.log("[SilverFoxBlocker][Dandelion] 未命中（本地名单数量=" + (r && r.count || 0) + "）");
              }
            } catch (e) {
            }
          }).catch(function() {
          });
        }
      } catch (e) {
      }
      let _fast = "";
      try {
        const _t = resolveListTier(settings, _host, location.href);
        if (_t.kind === "exc") _fast = _t.key === "cloudException" ? "cloud-exception" : _t.key === "builtinException" ? "builtin-exception" : "custom-exception";
        else if (_t.kind === "bad") _fast = _t.key === "cloudBlackPath" ? "cloud-black-path" : _t.key === "cloudBlack" ? "cloud-black" : _t.key === "builtinBlack" ? "builtin-black" : "custom-black";
        else if (_t.kind === "white") _fast = _t.key === "cloudWhitePath" ? "cloud-white-path" : _t.key === "cloudWhite" ? "cloud-white" : _t.key === "builtinWhite" ? "builtin-white" : "custom-white";
      } catch (e) {
      }
      if (_fast) {
        const dataFast = collectCore();
        const FAST_TEXT = {
          "cloud-black": "命中云端黑名单 → 直接拦截",
          "cloud-black-path": "命中云端黑名单（链接级）→ 直接拦截",
          "builtin-black": "命中扩展内置黑名单 → 直接拦截",
          "custom-black": "命中自定义黑名单 → 直接拦截",
          "cloud-white": "命中云端白名单 → 直接放行",
          "cloud-white-path": "命中云端白名单（链接级）→ 直接放行",
          "builtin-white": "命中扩展内置白名单 → 直接放行",
          "custom-white": "命中自定义白名单 → 直接放行",
          "cloud-exception": "命中云端例外 → 直接放行（可推翻云端黑名单）",
          "builtin-exception": "命中扩展内置例外 → 直接放行（可推翻内置黑名单）",
          "custom-exception": "命中自定义例外 → 直接放行（可推翻自定义黑名单）"
        };
        try {
          console.log("[SilverFoxBlocker][快速通道] " + (FAST_TEXT[_fast] || _fast) + "（跳过页面等待、ICP 与域名年龄查询），耗时 " + (Date.now() - _runT0) + "ms");
        } catch (e) {
        }
        analyzeAndAct(settings, false, dataFast, _gen);
        return;
      }
      let chained = false;
      _behaviorNavChain = [];
      try {
        const r = await sendMsg({ type: "sf-check-chain" });
        chained = !!(r && r.tainted);
        _behaviorNavChain = r && Array.isArray(r.chain) ? r.chain.slice(0, 5) : [];
      } catch (e) {
      }
      if (_gen !== runGen) return;
      try {
        const data = collectCore();
        const budgetLeft = () => Math.max(0, JUDGE_BUDGET_MS - (Date.now() - _runT0));
        const deepJob = enrichDeepAsync(settings, data, _gen, budgetLeft).catch(() => false);
        await waitPageSettled(Math.min(2800, budgetLeft()));
        if (_gen !== runGen) return;
        const critJob = collectCriticalEnrichments(settings, data, budgetLeft(), function onLateIcp() {
          if (_gen !== runGen) return;
          analyzeAndAct(settings, chained, data, _gen);
        });
        await Promise.race([
          Promise.all([critJob.catch(() => {
          }), deepJob]),
          new Promise((resolve) => setTimeout(resolve, budgetLeft()))
        ]);
        if (_gen !== runGen) return;
        await Promise.race([
          _ensureBlockedHostsLoaded(),
          new Promise((resolve) => setTimeout(resolve, Math.min(300, budgetLeft())))
        ]);
        if (_gen !== runGen) return;
        data._judged = true;
        analyzeAndAct(settings, chained, data, _gen);
        try {
          let _behRev = BEHAVIOR_TRACE.revision();
          let _behN = 0;
          let _behTimer = null;
          const _behSigOf = function() {
            try {
              if (!SF || typeof SF.evaluateBehaviorTrace !== "function") return "";
              const tr = BEHAVIOR_TRACE.snapshot();
              const h = String(data && data.hostname || location.hostname || "").toLowerCase();
              const bv = SF.evaluateBehaviorTrace(tr, {
                host: h,
                isOfficialHost: !!(h && typeof SF.isOfficialDomain === "function" && SF.isOfficialDomain(h) && !(typeof SF.isHostedUserContent === "function" && SF.isHostedUserContent(h, data && data.url || location.href || ""))),
                isTrustedHost: !!(h && typeof SF.isTrustedPlatform === "function" && SF.isTrustedPlatform(h)),
                title: data && data.title || "",
                apiProbes: data && data.apiProbes || []
              });
              const ids = [];
              if (bv && Array.isArray(bv.facts)) for (let i = 0; i < bv.facts.length; i++) ids.push(String(bv.facts[i] && bv.facts[i].id));
              if (bv && Array.isArray(bv.shadow)) for (let i = 0; i < bv.shadow.length; i++) ids.push("s:" + String(bv.shadow[i] && bv.shadow[i].id));
              return ids.join(",");
            } catch (e) {
              return "";
            }
          };
          let _behSig = _behSigOf();
          behaviorRecheckHook = function() {
            if (_gen !== runGen) return;
            if (_behN >= 3) return;
            if (lastResult && lastResult.level === "danger") return;
            if (_behTimer) return;
            _behTimer = setTimeout(function() {
              _behTimer = null;
              if (_gen !== runGen) return;
              if (lastResult && lastResult.level === "danger") return;
              const _rev = BEHAVIOR_TRACE.revision();
              if (!_rev || _rev === _behRev) return;
              _behRev = _rev;
              const _sig = _behSigOf();
              if (!_sig || _sig === _behSig) return;
              _behSig = _sig;
              _behN++;
              try {
                const _oldHint = NATIVE.byId("sf-hint");
                if (_oldHint) NATIVE.rm(_oldHint);
              } catch (e) {
              }
              analyzeAndAct(settings, chained, data, _gen);
            }, 120);
          };
        } catch (e) {
        }
      } catch (e) {
        if (_gen === runGen) reportVerdict("safe");
      }
    }
    const BANNER_STACK = createBannerStack({
      doc: document,
      // 延迟求值：currentFontMode 是后装配的（虽然早在文件前部声明，但换成函数取值不会错）
      fontMode: function() {
        return currentFontMode;
      },
      MO: MutationObserver,
      every: function(fn, ms) {
        return setInterval(fn, ms);
      },
      stop: function(h) {
        return clearInterval(h);
      }
    });
    const INTEL_BANNER = createIntelBanner({
      doc: document,
      loc: location,
      stack: BANNER_STACK,
      // 渲染层（HTML 结构）与「正文文案」都在 _UI 里；它缺失时降级为不画横幅，而不是崩
      ui: _UI,
      send: sendMsg,
      log: function() {
        try {
          console.log.apply(console, arguments);
        } catch (e) {
        }
      },
      after: function(fn, ms) {
        return setTimeout(fn, ms);
      }
    });
    const CLOUD_NOTICE = createCloudUpdateNotice({
      doc: document,
      stack: BANNER_STACK,
      t: SFBI,
      /* 「确认」要作废名单缓存 + 还回页面效果 + 整页重判 —— 这四步全在**本文件**里，
         所以由编排层提供实现。cloud-update 模块只负责问用户与倒计时，重判怎么做不归它管。 */
      onReanalyze: function() {
        try {
          restoreBlockedEntries();
        } catch (e) {
        }
        try {
          CLOUD_STORE.invalidate();
        } catch (e) {
        }
        try {
          CLOUD_STORE.ensure();
        } catch (e) {
        }
        try {
          CLUSTER_MATCH.invalidate();
        } catch (e) {
        }
        try {
          CLUSTER_MATCH.ensure();
        } catch (e) {
        }
        try {
          if (typeof reanalyzeForRoute === "function") reanalyzeForRoute();
          else run();
        } catch (e) {
        }
      },
      every: function(fn, ms) {
        return setInterval(fn, ms);
      },
      stop: function(h) {
        return clearInterval(h);
      },
      after: function(fn, ms) {
        return setTimeout(fn, ms);
      }
    });
    function queryAndShowThreatIntel(host) {
      INTEL_BANNER.queryAndShow(host);
    }
    function renderOpenPhishBanner(host) {
      INTEL_BANNER.renderOpenPhish(host);
    }
    function renderPhishDestroyBanner(host) {
      INTEL_BANNER.renderPhishDestroy(host);
    }
    function renderHaGeZiBanner(host) {
      INTEL_BANNER.renderHaGeZi(host);
    }
    function renderAdListBanner(id, host) {
      INTEL_BANNER.renderAdList(id, host);
    }
    function showCloudUpdatedBanner(info) {
      CLOUD_NOTICE.show(info);
    }
    const HARD_GUARDS = createHardGuards({
      win: window,
      doc: document,
      byId: function(id) {
        return NATIVE.byId(id);
      },
      hostname: function() {
        return location.hostname;
      },
      // 下面这些是主流程的开关量与判定，全部**调用时**求值（它们是 let，会被反复改写）
      isUnblocked: function() {
        return unblocked;
      },
      isNextAllowed,
      isNavBlock: function() {
        return navBlock;
      },
      isDangerActive: function() {
        return dangerActive;
      },
      isAnalyzing: function() {
        return analyzing;
      },
      isDownloadUrl,
      isDownloadEntry,
      findDownloadAncestor,
      getEntryDownloadUrl,
      isSfUiElement,
      showDownloadBlocked,
      showAnalyzingHint
    });
    function installHardGuards() {
      HARD_GUARDS.install();
    }
    const CLOUD_REV = createCloudRevWatch({
      store: CLOUD_STORE,
      storageLocal: storage && storage.local,
      runtime,
      banner: function(info) {
        try {
          showCloudUpdatedBanner(info);
        } catch (e) {
        }
      },
      doc: document,
      win: window,
      now: function() {
        return Date.now();
      }
    });
    function installCloudUpdateLazyWatch() {
      CLOUD_REV.install();
    }
    function _qrFindImage(srcUrl) {
      if (!srcUrl) return null;
      try {
        var imgs = document.images || [];
        for (var i = 0; i < imgs.length; i++) {
          var im = imgs[i];
          var cur = "", raw = "";
          try {
            cur = im.currentSrc || "";
            raw = im.src || "";
          } catch (e) {
          }
          if (cur === srcUrl || raw === srcUrl) return im;
          try {
            if (cur && new URL(cur, location.href).href === srcUrl) return im;
          } catch (e) {
          }
          try {
            if (raw && new URL(raw, location.href).href === srcUrl) return im;
          } catch (e) {
          }
        }
      } catch (e) {
      }
      return null;
    }
    function onQrRectRequest(msg, respond) {
      try {
        var im = _qrFindImage(String(msg && msg.srcUrl || ""));
        if (!im) {
          respond({ rect: null });
          return;
        }
        var rc = im.getBoundingClientRect();
        respond({ rect: { x: rc.x, y: rc.y, width: rc.width, height: rc.height }, dpr: window.devicePixelRatio || 1 });
      } catch (e) {
        try {
          respond({ rect: null });
        } catch (e2) {
        }
      }
    }
    function onQrResult(msg) {
      try {
        var r = msg && msg.result || {};
        if (!r.ok) {
          showToast(SFBI("未能识别该二维码：图片可能不是二维码，或无法读取。", "Could not read this QR code: the image may not be a QR code, or it was unreadable."), true);
          return;
        }
        var text = String(r.text || "");
        if (r.url) {
          var kind = "other";
          try {
            if (SF && typeof SF.classifyLink === "function") kind = SF.classifyLink(r.url);
          } catch (e) {
          }
          if (kind === "cloud" || kind === "exec" || kind === "archive") {
            qrPageHref = location.href;
            var dup = false;
            for (var i = 0; i < qrLinks.length; i++) if (qrLinks[i] && qrLinks[i].href === r.url) {
              dup = true;
              break;
            }
            if (!dup) qrLinks.push({ href: r.url, text: "(.qr)" });
            var hostLabel = String(r.host || r.url);
            showToast(SFBI(
              "🔎 二维码指向" + (kind === "cloud" ? "网盘" : "下载") + "链接 " + hostLabel + "，已纳入本页检测",
              "🔎 QR code points to a " + (kind === "cloud" ? "netdisk" : "download") + " link on " + hostLabel + "; included in this page check"
            ), true);
            try {
              reanalyzeForRoute();
            } catch (e) {
            }
            return;
          }
          showToast(SFBI("二维码内容：", "QR content: ") + text.slice(0, 120), true);
          return;
        }
        showToast(SFBI("二维码内容：", "QR content: ") + (text || "(empty)").slice(0, 120), true);
      } catch (e) {
      }
    }
    const INBOX = createInbox({
      runtime,
      hostname: function() {
        return location.hostname;
      },
      getLastResult: function() {
        return lastResult;
      },
      toast: showToast,
      downloadBlocked: showDownloadBlocked,
      extDlConfirm: showExtDlConfirm,
      exeConfirm: showExeConfirmBar,
      allowNote: showAllowNote,
      cloudUpdate: function(msg) {
        CLOUD_REV.receive(msg);
      },
      bilingual: SFBI,
      /* 2027-01-01 P2：二维码本地识别（后台要图片矩形 / 回传解码结果） */
      qrRect: onQrRectRequest,
      qrResult: onQrResult
    });
    function installInbox() {
      INBOX.install();
    }
    const ROUTE_WATCH = createRouteWatch({
      loc: location,
      win: window,
      doc: document,
      MutationObserver,
      setTimeout: PORT_TIMEOUT,
      clearTimeout: PORT_CLEAR_TIMEOUT,
      setInterval: PORT_INTERVAL,
      // 先给「上一路由的框架」拍快照 —— 必须赶在框架重渲染/替换之前（check 里同步调用）
      snapshotFrames: function() {
        _snapshotFramesBeforeRoute();
      },
      onSettled: function() {
        reanalyzeForRoute();
      }
    });
    function clearPageUi() {
      try {
        ["sf-overlay", "sf-banner", "sf-hint", "sf-analyzing", "sfIntelStack"].forEach(function(id) {
          const el = document.getElementById(id);
          if (el && el.parentNode) el.parentNode.removeChild(el);
        });
      } catch (e) {
      }
      try {
        WARN.teardownKeepAlive();
      } catch (e) {
      }
    }
    const VERDICT_RENDER = createVerdictRender({
      isUnblocked: function() {
        return unblocked;
      },
      isRevoked: function() {
        return revoked;
      },
      isAcknowledged: function() {
        return dangerAcknowledged;
      },
      showDanger: function(r) {
        showWarning(r);
      },
      showBanner: function(r) {
        showBanner(r);
      },
      showHint: function(r) {
        showWarnHint(r);
      }
    });
    function rerenderForLang() {
      try {
        NOTICES.rerender();
      } catch (e) {
      }
      if (!lastResult || !lastResult.analyzed) {
        return;
      }
      clearPageUi();
      try {
        ENTRY_AUDIT.rescan();
      } catch (e) {
      }
      try {
        if (Array.isArray(lastResult.rawReasons) && SF && typeof SF.narrateReasons === "function") {
          lastResult.reasons = SF.narrateReasons(lastResult.rawReasons);
        }
      } catch (e) {
      }
      getSettings().then(function(s) {
        try {
          if (!s || s.showWarning !== false) VERDICT_RENDER.render(lastResult);
        } catch (e) {
        }
        try {
          INTEL_BANNER.rerender();
        } catch (e) {
        }
      }, function() {
        try {
          VERDICT_RENDER.render(lastResult);
        } catch (e) {
        }
        try {
          INTEL_BANNER.rerender();
        } catch (e) {
        }
      });
    }
    function reanalyzeForRoute() {
      ROUTE_WATCH.cancel();
      if (qrPageHref && qrPageHref !== location.href) {
        qrLinks = [];
        qrPageHref = "";
      }
      try {
        runGen++;
        clearPageUi();
        analyzingHintEl = null;
        analyzingHintAt = 0;
        if (analyzingHintTimer) {
          clearTimeout(analyzingHintTimer);
          analyzingHintTimer = null;
        }
        lastResult = { analyzed: false };
        unblocked = false;
        dangerActive = false;
        navBlock = false;
        fullLockdown = false;
        dangerReported = false;
        dangerAcknowledged = false;
        revoked = false;
        didRun = false;
        beginAnalyzing();
        run();
      } catch (e) {
        try {
          reportVerdict("safe");
        } catch (e2) {
        }
      }
    }
    const LANG_SWITCH = createLangSwitchWatch({
      win: window,
      loc: location,
      setTimeout: PORT_TIMEOUT,
      clearTimeout: PORT_CLEAR_TIMEOUT,
      isAnalyzed: function() {
        return !!(lastResult && lastResult.analyzed);
      },
      didRun: function() {
        return didRun;
      },
      /* 5.31：切语言不再重跑分析 —— 按 lastResult 重画即可（ADR-2）。
         旧实现走 reanalyzeForLang() → reanalyzeForRoute() → run()，等于把整页重新判一遍。 */
      rebuild: function() {
        rerenderForLang();
      }
    });
    function installSpaRouteWatch() {
      ROUTE_WATCH.install();
    }
    function installLangSwitchWatch() {
      LANG_SWITCH.install();
    }
    const GESTURE = createGestureBeacon({
      win: window,
      doc: document,
      loc: location,
      now: function() {
        return Date.now();
      },
      // 注入而不是让模块自己判：手势判定与拦截判定必须是**同一套判据**，
      // 否则会出现「界面把它灰掉了（认作下载入口），信标却说是弱手势」——
      // 后台不给这次下载背书，表现为「明明点了下载还被多问一次」。
      // 这个判据本身仍留在本文件（它依赖 fullLockdown），删本模块时它一行不改。
      isDownloadEntry: function(el) {
        return isDownloadEntry(el);
      },
      send: function(payload) {
        try {
          if (runtime && runtime.sendMessage) {
            runtime.sendMessage(payload, function() {
              try {
                void runtime.lastError;
              } catch (e) {
              }
            });
          }
        } catch (e) {
        }
      }
    });
    function installGestureBeacon() {
      GESTURE.install();
    }
    installInbox();
    try {
      BEHAVIOR_TRACE.install();
    } catch (e) {
    }
    installHardGuards();
    installEntryAudit();
    installSerpLabels();
    installDownloadHrefWatch();
    try {
      RUNTIME_PROBE.install();
    } catch (e) {
    }
    installGestureBeacon();
    startAnalyzingDim();
    installCloudUpdateLazyWatch();
    installSpaRouteWatch();
    installLangSwitchWatch();
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
    else run();
    setTimeout(() => {
      if (!didRun) run();
    }, 2e3);
  })();
})();
