// Netlify Function: receives the lead form, writes to Notion CLIENTS DB,
// and sends a Telegram notification to the owner.
//
// Required Netlify environment variables:
//   NOTION_API_KEY         — internal integration token (same as the bot uses)
//   NOTION_DB_CLIENTS      — Notion database id for the Clients table
//   TELEGRAM_BOT_TOKEN     — Telegram bot token (same as @sultan182_bot uses)
//   TELEGRAM_USER_ID       — owner's Telegram user id (numeric)

const NOTION_VERSION = '2022-06-28';

const env = {
  NOTION_API_KEY:     process.env.NOTION_API_KEY,
  NOTION_DB_CLIENTS:  process.env.NOTION_DB_CLIENTS,
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
  TELEGRAM_USER_ID:   process.env.TELEGRAM_USER_ID,
};

function jsonResp(status, body) {
  return {
    statusCode: status,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

function clean(v) {
  if (v === undefined || v === null) return '';
  return String(v).trim();
}

function rt(text) {
  return [{ type: 'text', text: { content: text.slice(0, 1990) } }];
}

async function notionCreateClient(lead) {
  const props = {
    Name:   { title: rt(lead.name || 'Без имени') },
    Source: { select: { name: lead.source } },
    Stage:  { select: { name: 'Lead' } },
  };

  const budget = Number(lead.budget);
  if (!Number.isNaN(budget) && budget > 0) {
    props['Budget AED'] = { number: budget };
  }

  const notesParts = [];
  if (lead.phone)        notesParts.push(`Phone: ${lead.phone}`);
  if (lead.email)        notesParts.push(`Email: ${lead.email}`);
  if (lead.goal)         notesParts.push(`Goal: ${lead.goal}`);
  if (lead.message)      notesParts.push(`\n${lead.message}`);
  if (lead.utm_source)   notesParts.push(`\nUTM: ${lead.utm_source}/${lead.utm_medium || '-'}/${lead.utm_campaign || '-'}`);
  if (lead.referrer)     notesParts.push(`Referrer: ${lead.referrer}`);

  if (notesParts.length) {
    props['Notes'] = { rich_text: rt(notesParts.join('\n')) };
  }

  const res = await fetch('https://api.notion.com/v1/pages', {
    method: 'POST',
    headers: {
      'Authorization':  `Bearer ${env.NOTION_API_KEY}`,
      'Notion-Version': NOTION_VERSION,
      'Content-Type':   'application/json',
    },
    body: JSON.stringify({
      parent: { database_id: env.NOTION_DB_CLIENTS },
      properties: props,
    }),
  });

  if (!res.ok) {
    throw new Error(`Notion ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

async function telegramNotify(lead) {
  const lines = [
    '🔥 НОВАЯ ЗАЯВКА С САЙТА',
    '',
    `Имя: ${lead.name || '—'}`,
    `Телефон: ${lead.phone || '—'}`,
  ];
  if (lead.email)   lines.push(`Email: ${lead.email}`);
  if (lead.budget)  lines.push(`Бюджет: ${Number(lead.budget).toLocaleString('en-US')} AED`);
  if (lead.goal)    lines.push(`Цель: ${lead.goal}`);
  if (lead.message) lines.push('', `Сообщение:`, lead.message);
  lines.push('', `Источник: ${lead.source}`);

  const text = lines.join('\n');

  const res = await fetch(
    `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: env.TELEGRAM_USER_ID,
        text,
        disable_web_page_preview: true,
      }),
    },
  );

  if (!res.ok) {
    throw new Error(`Telegram ${res.status}: ${await res.text()}`);
  }
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return jsonResp(405, { error: 'Method Not Allowed' });
  }

  for (const k of ['NOTION_API_KEY', 'NOTION_DB_CLIENTS', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_USER_ID']) {
    if (!env[k]) return jsonResp(500, { error: `Server misconfigured: ${k} is missing` });
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return jsonResp(400, { error: 'Invalid JSON' });
  }

  if (clean(body.company)) {
    return jsonResp(200, { ok: true }); // honeypot — silently accept
  }

  const lead = {
    name:    clean(body.name),
    phone:   clean(body.phone),
    email:   clean(body.email),
    budget:  clean(body.budget),
    goal:    clean(body.goal),
    message: clean(body.message),
    utm_source:   clean(body.utm_source),
    utm_medium:   clean(body.utm_medium),
    utm_campaign: clean(body.utm_campaign),
    referrer:     clean(body.referrer),
    source: clean(body.utm_source) ? `Website · ${clean(body.utm_source)}` : 'Website',
  };

  if (!lead.name || !lead.phone) {
    return jsonResp(400, { error: 'Имя и телефон обязательны.' });
  }

  try {
    await notionCreateClient(lead);
  } catch (err) {
    console.error('Notion error:', err);
    // continue — at least notify owner via Telegram so the lead isn't lost
  }

  try {
    await telegramNotify(lead);
  } catch (err) {
    console.error('Telegram error:', err);
    return jsonResp(500, { error: 'Сохранили заявку, но уведомление не ушло.' });
  }

  return jsonResp(200, { ok: true });
};
