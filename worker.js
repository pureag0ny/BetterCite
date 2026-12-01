export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/serpapi") {
      const apiKey = url.searchParams.get("api_key");
      const q = url.searchParams.get("q");
      const num = url.searchParams.get("num") || "20";
      const asYlo = url.searchParams.get("as_ylo") || "";
      const asYhi = url.searchParams.get("as_yhi") || "";

      if (!apiKey || !q) {
        return new Response(JSON.stringify({ error: "Missing api_key or q" }), {
          status: 400,
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*"
          }
        });
      }

      const upstream = new URL("https://serpapi.com/search.json");
      upstream.searchParams.set("engine", "google_scholar");
      upstream.searchParams.set("q", q);
      upstream.searchParams.set("num", num);
      upstream.searchParams.set("api_key", apiKey);
      if (asYlo) upstream.searchParams.set("as_ylo", asYlo);
      if (asYhi) upstream.searchParams.set("as_yhi", asYhi);

      const res = await fetch(upstream.toString());
      const body = await res.text();
      return new Response(body, {
        status: res.status,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*"
        }
      });
    }

    return env.ASSETS.fetch(request);
  }
};
