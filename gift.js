// Экран с подарком. Настоящий сертификат уже у Серёги: здесь только размытая картинка.
(function () {
  'use strict';
  const box = document.getElementById('gift'); let onAgain = null;
  try { localStorage.removeItem('serega-key'); } catch (e) {}
  if (/[#&]k=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); // ключ из старого QR больше не нужен
  document.getElementById('again').addEventListener('click', () => { box.hidden = true; if (onAgain) onAgain(); });
  window.Gift = { show(again) { onAgain = again; box.hidden = false; box.scrollTop = 0; } };
})();
