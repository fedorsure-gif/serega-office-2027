// Подарок лежит в gift.bin зашифрованным (AES-GCM). Ключа в этом репозитории нет:
// он приходит в ссылке после «#k=», браузер его на сервер не отправляет.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  let raw = null, opened = null, onAgain = null;
  function mem(v) { try { if (v) localStorage.setItem('serega-key', v); return v || localStorage.getItem('serega-key'); } catch (e) { return v || null; } }
  function key() { const m = /[#&]k=([\w-]{22})/.exec(location.hash); return mem(m && m[1]); }
  function bytes(b64) { return Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); }
  function warm() { if (!raw) { raw = fetch('gift.bin').then(r => { if (!r.ok) throw new Error('net'); return r.arrayBuffer(); }); raw.catch(() => { raw = null; }); } return raw; }
  async function open() {
    if (opened) return opened;
    const k = key(); if (!k) throw new Error('key');
    const buf = new Uint8Array(await warm()); let d;
    try { const ck = await crypto.subtle.importKey('raw', bytes(k), 'AES-GCM', false, ['decrypt']); d = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, ck, buf.slice(12))); } catch (e) { throw new Error('key'); }
    return opened = unpack(d);
  }
  function unpack(d) {
    const v = new DataView(d.buffer, d.byteOffset), n = v.getUint32(0), m = JSON.parse(new TextDecoder().decode(d.slice(4, 4 + n)));
    const img = d.slice(4 + n, 4 + n + m.img), pdf = d.slice(4 + n + m.img);
    return { code: m.code, until: m.until, img: URL.createObjectURL(new Blob([img], { type: 'image/jpeg' })), pdf: URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' })) };
  }
  const view = s => { $('wait').hidden = s !== 'wait'; $('ok').hidden = s !== 'ok'; $('bad').hidden = s !== 'bad'; };
  async function load() {
    view('wait');
    try {
      const o = await open(); $('code').textContent = o.code; $('until').textContent = o.until; $('cert').src = $('full').href = o.img; $('pdf').href = o.pdf; view('ok');
    } catch (e) {
      const k = e.message === 'key'; $('why').textContent = k ? 'Ты справился, но подарок заперт. Открой игру по ссылке из QR-кода: ключ спрятан в ней. Победа уже засчитана.' : 'Подарок не загрузился. Проверь интернет и нажми кнопку.'; $('retry').hidden = k; view('bad');
    }
  }
  $('copy').addEventListener('click', async () => {
    const t = $('code').textContent.replace(/-/g, ''), b = $('copy'); let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; } catch (e) { const r = document.createRange(); r.selectNodeContents($('code')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); try { ok = document.execCommand('copy'); } catch (q) {} }
    b.textContent = ok ? 'Готово!' : 'Выделено'; setTimeout(() => { b.textContent = 'Скопировать'; }, 1800);
  });
  $('retry').addEventListener('click', load);
  $('again').addEventListener('click', () => { $('gift').hidden = true; if (onAgain) onAgain(); });
  key();
  window.Gift = { warm() { warm().catch(() => {}); }, show(again) { onAgain = again; $('gift').hidden = false; $('gift').scrollTop = 0; load(); }, _unpack: unpack, _set(o) { opened = o; } };
})();
