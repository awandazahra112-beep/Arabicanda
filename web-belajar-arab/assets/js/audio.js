/**
 * audio.js - Modul Pelafalan Audio Bahasa Arab
 * Menggunakan Web Speech API Browser Native untuk Pelafalan Otentik
 * Kompatibel dengan Windows, Android, iOS, Chrome, Edge, Safari
 */

(function(window) {
    'use strict';

    let currentUtterance = null;
    let activeBtn = null;
    let arabicVoice = null;

    // Inisialisasi Voice List
    function initVoices() {
        if (!('speechSynthesis' in window)) {
            console.warn('Browser tidak mendukung Web Speech API audio.');
            return;
        }

        const voices = window.speechSynthesis.getVoices();
        // Cari suara berbahasa Arab
        arabicVoice = voices.find(v => v.lang.startsWith('ar')) || null;
    }

    if ('speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = initVoices;
        initVoices();
    }

    const ArabicAudio = {
        /**
         * Memutar teks bahasa Arab
         * @param {string} text Teks Arab yang ingin dilafalkan
         * @param {HTMLElement} btn Tombol yang memicu audio (opsional)
         */
        speak: function(text, btn = null) {
            if (!('speechSynthesis' in window)) {
                alert('Browser Anda belum mendukung fitur audio suara. Silakan gunakan Google Chrome atau Edge versi terbaru.');
                return;
            }

            // Hentikan audio yang sedang berjalan sebelumnya
            this.stop();

            if (!text || text.trim() === '') return;

            const cleanText = text.trim();
            const utterance = new SpeechSynthesisUtterance(cleanText);

            // Pengaturan Bahasa Arab & Suara
            utterance.lang = 'ar-SA';
            if (arabicVoice) {
                utterance.voice = arabicVoice;
            }
            utterance.rate = 0.85;  // Kecepatan sedikit lebih lambat untuk pembelajaran maharah qira'ah
            utterance.pitch = 1.0;

            // Indikator Tombol Aktif
            if (btn) {
                activeBtn = btn;
                btn.classList.add('playing');
            }

            // Tampilkan Toast Suara
            this.showToast(cleanText.substring(0, 45) + (cleanText.length > 45 ? '...' : ''));

            utterance.onend = () => {
                this.cleanup();
            };

            utterance.onerror = (e) => {
                console.warn('Audio playback info:', e);
                this.cleanup();
            };

            currentUtterance = utterance;
            window.speechSynthesis.speak(utterance);
        },

        /**
         * Memutar file audio (jika ada audioUrl) atau beralih ke TTS Web Speech API
         * @param {string} audioUrl URL path file audio (contoh: /assets/audio/uploads/...)
         * @param {string} fallbackText Teks Arab yang dilafalkan jika audioUrl kosong
         * @param {HTMLElement} btn Tombol yang memicu audio
         */
        playOrSpeak: function(audioUrl, fallbackText, btn = null) {
            this.stop();

            if (audioUrl && audioUrl.trim()) {
                const cleanUrl = audioUrl.trim();
                const audio = new Audio(cleanUrl);
                this._currentAudio = audio;

                if (btn) {
                    activeBtn = btn;
                    btn.classList.add('playing');
                }
                this.showToast((fallbackText || 'Audio Pelafalan').substring(0, 45));

                audio.onended = () => {
                    this.cleanup();
                };
                audio.onerror = (err) => {
                    console.warn('Gagal memuat file audio, beralih ke sintesis suara TTS:', err);
                    this.cleanup();
                    this.speak(fallbackText, btn);
                };
                audio.play().catch(e => {
                    console.warn('Audio play tertunda/diblokir browser, beralih ke TTS:', e);
                    this.cleanup();
                    this.speak(fallbackText, btn);
                });
            } else {
                this.speak(fallbackText, btn);
            }
        },

        /**
         * Menghentikan audio seketika
         */
        stop: function() {
            if (this._currentAudio) {
                try {
                    this._currentAudio.pause();
                    this._currentAudio.currentTime = 0;
                } catch(e) {}
                this._currentAudio = null;
            }
            if ('speechSynthesis' in window) {
                window.speechSynthesis.cancel();
            }
            this.cleanup();
        },

        /**
         * Memutar daftar elemen kosakata satu per satu
         * @param {NodeList} elements 
         */
        speakList: function(elements) {
            if (!elements || elements.length === 0) return;
            let index = 0;

            const playNext = () => {
                if (index >= elements.length) return;
                const el = elements[index];
                const text = el.innerText || el.textContent;
                const card = el.closest('.vocab-card');
                const btn = card ? card.querySelector('.btn-audio-circle') : null;

                this.speak(text, btn);

                currentUtterance.onend = () => {
                    this.cleanup();
                    index++;
                    setTimeout(playNext, 600); // jeda 600ms antar kata
                };
            };

            playNext();
        },

        cleanup: function() {
            if (activeBtn) {
                activeBtn.classList.remove('playing');
                activeBtn = null;
            }
            currentUtterance = null;
            this.hideToast();
        },

        showToast: function(title) {
            const toast = document.getElementById('audioToast');
            const txt = document.getElementById('toastText');
            if (toast && txt) {
                const spkIcon = window.Icons2D ? window.Icons2D.get('speaker', 15) : '';
                txt.innerHTML = `${spkIcon} <span>Memutar: ${title}</span>`;
                toast.classList.remove('hidden');
            }
        },

        hideToast: function() {
            const toast = document.getElementById('audioToast');
            if (toast) {
                toast.classList.add('hidden');
            }
        }
    };

    window.ArabicAudio = ArabicAudio;
})(window);
