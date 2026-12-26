/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：src/content/page-hook.js（页面世界只读观测，不挂全局）
 *    构建：node build/build.mjs
 *    版本：3.25.15
 * 拆分前的单文件原件保留在 .bak/ 快照与 git 历史里。
 */
(() => {
  // src/content/page-hook.js
  (function() {
    "use strict";
    var MAX_PROBES = 20;
    var emitted = 0;
    function absUrl(raw) {
      try {
        return new URL(String(raw || ""), location.href).href;
      } catch (e) {
        return "";
      }
    }
    function isApiPhp(u) {
      try {
        return /\/api\.php$/i.test(new URL(u).pathname);
      } catch (e) {
        return false;
      }
    }
    function emit(url, links) {
      if (emitted >= MAX_PROBES) return;
      emitted++;
      try {
        window.postMessage({
          source: "SF_PAGE_API_PROBE",
          url: String(url || "").slice(0, 300),
          hasDlLink: true,
          links: links.slice(0, 20)
        }, "*");
      } catch (e) {
      }
    }
    function extractLinks(text) {
      var s = String(text || "");
      var out = [];
      var re = /download_link["']?\s*(?:[:=]\s*["']((?:\\.|[^"'\\])+)["']|=([^&\s"']+))/gi;
      var m;
      while ((m = re.exec(s)) !== null && out.length < 20) {
        var raw = m[1] !== void 0 ? m[1] : m[2];
        try {
          raw = raw.charAt(0) === '"' ? JSON.parse('"' + raw + '"') : decodeURIComponent(raw.replace(/\\\//g, "/"));
        } catch (e) {
          raw = String(raw || "").replace(/\\\//g, "/");
        }
        var u = absUrl(raw);
        if (/^https?:\/\//i.test(u) && out.indexOf(u) === -1) out.push(u.slice(0, 500));
      }
      return out;
    }
    function inspect(url, text) {
      try {
        var s = String(text || "");
        if (!/download_link/i.test(s)) return;
        var links = extractLinks(s);
        if (links.length) emit(url, links);
      } catch (e) {
      }
    }
    try {
      var nativeFetch = window.fetch;
      if (typeof nativeFetch === "function") {
        window.fetch = function(input) {
          var rawUrl = typeof input === "string" ? input : input && input.url ? input.url : "";
          var p = Reflect.apply(nativeFetch, this, arguments);
          try {
            var u = absUrl(rawUrl);
            if (u && isApiPhp(u) && p && typeof p.then === "function") {
              p.then(function(resp) {
                try {
                  var clone = resp && typeof resp.clone === "function" ? resp.clone() : null;
                  if (!clone) return;
                  clone.text().then(function(t) {
                    inspect(u, t);
                  }, function() {
                  });
                } catch (e) {
                }
              }, function() {
              });
            }
          } catch (e) {
          }
          return p;
        };
      }
    } catch (e) {
    }
    try {
      var XP = window.XMLHttpRequest && window.XMLHttpRequest.prototype;
      if (XP && typeof XP.open === "function" && typeof XP.send === "function") {
        var nativeOpen = XP.open;
        var nativeSend = XP.send;
        XP.open = function(method, url) {
          try {
            this.__sfApiProbeUrl = absUrl(url);
          } catch (e) {
          }
          return Reflect.apply(nativeOpen, this, arguments);
        };
        XP.send = function() {
          try {
            var u = this.__sfApiProbeUrl;
            if (u && isApiPhp(u) && typeof this.addEventListener === "function") {
              var xhr = this;
              this.addEventListener("load", function() {
                try {
                  var t = "";
                  if (xhr.responseType === "" || xhr.responseType === "text") t = xhr.responseText || "";
                  else if (xhr.responseType === "json") t = xhr.response ? JSON.stringify(xhr.response) : "";
                  if (t) inspect(u, t);
                } catch (e) {
                }
              });
            }
          } catch (e) {
          }
          return Reflect.apply(nativeSend, this, arguments);
        };
      }
    } catch (e) {
    }
  })();
})();
