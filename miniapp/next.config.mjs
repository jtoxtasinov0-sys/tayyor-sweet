/** @type {import('next').NextConfig} */
const backend = (process.env.BACKEND_URL || 'http://localhost:4000').replace(/\/+$/, '');

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // /api/* so'rovlari backendga (Render yoki localhost:4000) uzatiladi —
  // mini ilova va API bitta domenda bo'ladi, CORS kerak emas
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${backend}/api/:path*` }];
  },
  // Service worker yangilanishi telefonlarga darhol yetib borishi uchun keshlanmaydi
  async headers() {
    return [
      // Rasmlar telefonda 1 kun saqlanadi: har ochilishda serverdan qayta so'ralmaydi
      ...['/rasmlar/:path*', '/images/:path*', '/icons/:path*'].map((source) => ({
        source,
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
      })),
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
      // Asosiy domendagi admin sahifa alohida admin domeni ishlayotganini shu fayl orqali tekshiradi (AdminInstall)
      { source: '/admin.webmanifest', headers: [{ key: 'Access-Control-Allow-Origin', value: '*' }] },
    ];
  },
};

export default nextConfig;
