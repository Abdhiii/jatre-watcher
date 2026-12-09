// Vercel serverless function: /api/check?key=SECRET
// Add ?debug=1 to see what the function found (no Telegram message sent)
// Add ?test=1 to send a test Telegram message

const URL_TO_WATCH =
  "https://in.bookmyshow.com/events/bengaluru-jatre-grand-finale-concert/et5s4zc8ye";

async function sendTelegram(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text }),
  });
  return r.ok;
}

export default async function handler(req, res) {
  if (req.query.key !== process.env.SECRET) {
    return res.status(401).send("unauthorized");
  }

  if (req.query.test) {
    const ok = await sendTelegram("✅ Test alert from your Jatre ticket watcher");
    return res.status(200).json({ telegramSent: ok });
  }

  const keywords = (process.env.KEYWORDS || "book tickets,book now,buy tickets")
    .toLowerCase()
    .split(",")
    .map((k) => k.trim());

  let status, html;
  try {
    const r = await fetch(URL_TO_WATCH, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-IN,en;q=0.9",
      },
    });
    status = r.status;
    html = (await r.text()).toLowerCase();
  } catch (e) {
    return res.status(200).json({ error: String(e) });
  }

  const found = keywords.filter((k) => html.includes(k));

  if (req.query.debug) {
    return res.status(200).json({
      httpStatus: status,
      pageLength: html.length,
      keywordsFound: found,
      hasInterestedText: html.includes("interested"),
    });
  }

  if (status !== 200) {
    // Blocked or errored: tell you once per check so you know it's not working
    await sendTelegram(`⚠️ Watcher got HTTP ${status} from BookMyShow. Check manually!`);
    return res.status(200).json({ status });
  }

  if (found.length > 0) {
    await sendTelegram(
      `🎟️ TICKETS MAY BE OPEN for Bengaluru Jatre!\nFound: ${found.join(", ")}\n${URL_TO_WATCH}`
    );
    return res.status(200).json({ alerted: true, found });
  }

  return res.status(200).json({ alerted: false });
}
