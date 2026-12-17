#!/usr/bin/env node
/**
 * tools/encrypt_cloud.js —— 把私有仓库里的明文名单打包成「公开可发布」的加密快照
 *
 * 背景（方案 C）：
 *   私有仓库 (SilverFoxBlocker-Cloud) 无法被公共反代访问 —— 反代没有凭据，一律 404；
 *   把 GitHub PAT 交给反代又等于公开密钥。而 Worker 只保住了「直连」这一条腿，
 *   一旦 api.silverfoxblocker.dpdns.org 被污染，云端名单就彻底同步不了。
 *   折中做法：把名单**加密**后放进公开仓库，raw / 各公共反代都能原样透传密文，
 *   扩展在本机用内置口令解密。反代与路过的人只看到一段 base64。
 *
 * 安全边界（务必理解）：
 *   口令硬编码在 ui/options.js 里，扩展源码是公开的 → 有心人解包就知道口令。
 *   因此这不是「密码学意义上的保密」，只是：
 *     · 不能随手在浏览器里把 cloud 文件点开看（内容是不可读的密文）
 *     · 不能修改（改一个字节 AES-GCM 校验就失败，扩展会拒绝写入本地名单）
 *   要真正保密，只能继续走 Worker（带 GITHUB_TOKEN，密钥只在服务端）。
 *
 * 用法：
 *   node tools/encrypt_cloud.js                       # 默认：../SilverFoxBlocker-Cloud → ./Cloud
 *   node tools/encrypt_cloud.js --src DIR --out DIR
 *   node tools/encrypt_cloud.js --verify              # 加密后立刻解回来比对（推荐每次发布前跑）
 *   node tools/encrypt_cloud.js --gen-key             # 生成新口令（需同步改 ui/options.js）
 *
 * 产物：
 *   Cloud/blacklist.json.enc
 *   Cloud/whitelist.json.enc
 *   → 提交到公开仓库 bbjj12345/SilverFoxBlocker 的 Cloud/ 目录（即 raw 路径 .../main/Cloud/...）
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// ⚠️ 必须与 ui/options.js 里的 SF_CLOUD_ENC_PASS 完全一致，否则扩展解密会失败
const DEFAULT_PASS = 'aYGJ_rskoMvjXBjKCqQDqTjKMjMRNyH-';
const ITER = 120000;          // PBKDF2-SHA256 迭代次数（浏览器端 deriveKey 会照抄信封里的值）
const TAG = 'sfenc1';         // 信封标记：扩展靠它确认「这是密文，不是明文名单」
const SALT_BYTES = 16;
const IV_BYTES = 12;          // AES-GCM 标准 nonce 长度

function b64(buf) { return Buffer.from(buf).toString('base64'); }
function unb64(s) { return Buffer.from(String(s || ''), 'base64'); }

// 2026-12-16：从名单顶层读分发日期（version，兼容常见字段），写进信封 version。
// 扩展据此判断镜像日期是否早于上次更新日期（旧信封没有 version 时退回信封 at）。
function cloudVersionOf(obj) {
  if (!obj || typeof obj !== 'object') return '';
  const keys = ['version', 'updatedAt', 'updated_at', 'publishedAt', 'published_at', 'distDate', 'date'];
  for (let i = 0; i < keys.length; i++) {
    const v = obj[keys[i]];
    if (v == null || v === '') continue;
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v).trim()) || /^(\d{4})(\d{2})(\d{2})$/.exec(String(v).trim());
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
  }
  return '';
}

// 2026-12-17：打包时自动生成版本（本机时区的 ISO 时间戳，精确到秒，带时区偏移）。
// 例：2026-12-17T11:35:08+08:00 —— 开头仍是本地 YYYY-MM-DD（展示日期不变），
// 同时带完整时间点，同一天多次发布也能分出先后。生成后自动写入名单、信封与 .packed.json，
// 不再需要手动改 JSON 里的 version。
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function autoStamp(d) {
  const t = d instanceof Date ? d : new Date();
  const off = -t.getTimezoneOffset();               // 分钟；东八区 = +480
  const sign = off >= 0 ? '+' : '-';
  const abs = Math.abs(off);
  return t.getFullYear() + '-' + pad2(t.getMonth() + 1) + '-' + pad2(t.getDate()) +
    'T' + pad2(t.getHours()) + ':' + pad2(t.getMinutes()) + ':' + pad2(t.getSeconds()) +
    sign + pad2(Math.floor(abs / 60)) + ':' + pad2(abs % 60);
}

// 把自动生成的 version 写回明文 JSON 源文件（保留原缩进与换行风格，不重排整个文件）。
function stampSourceText(text, ver) {
  if (/^\s*\{/.test(text) && /"version"\s*:\s*"[^"]*"/.test(text)) {
    return text.replace(/("version"\s*:\s*")[^"]*(")/, '$1' + ver + '$2');
  }
  const nl = text.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
  const m = /^(\s*\{)(\r?\n)?/.exec(text);
  if (!m) return text;
  if (m[2]) return m[1] + nl + '  "version": "' + ver + '",' + nl + text.slice(m[0].length);
  return m[1] + '"version": "' + ver + '",' + text.slice(m[1].length);
}

// 加密：返回可直接 JSON.stringify 的信封对象
function encryptJson(obj, pass, meta) {
  const plain = Buffer.from(JSON.stringify(obj), 'utf8');
  const salt = crypto.randomBytes(SALT_BYTES);
  const iv = crypto.randomBytes(IV_BYTES);
  const key = crypto.pbkdf2Sync(pass, salt, ITER, 32, 'sha256');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    _enc: TAG,
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iter: ITER,
    // WebCrypto 的 AES-GCM 默认把 16 字节 tag 追加在密文尾部，Node 端显式拼接以保持一致
    salt: b64(salt),
    iv: b64(iv),
    data: b64(Buffer.concat([body, tag])),
    file: (meta && meta.file) || '',
    // 2026-12-16：名单分发日期（YYYY-MM-DD）；旧信封无此字段时扩展退回 at 的日期
    version: (meta && meta.version) || '',
    bytes: plain.length,
    at: new Date().toISOString()
  };
}

function decryptEnvelope(env, pass) {
  if (!env || env._enc !== TAG) throw new Error('不是加密快照（缺少 _enc 标记）');
  const salt = unb64(env.salt);
  const iv = unb64(env.iv);
  const data = unb64(env.data);
  if (data.length <= 16) throw new Error('密文长度异常');
  const body = data.subarray(0, data.length - 16);
  const tag = data.subarray(data.length - 16);
  const key = crypto.pbkdf2Sync(pass, salt, env.iter || ITER, 32, 'sha256');
  const d = crypto.createDecipheriv('aes-256-gcm', key, iv);
  d.setAuthTag(tag);
  const plain = Buffer.concat([d.update(body), d.final()]);   // 篡改会在这里抛错
  return JSON.parse(plain.toString('utf8'));
}

function genKey() {
  const k = crypto.randomBytes(24).toString('base64url');
  console.log('新口令：' + k);
  console.log('请把 ui/options.js 的 SF_CLOUD_ENC_PASS 与本文件 DEFAULT_PASS 同时改成它，然后重新生成快照。');
}

// 打包记录：把「这份 .enc 是从哪份明文打出来的」以 sha256 记在 Cloud/.packed.json。
// 作用有两个：测试可以校验「线上密文 = 当时那份明文」（而不是和本地可能过期的副本比），
//   以及以后排查「名单明明改了、扩展却没变」时能一眼看出快照是哪次打的。
function plainSha(obj) {
  return crypto.createHash('sha256').update(JSON.stringify(obj), 'utf8').digest('hex');
}

function main(argv) {
  if (argv.indexOf('--gen-key') !== -1) return genKey();

  const getArg = function (name, def) {
    const i = argv.indexOf(name);
    return i !== -1 && argv[i + 1] ? argv[i + 1] : def;
  };
  const EXT_DIR = path.resolve(__dirname, '..');
  let src = path.resolve(getArg('--src', path.join(EXT_DIR, '..', 'SilverFoxBlocker-Cloud')));
  // 兼容当前仓库布局：云端仓库在仓库根目录（New/SilverFoxBlocker 的上两级）
  if (!getArg('--src', '') && !fs.existsSync(src)) {
    const alt = path.resolve(EXT_DIR, '..', '..', 'SilverFoxBlocker-Cloud');
    if (fs.existsSync(alt)) src = alt;
  }
  const out = path.resolve(getArg('--out', path.join(EXT_DIR, 'Cloud')));
  // 兼容两种本地布局：名单直接放在仓库根，或放在根下的 List/ 子目录。
  // （2026-11-10 起私有仓库改成了 List/ 结构，旧布局仍然照常可用）
  if (!fs.existsSync(path.join(src, 'blacklist.json')) &&
      !fs.existsSync(path.join(src, 'whitelist.json')) &&
      fs.existsSync(path.join(src, 'List'))) {
    src = path.join(src, 'List');
  }
  const pass = getArg('--pass', DEFAULT_PASS);
  const verify = argv.indexOf('--verify') !== -1;
  // 一次打包共用同一个自动时间戳；可用 --stamp 显式指定（仅测试/复现用）
  const stampArg = getArg('--stamp', '');
  const stamp = stampArg ? String(stampArg) : autoStamp();

  const files = ['blacklist.json', 'whitelist.json'];
  if (!fs.existsSync(src)) {
    console.error('找不到源目录：' + src);
    process.exit(1);
  }
  fs.mkdirSync(out, { recursive: true });

  let okCount = 0;
  const packedPath = path.join(out, '.packed.json');
  let packed = {};
  try { packed = JSON.parse(fs.readFileSync(packedPath, 'utf8')) || {}; } catch (e) { packed = {}; }

  files.forEach(function (f) {
    const p = path.join(src, f);
    if (!fs.existsSync(p)) { console.warn('跳过（不存在）：' + f); return; }
    let obj;
    try { obj = JSON.parse(fs.readFileSync(p, 'utf8')); }
    catch (e) { console.error('✗ ' + f + '：不是合法 JSON（' + e.message + '）'); return; }
    const n = Array.isArray(obj) ? obj.length : (Array.isArray(obj.domains) ? obj.domains.length : 0);
    if (!n) { console.warn('⚠ ' + f + '：域名数组为空，仍然生成（扩展会按 0 条处理）'); }

    // 旧（2026-12-16）：const ver = cloudVersionOf(obj);   // 手写 version 原样沿用
    // 2026-12-17：打包时自动盖时间戳（不再信手写 version），并同步写回明文 JSON 源文件。
    const ver = stamp;
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) obj.version = ver;
    try {
      const raw = fs.readFileSync(p, 'utf8');
      const next = stampSourceText(raw, ver);
      if (next !== raw) {
        JSON.parse(next);            // 校验改写后仍是合法 JSON，坏了宁可不动文件
        fs.writeFileSync(p, next, 'utf8');
      }
    } catch (e) {
      console.warn('⚠ ' + f + '：自动写入 version 失败（' + e.message + '），仅信封内使用该时间戳');
    }
    // 旧：const env = encryptJson(obj, pass, { file: f });
    const env = encryptJson(obj, pass, { file: f, version: ver });
    const dest = path.join(out, f + '.enc');
    fs.writeFileSync(dest, JSON.stringify(env, null, 2), 'utf8');

    let note = '';
    if (verify) {
      try {
        const back = decryptEnvelope(env, pass);
        const same = JSON.stringify(back) === JSON.stringify(JSON.parse(JSON.stringify(obj)));
        note = same ? '，回读校验通过' : '，⚠ 回读内容不一致';
        if (!same) process.exitCode = 2;
      } catch (e) {
        note = '，⚠ 回读失败：' + e.message;
        process.exitCode = 2;
      }
    }
    // 旧：packed[f] = { sha256: plainSha(obj), count: n, at: new Date().toISOString(), bytes: fs.statSync(dest).size };
    packed[f] = { sha256: plainSha(obj), count: n, at: new Date().toISOString(), version: ver, bytes: fs.statSync(dest).size };
    console.log('✓ ' + f + ' → Cloud/' + f + '.enc（' + n + ' 条，密文 ' +
      fs.statSync(dest).size + ' 字节，自动时间戳 ' + ver + note + '）');
    okCount++;
  });

  if (!okCount) { console.error('没有任何文件被处理。'); process.exit(1); }
  fs.writeFileSync(packedPath, JSON.stringify(packed, null, 2), 'utf8');
  console.log('\n下一步：把 ' + out + ' 下的 *.json.enc 提交到公开仓库的 Cloud/ 目录，');
  console.log('        确保扩展里 SF_CLOUD_MIRROR_REPO / DIR 指向它（当前：bbjj12345/SilverFoxBlocker · Cloud）。');
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { encryptJson, decryptEnvelope, TAG, ITER, DEFAULT_PASS, cloudVersionOf, autoStamp, stampSourceText };
