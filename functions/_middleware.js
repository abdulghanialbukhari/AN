// functions/_middleware.js

// Fungsi untuk membuat nama file acak (Polimorfisme)
function generateRandomString(length) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export async function onRequest(context) {
  const response = await context.next();
  const contentType = response.headers.get("content-type");
  const userAgent = context.request.headers.get("User-Agent") || "";

  // 1. Cek SEO: Jangan blokir Googlebot/Bingbot agar ranking aman di Google
  if (userAgent.includes("Googlebot") || userAgent.includes("bingbot") || userAgent.includes("Twitterbot")) {
    return response; 
  }

  // 2. Hanya proses jika respons adalah HTML
  if (contentType && contentType.startsWith("text/html")) {
    
    // Hasilkan ID unik untuk sesi ini (misal: x7z9q2)
    const scriptId = generateRandomString(8);
    
    // Path ini akan ditangkap oleh fungsi dinamis kita nanti
    const dynamicScriptPath = `/js/lib-${scriptId}.js`;

    // Gunakan HTMLRewriter untuk menyuntikkan skrip ke dalam <head> secara real-time
    return new HTMLRewriter()
      .on("head", {
        element(element) {
          // Suntikkan skrip deteksi dengan atribut defer
          element.append(
            `<script src="${dynamicScriptPath}" defer></script>`,
            { html: true }
          );
        }
      })
      .transform(response);
  }

  return response;
}