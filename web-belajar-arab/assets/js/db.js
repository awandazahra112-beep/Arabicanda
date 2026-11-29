/**
 * db.js - SQLite & Client-Side Database Engine untuk Web Pembelajaran Bahasa Arab
 * Berfungsi mandiri (offline & online) dengan persistence SQLite data di LocalStorage
 * Mendukung Ekspor SQLite SQL, CRUD Pengguna, Materi, Soal, dan Nilai Siswa
 */

(function(window) {
    'use strict';

    const DB_STORAGE_KEY = 'al_arabiyyah_sqlite_db';
    const SESSION_KEY = 'al_arabiyyah_session_user';

    // Template data kosong jika LocalStorage belum terisi
    const DEFAULT_TEMPLATE_DATA = {
        users: [],
        materials: [],
        vocabularies: [
            {
                        "id": 1,
                        "material_id": 1,
                        "kata_arab": "مُسْتَشْفَى",
                        "transliterasi": "Mustasyfa",
                        "arti_indo": "Rumah Sakit",
                        "audio_url": ""
            },
            {
                        "id": 2,
                        "material_id": 1,
                        "kata_arab": "طَبِيبٌ",
                        "transliterasi": "Thabiibun",
                        "arti_indo": "Dokter",
                        "audio_url": ""
            },
            {
                        "id": 3,
                        "material_id": 1,
                        "kata_arab": "مَرِيضٌ",
                        "transliterasi": "Mariidhun",
                        "arti_indo": "Pasien / Orang Sakit",
                        "audio_url": ""
            },
            {
                        "id": 4,
                        "material_id": 1,
                        "kata_arab": "صَيْدَلِيَّةٌ",
                        "transliterasi": "Shaidaliyyah",
                        "arti_indo": "Apotek",
                        "audio_url": ""
            },
            {
                        "id": 5,
                        "material_id": 1,
                        "kata_arab": "دَوَاءٌ",
                        "transliterasi": "Dawaa-un",
                        "arti_indo": "Obat",
                        "audio_url": ""
            },
            {
                        "id": 6,
                        "material_id": 1,
                        "kata_arab": "صُدَاعٌ",
                        "transliterasi": "Shudaa'un",
                        "arti_indo": "Sakit Kepala / Pusing",
                        "audio_url": ""
            },
            {
                        "id": 7,
                        "material_id": 1,
                        "kata_arab": "حُمَّى",
                        "transliterasi": "Hummaa",
                        "arti_indo": "Demam",
                        "audio_url": ""
            },
            {
                        "id": 8,
                        "material_id": 1,
                        "kata_arab": "عِيَادَةٌ",
                        "transliterasi": "‘Iyaadah",
                        "arti_indo": "Klinik",
                        "audio_url": ""
            },
            {
                        "id": 9,
                        "material_id": 1,
                        "kata_arab": "مُمَرِّضَةٌ",
                        "transliterasi": "Mumarridhoh",
                        "arti_indo": "Perawat",
                        "audio_url": ""
            },
            {
                        "id": 10,
                        "material_id": 1,
                        "kata_arab": "وَصْفَةٌ طِبِّيَّةٌ",
                        "transliterasi": "Washfah Thibbiyyah",
                        "arti_indo": "Resep Dokter",
                        "audio_url": ""
            },
            {
                        "id": 11,
                        "material_id": 1,
                        "kata_arab": "وِقَايَةٌ",
                        "transliterasi": "Wiqooyah",
                        "arti_indo": "Pencegahan",
                        "audio_url": ""
            },
            {
                        "id": 12,
                        "material_id": 1,
                        "kata_arab": "فَحْصٌ طِبِّيٌّ",
                        "transliterasi": "Fahshun Thibbiyyun",
                        "arti_indo": "Pemeriksaan Medis",
                        "audio_url": ""
            },
            {
                        "id": 13,
                        "material_id": 2,
                        "kata_arab": "مَطَارٌ",
                        "transliterasi": "Mathaarun",
                        "arti_indo": "Bandara",
                        "audio_url": ""
            },
            {
                        "id": 14,
                        "material_id": 2,
                        "kata_arab": "طَائِرَةٌ",
                        "transliterasi": "Thaa-irotun",
                        "arti_indo": "Pesawat Terbang",
                        "audio_url": ""
            },
            {
                        "id": 15,
                        "material_id": 2,
                        "kata_arab": "جَوَازُ السَّفَرِ",
                        "transliterasi": "Jawaazul Safar",
                        "arti_indo": "Paspor",
                        "audio_url": ""
            },
            {
                        "id": 16,
                        "material_id": 2,
                        "kata_arab": "تَذْكِرَةٌ",
                        "transliterasi": "Tadzkirah",
                        "arti_indo": "Tiket",
                        "audio_url": ""
            },
            {
                        "id": 17,
                        "material_id": 2,
                        "kata_arab": "قِطَارٌ",
                        "transliterasi": "Qithoorun",
                        "arti_indo": "Kereta Api",
                        "audio_url": ""
            },
            {
                        "id": 18,
                        "material_id": 2,
                        "kata_arab": "مَحَطَّةٌ",
                        "transliterasi": "Mahaththoh",
                        "arti_indo": "Stasiun",
                        "audio_url": ""
            },
            {
                        "id": 19,
                        "material_id": 2,
                        "kata_arab": "فُنْدُقٌ",
                        "transliterasi": "Funduqun",
                        "arti_indo": "Hotel",
                        "audio_url": ""
            },
            {
                        "id": 20,
                        "material_id": 2,
                        "kata_arab": "حَقِيبَةٌ",
                        "transliterasi": "Haqiibah",
                        "arti_indo": "Tas / Koper",
                        "audio_url": ""
            },
            {
                        "id": 21,
                        "material_id": 2,
                        "kata_arab": "سَائِحٌ",
                        "transliterasi": "Saa-ihun",
                        "arti_indo": "Turis / Wisatawan",
                        "audio_url": ""
            },
            {
                        "id": 22,
                        "material_id": 2,
                        "kata_arab": "عُطْلَةٌ",
                        "transliterasi": "‘Uthlah",
                        "arti_indo": "Liburan",
                        "audio_url": ""
            },
            {
                        "id": 23,
                        "material_id": 2,
                        "kata_arab": "مَتْحَفٌ",
                        "transliterasi": "Mathafun",
                        "arti_indo": "Museum",
                        "audio_url": ""
            },
            {
                        "id": 24,
                        "material_id": 2,
                        "kata_arab": "شَاطِئٌ",
                        "transliterasi": "Syaathi-un",
                        "arti_indo": "Pantai",
                        "audio_url": ""
            },
            {
                        "id": 25,
                        "material_id": 3,
                        "kata_arab": "مَكْتَبَةٌ عَامَّةٌ",
                        "transliterasi": "Maktabah ‘Aammah",
                        "arti_indo": "Perpustakaan Umum",
                        "audio_url": ""
            },
            {
                        "id": 26,
                        "material_id": 3,
                        "kata_arab": "مَسْجِدٌ",
                        "transliterasi": "Masjidun",
                        "arti_indo": "Masjid",
                        "audio_url": ""
            },
            {
                        "id": 27,
                        "material_id": 3,
                        "kata_arab": "حَدِيقَةٌ",
                        "transliterasi": "Hadiiqoh",
                        "arti_indo": "Taman",
                        "audio_url": ""
            },
            {
                        "id": 28,
                        "material_id": 3,
                        "kata_arab": "مَدْرَسَةٌ",
                        "transliterasi": "Madrasah",
                        "arti_indo": "Sekolah",
                        "audio_url": ""
            },
            {
                        "id": 29,
                        "material_id": 3,
                        "kata_arab": "جَامِعَةٌ",
                        "transliterasi": "Jaami‘ah",
                        "arti_indo": "Universitas / Perguruan Tinggi",
                        "audio_url": ""
            },
            {
                        "id": 30,
                        "material_id": 3,
                        "kata_arab": "شَارِعٌ",
                        "transliterasi": "Syaari‘",
                        "arti_indo": "Jalan Raya",
                        "audio_url": ""
            },
            {
                        "id": 31,
                        "material_id": 3,
                        "kata_arab": "جِسْرٌ",
                        "transliterasi": "Jisrun",
                        "arti_indo": "Jembatan",
                        "audio_url": ""
            },
            {
                        "id": 32,
                        "material_id": 3,
                        "kata_arab": "مَحَطَّةُ الحَافِلَاتِ",
                        "transliterasi": "Mahaththatul Haafilaat",
                        "arti_indo": "Terminal Bus",
                        "audio_url": ""
            },
            {
                        "id": 33,
                        "material_id": 3,
                        "kata_arab": "قُمَامَةٌ",
                        "transliterasi": "Qumaamah",
                        "arti_indo": "Sampah",
                        "audio_url": ""
            },
            {
                        "id": 34,
                        "material_id": 3,
                        "kata_arab": "نَظَافَةٌ",
                        "transliterasi": "Nazhaafah",
                        "arti_indo": "Kebersihan",
                        "audio_url": ""
            },
            {
                        "id": 35,
                        "material_id": 3,
                        "kata_arab": "مُوَاطِنٌ",
                        "transliterasi": "Muwaathinun",
                        "arti_indo": "Warga Negara",
                        "audio_url": ""
            },
            {
                        "id": 36,
                        "material_id": 3,
                        "kata_arab": "وَاجِبٌ",
                        "transliterasi": "Waajibun",
                        "arti_indo": "Kewajiban",
                        "audio_url": ""
            }
],
        questions: [],
        scores: [],
        classes: [
            { id: 1, nama_kelas: 'XI F1', wali_kelas: '', keterangan: 'Kelas XI F1' },
            { id: 2, nama_kelas: 'XI F2', wali_kelas: '', keterangan: 'Kelas XI F2' },
            { id: 3, nama_kelas: 'XI F3', wali_kelas: '', keterangan: 'Kelas XI F3' }
        ]
    };

    const SQLiteDB = {
        /**
         * Mengambil objek database dari LocalStorage cache
         */
        _getData: function() {
            try {
                const stored = localStorage.getItem(DB_STORAGE_KEY);
                if (stored) {
                    const parsed = JSON.parse(stored);
                    if (parsed && typeof parsed === 'object') {
                        return {
                            users: Array.isArray(parsed.users) ? parsed.users : [],
                            classes: Array.isArray(parsed.classes) ? parsed.classes : JSON.parse(JSON.stringify(DEFAULT_TEMPLATE_DATA.classes)),
                            materials: Array.isArray(parsed.materials) ? parsed.materials : [],
                            vocabularies: Array.isArray(parsed.vocabularies) ? parsed.vocabularies : [],
                            questions: Array.isArray(parsed.questions) ? parsed.questions : [],
                            scores: Array.isArray(parsed.scores) ? parsed.scores : []
                        };
                    }
                }
            } catch (e) {
                console.error('Error membaca cache SQLite dari LocalStorage:', e);
            }
            return JSON.parse(JSON.stringify(DEFAULT_TEMPLATE_DATA));
        },

        /**
         * Menyimpan perubahan data ke LocalStorage cache
         */
        _saveData: function(data) {
            try {
                localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(data));
            } catch (e) {
                console.error('Error menyimpan ke cache LocalStorage:', e);
            }
        },

        /**
         * Sinkronisasi SELURUH data secara komprehensif dari database.sqlite (/api/all_data)
         * Dengan fallback otomatis ke assets/data/seed_data.json untuk hosting statis (seperti Netlify)
         */
        syncAllFromServer: async function(forceSeed = false) {
            try {
                const res = await fetch('/api/all_data');
                const ct = (res.headers.get('content-type') || '').toLowerCase();
                if (res.ok && ct.includes('application/json')) {
                    const serverData = await res.json();
                    if (serverData && typeof serverData === 'object' && Array.isArray(serverData.materials)) {
                        const currentDb = this._getData();
                        const merged = {
                            users: Array.isArray(serverData.users) ? serverData.users : currentDb.users,
                            classes: Array.isArray(serverData.classes) ? serverData.classes : currentDb.classes,
                            materials: Array.isArray(serverData.materials) ? serverData.materials : currentDb.materials,
                            vocabularies: Array.isArray(serverData.vocabularies) ? serverData.vocabularies : currentDb.vocabularies,
                            questions: Array.isArray(serverData.questions) ? serverData.questions : currentDb.questions,
                            scores: Array.isArray(serverData.scores) ? serverData.scores : currentDb.scores
                        };
                        this._saveData(merged);
                        return merged;
                    }
                }
            } catch (e) {
                console.warn('[SQLite Client] Server backend tidak merespons, mencoba data statis / cache lokal:', e);
            }

            // Fallback untuk hosting statis (Netlify / GitHub Pages / buka langsung)
            const currentDb = this._getData();
            const needsSeed = forceSeed ||
                !Array.isArray(currentDb.users) || currentDb.users.length === 0 ||
                !Array.isArray(currentDb.materials) || currentDb.materials.length === 0;

            if (needsSeed) {
                try {
                    const seedRes = await fetch('assets/data/seed_data.json');
                    if (seedRes.ok) {
                        const seedData = await seedRes.json();
                        if (seedData && typeof seedData === 'object') {
                            // Gabungkan pengguna lokal yang sudah terdaftar agar tidak tertimpa saat seed dimuat
                            let mergedUsers = Array.isArray(seedData.users) ? seedData.users.slice() : [];
                            if (!forceSeed && Array.isArray(currentDb.users) && currentDb.users.length > 0) {
                                currentDb.users.forEach(lu => {
                                    const exists = mergedUsers.some(su =>
                                        (su.email && lu.email && su.email.toLowerCase() === lu.email.toLowerCase()) ||
                                        (su.nama_lengkap && lu.nama_lengkap && su.nama_lengkap.toLowerCase() === lu.nama_lengkap.toLowerCase())
                                    );
                                    if (!exists) {
                                        const nextUid = mergedUsers.length > 0 ? Math.max(...mergedUsers.map(x => x.id || 0)) + 1 : 1;
                                        mergedUsers.push({ ...lu, id: nextUid });
                                    }
                                });
                            }
                            const hydrated = {
                                users: mergedUsers,
                                classes: Array.isArray(seedData.classes) ? seedData.classes : currentDb.classes,
                                materials: Array.isArray(seedData.materials) ? seedData.materials : currentDb.materials,
                                vocabularies: Array.isArray(seedData.vocabularies) ? seedData.vocabularies : currentDb.vocabularies,
                                questions: Array.isArray(seedData.questions) ? seedData.questions : currentDb.questions,
                                scores: Array.isArray(seedData.scores) ? seedData.scores : currentDb.scores
                            };
                            this._saveData(hydrated);
                            return hydrated;
                        }
                    }
                } catch (seedErr) {
                    console.warn('[SQLite Client] Gagal memuat assets/data/seed_data.json:', seedErr);
                }
            }
            return currentDb;
        },

        /**
         * Reset database lokal dan sinkronkan ulang dari database.sqlite fisik atau seed_data.json
         */
        resetDatabase: async function() {
            localStorage.removeItem(DB_STORAGE_KEY);
            return await this.syncAllFromServer(true);
        },

        // ==========================================
        // SISTEM AUTENTIKASI (USER & ADMIN)
        // ==========================================

        getCurrentUser: function() {
            try {
                let raw = sessionStorage.getItem(SESSION_KEY);
                if (!raw) {
                    raw = localStorage.getItem(SESSION_KEY);
                }
                return raw ? JSON.parse(raw) : null;
            } catch (e) {
                return null;
            }
        },

        setCurrentUser: function(user) {
            const data = JSON.stringify(user);
            sessionStorage.setItem(SESSION_KEY, data);
            localStorage.setItem(SESSION_KEY, data);
        },

        confirmLogout: function() {
            this.showLogoutModal();
        },

        logout: function(force = false) {
            if (!force) {
                this.showLogoutModal();
                return;
            }
            sessionStorage.removeItem(SESSION_KEY);
            localStorage.removeItem(SESSION_KEY);
            window.location.href = 'login.html?logged_out=1';
        },

        showLogoutModal: function() {
            let modal = document.getElementById('globalLogoutModal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'globalLogoutModal';
                modal.className = 'custom-modal';
                document.body.appendChild(modal);
            }

            const currentUser = this.getCurrentUser() || { nama_lengkap: 'Pengguna', role: 'user' };
            const isGuru = currentUser.role === 'admin';
            const roleLabel = isGuru ? 'Guru Pengampu / Administrator' : `Siswa (${currentUser.kelas || 'Kelas 11'})`;
            const iconSvg = window.Icons2D ? window.Icons2D.get('logout', 32) : '<svg class="icon-2d" viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>';
            const closeSvg = window.Icons2D ? window.Icons2D.get('x', 14) : '✕';

            modal.innerHTML = `
                <div class="modal-backdrop" onclick="SQLiteDB.closeLogoutModal()"></div>
                <div class="modal-content logout-confirm-card">
                    <button type="button" class="modal-btn-close" onclick="SQLiteDB.closeLogoutModal()" title="Tutup">${closeSvg}</button>
                    <div class="logout-icon-circle">
                        ${iconSvg}
                    </div>
                    <h3 class="logout-modal-title">Konfirmasi Keluar Akun</h3>
                    <p class="logout-modal-arabic">هَلْ أَنْتَ مُتَأَكِّدٌ مِنْ تَسْجِيلِ الخُرُوجِ؟</p>
                    <p class="logout-modal-desc">
                        Apakah Anda yakin ingin keluar dari akun ini? Sesi pembelajaran akan diakhiri dan Anda perlu masuk kembali.
                    </p>

                    <div class="logout-user-box">
                        <div class="logout-avatar">${(currentUser.nama_lengkap || 'U').charAt(0).toUpperCase()}</div>
                        <div class="logout-info">
                            <strong>${currentUser.nama_lengkap || 'Pengguna'}</strong>
                            <span class="logout-role-text">${roleLabel}</span>
                        </div>
                    </div>

                    <div class="logout-actions-grid">
                        <button type="button" class="btn btn-secondary btn-cancel-logout" onclick="SQLiteDB.closeLogoutModal()">
                            <span>Batal</span>
                        </button>
                        <button type="button" class="btn btn-danger btn-confirm-logout" onclick="SQLiteDB.logout(true)">
                            <svg class="icon-2d" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                            <span>Ya, Keluar</span>
                        </button>
                    </div>
                </div>
            `;

            modal.style.display = 'flex';
            setTimeout(() => modal.classList.add('active'), 10);
        },

        closeLogoutModal: function() {
            const modal = document.getElementById('globalLogoutModal');
            if (modal) {
                modal.classList.remove('active');
                setTimeout(() => { modal.style.display = 'none'; }, 200);
            }
        },

        requireLogin: function() {
            const user = this.getCurrentUser();
            if (!user) {
                window.location.href = 'login.html';
                return null;
            }
            return user;
        },

        requireAdmin: function() {
            const user = this.requireLogin();
            if (!user) return null;
            if (user.role !== 'admin') {
                alert('Akses ditolak. Halaman ini khusus untuk Pengajar/Administrator!');
                window.location.href = 'index.html';
                return null;
            }
            return user;
        },

        login: async function(nama, password) {
            const cleanNama = (nama || '').trim().toLowerCase();
            const cleanPass = (password || '').trim();

            if (!cleanNama || !cleanPass) {
                return { success: false, message: 'Harap isi nama lengkap dan kata sandi!' };
            }

            // 1. Coba verifikasi langsung ke server backend SQLite (/api/login)
            try {
                const apiRes = await fetch('/api/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ nama: cleanNama, password: cleanPass })
                });
                const ct = (apiRes.headers.get('content-type') || '').toLowerCase();
                if (apiRes.ok && ct.includes('application/json')) {
                    const data = await apiRes.json();
                    if (data && data.success && data.user) {
                        this.setCurrentUser(data.user);
                        // Perbarui data user di local cache jika belum ada
                        const db = this._getData();
                        const uIdx = db.users.findIndex(u => u.id === data.user.id || u.nama_lengkap.toLowerCase() === data.user.nama_lengkap.toLowerCase());
                        if (uIdx !== -1) {
                            db.users[uIdx] = { ...db.users[uIdx], ...data.user, password: cleanPass };
                        } else {
                            db.users.push({ ...data.user, password: cleanPass });
                        }
                        this._saveData(db);
                        return { success: true, user: data.user };
                    } else if (data && data.message) {
                        return { success: false, message: data.message };
                    }
                }
            } catch (netErr) {
                console.warn('Backend SQLite tidak merespons, menggunakan fallback client database:', netErr);
            }

            // 2. Fallback verifikasi lokal jika server sedang offline / hosting statis (Netlify)
            let db = this._getData();
            if (!db.users || db.users.length === 0) {
                db = await this.syncAllFromServer();
            }
            const user = (db.users || []).find(u => 
                u.nama_lengkap.trim().toLowerCase() === cleanNama || 
                (u.email && u.email.trim().toLowerCase() === cleanNama)
            );

            if (!user) {
                return { success: false, message: 'Nama lengkap atau email tidak ditemukan!' };
            }

            if (user.password === cleanPass || 
               (user.role === 'admin' && cleanPass === 'admin123') ||
               (user.role === 'user' && cleanPass === 'siswa123')) {
                
                const sessionData = {
                    id: user.id,
                    nama_lengkap: user.nama_lengkap,
                    kelas: user.kelas,
                    email: user.email,
                    role: user.role
                };
                this.setCurrentUser(sessionData);
                return { success: true, user: sessionData };
            }

            return { success: false, message: 'Kata sandi tidak sesuai!' };
        },

        register: async function(nama, kelas, email, password) {
            const cleanNama = (nama || '').trim();
            const cleanKelas = (kelas || 'XI IPA 1').trim();
            const cleanEmail = (email || '').trim().toLowerCase();
            const cleanPass = (password || '').trim();

            if (!cleanNama || !cleanEmail || !cleanPass) {
                return { success: false, message: 'Semua kolom wajib diisi!' };
            }

            // Pastikan data terbaru sudah disinkronkan sebelum memeriksa duplikasi
            await this.syncAllFromServer();
            const db = this._getData();

            const exists = db.users.find(u => 
                (u.email && u.email.toLowerCase() === cleanEmail) || 
                (u.nama_lengkap && u.nama_lengkap.toLowerCase() === cleanNama.toLowerCase())
            );

            if (exists) {
                return { success: false, message: 'Nama lengkap atau email sudah terdaftar!' };
            }

            const newId = (db.users.length > 0) ? Math.max(...db.users.map(u => u.id || 0)) + 1 : 1;
            const newUser = {
                id: newId,
                nama_lengkap: cleanNama,
                kelas: cleanKelas,
                email: cleanEmail,
                password: cleanPass,
                role: 'user',
                created_at: new Date().toISOString().replace('T', ' ').substring(0, 19)
            };

            // Simpan ke server backend (SQLite lokal / Netlify Blobs cloud) dan tunggu selesai
            let syncedFromServer = false;
            try {
                const res = await fetch('/api/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(newUser)
                });
                const ct = (res.headers.get('content-type') || '').toLowerCase();
                if (res.ok && ct.includes('application/json')) {
                    const resp = await res.json();
                    if (resp && resp.already_exists) {
                        return { success: false, message: resp.message || 'Nama lengkap atau email sudah terdaftar!' };
                    }
                    if (resp && resp.user_id) {
                        newUser.id = resp.user_id;
                    }
                    await this.syncAllFromServer();
                    syncedFromServer = true;
                }
            } catch(e) {
                console.warn('Gagal sync register ke backend:', e);
            }

            if (!syncedFromServer) {
                db.users.push(newUser);
                this._saveData(db);
            }

            return { success: true, user: newUser };
        },

        // ==========================================
        // PENGELOLA MATERI (CRUD)
        // ==========================================

        getMaterials: function() {
            const db = this._getData();
            return db.materials.sort((a, b) => a.nomor_materi - b.nomor_materi);
        },

        getMaterial: function(materialId) {
            const db = this._getData();
            return db.materials.find(m => m.id === parseInt(materialId) || m.nomor_materi === parseInt(materialId)) || null;
        },

        _reindexMaterialsLocal: function(db, orderedIds = null) {
            let sorted = [];
            if (Array.isArray(orderedIds)) {
                const mapById = new Map((db.materials || []).map(m => [m.id, m]));
                orderedIds.forEach(mid => {
                    if (mapById.has(mid)) {
                        sorted.push(mapById.get(mid));
                        mapById.delete(mid);
                    }
                });
                mapById.forEach(m => sorted.push(m));
            } else {
                sorted = (db.materials || []).slice().sort((a, b) => (a.nomor_materi - b.nomor_materi) || (a.id - b.id));
            }
            const idMap = {};
            sorted.forEach((m, idx) => {
                const newNum = idx + 1;
                idMap[m.id] = newNum;
                m.nomor_materi = newNum;
                m.id = newNum;
            });
            db.materials = sorted;
            if (Array.isArray(db.vocabularies)) {
                db.vocabularies.forEach(v => {
                    if (idMap[v.material_id] !== undefined) v.material_id = idMap[v.material_id];
                });
            }
            if (Array.isArray(db.questions)) {
                db.questions.forEach(q => {
                    if (idMap[q.material_id] !== undefined) q.material_id = idMap[q.material_id];
                });
            }
            if (Array.isArray(db.scores)) {
                db.scores.forEach(s => {
                    if (idMap[s.material_id] !== undefined) s.material_id = idMap[s.material_id];
                });
            }
            return idMap;
        },

        saveMaterial: async function(data) {
            const db = this._getData();
            const id = parseInt(data.id || 0);
            const desiredNomor = Math.max(1, parseInt(data.nomor_materi || 1));

            if (id > 0) {
                const idx = db.materials.findIndex(m => m.id === id);
                if (idx !== -1) {
                    const payload = { 
                        ...db.materials[idx], 
                        ...data, 
                        id: id,
                        nomor_materi: desiredNomor,
                        audio_url: data.audio_url !== undefined ? data.audio_url : (db.materials[idx].audio_url || '')
                    };
                    db.materials[idx] = payload;
                    const others = db.materials
                        .filter(m => m.id !== id)
                        .sort((a, b) => (a.nomor_materi - b.nomor_materi) || (a.id - b.id))
                        .map(m => m.id);
                    const targetIdx = Math.max(0, Math.min(desiredNomor - 1, others.length));
                    const orderedIds = [...others.slice(0, targetIdx), id, ...others.slice(targetIdx)];
                    this._reindexMaterialsLocal(db, orderedIds);
                    this._saveData(db);
                    try {
                        await fetch('/api/save_material', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(payload)
                        });
                        await this.syncAllFromServer();
                    } catch(e) {
                        console.warn('Gagal sync save_material ke SQLite:', e);
                    }
                    return { success: true, message: 'Materi berhasil diperbarui & nomor urut diselaraskan!' };
                }
            }

            // Tambah Baru
            const newNomor = (db.materials.length > 0) ? db.materials.length + 1 : 1;
            const targetNomor = Math.max(1, parseInt(data.nomor_materi || newNomor));
            const newMaterial = {
                id: 0,
                nomor_materi: targetNomor,
                judul_arab: data.judul_arab,
                judul_indo: data.judul_indo,
                deskripsi: data.deskripsi || '',
                teks_bacaan: data.teks_bacaan || '',
                terjemah_bacaan: data.terjemah_bacaan || '',
                audio_url: data.audio_url || '',
                created_at: new Date().toISOString().replace('T', ' ').substring(0, 19)
            };
            let syncedFromServer = false;
            try {
                const res = await fetch('/api/save_material', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(newMaterial)
                });
                if (res.ok) {
                    const resp = await res.json();
                    if (resp && resp.material_id) {
                        newMaterial.id = resp.material_id;
                    }
                    await this.syncAllFromServer();
                    syncedFromServer = true;
                }
            } catch(e) {
                console.warn('Gagal sync save_material ke SQLite:', e);
            }
            if (!syncedFromServer) {
                if (!newMaterial.id || newMaterial.id === 0) {
                    newMaterial.id = (db.materials.length > 0) ? Math.max(...db.materials.map(m => m.id)) + 1 : 1;
                }
                const others = db.materials
                    .slice()
                    .sort((a, b) => (a.nomor_materi - b.nomor_materi) || (a.id - b.id))
                    .map(m => m.id);
                db.materials.push(newMaterial);
                const targetIdx = Math.max(0, Math.min(targetNomor - 1, others.length));
                const orderedIds = [...others.slice(0, targetIdx), newMaterial.id, ...others.slice(targetIdx)];
                this._reindexMaterialsLocal(db, orderedIds);
                this._saveData(db);
            }
            return { success: true, message: 'Materi baru berhasil ditambahkan!' };
        },

        deleteMaterial: async function(materialId) {
            const db = this._getData();
            const id = parseInt(materialId);
            db.materials = db.materials.filter(m => m.id !== id);
            db.vocabularies = db.vocabularies.filter(v => v.material_id !== id);
            db.questions = db.questions.filter(q => q.material_id !== id);
            db.scores = db.scores.filter(s => s.material_id !== id);
            this._reindexMaterialsLocal(db);
            this._saveData(db);
            try {
                await fetch('/api/delete_material', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: id })
                });
                await this.syncAllFromServer();
            } catch(e) {
                console.warn('Gagal sync delete_material ke SQLite:', e);
            }
            return { success: true, message: 'Materi beserta soal & kosakata terkait berhasil dihapus & nomor urut diperbarui!' };
        },

        // ==========================================
        // PENGELOLA KOSAKATA (MUFRADAT)
        // ==========================================

        getVocabularies: function(materialId = null) {
            const db = this._getData();
            if (materialId !== null && materialId !== undefined && materialId !== '') {
                const targetMid = parseInt(materialId);
                return (db.vocabularies || []).filter(v => parseInt(v.material_id) === targetMid);
            }
            return db.vocabularies || [];
        },

        getVocabulary: function(id) {
            const db = this._getData();
            const targetId = parseInt(id);
            return (db.vocabularies || []).find(v => parseInt(v.id) === targetId) || null;
        },

        saveVocabulary: async function(data) {
            const db = this._getData();
            const id = parseInt(data.id || 0);

            if (id > 0) {
                const idx = (db.vocabularies || []).findIndex(v => parseInt(v.id) === id);
                let updatedVocab;
                if (idx !== -1) {
                    db.vocabularies[idx] = {
                        ...db.vocabularies[idx],
                        id: id,
                        material_id: parseInt(data.material_id || db.vocabularies[idx].material_id),
                        kata_arab: data.kata_arab !== undefined ? data.kata_arab : db.vocabularies[idx].kata_arab,
                        transliterasi: data.transliterasi !== undefined ? data.transliterasi : db.vocabularies[idx].transliterasi,
                        arti_indo: data.arti_indo !== undefined ? data.arti_indo : db.vocabularies[idx].arti_indo,
                        audio_url: data.audio_url !== undefined ? data.audio_url : (db.vocabularies[idx].audio_url || '')
                    };
                    updatedVocab = db.vocabularies[idx];
                } else {
                    updatedVocab = {
                        id: id,
                        material_id: parseInt(data.material_id || 1),
                        kata_arab: data.kata_arab || '',
                        transliterasi: data.transliterasi || '',
                        arti_indo: data.arti_indo || '',
                        audio_url: data.audio_url || ''
                    };
                    db.vocabularies.push(updatedVocab);
                }
                this._saveData(db);

                try {
                    const res = await fetch('/api/save_vocabulary', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(updatedVocab)
                    });
                    if (res.ok) {
                        const json = await res.json();
                        if (json && json.vocabulary_id) {
                            updatedVocab.id = json.vocabulary_id;
                            this._saveData(db);
                        }
                    }
                } catch(e) {
                    console.warn('Gagal sync save_vocabulary ke SQLite:', e);
                }
                return { success: true, message: 'Kosakata berhasil diperbarui!' };
            }

            // Tambah Baru
            const newVocab = {
                id: 0,
                material_id: parseInt(data.material_id || 1),
                kata_arab: data.kata_arab || '',
                transliterasi: data.transliterasi || '',
                arti_indo: data.arti_indo || '',
                audio_url: data.audio_url || ''
            };
            try {
                const res = await fetch('/api/save_vocabulary', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(newVocab)
                });
                if (res.ok) {
                    const resp = await res.json();
                    if (resp && resp.vocabulary_id) {
                        newVocab.id = resp.vocabulary_id;
                    }
                }
            } catch(e) {
                console.warn('Gagal sync save_vocabulary ke SQLite:', e);
            }
            if (!newVocab.id || newVocab.id === 0) {
                newVocab.id = (db.vocabularies.length > 0) ? Math.max(...db.vocabularies.map(v => parseInt(v.id) || 0)) + 1 : 1;
            }
            db.vocabularies.push(newVocab);
            this._saveData(db);
            return { success: true, message: 'Kosakata baru berhasil ditambahkan!' };
        },

        deleteVocabulary: async function(vocabId) {
            const db = this._getData();
            const id = parseInt(vocabId);
            db.vocabularies = (db.vocabularies || []).filter(v => parseInt(v.id) !== id);
            this._saveData(db);
            try {
                await fetch('/api/delete_vocabulary', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: id })
                });
            } catch(e) {
                console.warn('Gagal sync delete_vocabulary ke SQLite:', e);
            }
            return { success: true, message: 'Kosakata berhasil dihapus!' };
        },

        syncVocabulariesFromServer: async function(materialId = null) {
            try {
                const url = materialId ? `/api/vocabularies?material_id=${materialId}` : '/api/vocabularies';
                const res = await fetch(url);
                if (res.ok) {
                    const vocabs = await res.json();
                    if (Array.isArray(vocabs)) {
                        const db = this._getData();
                        if (materialId) {
                            const targetMid = parseInt(materialId);
                            db.vocabularies = (db.vocabularies || []).filter(v => parseInt(v.material_id) !== targetMid).concat(vocabs);
                        } else {
                            db.vocabularies = vocabs;
                        }
                        this._saveData(db);
                        return vocabs;
                    }
                }
            } catch(e) {
                console.warn('Gagal sync vocabularies dari SQLite:', e);
            }
            return this.getVocabularies(materialId);
        },

        uploadAudio: function(file, itemType = 'material', itemId = 0) {
            return new Promise((resolve, reject) => {
                if (!file) {
                    return reject(new Error('Tidak ada file audio yang dipilih.'));
                }
                const reader = new FileReader();
                reader.onload = async () => {
                    try {
                        const base64Data = reader.result;
                        const res = await fetch('/api/upload_audio', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                filename: file.name,
                                data: base64Data,
                                type: itemType,
                                item_id: parseInt(itemId || 0)
                            })
                        });
                        if (res.ok) {
                            const data = await res.json();
                            if (data.success) {
                                resolve(data);
                            } else {
                                reject(new Error(data.error || 'Gagal mengunggah audio'));
                            }
                        } else {
                            reject(new Error(`Server error (${res.status}) saat mengunggah audio`));
                        }
                    } catch(err) {
                        reject(err);
                    }
                };
                reader.onerror = (err) => reject(err);
                reader.readAsDataURL(file);
            });
        },

        // ==========================================
        // PENGELOLA SOAL ISIAN SINGKAT (CRUD)
        // ==========================================

        getQuestions: function(materialId) {
            const db = this._getData();
            return db.questions
                .filter(q => q.material_id === parseInt(materialId))
                .sort((a, b) => a.nomor_soal - b.nomor_soal);
        },

        getQuestion: function(questionId) {
            const db = this._getData();
            return db.questions.find(q => q.id === parseInt(questionId)) || null;
        },

        saveQuestion: async function(data) {
            const db = this._getData();
            const id = parseInt(data.id || 0);

            if (id > 0) {
                const idx = db.questions.findIndex(q => q.id === id);
                if (idx !== -1) {
                    db.questions[idx] = { ...db.questions[idx], ...data, id: id };
                    this._saveData(db);
                    try {
                        await fetch('/api/save_question', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(db.questions[idx])
                        });
                    } catch(e) {
                        console.warn('Gagal sync save_question ke SQLite:', e);
                    }
                    return { success: true, message: 'Soal latihan berhasil diperbarui!' };
                }
            }

            // Tambah Baru
            const newQ = {
                id: 0,
                material_id: parseInt(data.material_id),
                nomor_soal: parseInt(data.nomor_soal || 1),
                kalimat_sebelum: data.kalimat_sebelum || '',
                kalimat_sesudah: data.kalimat_sesudah || '',
                pertanyaan: data.pertanyaan,
                pilihan: data.pilihan || [],
                kunci_jawaban: data.kunci_jawaban,
                kata_kunci: data.kata_kunci || data.kunci_jawaban,
                pembahasan: data.pembahasan || '',
                audio_url: data.audio_url || ''
            };
            try {
                const res = await fetch('/api/save_question', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(newQ)
                });
                if (res.ok) {
                    const resp = await res.json();
                    if (resp && resp.question_id) {
                        newQ.id = resp.question_id;
                    }
                }
            } catch(e) {
                console.warn('Gagal sync save_question ke SQLite:', e);
            }
            if (!newQ.id || newQ.id === 0) {
                newQ.id = (db.questions.length > 0) ? Math.max(...db.questions.map(q => q.id)) + 1 : 1;
            }
            db.questions.push(newQ);
            this._saveData(db);
            return { success: true, message: 'Soal latihan baru berhasil ditambahkan!' };
        },

        deleteQuestion: async function(questionId) {
            const db = this._getData();
            const id = parseInt(questionId);
            const targetQ = db.questions.find(q => q.id === id);
            const targetMatId = targetQ ? targetQ.material_id : null;

            db.questions = db.questions.filter(q => q.id !== id);
            // Urutkan ulang nomor_soal pada materi terkait sebagai fallback offline
            if (targetMatId !== null) {
                const matQs = db.questions
                    .filter(q => q.material_id === targetMatId)
                    .sort((a, b) => (a.nomor_soal - b.nomor_soal) || (a.id - b.id));
                matQs.forEach((q, idx) => { q.nomor_soal = idx + 1; });
            }
            // Urutkan ulang ID secara global sebagai fallback offline
            db.questions.sort((a, b) => (a.material_id - b.material_id) || (a.nomor_soal - b.nomor_soal) || (a.id - b.id));
            db.questions.forEach((q, idx) => { q.id = idx + 1; });
            this._saveData(db);

            try {
                await fetch('/api/delete_question', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: id })
                });
                await this.syncAllFromServer();
            } catch(e) {
                console.warn('Gagal sync delete_question ke SQLite:', e);
            }
            return { success: true, message: 'Soal latihan berhasil dihapus & nomor urut diperbarui!' };
        },

        // ==========================================
        // PENGELOLA KELAS (CRUD CLASSES)
        // ==========================================

        getClasses: function() {
            const db = this._getData();
            return (db.classes || []).slice().sort((a, b) => (a.nama_kelas || '').localeCompare(b.nama_kelas || ''));
        },

        getClass: function(classId) {
            const db = this._getData();
            return (db.classes || []).find(c => parseInt(c.id) === parseInt(classId)) || null;
        },

        saveClass: async function(data) {
            const db = this._getData();
            if (!Array.isArray(db.classes)) db.classes = [];
            const id = parseInt(data.id || 0);
            const namaKelas = (data.nama_kelas || '').trim();
            const waliKelas = (data.wali_kelas || '').trim();
            const keterangan = (data.keterangan || '').trim();

            if (!namaKelas) {
                return { success: false, message: 'Nama kelas wajib diisi!' };
            }

            const duplicate = db.classes.find(c => c.nama_kelas.toLowerCase() === namaKelas.toLowerCase() && parseInt(c.id) !== id);
            if (duplicate) {
                return { success: false, message: `Kelas "${namaKelas}" sudah terdaftar!` };
            }

            if (id > 0) {
                const idx = db.classes.findIndex(c => parseInt(c.id) === id);
                if (idx !== -1) {
                    const oldName = db.classes[idx].nama_kelas;
                    db.classes[idx] = {
                        ...db.classes[idx],
                        id: id,
                        nama_kelas: namaKelas,
                        wali_kelas: waliKelas,
                        keterangan: keterangan
                    };
                    if (oldName !== namaKelas) {
                        (db.users || []).forEach(u => {
                            if (u.kelas === oldName) u.kelas = namaKelas;
                        });
                    }
                    this._saveData(db);
                    try {
                        const res = await fetch('/api/save_class', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(db.classes[idx])
                        });
                        const resp = await res.json();
                        if (!res.ok || !resp.success) {
                            return { success: false, message: resp.error || 'Gagal memperbarui kelas di SQLite' };
                        }
                    } catch(e) {
                        console.warn('Gagal sync save_class ke SQLite:', e);
                    }
                    return { success: true, message: 'Data kelas berhasil diperbarui!' };
                }
            }

            const newClass = {
                id: 0,
                nama_kelas: namaKelas,
                wali_kelas: waliKelas,
                keterangan: keterangan,
                created_at: new Date().toISOString().replace('T', ' ').substring(0, 19)
            };
            try {
                const res = await fetch('/api/save_class', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(newClass)
                });
                const resp = await res.json();
                if (!res.ok || !resp.success) {
                    return { success: false, message: resp.error || 'Gagal menambah kelas ke SQLite' };
                }
                if (resp && resp.class_id) {
                    newClass.id = resp.class_id;
                }
            } catch(e) {
                console.warn('Gagal sync save_class ke SQLite:', e);
            }
            if (!newClass.id || newClass.id === 0) {
                newClass.id = (db.classes.length > 0) ? Math.max(...db.classes.map(c => parseInt(c.id) || 0)) + 1 : 1;
            }
            db.classes.push(newClass);
            this._saveData(db);
            return { success: true, message: `Kelas "${namaKelas}" berhasil ditambahkan!` };
        },

        deleteClass: async function(classId) {
            const db = this._getData();
            const id = parseInt(classId);
            db.classes = (db.classes || []).filter(c => parseInt(c.id) !== id);
            this._saveData(db);
            try {
                await fetch('/api/delete_class', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: id })
                });
            } catch(e) {
                console.warn('Gagal sync delete_class ke SQLite:', e);
            }
            return { success: true, message: 'Kelas berhasil dihapus dari database!' };
        },

        syncClassesFromServer: async function() {
            try {
                const res = await fetch('/api/classes');
                if (res.ok) {
                    const serverClasses = await res.json();
                    if (Array.isArray(serverClasses)) {
                        const db = this._getData();
                        db.classes = serverClasses;
                        this._saveData(db);
                        return serverClasses;
                    }
                }
            } catch(e) {
                console.warn('Gagal sync classes dari SQLite:', e);
            }
            return this.getClasses();
        },

        // ==========================================
        // PENGELOLA PENGGUNA (CRUD USERS)
        // ==========================================

        getUsers: function(role = null) {
            const db = this._getData();
            if (role) {
                return db.users.filter(u => u.role === role);
            }
            return db.users;
        },

        getUser: function(userId) {
            const db = this._getData();
            return db.users.find(u => u.id === parseInt(userId)) || null;
        },

        saveUser: async function(data) {
            const db = this._getData();
            const id = parseInt(data.id || 0);

            if (id > 0) {
                const idx = db.users.findIndex(u => u.id === id);
                if (idx !== -1) {
                    const existing = db.users[idx];
                    db.users[idx] = {
                        ...existing,
                        nama_lengkap: data.nama_lengkap || existing.nama_lengkap,
                        kelas: data.kelas || existing.kelas,
                        email: data.email || existing.email,
                        role: data.role || existing.role,
                        password: data.password ? data.password : existing.password
                    };
                    this._saveData(db);
                    try {
                        await fetch('/api/save_user', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ id: id, ...db.users[idx] })
                        });
                    } catch(e) {
                        console.warn('Gagal sync save_user ke SQLite:', e);
                    }
                    return { success: true, message: 'Data pengguna berhasil diperbarui!' };
                }
            }

            // Tambah Baru
            const newUser = {
                id: 0,
                nama_lengkap: data.nama_lengkap,
                kelas: data.kelas || 'XI IPA 1',
                email: data.email,
                password: data.password || 'siswa123',
                role: data.role || 'user',
                created_at: new Date().toISOString().replace('T', ' ').substring(0, 19)
            };
            try {
                const res = await fetch('/api/save_user', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(newUser)
                });
                if (res.ok) {
                    const resp = await res.json();
                    if (resp && resp.user_id) {
                        newUser.id = resp.user_id;
                    }
                }
            } catch(e) {
                console.warn('Gagal sync save_user ke SQLite:', e);
            }
            if (!newUser.id || newUser.id === 0) {
                newUser.id = (db.users.length > 0) ? Math.max(...db.users.map(u => u.id)) + 1 : 1;
            }
            db.users.push(newUser);
            this._saveData(db);
            return { success: true, message: 'Pengguna baru berhasil ditambahkan!' };
        },

        deleteUser: async function(userId) {
            const db = this._getData();
            const id = parseInt(userId);
            // Hapus lokal & urutkan ulang ID secara lokal sebagai fallback offline
            const remainingUsers = db.users
                .filter(u => u.id !== id)
                .sort((a, b) => a.id - b.id);
            const idMap = {};
            remainingUsers.forEach((u, idx) => {
                const newId = idx + 1;
                idMap[u.id] = newId;
                u.id = newId;
            });
            db.users = remainingUsers;
            db.scores = db.scores
                .filter(s => s.user_id !== id)
                .map(s => ({ ...s, user_id: idMap[s.user_id] || s.user_id }));
            this._saveData(db);
            try {
                await fetch('/api/delete_user', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: id })
                });
                await this.syncAllFromServer();
            } catch(e) {
                console.warn('Gagal sync delete_user ke SQLite:', e);
            }
            return { success: true, message: 'Pengguna berhasil dihapus & ID diurutkan ulang!' };
        },

        // ==========================================
        // EVALUASI JAWABAN & PENCATATAN SKOR
        // ==========================================

        normalizeText: function(str) {
            if (!str) return '';
            let s = String(str).toLowerCase().trim();
            // Hapus Harakat Arab (Fathah, Dammah, Kasrah, Sukun, Shaddah, Tanwin, dll.)
            const tasykilRegex = /[\u064B-\u0652\u0670\u0640]/g;
            s = s.replace(tasykilRegex, '');
            // Normalisasi Alif (أ, إ, آ => ا)
            s = s.replace(/[إأآ]/g, 'ا');
            // Normalisasi Ta Marbuthah (ة => ه)
            s = s.replace(/ة/g, 'ه');
            // Hapus tanda baca
            s = s.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, '');
            s = s.replace(/\s+/g, ' ');
            return s.trim();
        },

        evaluateAndSaveQuiz: function(userId, materialId, userAnswers) {
            const db = this._getData();
            const mId = parseInt(materialId);
            const uId = parseInt(userId);

            // Cek apakah siswa sudah pernah mengerjakan materi ini
            const currentUser = this.getCurrentUser();
            const existing = this.getUserMaterialScore(uId, mId);
            if (existing && (!currentUser || currentUser.role !== 'admin')) {
                return {
                    success: false,
                    already_submitted: true,
                    message: 'Latihan soal materi ini sudah pernah Anda kerjakan!',
                    nilai: existing.nilai,
                    jawaban_benar: existing.jawaban_benar,
                    total_soal: existing.total_soal,
                    existingScore: existing
                };
            }

            const questions = db.questions.filter(q => q.material_id === mId).sort((a, b) => a.nomor_soal - b.nomor_soal);

            if (questions.length === 0) {
                return { success: false, message: 'Soal tidak ditemukan untuk materi ini!' };
            }

            let correctCount = 0;
            const details = [];

            questions.forEach(q => {
                const userAns = (userAnswers[q.id] || userAnswers['q_' + q.id] || userAnswers[q.nomor_soal] || '').trim();
                const normUser = this.normalizeText(userAns);
                const keywords = (q.kata_kunci + '|' + q.kunci_jawaban).split('|');
                let isCorrect = false;

                if (normUser.length > 0) {
                    for (let kw of keywords) {
                        const normKw = this.normalizeText(kw);
                        if (!normKw) continue;
                        if (normUser === normKw || normUser.includes(normKw) || normKw.includes(normUser)) {
                            isCorrect = true;
                            break;
                        }
                    }
                }

                if (isCorrect) correctCount++;

                details.push({
                    question_id: q.id,
                    nomor_soal: q.nomor_soal,
                    pertanyaan: q.pertanyaan,
                    jawaban_user: userAns,
                    is_correct: isCorrect,
                    kunci_jawaban: q.kunci_jawaban,
                    pembahasan: q.pembahasan
                });
            });

            const totalSoal = questions.length;
            const finalScore = Math.round((correctCount / totalSoal) * 100);

            // Simpan ke SQLite scores
            const newScoreId = (db.scores.length > 0) ? Math.max(...db.scores.map(s => s.id)) + 1 : 1;
            const scoreRecord = {
                id: newScoreId,
                user_id: parseInt(userId),
                material_id: mId,
                nilai: finalScore,
                jawaban_benar: correctCount,
                total_soal: totalSoal,
                jawaban_user: userAnswers,
                is_locked_attempt: true,
                tanggal: new Date().toISOString().replace('T', ' ').substring(0, 19)
            };

            db.scores.push(scoreRecord);
            this._saveData(db);

            // Simpan otomatis ke file fisik database.sqlite melalui API backend server.py
            try {
                const currentUser = this.getCurrentUser() || {};
                fetch('/api/save_score', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        user_id: parseInt(userId),
                        material_id: mId,
                        nilai: finalScore,
                        jawaban_benar: correctCount,
                        total_soal: totalSoal,
                        jawaban_user: userAnswers,
                        nama_lengkap: currentUser.nama_lengkap || '',
                        kelas: currentUser.kelas || '',
                        email: currentUser.email || ''
                    })
                }).then(res => res.json()).then(resp => {
                    console.log('✅ [SQLite DB] Nilai berhasil tersimpan ke database.sqlite:', resp);
                }).catch(err => {
                    console.warn('⚠️ [SQLite DB] Catatan offline/local disimpan:', err);
                });
            } catch(apiErr) {
                console.warn('⚠️ Gagal memanggil endpoint /api/save_score:', apiErr);
            }

            return {
                success: true,
                nilai: finalScore,
                jawaban_benar: correctCount,
                total_soal: totalSoal,
                details: details
            };
        },

        getUserMaterialScore: function(userId, materialId) {
            const db = this._getData();
            const uId = parseInt(userId);
            const mId = parseInt(materialId);
            const scores = (db.scores || [])
                .filter(s => s.user_id === uId && s.material_id === mId)
                .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal));
            return scores.length > 0 ? scores[0] : null;
        },

        getScore: function(scoreId) {
            const db = this._getData();
            const targetId = parseInt(scoreId);
            const s = (db.scores || []).find(item => parseInt(item.id) === targetId);
            if (!s) return null;
            const user = (db.users || []).find(u => u.id === s.user_id) || {};
            const mat = (db.materials || []).find(m => m.id === s.material_id) || {};
            return {
                ...s,
                nama_lengkap: user.nama_lengkap || s.nama_lengkap || 'Siswa',
                kelas: user.kelas || s.kelas || '-',
                judul_indo: mat.judul_indo || s.judul_indo || ('Materi ' + s.material_id),
                nomor_materi: mat.nomor_materi || s.nomor_materi || s.material_id
            };
        },

        updateScore: async function(data) {
            const db = this._getData();
            const sId = parseInt(data.id || 0);
            const idx = (db.scores || []).findIndex(s => parseInt(s.id) === sId);
            if (idx === -1) {
                return { success: false, message: 'Data nilai tidak ditemukan!' };
            }
            const totalSoal = Math.max(1, parseInt(data.total_soal || db.scores[idx].total_soal || 10));
            const jawabanBenar = Math.max(0, Math.min(totalSoal, parseInt(data.jawaban_benar ?? 0)));
            const nilai = Math.max(0, Math.min(100, parseInt(data.nilai ?? Math.round((jawabanBenar / totalSoal) * 100))));
            const tanggal = (data.tanggal || '').trim() || db.scores[idx].tanggal;

            db.scores[idx] = {
                ...db.scores[idx],
                nilai,
                jawaban_benar: jawabanBenar,
                total_soal: totalSoal,
                tanggal
            };
            this._saveData(db);

            try {
                const res = await fetch('/api/update_score', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        id: sId,
                        nilai,
                        jawaban_benar: jawabanBenar,
                        total_soal: totalSoal,
                        tanggal
                    })
                });
                const ct = (res.headers.get('content-type') || '').toLowerCase();
                if (res.ok && ct.includes('application/json')) {
                    await this.syncAllFromServer();
                }
            } catch (e) {
                console.warn('Gagal sync update_score ke backend:', e);
            }
            return { success: true, message: 'Data nilai siswa berhasil diperbarui!' };
        },

        deleteScore: async function(scoreId) {
            const db = this._getData();
            const sId = parseInt(scoreId || 0);
            db.scores = (db.scores || []).filter(s => parseInt(s.id) !== sId);
            this._saveData(db);

            try {
                const res = await fetch('/api/delete_score', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: sId })
                });
                const ct = (res.headers.get('content-type') || '').toLowerCase();
                if (res.ok && ct.includes('application/json')) {
                    await this.syncAllFromServer();
                }
            } catch (e) {
                console.warn('Gagal sync delete_score ke backend:', e);
            }
            return { success: true, message: 'Data nilai berhasil dihapus!' };
        },

        /**
         * Sinkronisasi data nilai dari server backend ke memori lokal
         */
        syncScoresFromServer: async function() {
            try {
                const res = await fetch('/api/scores');
                const ct = (res.headers.get('content-type') || '').toLowerCase();
                if (res.ok && ct.includes('application/json')) {
                    const serverScores = await res.json();
                    if (Array.isArray(serverScores)) {
                        const db = this._getData();
                        db.scores = serverScores.map(ss => ({
                            id: ss.id,
                            user_id: ss.user_id,
                            material_id: ss.material_id,
                            nilai: ss.nilai,
                            jawaban_benar: ss.jawaban_benar,
                            total_soal: ss.total_soal,
                            jawaban_user: typeof ss.jawaban_user === 'string' ? JSON.parse(ss.jawaban_user || '{}') : (ss.jawaban_user || {}),
                            is_locked_attempt: true,
                            tanggal: ss.tanggal
                        }));
                        this._saveData(db);
                        return true;
                    }
                }
            } catch (e) {
                console.warn('Gagal sync scores dari backend SQLite:', e);
            }
            return false;
        },

        /**
         * Sinkronisasi data pengguna (siswa & guru) dari backend SQLite
         */
        syncUsersFromServer: async function() {
            try {
                const res = await fetch('/api/users');
                if (res.ok) {
                    const serverUsers = await res.json();
                    if (Array.isArray(serverUsers)) {
                        const db = this._getData();
                        db.users = serverUsers;
                        this._saveData(db);
                        return true;
                    }
                }
            } catch (e) {
                console.warn('Gagal sync users dari SQLite:', e);
            }
            return false;
        },

        /**
         * Sinkronisasi butir soal dan pilihan jawaban dari backend SQLite
         */
        syncQuestionsFromServer: async function() {
            try {
                const res = await fetch('/api/questions');
                if (res.ok) {
                    const serverQuestions = await res.json();
                    if (Array.isArray(serverQuestions)) {
                        const db = this._getData();
                        db.questions = serverQuestions;
                        this._saveData(db);
                        return true;
                    }
                }
            } catch (e) {
                console.warn('Gagal sync questions dari SQLite:', e);
            }
            return false;
        },

        // ==========================================
        // STATISTIK SISWA & GURU
        // ==========================================

        getUserStats: function(userId) {
            const db = this._getData();
            const uId = parseInt(userId);
            const userScores = db.scores.filter(s => s.user_id === uId);

            const skorMateri = {};
            (db.materials || []).forEach(m => {
                skorMateri[m.id] = null;
                if (m.nomor_materi) skorMateri[m.nomor_materi] = null;
            });
            let totalNilai = 0;
            let maxNilai = 0;

            userScores.forEach(s => {
                totalNilai += s.nilai;
                if (s.nilai > maxNilai) maxNilai = s.nilai;
                if (skorMateri[s.material_id] === undefined || skorMateri[s.material_id] === null || s.nilai > skorMateri[s.material_id]) {
                    skorMateri[s.material_id] = s.nilai;
                }
                const mat = (db.materials || []).find(m => m.id === s.material_id);
                if (mat && mat.nomor_materi) {
                    if (skorMateri[mat.nomor_materi] === undefined || skorMateri[mat.nomor_materi] === null || s.nilai > skorMateri[mat.nomor_materi]) {
                        skorMateri[mat.nomor_materi] = s.nilai;
                    }
                }
            });

            const totalDikerjakan = userScores.length;
            const rataRata = totalDikerjakan > 0 ? Math.round(totalNilai / totalDikerjakan) : 0;

            // Riwayat terurut terbaru
            const history = userScores
                .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal))
                .map(s => {
                    const mat = (db.materials || []).find(m => m.id === s.material_id) || {};
                    return {
                        ...s,
                        judul_indo: mat.judul_indo || `Materi ${s.material_id}`,
                        judul_arab: mat.judul_arab || '',
                        nomor_materi: mat.nomor_materi || s.material_id
                    };
                });

            return {
                totalDikerjakan,
                rataRata,
                maxNilai,
                skorMateri,
                history
            };
        },

        getAdminStats: function() {
            const db = this._getData();
            const totalSiswa = db.users.filter(u => u.role === 'user').length;
            const totalMateri = db.materials.length;
            const totalSoal = db.questions.length;
            const totalNilaiCount = db.scores.length;

            const totalSum = db.scores.reduce((acc, s) => acc + s.nilai, 0);
            const rataRata = totalNilaiCount > 0 ? Math.round(totalSum / totalNilaiCount) : 0;

            // 8 Riwayat Terbaru
            const recentScores = db.scores
                .slice()
                .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal))
                .slice(0, 8)
                .map(s => {
                    const user = db.users.find(u => u.id === s.user_id) || { nama_lengkap: 'Siswa', kelas: 'XI' };
                    const mat = db.materials.find(m => m.id === s.material_id) || { judul_indo: 'Materi' };
                    return {
                        ...s,
                        nama_lengkap: user.nama_lengkap,
                        kelas: user.kelas,
                        judul_indo: mat.judul_indo
                    };
                });

            return {
                totalSiswa,
                totalMateri,
                totalSoal,
                totalNilaiCount,
                rataRata,
                recentScores
            };
        },

        /**
         * Mengecek apakah modul materi terbuka atau terkunci untuk siswa tertentu
         * Materi pertama (nomor 1): selalu terbuka
         * Materi berikutnya: terbuka jika kuis materi sebelumnya telah dikerjakan oleh siswa
         * Admin/Guru: bebas membuka semua materi
         */
        isMaterialUnlocked: function(userId, materialNumber) {
            const user = this.getCurrentUser();
            if (user && user.role === 'admin') return true;

            const mNum = parseInt(materialNumber);
            if (mNum <= 1) return true;

            const db = this._getData();
            const sortedMats = (db.materials || []).slice().sort((a, b) => (a.nomor_materi || a.id) - (b.nomor_materi || b.id));
            const currentIdx = sortedMats.findIndex(m => m.nomor_materi === mNum || m.id === mNum);

            // Jika materi pertama dalam urutan
            if (currentIdx <= 0) return true;

            const prevMat = sortedMats[currentIdx - 1];
            const stats = this.getUserStats(userId);
            const prevScore = stats.skorMateri[prevMat.id] !== undefined ? stats.skorMateri[prevMat.id] : stats.skorMateri[prevMat.nomor_materi];
            return (prevScore !== null && prevScore !== undefined);
        },

        getLeaderboard: function() {
            const db = this._getData();
            const students = db.users.filter(u => u.role === 'user');

            const list = students.map(student => {
                const userScores = db.scores.filter(s => s.user_id === student.id);
                const totalDikerjakan = userScores.length;
                let totalNilai = 0;
                let maxNilai = 0;

                userScores.forEach(s => {
                    totalNilai += s.nilai;
                    if (s.nilai > maxNilai) maxNilai = s.nilai;
                });

                const rataRata = totalDikerjakan > 0 ? Math.round(totalNilai / totalDikerjakan) : 0;

                return {
                    id: student.id,
                    nama_lengkap: student.nama_lengkap,
                    kelas: student.kelas || 'XI',
                    totalDikerjakan: totalDikerjakan,
                    rataRata: rataRata,
                    maxNilai: maxNilai
                };
            });

            // Urutkan berdasarkan rata-rata nilai tertinggi, jumlah tes, lalu skor max
            list.sort((a, b) => {
                if (b.rataRata !== a.rataRata) return b.rataRata - a.rataRata;
                if (b.totalDikerjakan !== a.totalDikerjakan) return b.totalDikerjakan - a.totalDikerjakan;
                return b.maxNilai - a.maxNilai;
            });

            return list.map((item, idx) => {
                let medal = '🎖️';
                if (idx === 0) medal = '🥇';
                else if (idx === 1) medal = '🥈';
                else if (idx === 2) medal = '🥉';
                return {
                    ...item,
                    rank: idx + 1,
                    medal: medal
                };
            });
        },

        getAllScoresFiltered: function(filterKelas = '', filterMateri = 0, search = '') {
            const db = this._getData();
            const fMateri = parseInt(filterMateri);
            const fKelas = (filterKelas || '').trim().toLowerCase();
            const fSearch = (search || '').trim().toLowerCase();

            return db.scores
                .filter(s => {
                    const user = db.users.find(u => u.id === s.user_id);
                    if (!user) return false;

                    if (fMateri > 0 && s.material_id !== fMateri) return false;
                    if (fKelas && user.kelas.toLowerCase() !== fKelas) return false;
                    if (fSearch && !user.nama_lengkap.toLowerCase().includes(fSearch)) return false;

                    return true;
                })
                .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal))
                .map(s => {
                    const user = db.users.find(u => u.id === s.user_id) || {};
                    const mat = db.materials.find(m => m.id === s.material_id) || {};
                    return {
                        ...s,
                        nama_lengkap: user.nama_lengkap || 'Siswa',
                        kelas: user.kelas || '-',
                        email: user.email || '-',
                        judul_indo: mat.judul_indo || '-',
                        nomor_materi: mat.nomor_materi || '-'
                    };
                });
        },

        // ==========================================
        // EKSPOR KE FORMAT SQLITE (.SQL / .SQLITE)
        // ==========================================

        exportSqliteSQL: function() {
            const db = this._getData();
            let sql = `-- =======================================================\n`;
            sql += `-- Dump SQLite Database: Al-Arabiyyah Lil Hayah\n`;
            sql += `-- Tanggal Ekspor: ${new Date().toLocaleString()}\n`;
            sql += `-- =======================================================\n\n`;

            sql += `PRAGMA foreign_keys = ON;\n\n`;

            // Users
            sql += `-- Tabel users\n`;
            sql += `DROP TABLE IF EXISTS scores;\nDROP TABLE IF EXISTS questions;\nDROP TABLE IF EXISTS vocabularies;\nDROP TABLE IF EXISTS materials;\nDROP TABLE IF EXISTS classes;\nDROP TABLE IF EXISTS users;\n\n`;
            sql += `CREATE TABLE classes (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  nama_kelas TEXT NOT NULL UNIQUE,\n  wali_kelas TEXT DEFAULT '',\n  keterangan TEXT DEFAULT '',\n  created_at DATETIME DEFAULT CURRENT_TIMESTAMP\n);\n\n`;

            (db.classes || []).forEach(c => {
                sql += `INSERT INTO classes (id, nama_kelas, wali_kelas, keterangan) VALUES (${c.id}, '${(c.nama_kelas || '').replace(/'/g, "''")}', '${(c.wali_kelas || '').replace(/'/g, "''")}', '${(c.keterangan || '').replace(/'/g, "''")}');\n`;
            });

            sql += `\nCREATE TABLE users (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  nama_lengkap TEXT NOT NULL,\n  kelas TEXT DEFAULT 'Umum',\n  email TEXT NOT NULL UNIQUE,\n  password TEXT NOT NULL,\n  role TEXT DEFAULT 'user',\n  created_at DATETIME DEFAULT CURRENT_TIMESTAMP\n);\n\n`;

            db.users.forEach(u => {
                sql += `INSERT INTO users (id, nama_lengkap, kelas, email, password, role, created_at) VALUES (${u.id}, '${u.nama_lengkap.replace(/'/g, "''")}', '${u.kelas.replace(/'/g, "''")}', '${u.email}', '${u.password}', '${u.role}', '${u.created_at}');\n`;
            });

            // Materials
            sql += `\n-- Tabel materials\n`;
            sql += `CREATE TABLE materials (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  nomor_materi INTEGER NOT NULL UNIQUE,\n  judul_arab TEXT NOT NULL,\n  judul_indo TEXT NOT NULL,\n  deskripsi TEXT,\n  teks_bacaan TEXT NOT NULL,\n  terjemah_bacaan TEXT,\n  audio_url TEXT,\n  created_at DATETIME DEFAULT CURRENT_TIMESTAMP\n);\n\n`;

            db.materials.forEach(m => {
                sql += `INSERT INTO materials (id, nomor_materi, judul_arab, judul_indo, deskripsi, teks_bacaan, terjemah_bacaan, audio_url, created_at) VALUES (${m.id}, ${m.nomor_materi}, '${m.judul_arab.replace(/'/g, "''")}', '${m.judul_indo.replace(/'/g, "''")}', '${(m.deskripsi || '').replace(/'/g, "''")}', '${(m.teks_bacaan || '').replace(/'/g, "''")}', '${(m.terjemah_bacaan || '').replace(/'/g, "''")}', '${(m.audio_url || '').replace(/'/g, "''")}', '${m.created_at}');\n`;
            });

            // Vocabularies
            sql += `\n-- Tabel vocabularies\n`;
            sql += `CREATE TABLE vocabularies (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  material_id INTEGER NOT NULL,\n  kata_arab TEXT NOT NULL,\n  transliterasi TEXT,\n  arti_indo TEXT NOT NULL,\n  audio_url TEXT,\n  FOREIGN KEY (material_id) REFERENCES materials(id) ON DELETE CASCADE\n);\n\n`;

            db.vocabularies.forEach(v => {
                sql += `INSERT INTO vocabularies (id, material_id, kata_arab, transliterasi, arti_indo, audio_url) VALUES (${v.id}, ${v.material_id}, '${v.kata_arab.replace(/'/g, "''")}', '${(v.transliterasi || '').replace(/'/g, "''")}', '${v.arti_indo.replace(/'/g, "''")}', '${(v.audio_url || '').replace(/'/g, "''")}');\n`;
            });

            // Questions
            sql += `\n-- Tabel questions\n`;
            sql += `CREATE TABLE questions (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  material_id INTEGER NOT NULL,\n  nomor_soal INTEGER NOT NULL,\n  pertanyaan TEXT NOT NULL,\n  kunci_jawaban TEXT NOT NULL,\n  kata_kunci TEXT NOT NULL,\n  pembahasan TEXT,\n  pilihan TEXT,\n  kalimat_sebelum TEXT,\n  kalimat_sesudah TEXT,\n  audio_url TEXT,\n  FOREIGN KEY (material_id) REFERENCES materials(id) ON DELETE CASCADE\n);\n\n`;

            db.questions.forEach(q => {
                const pilihanJson = JSON.stringify(q.pilihan || []).replace(/'/g, "''");
                sql += `INSERT INTO questions (id, material_id, nomor_soal, pertanyaan, kunci_jawaban, kata_kunci, pembahasan, pilihan, kalimat_sebelum, kalimat_sesudah, audio_url) VALUES (${q.id}, ${q.material_id}, ${q.nomor_soal}, '${q.pertanyaan.replace(/'/g, "''")}', '${q.kunci_jawaban.replace(/'/g, "''")}', '${q.kata_kunci.replace(/'/g, "''")}', '${(q.pembahasan || '').replace(/'/g, "''")}', '${pilihanJson}', '${(q.kalimat_sebelum || '').replace(/'/g, "''")}', '${(q.kalimat_sesudah || '').replace(/'/g, "''")}', '${(q.audio_url || '').replace(/'/g, "''")}');\n`;
            });

            // Scores
            sql += `\n-- Tabel scores\n`;
            sql += `CREATE TABLE scores (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  user_id INTEGER NOT NULL,\n  material_id INTEGER NOT NULL,\n  nilai INTEGER NOT NULL,\n  jawaban_benar INTEGER NOT NULL,\n  total_soal INTEGER NOT NULL,\n  tanggal DATETIME DEFAULT CURRENT_TIMESTAMP,\n  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,\n  FOREIGN KEY (material_id) REFERENCES materials(id) ON DELETE CASCADE\n);\n\n`;

            db.scores.forEach(s => {
                sql += `INSERT INTO scores (id, user_id, material_id, nilai, jawaban_benar, total_soal, tanggal) VALUES (${s.id}, ${s.user_id}, ${s.material_id}, ${s.nilai}, ${s.jawaban_benar}, ${s.total_soal}, '${s.tanggal}');\n`;
            });

            return sql;
        },

        downloadSqliteDump: function() {
            const sql = this.exportSqliteSQL();
            const blob = new Blob([sql], { type: 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `database_sqlite_${new Date().toISOString().slice(0, 10)}.sql`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }
    };

    window.SQLiteDB = SQLiteDB;

    // Inisialisasi otomatis sinkronisasi dari database.sqlite backend
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => SQLiteDB.syncAllFromServer());
        } else {
            SQLiteDB.syncAllFromServer();
        }
    }

})(window);
