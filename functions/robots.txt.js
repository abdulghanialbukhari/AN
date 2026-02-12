export async function onRequest(context) {
  const url = new URL(context.request.url);
  const baseUrl = url.origin;

  const robotsTxt = `User-agent: *
Allow: /
Disallow: /css/
Disallow: /functions/

# Sitemap Location
Sitemap: ${baseUrl}/sitemap.xml
`;

  return new Response(robotsTxt, {
    headers: {
      "Content-Type": "text/plain",
      "Cache-Control": "public, max-age=86400"
    }
  });
}