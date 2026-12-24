import "dotenv/config";

const key = process.env.GEMINI_API_KEY?.trim();

if (!key) {
  console.log("API KEY MISSING");
  process.exit(1);
}

console.log("API key loaded");
console.log("Key length:", key.length);

try {
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/interactions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key,
      },
      body: JSON.stringify({
        model: "gemini-3.1-flash-lite",
        input: "Reply with SUCCESS",
        store: false,
      }),
    }
  );

  const result = await response.text();

  console.log("HTTP STATUS:", response.status);
  console.log("GOOGLE RESPONSE:");
  console.log(result.replaceAll(key, "[HIDDEN]").slice(0, 1500));

} catch (error) {
  console.log("ERROR:", error.message.replaceAll(key, "[HIDDEN]"));
}