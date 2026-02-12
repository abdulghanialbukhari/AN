export async function onRequest(context) {
  const url = new URL(context.request.url);
  const baseUrl = url.origin;
  const lastMod = new Date().toISOString().split('T')[0]; // Format YYYY-MM-DD hari ini

  // 1. Daftar Halaman Statis
  const staticPages = [
    { path: '/', priority: '1.0', changefreq: 'daily' },
    { path: '/biografi.html', priority: '0.8', changefreq: 'monthly' },
    { path: '/fitur.html', priority: '0.8', changefreq: 'monthly' },
  ];

  // 2. Daftar Halaman Surah (1 - 114)
  // Google akan meng-crawl link ayat spesifik dari halaman surah ini
  const surahPages = [];
  for (let i = 1; i <= 114; i++) {
    surahPages.push({
      path: `/?surah=${i}`,
      priority: '0.7',
      changefreq: 'weekly'
    });
  }

  // Gabungkan semua halaman
  const allPages = [...staticPages, ...surahPages];

  // 3. Bangun string XML
  let xml = '<?xml version="1.0" encoding="UTF-8"?>';
  xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';

  allPages.forEach(page => {
    // Pastikan karakter & di-escape dalam XML
    const loc = `${baseUrl}${page.path}`.replace(/&/g, '&amp;');
    
    xml += `
    <url>
      <loc>${loc}</loc>
      <lastmod>${lastMod}</lastmod>
      <changefreq>${page.changefreq}</changefreq>
      <priority>${page.priority}</priority>
    </url>`;
  });

  xml += '</urlset>';

  // 4. Return response dengan header XML yang benar
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml",
      "Cache-Control": "public, max-age=86400", // Cache 1 hari
      "X-Robots-Tag": "noindex" // Sitemap itu sendiri tidak perlu diindeks, isinya yang diindeks
    }
  });
}