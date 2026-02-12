// functions/js/[[name]].js

export async function onRequest(context) {
  // Kode Deteksi Adblock (Sisi Klien) yang akan dikirim ke browser
  const clientSideDetectionCode = `
    (function() {
      "use strict";
      
      // KONFIGURASI JEBAKAN (BAIT)
      // Menggunakan kelas CSS yang pasti diblokir oleh EasyList/uBlock Origin
      const baitClass = "pub_300x250 adsbox ad-banner banner_ads"; 
      const baitId = "bait-" + Math.random().toString(36).substring(7);
      
      // 1. BUAT UMPAN (BAIT)
      const bait = document.createElement("div");
      bait.setAttribute("class", baitClass);
      bait.id = baitId;
      // Style agar tidak terlihat user tapi "terlihat" oleh Adblocker
      bait.style.cssText = "width: 1px!important; height: 1px!important; position: absolute!important; left: -10000px!important; top: -1000px!important;";
      document.body.appendChild(bait);

      // 2. FUNGSI "THE WALL" (PENGUNCIAAN)
      function triggerWall() {
        // Hapus umpan
        if(bait.parentNode) bait.parentNode.removeChild(bait);

        // Cek apakah wall sudah ada (mencegah duplikasi)
        if (document.getElementById("ad-respect-overlay")) return;

        // Buat Overlay Modal (Peringatan Wajib)
        const overlay = document.createElement("div");
        overlay.id = "ad-respect-overlay";
        
        // CSS Inline Agresif (Sukar di-override)
        overlay.style.cssText = "position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.96); z-index: 2147483647; display: flex; flex-direction: column; justify-content: center; align-items: center; color: white; font-family: 'Poppins', sans-serif; text-align: center; padding: 20px; box-sizing: border-box;";
        
        // Pesan Sesuai Permintaan Anda
        overlay.innerHTML = \`
          <div style="background: #1a1a1a; padding: 40px; border-radius: 12px; border: 1px solid #333; max-width: 600px; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
            <div style="font-size: 50px; margin-bottom: 20px;">🛡️</div>
            <h2 style="margin-top: 0; color: #ff4444; font-size: 24px; margin-bottom: 15px;">Adblock Terdeteksi</h2>
            
            <p style="line-height: 1.6; color: #e0e0e0; margin-bottom: 15px; font-size: 16px;">
              Mohon maaf, akses ke konten Asbabun Nuzul ini dibatasi.
            </p>
            
            <p style="line-height: 1.6; color: #b0b0b0; font-size: 14px; margin-bottom: 20px; text-align: justify;">
              Kami telah bekerja keras mengumpulkan database, menyusun referensi kitab, dan membayar biaya server serta domain agar ilmu ini bisa diakses. 
              Kami <strong>tidak menggunakan iklan popup</strong> atau yang mengganggu. Kami hanya memasang banner seperlunya untuk menutupi biaya operasional.
            </p>

            <p style="line-height: 1.6; color: #fff; font-weight: bold; margin-bottom: 30px;">
              Mohon hargai jerih payah kami dengan mematikan Adblock (Whitelist) pada website ini.
            </p>

            <button onclick="location.reload()" style="background: #0062cc; color: white; border: none; padding: 12px 30px; font-size: 16px; border-radius: 6px; cursor: pointer; font-weight: 600; transition: background 0.3s;">
              Saya Sudah Mematikan Adblock ↻
            </button>
          </div>
        \`;
        
        document.body.appendChild(overlay);

        // Kunci Scroll
        document.body.style.overflow = "hidden";
        document.documentElement.style.overflow = "hidden";

        // 3. MEKANISME ANTI-TAMPER (MutationObserver)
        // Mencegah user menghapus modal lewat Inspect Element
        const observer = new MutationObserver(function(mutations) {
          const el = document.getElementById("ad-respect-overlay");
          if (!el) {
            // Jika modal dihapus paksa, reload halaman
            location.reload(); 
          } else if (el.style.display === "none" || el.style.visibility === "hidden") {
             // Jika disembunyikan via CSS, munculkan lagi
             el.style.display = "flex";
             el.style.visibility = "visible";
          }
        });
        
        // Pantau body dan elemen overlay
        observer.observe(document.body, { childList: true });
        if(overlay) {
            observer.observe(overlay, { attributes: true, attributeFilter: ["style", "class"] });
        }
      }

      // 4. LOGIKA PEMERIKSAAN
      setTimeout(function() {
        let detected = false;
        
        // Cek Kosmetik: Apakah browser menyembunyikan umpan?
        if (bait.offsetHeight === 0 || bait.offsetWidth === 0 || window.getComputedStyle(bait).display === "none") {
          detected = true;
          console.log("Sistem Deteksi: Filter Kosmetik aktif.");
        }
        
        // Cek Network (Opsional tapi efektif): Coba request ke file pancingan
        // Kita tidak butuh file ini ada, kita hanya butuh browser memblokirnya.
        const trapUrl = "/ads/track.js?t=" + new Date().getTime();
        fetch(trapUrl, {method: "HEAD", mode: "no-cors"}).catch(() => {
            // Jika error network terjadi pada URL mencurigakan, asumsi adblock
            detected = true;
            console.log("Sistem Deteksi: Filter Network aktif.");
            triggerWall();
        });

        if (detected) {
          triggerWall();
        } else {
          // Bersihkan umpan jika aman
          if(bait.parentNode) bait.parentNode.removeChild(bait);
        }
      }, 500); // Tunggu 500ms agar Adblock bekerja dulu

    })();
  `;

  return new Response(clientSideDetectionCode, {
    headers: {
      "Content-Type": "application/javascript",
      // KRUSIAL: Larang browser menyimpan cache skrip ini
      // Agar nama acak selalu fresh setiap kali reload
      "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      "Pragma": "no-cache",
      "Expires": "0",
    },
  });
}