export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  const { api_key, q, num = "20", as_ylo = "", as_yhi = "" } = req.query || {};
  if (!api_key || !q) {
    return res.status(400).json({ error: "Missing api_key or q" });
  }
  const upstream = new URL("https://serpapi.com/search.json");
  upstream.searchParams.set("engine", "google_scholar");
  upstream.searchParams.set("q", String(q));
  upstream.searchParams.set("num", String(num));
  upstream.searchParams.set("api_key", String(api_key));
  if (as_ylo) upstream.searchParams.set("as_ylo", String(as_ylo));
  if (as_yhi) upstream.searchParams.set("as_yhi", String(as_yhi));

  try {
    const r = await fetch(upstream.toString());
    const text = await r.text();
    res.status(r.status).setHeader("Content-Type", "application/json").send(text);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
}
