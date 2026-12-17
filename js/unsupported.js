/* Shows a small page for browsers that cannot show HTML-in-Canvas. */
(function (root) {
  'use strict';
  var MIN_CHROMIUM = 157;
  var MIN_CLAUDE = '5.11492';
  function proto(name) { var c = root[name]; return (c && c.prototype) || null; }
  function firstIn(protos, names) {
    for (var i = 0; i < protos.length; i++) for (var j = 0; protos[i] && j < names.length; j++) if (names[j] in protos[i]) return names[j];
    return null;
  }
  function features() {
    var f = { markup: null, paint: false, geometry: false, canvas2d: null, webgl: null, webgpu: null };
    try {
      var cp = proto('HTMLCanvasElement');
      var c = document.createElement('canvas');
      c.setAttribute('content', 'drawable');
      if (c.content === 'drawable') f.markup = 'drawable';
      else if (cp && 'layoutSubtree' in cp) f.markup = 'layoutsubtree';
      f.paint = !!cp && ('requestPaint' in cp || 'onpaint' in cp);
      f.geometry = !!cp && 'updateElementGeometry' in cp;
      f.canvas2d = firstIn([proto('CanvasRenderingContext2D')], ['drawElementImage', 'drawElement']);
      f.webgl = firstIn([proto('WebGL2RenderingContext'), proto('WebGLRenderingContext')], ['texElementSubImage2D', 'texElementImage2D']);
      f.webgpu = firstIn([proto('GPUQueue')], ['drawElementImageToTexture', 'copyElementImageToTexture']);
    } catch (e) {}
    return f;
  }
  function supported(needs) {
    var f = features();
    if (!(f.canvas2d || f.webgl || f.webgpu)) return false;
    if (!(f.markup || f.paint)) return false;
    var list = needs ? [].concat(needs) : [];
    for (var i = 0; i < list.length; i++) if (!f[list[i]]) return false;
    return true;
  }
  function num(re, ua) { var m = re.exec(ua); return m ? parseInt(m[1], 10) : 0; }
  function environment(uaOverride) {
    var nav = root.navigator || {};
    var ua = uaOverride || nav.userAgent || '';
    var touchMac = !uaOverride && /Macintosh/.test(ua) && nav.maxTouchPoints > 1;
    var ios = /iPhone|iPad|iPod/.test(ua) || touchMac;
    var android = /Android/.test(ua);
    var device = ios ? (/iPad/.test(ua) || touchMac ? 'ipad' : 'iphone') : android ? 'android' : 'computer';
    var browser = 'other', version = 0;
    if (/\bClaude\/[\d.]+/.test(ua) && /Electron\//.test(ua)) browser = 'claude';
    else if (/Firefox\/|FxiOS\//.test(ua)) { browser = 'firefox'; version = num(/(?:Firefox|FxiOS)\/(\d+)/, ua); }
    else if (/Edg(?:e|A|iOS)?\/(\d+)/.test(ua)) { browser = 'edge'; version = num(/Edg(?:e|A|iOS)?\/(\d+)/, ua); }
    else if (/(?:Chrome|CriOS)\/(\d+)/.test(ua)) { browser = 'chrome'; version = num(/(?:Chrome|CriOS)\/(\d+)/, ua); }
    else if (/Safari\//.test(ua)) { browser = 'safari'; version = num(/Version\/(\d+)/, ua); }
    return { device: device, browser: browser, version: version };
  }
  var RANGE = 'Chrome or Edge ' + MIN_CHROMIUM + ' or newer';
  var CLAUDE = 'the Claude desktop app';
  function line(env) {
    if (env.device !== 'computer') return 'Open this on a computer, in ' + RANGE + ' or in ' + CLAUDE + '.';
    if (env.browser === 'claude') return 'Update ' + CLAUDE + ' to version ' + MIN_CLAUDE + ' or newer.';
    if ((env.browser === 'chrome' || env.browser === 'edge') && env.version && env.version < MIN_CHROMIUM) {
      var name = env.browser === 'edge' ? 'Edge' : 'Chrome';
      return 'Update ' + name + ' to version ' + MIN_CHROMIUM + ' or newer. You have ' + env.version + '.';
    }
    if (env.browser === 'chrome' || env.browser === 'edge') return 'HTML-in-Canvas is switched off in this browser. Try an ordinary Chrome or Edge window, or ' + CLAUDE + '.';
    return 'Open this in ' + RANGE + ', or in ' + CLAUDE + '.';
  }
  var CSS = [
    ':host{all:initial;position:fixed;inset:0;z-index:2147483647;display:block;',
    'color-scheme:dark;--bg:#2a1a12;--fg:#f4ead6;--mut:#c9bba2;--acc:#e9a63a;--on:#2a1a12;',
    'background:var(--bg);color:var(--fg);font:16px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}',
    '*{box-sizing:border-box}',
    '.scroll{position:absolute;inset:0;overflow:auto;display:flex}',
    'main{margin:auto;width:100%;max-width:760px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:22px;padding:32px 20px}',
    'h1{margin:0;font-size:clamp(28px,5.2vw,46px);line-height:1.08;letter-spacing:-.022em;font-weight:650}',
    '.line{margin:0;max-width:34em;font-size:clamp(16px,2.3vw,18px);color:var(--mut)}',
    '.what{display:inline-flex;align-items:center;gap:.45em;min-height:44px;padding:0 20px;border-radius:999px;background:var(--acc);color:var(--on);font-weight:600;font-size:15px;text-decoration:none}',
    '.what svg{width:.8em;height:.8em}'
  ].join('');
  var ARROW = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5l5-5M4.5 3.5h4v4"/></svg>';
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  var host = null;
  function show(options) {
    var o = options || {};
    var env = environment();
    hide();
    host = document.createElement('unsupported-page');
    var shadow = host.attachShadow({ mode: 'open' });
    var style = el('style'); style.textContent = CSS; shadow.appendChild(style);
    var scroll = el('div', 'scroll'); var main = el('main');
    scroll.appendChild(main); shadow.appendChild(scroll);
    main.appendChild(el('h1', null, o.title || document.title));
    main.appendChild(el('p', 'line', line(env)));
    if (o.url) { var a = el('a', 'what'); a.href = o.url; a.target = '_blank'; a.rel = 'noopener'; a.appendChild(document.createTextNode('What is this?')); a.insertAdjacentHTML('beforeend', ARROW); main.appendChild(a); }
    function mount() {
      [].forEach.call(document.body.children, function (c) { if (c !== host && !c.hasAttribute('inert')) { c.setAttribute('inert', ''); c.setAttribute('data-unsupported-inert', ''); } });
      document.body.appendChild(host);
    }
    if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
    return host;
  }
  function hide() {
    if (!host) return;
    host.remove(); host = null;
    [].forEach.call(document.querySelectorAll('[data-unsupported-inert]'), function (c) { c.removeAttribute('inert'); c.removeAttribute('data-unsupported-inert'); });
  }
  function gate(options) {
    var o = options || {};
    var need = !supported(o.needs);
    if (need) show(o);
    return need;
  }
  root.Unsupported = { supported: supported, features: features, environment: environment, line: line, gate: gate, show: show, hide: hide };
})(typeof window !== 'undefined' ? window : this);
