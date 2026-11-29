/**
 * quiz.js - Modul Evaluasi Latihan Isian Singkat Maharah Qira'ah (HTML & SQLite)
 * Interaktif, Instan, dan Otomatis Menyimpan ke Database SQLite
 */

(function (window) {
    'use strict';

    const ArabicQuiz = {
        /**
         * Kirim dan periksa 10 jawaban latihan
         * @param {number} materialId ID modul materi (1, 2, atau 3)
         */
        submit: async function (materialId) {
            const form = document.getElementById('quizForm');
            if (!form) {
                console.error('Form quizForm tidak ditemukan');
                return;
            }

            let currentUser = window.SQLiteDB ? window.SQLiteDB.getCurrentUser() : null;
            if (!currentUser) {
                // Periksa sesi dari localStorage
                try {
                    const raw = localStorage.getItem('al_arabiyyah_session_user');
                    if (raw) currentUser = JSON.parse(raw);
                } catch (e) { }
            }

            if (!currentUser) {
                // Fallback otomatis ke akun siswa aktif (Ahmad Fauzi) agar tidak memblokir pengerjaan
                currentUser = { id: 2, nama_lengkap: 'Ahmad Fauzi', kelas: 'XI IPA 1', email: 'ahmad@siswa.sch.id', role: 'user' };
                if (window.SQLiteDB) window.SQLiteDB.setCurrentUser(currentUser);
            }

            // Cek apakah siswa sudah pernah mengerjakan kuis ini sebelumnya
            if (window._quizIsLocked) {
                if (window.showAlreadyDoneModal) {
                    window.showAlreadyDoneModal();
                } else {
                    alert('Latihan soal materi ini sudah pernah dikerjakan dan telah terkunci.');
                }
                return;
            }

            const existingScore = window.SQLiteDB ? window.SQLiteDB.getUserMaterialScore(currentUser.id, materialId) : null;
            if (existingScore && currentUser.role !== 'admin') {
                this.lockQuiz(materialId);
                if (window.showAlreadyDoneModal) {
                    window.showAlreadyDoneModal(existingScore);
                } else {
                    alert('Latihan soal materi ini sudah pernah Anda kerjakan dan telah terkunci.');
                }
                return;
            }

            // Ekstrak jawaban dari seluruh soal (baca hidden input ATAU teks slot drop-zone)
            const questions = window.SQLiteDB ? window.SQLiteDB.getQuestions(materialId) : [];
            const answers = {};
            let filledCount = 0;

            questions.forEach(q => {
                let val = '';
                const inp = document.getElementById(`ans_${q.id}`);
                if (inp && inp.value && inp.value.trim() !== '') {
                    val = inp.value.trim();
                } else {
                    const dropText = document.getElementById(`drop-text-${q.id}`);
                    if (dropText && dropText.textContent && dropText.textContent.trim() !== '') {
                        val = dropText.textContent.trim();
                    }
                }
                if (val) {
                    answers[q.id] = val;
                    filledCount++;
                }
            });

            const totalSoalCount = questions.length || 10;

            if (filledCount === 0) {
                alert('Peringatan: Harap pilih/geser minimal 1 jawaban sebelum mengirim!');
                return;
            }

            if (filledCount < totalSoalCount) {
                const proceed = confirm(`Anda baru mengisi ${filledCount} dari ${totalSoalCount} soal. Apakah Anda yakin ingin mengirim sekarang?`);
                if (!proceed) return;
            }

            const btnSubmit = document.getElementById('btnSubmitQuiz');
            const originalText = btnSubmit ? btnSubmit.innerHTML : 'Kirim Jawaban';
            if (btnSubmit) {
                btnSubmit.disabled = true;
                btnSubmit.innerHTML = '<span>Memeriksa Jawaban...</span>';
            }

            let isSubmittedSuccessfully = false;

            try {
                // Evaluasi cerdas menggunakan SQLiteDB client-side engine & simpan ke database.sqlite
                const data = window.SQLiteDB.evaluateAndSaveQuiz(currentUser.id, materialId, answers);

                if (!data || !data.success) {
                    if (data && data.already_submitted) {
                        this.lockQuiz(materialId);
                        if (window.showAlreadyDoneModal) {
                            window.showAlreadyDoneModal(data.existingScore);
                        } else {
                            alert(data.message || 'Latihan soal materi ini sudah pernah Anda kerjakan!');
                        }
                        return;
                    }
                    alert('Gagal mengevaluasi jawaban: ' + (data ? data.message : 'Kesalahan internal'));
                    if (btnSubmit) {
                        btnSubmit.disabled = false;
                        btnSubmit.innerHTML = originalText;
                    }
                    return;
                }

                isSubmittedSuccessfully = true;

                // Tampilkan Hasil Evaluasi per Soal (Kunci jawaban disembunyikan)
                this.renderFeedback(data.details);

                // Kunci kuis secara permanen agar tidak bisa diubah kembali
                this.lockQuiz(materialId);

                // Tampilkan Modal/Kartu Skor Akhir
                this.showResultModal(data.nilai, data.jawaban_benar, data.total_soal, materialId);

            } catch (err) {
                console.error('Error saat submit kuis:', err);
                alert('Terjadi kesalahan saat mengevaluasi jawaban: ' + err.message);
            } finally {
                if (btnSubmit && !isSubmittedSuccessfully) {
                    btnSubmit.disabled = false;
                    btnSubmit.innerHTML = originalText;
                }
            }
        },

        /**
         * Kunci seluruh interaksi latihan soal sekali dikirim
         */
        lockQuiz: function (materialId) {
            window._quizIsLocked = true;

            // Nonaktifkan tombol kirim secara permanen
            const btnSubmit = document.getElementById('btnSubmitQuiz');
            if (btnSubmit) {
                btnSubmit.disabled = true;
                const lockSvg = window.Icons2D ? window.Icons2D.get('lock', 16) : '';
                btnSubmit.innerHTML = `${lockSvg} <span>Soal Sudah Dikerjakan & Terkunci</span>`;
                btnSubmit.classList.add('btn-locked');
                btnSubmit.onclick = function (e) {
                    e.preventDefault();
                    if (window.showAlreadyDoneModal) window.showAlreadyDoneModal();
                };
            }

            // Kunci semua pilihan kartu
            const allCards = document.querySelectorAll('.choice-card');
            allCards.forEach(c => {
                c.setAttribute('draggable', 'false');
                c.classList.add('locked');
            });

            // Kunci semua drop zone
            const allDropZones = document.querySelectorAll('.drop-zone');
            allDropZones.forEach(dz => {
                dz.classList.add('locked');
            });

            // Sembunyikan semua tombol silang hapus (✕)
            const allClearBtns = document.querySelectorAll('.btn-clear-slot');
            allClearBtns.forEach(btn => {
                btn.style.display = 'none';
            });

            // Kunci semua input tersembunyi
            const allInputs = document.querySelectorAll('.quiz-input');
            allInputs.forEach(i => {
                i.disabled = true;
            });

            // Tampilkan notice terkunci
            const notice = document.getElementById('quizLockedNotice');
            if (notice) {
                notice.style.display = 'flex';
            }
            const infoCallout = document.getElementById('quizInfoCallout');
            if (infoCallout) {
                infoCallout.style.display = 'none';
            }
        },

        renderFeedback: function (details) {
            if (!details) return;

            details.forEach(item => {
                const qId = item.question_id;
                const card = document.getElementById(`card-soal-${qId}`);
                const icon = document.getElementById(`status-icon-${qId}`);
                const feedbackBox = document.getElementById(`feedback-${qId}`);
                const badge = document.getElementById(`fb-badge-${qId}`);
                const dropZone = document.getElementById(`drop-zone-${qId}`);

                if (!card) return;

                card.classList.remove('correct', 'incorrect');
                if (dropZone) dropZone.classList.remove('drop-correct', 'drop-incorrect');

                // Tanda kartu pilihan jawaban (Grid 4 Kolom)
                // KUNCI JAWABAN TIDAK DITAMPILKAN: kartu pilihan kunci yang benar TIDAK diwarnai hijau jika siswa salah
                const choicesGrid = document.getElementById(`choices-grid-${qId}`);
                if (choicesGrid) {
                    const cards = choicesGrid.querySelectorAll('.choice-card');
                    cards.forEach(c => {
                        c.classList.remove('choice-correct-key', 'choice-wrong-picked', 'choice-correct-picked');
                        const val = c.getAttribute('data-val');

                        // Jika siswa menjawab BENAR, tandai kartu yang dipilih siswa dengan warna hijau
                        if (item.is_correct && window.SQLiteDB && window.SQLiteDB.normalizeText(val) === window.SQLiteDB.normalizeText(item.jawaban_user)) {
                            c.classList.add('choice-correct-picked');
                        }

                        // Jika siswa menjawab SALAH, tandai HANYA kartu yang dipilih siswa dengan warna merah
                        // Pilihan yang benar TIDAK dibocorkan / tidak diberi warna
                        if (!item.is_correct && window.SQLiteDB && window.SQLiteDB.normalizeText(val) === window.SQLiteDB.normalizeText(item.jawaban_user)) {
                            c.classList.add('choice-wrong-picked');
                        }
                    });
                }

                const chkSvg = window.Icons2D ? window.Icons2D.get('check', 14) : '✓';
                const xSvg = window.Icons2D ? window.Icons2D.get('x', 14) : '✕';

                if (item.is_correct) {
                    card.classList.add('correct');
                    if (dropZone) dropZone.classList.add('drop-correct');
                    if (icon) {
                        icon.innerHTML = `${chkSvg} <span>Benar</span>`;
                        icon.className = 'status-indicator badge-correct';
                    }
                    if (badge) {
                        badge.innerHTML = `<span class="fb-icon">${chkSvg}</span> <span>Jawaban Tepat (صَحِيحٌ)</span>`;
                        badge.className = 'feedback-badge badge-success';
                    }
                } else {
                    card.classList.add('incorrect');
                    if (dropZone) dropZone.classList.add('drop-incorrect');
                    if (icon) {
                        icon.innerHTML = `${xSvg} <span>Kurang Tepat</span>`;
                        icon.className = 'status-indicator badge-incorrect';
                    }
                    if (badge) {
                        badge.innerHTML = `<span class="fb-icon">${xSvg}</span> <span>Kurang Tepat (خَطَأٌ)</span>`;
                        badge.className = 'feedback-badge badge-danger';
                    }
                }

                // Sembunyikan kunci jawaban dan pembahasan dari siswa
                if (feedbackBox) {
                    feedbackBox.style.display = 'block';
                    feedbackBox.classList.remove('hidden');
                }
            });
        },

        showResultModal: function (nilai, benar, total, materialId) {
            let modal = document.getElementById('quizResultModal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'quizResultModal';
                modal.className = 'custom-modal';
                document.body.appendChild(modal);
            }

            const isPassed = nilai >= 75;
            const badgeClass = isPassed ? 'score-pass' : 'score-remedial';
            const statusText = isPassed ? 'MUMTAZ! (LULUS KKM)' : 'PERLU BELAJAR LAGI (REMEDIAL)';
            const adviceText = isPassed
                ? 'Selamat! Pemahaman Maharah Qira\'ah Anda sangat baik. Silakan lanjutkan ke modul materi berikutnya.'
                : 'Jangan berkecil hati. Bacalah kembali teks bacaan secara cermat, dengarkan audio pelafalan, dan coba kerjakan ulang latihan ini.';

            const currentMId = parseInt(materialId);
            const allMats = (window.SQLiteDB && window.SQLiteDB.getMaterials) ? window.SQLiteDB.getMaterials() : [];
            const currentMat = allMats.find(m => m.id === currentMId || m.nomor_materi === currentMId);
            const currentNum = currentMat ? (currentMat.nomor_materi || currentMat.id) : currentMId;
            const nextMat = allMats.find(m => (m.nomor_materi || m.id) > currentNum);

            let nextBtnHtml = '';
            if (nextMat) {
                const nextNum = nextMat.nomor_materi || nextMat.id;
                const nextUrl = `materi.html?id=${nextMat.id}`;
                const arrowSvg = window.Icons2D ? window.Icons2D.get('arrowRight', 16) : '→';
                nextBtnHtml = `
                    <a href="${nextUrl}" class="btn btn-success">
                        <span>Materi Selanjutnya (Materi ${nextNum})</span> ${arrowSvg}
                    </a>
                `;
            }

            const trophySvg = window.Icons2D ? (isPassed ? window.Icons2D.get('trophy', 36) : window.Icons2D.get('book', 36)) : '';
            const chkSvg = window.Icons2D ? window.Icons2D.get('check', 14) : '';
            const xSvg = window.Icons2D ? window.Icons2D.get('x', 14) : '';
            const fileSvg = window.Icons2D ? window.Icons2D.get('fileText', 14) : '';
            const targetSvg = window.Icons2D ? window.Icons2D.get('target', 14) : '';
            const eyeSvg = window.Icons2D ? window.Icons2D.get('eye', 16) : '';
            const userSvg = window.Icons2D ? window.Icons2D.get('user', 16) : '';

            modal.innerHTML = `
                <div class="modal-backdrop" onclick="document.getElementById('quizResultModal').classList.remove('active')"></div>
                <div class="modal-content result-modal-card">
                    <div class="modal-header-arabic">
                        <span class="arabic-trophy">${trophySvg}</span>
                        <h3 class="modal-arabic-title">نَتِيجَةُ التَّدْرِيبَاتِ</h3>
                        <p class="modal-subtitle">Hasil Evaluasi Maharah Qira'ah</p>
                    </div>

                    <div class="score-display-box ${badgeClass}">
                        <div class="score-number">${nilai}</div>
                        <div class="score-scale">/ 100</div>
                        <div class="score-status-pill">${statusText}</div>
                    </div>

                    <div class="result-breakdown-grid">
                        <div class="breakdown-item">
                            <span class="bd-label">Jawaban Benar</span>
                            <span class="bd-val val-green">${chkSvg} <span>${benar} Soal</span></span>
                        </div>
                        <div class="breakdown-item">
                            <span class="bd-label">Jawaban Salah</span>
                            <span class="bd-val val-red">${xSvg} <span>${total - benar} Soal</span></span>
                        </div>
                        <div class="breakdown-item">
                            <span class="bd-label">Total Pertanyaan</span>
                            <span class="bd-val">${fileSvg} <span>${total} Soal</span></span>
                        </div>
                        <div class="breakdown-item">
                            <span class="bd-label">KKM Standar</span>
                            <span class="bd-val">${targetSvg} <span>75</span></span>
                        </div>
                    </div>

                    <p class="result-advice">${adviceText}</p>

                    <div class="modal-actions">
                        <button type="button" class="btn btn-outline" onclick="document.getElementById('quizResultModal').classList.remove('active'); const s = document.getElementById('tadribatSection'); if(s) s.scrollIntoView({behavior:'smooth'});">
                            ${eyeSvg} <span>Lihat Hasil Evaluasi</span>
                        </button>
                        <a href="profil.html" class="btn btn-primary">
                            ${userSvg} <span>Lihat di Profil</span>
                        </a>
                        ${nextBtnHtml}
                    </div>
                </div>
            `;

            setTimeout(() => {
                modal.classList.add('active');
            }, 100);
        }
    };

    window.ArabicQuiz = ArabicQuiz;

})(window);
