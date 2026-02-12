// --- Fungsi Notifikasi Clipboard ---
function showClipboardNotification(message) {
    const toast = document.getElementById('clipboard-toast');
    if (!toast) return;
    
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 2500); 
}

// --- Fungsi Share ---
async function handleShare(surahNumber, ayahNumber, surahLatinName) {
    const title = `Asbabun Nuzul: ${surahLatinName} Ayat ${ayahNumber}`;
    const text = `Lihat Asbabun Nuzul untuk Q.S. ${surahNumber} (${surahLatinName}) Ayat ${ayahNumber}`;
    const url = `${window.location.origin}${window.location.pathname}?surah=${surahNumber}&ayat=${ayahNumber}`;

    if (navigator.share) {
        try {
            await navigator.share({ title: title, text: text, url: url });
        } catch (err) {
            console.error('Error saat berbagi:', err);
        }
    } else {
        try {
            await navigator.clipboard.writeText(url);
            showClipboardNotification('Link telah disalin ke clipboard!');
        } catch (err) {
            console.error('Gagal menyalin:', err);
            showClipboardNotification('Gagal menyalin link.');
        }
    }
}


// --- Event Listener Utama ---
document.addEventListener('DOMContentLoaded', () => {
    
    // --- Elemen DOM ---
    const surahListEl = document.getElementById('surah-list');
    const verseDetailsPageEl = document.getElementById('verse-details-page');
    const verseListSidebarEl = document.getElementById('verse-list-sidebar');
    const verseContentAreaEl = document.getElementById('verse-content-area');
    const backButton = document.getElementById('back-button');
    const mainTitleEl = document.querySelector('.main-title');
    const themeToggleButton = document.getElementById('theme-toggle');
    const moonIcon = document.getElementById('moon-icon');
    const sunIcon = document.getElementById('sun-icon');
    const bodyEl = document.body;
    const surahInfoBoxEl = document.getElementById('surah-info-box');
    // [FIX] Definisi variabel untuk Mobile Menu
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');

    // --- Elemen Search ---
    const searchInput = document.getElementById('main-search-input');
    const searchResultsContainer = document.getElementById('search-results-container');
    const searchResultsSurahSection = document.getElementById('search-results-surah-section');
    const searchResultsContentSection = document.getElementById('search-results-content-section');
    const searchResultsSurahGrid = document.getElementById('search-results-surah-grid');
    const searchResultsContentList = document.getElementById('search-results-content-list');
    const searchNoResults = document.getElementById('search-no-results');

    // --- Elemen DOM untuk Modal Copy ---
    const modalBackdrop = document.getElementById('copy-modal-backdrop');
    const modalContent = document.getElementById('copy-modal-content');
    const modalTitle = document.getElementById('copy-modal-title');
    const modalCloseBtn = document.getElementById('copy-modal-close');
    const modalConfirmBtn = document.getElementById('copy-modal-confirm');
    let currentCopyListener = null; 

    // --- Variabel untuk Tafsir ---
    let currentTafsirId = DEFAULT_TAFSIR; 
    
    let ayahCounts = {}; // Cache untuk jumlah ayat per surah
    let asbabDataMap = new Map(); // Peta untuk mencari Asbabun Nuzul by key "surah-verseKey"
    let asbabDataBySurah = new Map(); // Peta untuk mencari Asbabun Nuzul by surahNum
    let surahArabicNameMap = new Map(); 

    // --- Fungsi Inisialisasi Aplikasi ---
    function initializeApp() {
        processData();

        // Terapkan mode tampilan (view mode) saat aplikasi dimuat
        applyViewMode(localStorage.getItem('viewMode') || 'wbw'); 

        // Muat Tafsir pilihan
        currentTafsirId = localStorage.getItem('currentTafsir') || DEFAULT_TAFSIR;

        // Cek URL params
        const isDeepLink = checkURLParams(); 
        if (!isDeepLink) {
            displaySurahList();
        }
        setupEventListeners();
    }

    // --- Fungsi untuk memproses data mentah menjadi cache ---
    function processData() {
        // 1. Hitung jumlah ayat
        for (const [verseKey, ayahData] of Object.entries(allAyahMeta)) {
            const surahNum = ayahData.surah_number;
            if (!ayahCounts[surahNum]) {
                ayahCounts[surahNum] = 0;
            }
            ayahCounts[surahNum]++;
        }
        
        // 2. Buat Peta (Map) untuk data Asbabun Nuzul
        DB.forEach(item => {
            const surahNum = item.surahNumber;
            const verseKey = String(item.verseNumber); 
            
            const mapKey = `${surahNum}-${verseKey}`;
            asbabDataMap.set(mapKey, item);
            
            if (!asbabDataBySurah.has(surahNum)) {
                asbabDataBySurah.set(surahNum, []);
            }
            asbabDataBySurah.get(surahNum).push(item);

            if (!surahArabicNameMap.has(surahNum)) {
                surahArabicNameMap.set(surahNum, item.surahName);
            }
        });
    }

    // --- Fungsi Pencarian ---
    function handleSearch(query) {
        query = query.toLowerCase().trim();
        
        if (!query) {
            // Reset tampilan jika pencarian kosong
            searchResultsContainer.classList.add('hidden');
            surahListEl.classList.remove('hidden');
            return;
        }

        surahListEl.classList.add('hidden');
        searchResultsContainer.classList.remove('hidden');
        
        const surahMatches = [];
        const contentMatches = [];

        // 1. Cari di Daftar Surah (Nama Latin, Nomor, Nama Arab)
        Object.keys(allSurahInfo).forEach(surahKey => {
            const surahNumber = parseInt(surahKey);
            const meta = allSurahInfo[surahNumber];
            const arabicName = surahArabicNameMap.get(surahNumber) || meta.surah_name;
            
            if (
                meta.surah_name.toLowerCase().includes(query) ||
                String(surahNumber).includes(query) ||
                (arabicName && arabicName.includes(query))
            ) {
                surahMatches.push({ number: surahNumber, meta: meta, arabic: arabicName });
            }
        });

        // 2. Cari di Konten Asbabun Nuzul (Riwayat & Terjemahan)
        DB.forEach(item => {
            let isMatch = false;
            let snippet = '';

            // Cek nomor ayat
            if (String(item.verseNumber).includes(query)) {
                isMatch = true;
                snippet = `Ayat: ${item.verseNumber}`;
            }

            // Cek Riwayat
            if (!isMatch && item.history && Array.isArray(item.history)) {
                for (let text of item.history) {
                    if (text.toLowerCase().includes(query)) {
                        isMatch = true;
                        // Ambil cuplikan teks di sekitar kata kunci
                        const regex = new RegExp(`(${query})`, 'gi');
                        snippet = text.replace(regex, '<strong>$1</strong>');
                        break;
                    }
                }
            }

            // Cek Terjemahan
            if (!isMatch && item.translationText && item.translationText.toLowerCase().includes(query)) {
                isMatch = true;
                const regex = new RegExp(`(${query})`, 'gi');
                snippet = item.translationText.replace(regex, '<strong>$1</strong>');
            }

            if (isMatch) {
                const surahName = allSurahInfo[item.surahNumber] ? allSurahInfo[item.surahNumber].surah_name : 'Surah';
                // [UPDATE] Ambil nama Arab untuk ditampilkan di kartu
                const arabicName = surahArabicNameMap.get(item.surahNumber) || '';
                
                contentMatches.push({
                    surahNumber: item.surahNumber,
                    surahName: surahName,
                    arabicName: arabicName,
                    verseNumber: item.verseNumber,
                    snippet: snippet
                });
            }
        });

        renderSearchResults(surahMatches, contentMatches);
    }

    function renderSearchResults(surahMatches, contentMatches) {
        // Reset container
        searchResultsSurahGrid.innerHTML = '';
        searchResultsContentList.innerHTML = '';
        searchResultsSurahSection.classList.add('hidden');
        searchResultsContentSection.classList.add('hidden');
        searchNoResults.classList.add('hidden');

        let hasResults = false;

        // Render Hasil Surah (Grid Card)
        if (surahMatches.length > 0) {
            hasResults = true;
            searchResultsSurahSection.classList.remove('hidden');
            
            surahMatches.sort((a, b) => a.number - b.number).forEach(match => {
                const totalAyahs = ayahCounts[match.number] || 0;
                const hasAsbab = asbabDataBySurah.has(match.number);
                
                const card = document.createElement('a');
                card.href = `?surah=${match.number}`;
                card.className = `surah-card ${hasAsbab ? 'has-asbab' : ''}`;
                card.style.textDecoration = 'none';
                card.style.color = 'inherit';
                
                card.innerHTML = `
                    <div class="surah-header">
                        <div class="surah-number">${match.number}</div>
                        <div class="surah-info">
                            <h3>${match.meta.surah_name}</h3>
                            <p>${totalAyahs} Ayat ${hasAsbab ? '• (Ada Riwayat)' : ''}</p>
                        </div>
                        <div class="surah-arabic">${match.arabic}</div>
                    </div>
                `;
                searchResultsSurahGrid.appendChild(card);
            });
        }

        // Render Hasil Konten (List Style -> Updated to Grid Style)
        if (contentMatches.length > 0) {
            hasResults = true;
            searchResultsContentSection.classList.remove('hidden');

            // Batasi tampilan hasil agar tidak terlalu berat jika query umum
            const maxResults = 50;
            const limitedMatches = contentMatches.slice(0, maxResults);

            limitedMatches.forEach(match => {
                const item = document.createElement('a');
                item.href = `?surah=${match.surahNumber}&ayat=${match.verseNumber}`;
                item.className = 'content-result-card';
                
                // [UPDATE DESIGN] Layout kartu diperbarui agar lebih elegan
                item.innerHTML = `
                    <div class="content-result-header">
                        <div>
                            <span class="content-result-surah">Q.S. ${match.surahName}</span>
                            ${match.arabicName ? `<div class="content-result-arabic">${match.arabicName}</div>` : ''}
                        </div>
                        <span class="content-result-verse">Ayat ${match.verseNumber}</span>
                    </div>
                    <div class="content-result-snippet">${match.snippet}</div>
                `;
                searchResultsContentList.appendChild(item);
            });

            if (contentMatches.length > maxResults) {
                const moreInfo = document.createElement('div');
                moreInfo.style.textAlign = 'center';
                moreInfo.style.padding = '15px';
                moreInfo.style.gridColumn = '1 / -1'; // Span full width
                moreInfo.style.color = 'var(--text-secondary)';
                moreInfo.style.fontStyle = 'italic';
                moreInfo.textContent = `...dan ${contentMatches.length - maxResults} hasil lainnya.`;
                searchResultsContentList.appendChild(moreInfo);
            }
        }

        if (!hasResults) {
            searchNoResults.classList.remove('hidden');
        }
    }


    // --- Fungsi untuk mencari KUNCI Asbabun Nuzul ---
    function findAsbabKeyForAyah(surahNumber, ayahNumber) {
        let key = `${surahNumber}-${ayahNumber}`;
        if (asbabDataMap.has(key)) {
            return String(ayahNumber); 
        }

        const entriesForSurah = asbabDataBySurah.get(surahNumber);
        if (!entriesForSurah) return null;

        for (const item of entriesForSurah) {
            const verseStr = String(item.verseNumber);
            if (verseStr.includes('-')) {
                const [start, end] = verseStr.split('-').map(Number);
                if (ayahNumber >= start && ayahNumber <= end) {
                    return verseStr; 
                }
            }
             if (verseStr.includes(',')) {
                const ayahs = verseStr.split(',').map(Number);
                if (ayahs.includes(ayahNumber)) {
                    return verseStr; 
                }
            }
        }
        return null; 
    }

    // --- [SEO UPDATE] Update Title & Meta Description ---
    function updatePageMetadata(title, description) {
        // Update Title Browser
        document.title = title;

        // Update Meta Description
        let metaDesc = document.querySelector('meta[name="description"]');
        if (!metaDesc) {
            metaDesc = document.createElement('meta');
            metaDesc.name = "description";
            document.head.appendChild(metaDesc);
        }
        metaDesc.setAttribute("content", description);

        // Update Canonical Link (Penting untuk SEO agar tidak dianggap duplikat)
        let linkCanonical = document.querySelector('link[rel="canonical"]');
        if (!linkCanonical) {
            linkCanonical = document.createElement('link');
            linkCanonical.rel = "canonical";
            document.head.appendChild(linkCanonical);
        }
        linkCanonical.href = window.location.href;
    }

    // --- Fungsi Tampil Daftar Surah ---
    const displaySurahList = () => {
        surahListEl.innerHTML = '';
        
        // Kembalikan Title ke Default Halaman Utama
        updatePageMetadata(
            "Asbabun Nuzul (Imam As-Suyuti) - Online Digital", 
            "Kumpulan Asbabun Nuzul (Sebab Turunnya Ayat) Al-Quran berdasarkan kitab karya Imam Jalaludin As-Suyuti."
        );

        if (typeof injectAd === 'function') {
            injectAd('#ad-placeholder-home-top', getBannerAdConfig());
            injectAd('#ad-placeholder-home-bottom', getNativeAdConfig());
        }

        Object.keys(allSurahInfo).sort((a, b) => parseInt(a) - parseInt(b)).forEach(surahKey => {
            const surahNumber = parseInt(surahKey);
            const meta = allSurahInfo[surahNumber];
            const totalAyahs = ayahCounts[surahNumber] || 0; 
            const arabicName = surahArabicNameMap.get(surahNumber) || meta.surah_name; 
            const hasAsbab = asbabDataBySurah.has(surahNumber); 

            // [SEO] Gunakan tag <a> agar bisa di-crawl
            const card = document.createElement('a');
            card.href = `?surah=${surahNumber}`; // Link ke halaman surah
            card.className = `surah-card ${hasAsbab ? 'has-asbab' : ''}`;
            card.style.textDecoration = 'none'; // Hapus garis bawah default
            card.style.color = 'inherit';
            
            card.innerHTML = `
                <div class="surah-header">
                    <div class="surah-number">${surahNumber}</div>
                    <div class="surah-info">
                        <h3>${meta.surah_name}</h3>
                        <p>${totalAyahs} Ayat ${hasAsbab ? '• (Ada Riwayat)' : ''}</p>
                    </div>
                    <div class="surah-arabic">${arabicName}</div>
                </div>
            `;
            
            surahListEl.appendChild(card);
        });
    };

    function getSortableVerseNum(verseKey) {
        return parseInt(String(verseKey).split('-')[0].split(',')[0], 10);
    }

    // --- Fungsi Tampil Halaman Detail Surah ---
    const showVersePage = (surahNumber, initialAyahKey = null) => {
        surahListEl.classList.add('hidden');
        mainTitleEl.classList.add('hidden');

        // Sembunyikan container hasil search jika sedang membuka detail
        if(searchResultsContainer) searchResultsContainer.classList.add('hidden');

        // Bersihkan Iklan Home
        const homeAdTop = document.getElementById('ad-placeholder-home-top');
        const homeAdBottom = document.getElementById('ad-placeholder-home-bottom');
        if (homeAdTop) homeAdTop.innerHTML = '';
        if (homeAdBottom) homeAdBottom.innerHTML = '';

        verseDetailsPageEl.classList.remove('hidden');
        
        if (typeof injectAd === 'function') {
            injectAd('#ad-placeholder-ayat-before-info', getBannerAdConfig());
            injectAd('#ad-placeholder-ayat-after-info', getBannerAdConfig());
        }

        const surahInfo = allSurahInfo[surahNumber];
        const totalAyahs = ayahCounts[surahNumber];
        const arabicName = surahArabicNameMap.get(surahNumber) || surahInfo.surah_name;
        const ayahEntries = asbabDataBySurah.get(surahNumber);

        // 1. Tampilkan Info Surah
        const infoHTML = surahInfo.text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        surahInfoBoxEl.innerHTML = `<h2>${surahInfo.surah_name}</h2>${infoHTML}`;

        let tafsirOptionsHTML = '';
        if (typeof TAFSIR_SOURCES !== 'undefined') {
            for (const [id, tafsir] of Object.entries(TAFSIR_SOURCES)) {
                tafsirOptionsHTML += `<option value="${id}">${tafsir.name}</option>`;
            }
        }

        // 2. Buat Sidebar
        verseListSidebarEl.innerHTML = `
            <div class="sidebar-surah-info">
                <div class="surah-info">
                    <h3>${surahInfo.surah_name}</h3>
                    <p>${totalAyahs} Ayat</p>
                </div>
                <div class="surah-arabic">${arabicName}</div>
            </div>
            
            <div class="mode-toggle-sidebar" id="view-mode-toggle">
                <p>Mode Tampilan:</p>
                <button class="mode-btn" id="btn-mode-wbw">Per Kata</button>
                <button class="mode-btn" id="btn-mode-full-arab">Arab & Arti</button>
            </div>

            <div class="tafsir-toggle-sidebar">
                <p>Pilih Tafsir:</p>
                <select id="tafsir-select">
                    ${tafsirOptionsHTML}
                </select>
            </div>
            <div id="verse-list-items"></div>
        `;

        const tafsirSelectEl = document.getElementById('tafsir-select');
        if (tafsirSelectEl) {
            tafsirSelectEl.value = currentTafsirId;
            tafsirSelectEl.addEventListener('change', (e) => {
                currentTafsirId = e.target.value;
                localStorage.setItem('currentTafsir', currentTafsirId);
                // Reload halaman saat ganti tafsir agar bersih
                location.reload(); 
            });
        }

        setupModeToggleListeners();
        applyViewMode(localStorage.getItem('viewMode') || 'wbw');

        const verseListItemsContainer = verseListSidebarEl.querySelector('#verse-list-items');

        if (ayahEntries && ayahEntries.length > 0) {
            verseListSidebarEl.classList.remove('sidebar-empty');
            
            // 3. Sortir ayat
            ayahEntries.sort((a, b) => getSortableVerseNum(a.verseNumber) - getSortableVerseNum(b.verseNumber));

            // 4. Isi daftar ayat (MENGGUNAKAN TAG <a> UNTUK SEO & REFRESH)
            let verseListHTML = '';
            ayahEntries.forEach(item => {
                const verseKey = String(item.verseNumber);
                const hasHistory = Array.isArray(item.history) && item.history.length > 0;
                const asbabClass = hasHistory ? 'has-asbab' : '';
                
                // [PENTING] Menggunakan <a href> untuk Link SEO dan Refresh Browser
                // Saat diklik, browser akan reload ke URL baru (?surah=X&ayat=Y)
                verseListHTML += `<a href="?surah=${surahNumber}&ayat=${verseKey}" class="verse-list-item ${asbabClass}" data-versekey="${verseKey}">Ayat ${verseKey}</a>`;
            });
            verseListItemsContainer.innerHTML = verseListHTML;

            // 5. Highlight tombol aktif (berdasarkan URL saat ini)
            if (initialAyahKey) {
                const activeLink = verseListItemsContainer.querySelector(`a[data-versekey="${initialAyahKey}"]`);
                if (activeLink) {
                    activeLink.classList.add('active');
                    // Scroll ke elemen aktif
                    setTimeout(() => activeLink.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
                }
                displaySingleVerse(surahNumber, initialAyahKey);
            } else {
                verseContentAreaEl.innerHTML = `
                    <div class="verse-item-placeholder">
                        <p>Surah ini memiliki riwayat Asbabun Nuzul. Pilih ayat dari daftar di samping untuk melihat detailnya.</p>
                    </div>
                `;
                // Set metadata halaman surah (tanpa ayat spesifik)
                updatePageMetadata(
                    `Surah ${surahInfo.surah_name} - Asbabun Nuzul Online`, 
                    `Baca riwayat Asbabun Nuzul untuk Surah ${surahInfo.surah_name}. ${totalAyahs} Ayat.`
                );
            }
        } else {
            verseListSidebarEl.classList.add('sidebar-empty');
            verseListItemsContainer.innerHTML = '';
            verseContentAreaEl.innerHTML = `
                <div class="verse-item-placeholder">
                    <p>Surah ${surahInfo.surah_name} tidak memiliki riwayat Asbabun Nuzul dalam database ini.</p>
                </div>
            `;
            updatePageMetadata(
                `Surah ${surahInfo.surah_name} - Asbabun Nuzul Online`, 
                `Surah ${surahInfo.surah_name}. Belum ada data riwayat Asbabun Nuzul yang tersedia.`
            );
        }
        
        // Hapus pemanggilan updateURL karena kita sekarang pakai native browser navigation
    };


    function processTafsirText(tafsirEntry) {
        if (!tafsirEntry || !tafsirEntry.t) {
            return { main: "<i>Tafsir tidak ditemukan.</i>", notes: "" };
        }

        let mainText = tafsirEntry.t;
        const footnotes = tafsirEntry.f || {};
        let footnoteStrings = [];
        let footnoteCounter = 0;
        const supRegex = /<sup foot_note="(\d+)">.*?<\/sup>/g;

        mainText = mainText.replace(supRegex, (match, footNoteId) => {
            footnoteCounter++;
            const footnoteText = footnotes[footNoteId];
            if (footnoteText) {
                footnoteStrings.push(`<sup>[${footnoteCounter}]</sup> ${footnoteText}`);
            }
            return `<sup>[${footnoteCounter}]</sup>`;
        });

        return { main: mainText, notes: footnoteStrings.join('<br>') };
    }


    function applyViewMode(mode) {
        const btnWbw = document.getElementById('btn-mode-wbw');
        const btnFullArab = document.getElementById('btn-mode-full-arab');

        if (mode === 'full-arab') {
            verseContentAreaEl.classList.remove('mode-wbw');
            verseContentAreaEl.classList.add('mode-full-arab');
            if (btnFullArab) btnFullArab.classList.add('active');
            if (btnWbw) btnWbw.classList.remove('active');
        } else {
            verseContentAreaEl.classList.remove('mode-full-arab');
            verseContentAreaEl.classList.add('mode-wbw');
            if (btnWbw) btnWbw.classList.add('active');
            if (btnFullArab) btnFullArab.classList.remove('active');
        }
    }

    function setupModeToggleListeners() {
        const btnWbw = document.getElementById('btn-mode-wbw');
        const btnFullArab = document.getElementById('btn-mode-full-arab');

        if (btnWbw) {
            btnWbw.addEventListener('click', () => {
                applyViewMode('wbw');
                localStorage.setItem('viewMode', 'wbw');
            });
        }
        
        if (btnFullArab) {
            btnFullArab.addEventListener('click', () => {
                applyViewMode('full-arab');
                localStorage.setItem('viewMode', 'full-arab');
            });
        }
    }
    
    function setupModeButtons() {}

    // --- Modal Copy Functions ---
    function openCopyModal(surahNumber, verseKey, surahLatinName, asbabData) {
        modalTitle.textContent = `Copy: ${surahLatinName} Ayat ${verseKey}`;
        if (currentCopyListener) {
            modalConfirmBtn.removeEventListener('click', currentCopyListener);
        }
        currentCopyListener = () => {
            handleConfirmCopy(surahNumber, verseKey, surahLatinName, asbabData);
        };
        modalConfirmBtn.addEventListener('click', currentCopyListener);
        modalBackdrop.classList.remove('hidden');
        modalContent.classList.remove('hidden');
    }

    function closeCopyModal() {
        modalBackdrop.classList.add('hidden');
        modalContent.classList.add('hidden');
        if (currentCopyListener) {
            modalConfirmBtn.removeEventListener('click', currentCopyListener);
            currentCopyListener = null;
        }
    }

    async function handleConfirmCopy(surahNumber, verseKey, surahLatinName, asbabData) {
        const includeArabicFull = document.getElementById('copy-arabic-full').checked;
        const includeWbW = document.getElementById('copy-wbw').checked;
        const includeSelectedTafsir = document.getElementById('copy-selected-tafsir').checked;
        const includeAllTafsirs = document.getElementById('copy-all-tafsirs').checked;
        const includeAsbab = document.getElementById('copy-asbab').checked;

        let parts = [];
        parts.push(`Bismillāhir-raḥmānin-raḥīm`);
        parts.push(`Q.S. ${surahNumber} (${surahLatinName}): Ayat ${verseKey}`);
        parts.push('----');

        const individualVerses = asbabData.verses;

        if (Array.isArray(individualVerses) && individualVerses.length > 0) {
            individualVerses.forEach(verseData => {
                const { ayah, arabicText, wordByWord } = verseData;
                parts.push(`\n[ AYAT ${ayah} ]\n`);

                if (includeArabicFull) {
                    const cleanArabic = arabicText.replace(/<[^>]+>/g, '');
                    parts.push(`${cleanArabic.trim()} (${ayah})\n`);
                } else if (includeWbW) {
                    let wbwText = 'Teks Per Kata:\n';
                    if (Array.isArray(wordByWord) && wordByWord.length > 0) {
                        wordByWord.forEach(word => {
                            if (word.translation) {
                                wbwText += `${word.arab} : ${word.translation}\n`;
                            }
                        });
                    } else {
                        wbwText += '(Per kata tidak tersedia)\n';
                    }
                    parts.push(wbwText);
                }

                if (includeAllTafsirs) {
                    parts.push('\n--- SEMUA TAFSIR ---');
                    for (const [id, source] of Object.entries(TAFSIR_SOURCES)) {
                        const tafsirData = source.data;
                        const tafsirName = source.name;
                        const tafsirKey = `${surahNumber}:${ayah}`;
                        parts.push(`\n[${tafsirName}]`);
                        
                        if (tafsirData && tafsirData[tafsirKey]) {
                            const processed = processTafsirText(tafsirData[tafsirKey]);
                            let main = processed.main.replace(/<[^>]+>/g, ' ').replace(/ +/g, ' ').trim();
                            let notes = processed.notes.replace(/<[^>]+>/g, ' ').replace(/ +/g, ' ').trim();
                            parts.push(main);
                            if (notes) parts.push(`\nCatatan: ${notes}`);
                        } else {
                            parts.push('(Tafsir tidak ditemukan.)');
                        }
                    }
                } else if (includeSelectedTafsir) {
                    const activeTafsirSource = TAFSIR_SOURCES[currentTafsirId];
                    const tafsirData = activeTafsirSource.data;
                    const tafsirName = activeTafsirSource.name;
                    const tafsirKey = `${surahNumber}:${ayah}`;
                    parts.push(`\n--- TAFSIR TERPILIH (${tafsirName}) ---`);
                    
                    if (tafsirData && tafsirData[tafsirKey]) {
                        const processed = processTafsirText(tafsirData[tafsirKey]);
                        let main = processed.main.replace(/<[^>]+>/g, ' ').replace(/ +/g, ' ').trim();
                        let notes = processed.notes.replace(/<[^>]+>/g, ' ').replace(/ +/g, ' ').trim();
                        parts.push(main);
                        if (notes) parts.push(`\nCatatan: ${notes}`);
                    } else {
                        parts.push('(Tafsir tidak ditemukan.)');
                    }
                }
            }); 
        } else {
             parts.push("\n(Data ayat menggunakan format gabungan, salin manual dari halaman)");
        }

        if (includeAsbab) {
            parts.push(`\n----\nASBABUN NUZUL (untuk Ayat ${verseKey})\n----`);
            const historyArr = asbabData.history;
            if (historyArr && Array.isArray(historyArr) && historyArr.length > 0) {
                historyArr.forEach(riwayat => {
                    const cleanRiwayat = riwayat.replace(/\*\*(.*?)\*\*/g, '$1').replace(/<br>/g, '\n'); 
                    parts.push(cleanRiwayat + '\n');
                });
            } else {
                parts.push('(Tidak ada riwayat asbabun nuzul.)');
            }
        }

        const siteName = document.querySelector('.nav-brand') ? document.querySelector('.nav-brand').textContent.trim() : "Asbabun Nuzul";
        const siteUrl = window.location.origin + window.location.pathname;
        const attribution = `\n\n----\nDapatkan asbabun nuzul hanya di ${siteUrl}`;
        parts.push(attribution);

        try {
            await navigator.clipboard.writeText(parts.join('\n'));
            showClipboardNotification('Teks telah disalin!');
        } catch (err) {
            console.error('Gagal menyalin:', err);
            showClipboardNotification('Gagal menyalin teks.');
        }

        closeCopyModal();
    }


    // --- [FUNGSI UTAMA] Tampilkan Ayat (Dipanggil saat halaman dimuat) ---
    const displaySingleVerse = (surahNumber, verseKey) => {
        verseContentAreaEl.innerHTML = ''; 

        // Tidak perlu set active button manual karena halaman refresh dan logic 'active' 
        // sudah ditangani di showVersePage berdasarkan URL

        const asbabData = asbabDataMap.get(`${surahNumber}-${verseKey}`);
        
        if (!asbabData) {
            verseContentAreaEl.innerHTML = `<p>Error: Data untuk S.${surahNumber} A.${verseKey} tidak ditemukan.</p>`;
            return;
        }

        const surahLatinName = allSurahInfo[surahNumber].surah_name;
        const historyArr = asbabData.history;
        const individualVerses = asbabData.verses;

        // --- [SEO UPDATE] Update Title & Meta saat konten ayat ditampilkan ---
        updatePageMetadata(
            `Surah ${surahLatinName} Ayat ${verseKey} - Asbabun Nuzul Online`,
            `Baca tafsir dan sebab turunnya (Asbabun Nuzul) Surah ${surahLatinName} Ayat ${verseKey}. Lengkap dengan teks Arab, Latin, dan terjemahan.`
        );

        const verseItemContainer = document.createElement('div');
        verseItemContainer.className = 'verse-item';
        let contentHTML = '';

        contentHTML += `
            <div class="verse-header">
                <div class="verse-title">Surah ${surahLatinName}: Ayat ${verseKey}</div>
                <div class="header-buttons">
                    <button class="share-btn">Share Link</button>
                    <button class="copy-btn">Copy Teks</button>
                </div>
            </div>
        `;

        let individualAyahsHTML = '';
        const activeTafsirSource = (typeof TAFSIR_SOURCES !== 'undefined' && TAFSIR_SOURCES[currentTafsirId]) 
            ? TAFSIR_SOURCES[currentTafsirId] 
            : null;
        const tafsirData = activeTafsirSource ? activeTafsirSource.data : null;
        const tafsirName = activeTafsirSource ? activeTafsirSource.name : "Tafsir";
        
        if (Array.isArray(individualVerses) && individualVerses.length > 0) {
            individualVerses.forEach(verseData => {
                const { ayah, arabicText, wordByWord } = verseData; 

                const tafsirKey = `${surahNumber}:${ayah}`;
                let translationHTML = '';
                let footnotesHTML = '';

                if (tafsirData && tafsirData[tafsirKey]) {
                    const tafsirEntry = tafsirData[tafsirKey];
                    const processedTafsir = processTafsirText(tafsirEntry); 
                    
                    translationHTML = processedTafsir.main;
                    if (processedTafsir.notes) {
                        footnotesHTML = `<div class="verse-footnotes"><h4>Catatan Tafsir:</h4>${processedTafsir.notes}</div>`;
                    }
                } else {
                    translationHTML = `<i>Tafsir (${tafsirName}) untuk ayat ${ayah} tidak ditemukan.</i>`;
                    if (verseData.translationText) {
                         translationHTML += `<br><br><b>Terjemahan Bawaan:</b> "${verseData.translationText}"`;
                    }
                }

                let wbwHTML = '<p class="no-history">Terjemahan per kata tidak tersedia.</p>';
                if (Array.isArray(wordByWord) && wordByWord.length > 0) {
                    wbwHTML = wordByWord.map(word => {
                        const translation = word.translation ? `<div class="translation-word">${word.translation}</div>` : '';
                        const waqafClass = !word.translation ? ' waqaf-sign' : '';
                        
                        return `
                            <div class="word-group${waqafClass}">
                                <div class="arabic-word">${word.arab}</div>
                                ${translation}
                            </div>
                        `;
                    }).join('');
                }

                individualAyahsHTML += `
                    <div class="verse-block-individual">
                        <h4 class="individual-ayah-title">Ayat ${ayah}</h4>
                        
                        <div class="word-by-word-container">${wbwHTML}</div>
                        
                        <div class="arabic-full-container">
                            ${arabicText} <span class="verse-number-badge">(${ayah})</span>
                        </div>

                        <div class="verse-translation">
                            <b>Artinya (Tafsir ${tafsirName} Ayat ${ayah}):</b>
                            <div class="tafsir-text">${translationHTML}</div>
                        </div>
                        ${footnotesHTML}
                        </div>
                    <hr class="ayah-divider">
                `;
            });
            if (individualAyahsHTML.endsWith('<hr class="ayah-divider">')) {
                individualAyahsHTML = individualAyahsHTML.substring(0, individualAyahsHTML.lastIndexOf('<hr class="ayah-divider">'));
            }

        } else {
            const { arabicText, translationText, wordByWord } = asbabData;
            
            const firstAyahInKey = String(verseKey).split('-')[0].split(',')[0];
            const tafsirKey = `${surahNumber}:${firstAyahInKey}`;
            let translationHTML = '';
            let footnotesHTML = '';

            if (tafsirData && tafsirData[tafsirKey]) {
                const tafsirEntry = tafsirData[tafsirKey];
                const processedTafsir = processTafsirText(tafsirEntry);
                
                translationHTML = `<b>Artinya (Tafsir ${tafsirName} Ayat ${firstAyahInKey}):</b><div class="tafsir-text">${processedTafsir.main}</div>`;
                if (processedTafsir.notes) {
                    footnotesHTML = `<div class="verse-footnotes"><h4>Catatan Tafsir:</h4>${processedTafsir.notes}</div>`;
                }
                translationHTML += `<br><br><b>Terjemahan Bawaan (Gabungan Ayat ${verseKey}):</b> "${translationText}"`;
            } else {
                translationHTML = `<b>Artinya (Ayat ${verseKey}):</b> "${translationText}"`;
            }
            
            let wbwHTML = '<p class="no-history">Terjemahan per kata tidak tersedia.</p>';
            if (Array.isArray(wordByWord) && wordByWord.length > 0) {
                wbwHTML = wordByWord.map(word => {
                    const translation = word.translation ? `<div class="translation-word">${word.translation}</div>` : '';
                    const waqafClass = !word.translation ? ' waqaf-sign' : '';
                    return `
                        <div class="word-group${waqafClass}">
                            <div class="arabic-word">${word.arab}</div>
                            ${translation}
                        </div>
                    `;
                }).join('');
            }

            individualAyahsHTML = `
                <div class="verse-block-individual">
                    <p><i>(Data untuk rentang ayat ini digabung)</i></p>
                    <div class="word-by-word-container">${wbwHTML}</div>
                    <div class="arabic-full-container">
                        ${arabicText} <span class="verse-number-badge">(${verseKey})</span>
                    </div>
                    <div class="verse-translation">
                        ${translationHTML}
                    </div>
                    ${footnotesHTML}
                    </div>
            `;
        }

        let historyHTML = '<p class="no-history">Tidak ada riwayat asbabun nuzul untuk ayat ini.</p>';
        if (historyArr && Array.isArray(historyArr) && historyArr.length > 0) {
            historyHTML = historyArr.map(riwayat => {
                const formattedRiwayat = String(riwayat)
                    .replace(/\n/g, '<br>')
                    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
                return `<p class="riwayat-item">${formattedRiwayat}</p>`;
            }).join('');
        }

        contentHTML += individualAyahsHTML; 
        
        const adPlaceholderMeaningId = 'ad-placeholder-ayat-after-meaning-' + Date.now();
        contentHTML += `<div id="${adPlaceholderMeaningId}"></div>`;

        contentHTML += `
            <div class="asbabun-nuzul">
                <h4>Asbabun Nuzul (untuk Ayat ${verseKey})</h4>
                ${historyHTML}
            </div>
        `;
        
        const adPlaceholderAsbabId = 'ad-placeholder-ayat-after-asbab-' + Date.now();
        contentHTML += `<div id="${adPlaceholderAsbabId}"></div>`;

        
        if (typeof ENABLE_COMMENTS !== 'undefined' && ENABLE_COMMENTS === true) {
            contentHTML += `
                <div class="comments-section">
                    <hr>
                    <h3>Diskusi untuk Ayat ${verseKey}</h3>
                    <p>Silakan gunakan kolom diskusi di bawah ini. Harap menjaga adab dan etika dalam berdiskusi.</p>
                    <div id="giscus-comment-thread"></div>
                </div>
            `;
        }

        verseItemContainer.innerHTML = contentHTML;
        verseContentAreaEl.appendChild(verseItemContainer);
        
        if (typeof injectAd === 'function') {
            injectAd(`#${adPlaceholderMeaningId}`, getBannerAdConfig());
            injectAd(`#${adPlaceholderAsbabId}`, getNativeAdConfig());
        }

        if (typeof ENABLE_COMMENTS !== 'undefined' && ENABLE_COMMENTS === true) {
            const giscusContainer = verseItemContainer.querySelector('#giscus-comment-thread');
            
            if (giscusContainer) {
                const oldScript = giscusContainer.querySelector('script[src^="https://giscus.app"]');
                if (oldScript) oldScript.remove();

                const giscusScript = document.createElement('script');
                giscusScript.src = "https://giscus.app/client.js";
                giscusScript.setAttribute("data-repo", "cinvisualcorp/Asbabun-Nuzul-DISKUSI");
                giscusScript.setAttribute("data-repo-id", "R_kgDOQU9gcg");
                giscusScript.setAttribute("data-category", "General");
                giscusScript.setAttribute("data-category-id", "DIC_kwDOQU9gcs4CxwLB");
                giscusScript.setAttribute("data-mapping", "specific");
                
                const giscusTerm = `Diskusi: ${surahLatinName} Ayat ${verseKey}`;
                giscusScript.setAttribute("data-term", giscusTerm);
                
                giscusScript.setAttribute("data-strict", "0");
                giscusScript.setAttribute("data-reactions-enabled", "1");
                giscusScript.setAttribute("data-emit-metadata", "1");
                giscusScript.setAttribute("data-input-position", "top");
                
                const websiteTheme = localStorage.getItem('theme') || 'light';
                const giscusTheme = websiteTheme === 'dark' ? 'dark' : 'light';
                giscusScript.setAttribute("data-theme", giscusTheme);
                
                giscusScript.setAttribute("data-lang", "id");
                giscusScript.setAttribute("crossorigin", "anonymous");
                giscusScript.async = true;
                
                giscusContainer.appendChild(giscusScript);
            }
        }

        const shareButton = verseItemContainer.querySelector('.share-btn');
        if (shareButton) {
            shareButton.addEventListener('click', () => {
                const firstAyah = String(verseKey).split('-')[0].split(',')[0];
                handleShare(surahNumber, firstAyah, surahLatinName);
            });
        }

        const copyButton = verseItemContainer.querySelector('.copy-btn');
        if (copyButton) {
            copyButton.addEventListener('click', () => {
                openCopyModal(surahNumber, verseKey, surahLatinName, asbabData);
            });
        }
    };

    // --- Fungsi Cek URL Parameter (Deep Linking) ---
    const checkURLParams = () => {
        const params = new URLSearchParams(window.location.search);
        const surahNum = parseInt(params.get('surah'), 10);
        const ayahNum = parseInt(params.get('ayat'), 10);

        if (surahNum && ayahNum && allSurahInfo[surahNum]) {
            const ayahKey = findAsbabKeyForAyah(surahNum, ayahNum);
            if (ayahKey) {
                showVersePage(surahNum, ayahKey);
                return true;
            } else {
                showVersePage(surahNum); 
                return true;
            }
        } else if (surahNum && allSurahInfo[surahNum]) {
            showVersePage(surahNum);
            return true;
        }
        return false;
    };

    // --- Fungsi untuk Mengatur Event Listener Global ---
    function setupEventListeners() {
        // Event Pencarian
        if(searchInput) {
            searchInput.addEventListener('input', (e) => handleSearch(e.target.value));
        }

        // Tombol Kembali
        backButton.addEventListener('click', (e) => {
            // [SEO] Kembali ke Home dengan Navigasi Link standar (Refresh)
            // Ini lebih baik daripada history.pushState jika ingin konsistensi refresh
            // Tapi untuk UX tombol kembali, kita bisa gunakan window.location
            e.preventDefault();
            window.location.href = window.location.pathname; // Reload ke home bersih
        });

        // Tombol Tema (Updated Logic)
        themeToggleButton.addEventListener('click', () => {
            const htmlEl = document.documentElement;
            // Cek apakah 'dark' ada di HTML element (Tailwind standard)
            const isDark = htmlEl.classList.contains('dark');
            const newTheme = isDark ? 'light' : 'dark';
            
            localStorage.setItem('theme', newTheme);
            applyTheme(newTheme);

            const giscusIframe = document.querySelector('iframe.giscus-frame');
            if (giscusIframe) {
                const giscusTheme = newTheme === 'dark' ? 'dark' : 'light';
                giscusIframe.contentWindow.postMessage(
                    { giscus: { setConfig: { theme: giscusTheme } } },
                    'https://giscus.app'
                );
            }
        });
        
        // [FIX] Tambahkan Listener untuk Mobile Menu
        if (mobileMenuBtn && mobileMenu) {
            mobileMenuBtn.addEventListener('click', () => {
                mobileMenu.classList.toggle('hidden');
            });
        }

        // Listener Copy Modal
        if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeCopyModal);
        if (modalBackdrop) modalBackdrop.addEventListener('click', closeCopyModal);
    }

    const applyTheme = (theme) => {
        const htmlEl = document.documentElement;
        
        if (theme === 'dark') {
            // Tambahkan class 'dark' ke <html> untuk Tailwind
            htmlEl.classList.add('dark');
            htmlEl.setAttribute('data-theme', 'dark'); // Update data attribute untuk konsistensi
            
            // bodyEl.classList.add('dark-mode'); // Opsional: Hapus jika CSS sudah diupdate ke html.dark
            
            if (moonIcon) moonIcon.style.display = 'none'; 
            if (sunIcon) sunIcon.style.display = 'block'; 
        } else {
            // Hapus class 'dark' dari <html>
            htmlEl.classList.remove('dark');
            htmlEl.setAttribute('data-theme', 'light');

            // bodyEl.classList.remove('dark-mode'); // Opsional

            if (moonIcon) moonIcon.style.display = 'block'; 
            if (sunIcon) sunIcon.style.display = 'none'; 
        }
    };

    // --- Inisialisasi Aplikasi ---
    const savedTheme = localStorage.getItem('theme') || 'light'; 
    applyTheme(savedTheme);
    
    initializeApp();
});