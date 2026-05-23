(function () {
  const form   = document.getElementById('leadForm');
  const status = document.getElementById('leadStatus');
  const btn    = document.getElementById('submitBtn');

  if (!form) return;

  function setStatus(msg, kind) {
    status.textContent = msg || '';
    status.classList.remove('ok', 'error');
    if (kind) status.classList.add(kind);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    setStatus('Отправляем…', '');
    btn.disabled = true;

    const data = Object.fromEntries(new FormData(form).entries());

    if (data.company) {
      // honeypot tripped — silently succeed for the bot
      setStatus('Спасибо! Свяжусь в ближайшее время.', 'ok');
      form.reset();
      btn.disabled = false;
      return;
    }

    const utm = new URLSearchParams(location.search);
    data.utm_source   = utm.get('utm_source')   || '';
    data.utm_medium   = utm.get('utm_medium')   || '';
    data.utm_campaign = utm.get('utm_campaign') || '';
    data.referrer     = document.referrer || '';
    data.page_url     = location.href;

    try {
      const res = await fetch('/.netlify/functions/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const txt = await res.text();
        throw new Error(txt || ('HTTP ' + res.status));
      }

      setStatus('Спасибо! Свяжусь с вами в течение 2 часов.', 'ok');
      form.reset();
    } catch (err) {
      console.error(err);
      setStatus('Не удалось отправить. Напишите в WhatsApp — отвечу быстрее.', 'error');
    } finally {
      btn.disabled = false;
    }
  });
})();
