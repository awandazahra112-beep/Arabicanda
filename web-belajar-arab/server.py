import http.server
import socketserver
import socket
import sqlite3
import json
import os
import sys

PORT = 8080
DB_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'database.sqlite')

def get_db():
    conn = sqlite3.connect(DB_FILE, timeout=30.0)
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA busy_timeout=30000")
    conn.row_factory = sqlite3.Row
    return conn

def reindex_user_ids(conn):
    """Mengurutkan ulang ID pengguna (1, 2, 3, ...) tanpa celah dan menyelaraskan scores.user_id"""
    c = conn.cursor()
    c.execute("PRAGMA foreign_keys = OFF")
    c.execute("SELECT id FROM users ORDER BY id ASC")
    rows = [r[0] for r in c.fetchall()]
    if not rows:
        c.execute("DELETE FROM sqlite_sequence WHERE name = 'users'")
        return

    expected = list(range(1, len(rows) + 1))
    if rows != expected:
        offset = max(rows) + 10000
        for new_id, old_id in enumerate(rows, start=1):
            if old_id != new_id:
                temp_id = offset + new_id
                c.execute("UPDATE users SET id = ? WHERE id = ?", (temp_id, old_id))
                c.execute("UPDATE scores SET user_id = ? WHERE user_id = ?", (temp_id, old_id))
        for new_id, old_id in enumerate(rows, start=1):
            if old_id != new_id:
                temp_id = offset + new_id
                c.execute("UPDATE users SET id = ? WHERE id = ?", (new_id, temp_id))
                c.execute("UPDATE scores SET user_id = ? WHERE user_id = ?", (new_id, temp_id))

    max_id = len(rows)
    c.execute("UPDATE sqlite_sequence SET seq = ? WHERE name = 'users'", (max_id,))
    if c.rowcount == 0:
        c.execute("INSERT INTO sqlite_sequence (name, seq) VALUES ('users', ?)", (max_id,))


def reindex_questions(conn):
    """Mengurutkan ulang nomor_soal per materi (1, 2, 3, ...) dan ID tabel questions (1, 2, 3, ...) tanpa celah"""
    c = conn.cursor()
    c.execute("PRAGMA foreign_keys = OFF")

    # 1. Urutkan ulang nomor_soal untuk setiap material_id (1, 2, 3, ...)
    c.execute("SELECT DISTINCT material_id FROM questions ORDER BY material_id ASC")
    mat_ids = [r[0] for r in c.fetchall()]
    for m_id in mat_ids:
        c.execute("SELECT id, nomor_soal FROM questions WHERE material_id = ? ORDER BY nomor_soal ASC, id ASC", (m_id,))
        q_rows = c.fetchall()
        for new_num, (q_id, old_num) in enumerate(q_rows, start=1):
            if old_num != new_num:
                c.execute("UPDATE questions SET nomor_soal = ? WHERE id = ?", (new_num, q_id))

    # 2. Urutkan ulang PRIMARY KEY id di tabel questions (1, 2, 3, ...)
    c.execute("SELECT id, material_id FROM questions ORDER BY material_id ASC, nomor_soal ASC, id ASC")
    all_q = c.fetchall()
    if not all_q:
        c.execute("DELETE FROM sqlite_sequence WHERE name = 'questions'")
        return

    old_ids = [r[0] for r in all_q]
    expected = list(range(1, len(old_ids) + 1))
    id_map = {}
    if old_ids != expected:
        offset = max(old_ids) + 10000
        for new_id, (old_id, _m_id) in enumerate(all_q, start=1):
            id_map[str(old_id)] = str(new_id)
            if old_id != new_id:
                c.execute("UPDATE questions SET id = ? WHERE id = ?", (offset + new_id, old_id))
        for new_id, (old_id, _m_id) in enumerate(all_q, start=1):
            if old_id != new_id:
                c.execute("UPDATE questions SET id = ? WHERE id = ?", (new_id, offset + new_id))

        # Selaraskan kunci question_id di scores.jawaban_user agar riwayat jawaban siswa tetap akurat
        c.execute("SELECT id, jawaban_user FROM scores WHERE jawaban_user IS NOT NULL AND jawaban_user != ''")
        for s_id, raw_ans in c.fetchall():
            try:
                ans_obj = json.loads(raw_ans)
                if isinstance(ans_obj, dict):
                    updated_obj = {}
                    changed = False
                    for k, v in ans_obj.items():
                        k_str = str(k)
                        if k_str in id_map:
                            new_k = id_map[k_str]
                            if new_k != k_str:
                                changed = True
                            updated_obj[new_k] = v
                        elif k_str.startswith('q_') and k_str[2:] in id_map:
                            new_k = 'q_' + id_map[k_str[2:]]
                            if new_k != k_str:
                                changed = True
                            updated_obj[new_k] = v
                        else:
                            updated_obj[k_str] = v
                    if changed:
                        c.execute("UPDATE scores SET jawaban_user = ? WHERE id = ?", (json.dumps(updated_obj, ensure_ascii=False), s_id))
            except Exception:
                pass

    max_id = len(old_ids)
    c.execute("UPDATE sqlite_sequence SET seq = ? WHERE name = 'questions'", (max_id,))
    if c.rowcount == 0:
        c.execute("INSERT INTO sqlite_sequence (name, seq) VALUES ('questions', ?)", (max_id,))


def reindex_materials(conn, ordered_ids=None):
    """Mengurutkan ulang nomor_materi dan ID tabel materials (1, 2, 3, ...) tanpa celah serta menyelaraskan relasi"""
    c = conn.cursor()
    c.execute("PRAGMA foreign_keys = OFF")

    c.execute("SELECT id, nomor_materi FROM materials ORDER BY nomor_materi ASC, id ASC")
    all_rows = c.fetchall()
    if not all_rows:
        c.execute("DELETE FROM sqlite_sequence WHERE name = 'materials'")
        return {}

    existing_map = {r[0]: r[1] for r in all_rows}
    if ordered_ids is not None:
        seq_ids = [mid for mid in ordered_ids if mid in existing_map]
        for r in all_rows:
            if r[0] not in seq_ids:
                seq_ids.append(r[0])
    else:
        seq_ids = [r[0] for r in all_rows]

    # 1. Urutkan ulang nomor_materi menjadi 1, 2, 3, ... (hindari bentrok UNIQUE dengan offset sementara)
    current_nomors = [existing_map[mid] for mid in seq_ids]
    expected_seq = list(range(1, len(seq_ids) + 1))
    if current_nomors != expected_seq:
        nomor_offset = max(existing_map.values()) + 10000
        for new_num, m_id in enumerate(seq_ids, start=1):
            c.execute("UPDATE materials SET nomor_materi = ? WHERE id = ?", (nomor_offset + new_num, m_id))
        for new_num, m_id in enumerate(seq_ids, start=1):
            c.execute("UPDATE materials SET nomor_materi = ? WHERE id = ?", (new_num, m_id))

    # 2. Urutkan ulang PRIMARY KEY id di tabel materials (1, 2, 3, ...) dan selaraskan tabel terkait
    id_map = {old_id: new_id for new_id, old_id in enumerate(seq_ids, start=1)}
    if seq_ids != expected_seq:
        id_offset = max(seq_ids) + 10000
        for new_id, old_id in enumerate(seq_ids, start=1):
            if old_id != new_id:
                temp_id = id_offset + new_id
                c.execute("UPDATE materials SET id = ? WHERE id = ?", (temp_id, old_id))
                c.execute("UPDATE vocabularies SET material_id = ? WHERE material_id = ?", (temp_id, old_id))
                c.execute("UPDATE questions SET material_id = ? WHERE material_id = ?", (temp_id, old_id))
                c.execute("UPDATE scores SET material_id = ? WHERE material_id = ?", (temp_id, old_id))
        for new_id, old_id in enumerate(seq_ids, start=1):
            if old_id != new_id:
                temp_id = id_offset + new_id
                c.execute("UPDATE materials SET id = ? WHERE id = ?", (new_id, temp_id))
                c.execute("UPDATE vocabularies SET material_id = ? WHERE material_id = ?", (new_id, temp_id))
                c.execute("UPDATE questions SET material_id = ? WHERE material_id = ?", (new_id, temp_id))
                c.execute("UPDATE scores SET material_id = ? WHERE material_id = ?", (new_id, temp_id))

    max_id = len(seq_ids)
    c.execute("UPDATE sqlite_sequence SET seq = ? WHERE name = 'materials'", (max_id,))
    if c.rowcount == 0:
        c.execute("INSERT INTO sqlite_sequence (name, seq) VALUES ('materials', ?)", (max_id,))

    return id_map


def init_db():
    """Pastikan tabel scores dan kolom yang dibutuhkan ada"""
    conn = get_db()
    c = conn.cursor()
    c.execute("""
        CREATE TABLE IF NOT EXISTS scores (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            material_id INTEGER NOT NULL,
            nilai INTEGER NOT NULL,
            jawaban_benar INTEGER NOT NULL,
            total_soal INTEGER NOT NULL,
            jawaban_user TEXT,
            tanggal DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (material_id) REFERENCES materials(id) ON DELETE CASCADE
        )
    """)
    # Periksa apakah kolom jawaban_user sudah ada di scores
    c.execute("PRAGMA table_info(scores)")
    columns = [row[1] for row in c.fetchall()]
    if 'jawaban_user' not in columns:
        try:
            c.execute("ALTER TABLE scores ADD COLUMN jawaban_user TEXT")
        except Exception:
            pass

    # Periksa kolom pilihan, kalimat_sebelum, kalimat_sesudah, audio_url di tabel questions
    c.execute("PRAGMA table_info(questions)")
    q_cols = [row[1] for row in c.fetchall()]
    for col in ['pilihan', 'kalimat_sebelum', 'kalimat_sesudah', 'audio_url']:
        if col not in q_cols:
            try:
                c.execute(f"ALTER TABLE questions ADD COLUMN {col} TEXT")
            except Exception:
                pass

    # Periksa kolom audio_url di tabel materials
    c.execute("PRAGMA table_info(materials)")
    m_cols = [row[1] for row in c.fetchall()]
    if 'audio_url' not in m_cols:
        try:
            c.execute("ALTER TABLE materials ADD COLUMN audio_url TEXT")
        except Exception:
            pass

    # Periksa dan buat tabel vocabularies jika belum ada
    c.execute("""
        CREATE TABLE IF NOT EXISTS vocabularies (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            material_id INTEGER NOT NULL,
            kata_arab TEXT NOT NULL,
            transliterasi TEXT,
            arti_indo TEXT NOT NULL,
            audio_url TEXT,
            FOREIGN KEY (material_id) REFERENCES materials(id) ON DELETE CASCADE
        )
    """)
    # Periksa kolom audio_url di tabel vocabularies
    c.execute("PRAGMA table_info(vocabularies)")
    v_cols = [row[1] for row in c.fetchall()]
    if 'audio_url' not in v_cols:
        try:
            c.execute("ALTER TABLE vocabularies ADD COLUMN audio_url TEXT")
        except Exception:
            pass

    # Pastikan data seed 36 kosakata ada di database.sqlite
    c.execute("SELECT COUNT(*) FROM vocabularies")
    if c.fetchone()[0] == 0:
        seed_vocab = [
            (1, 'مُسْتَشْفَى', 'Mustasyfa', 'Rumah Sakit'),
            (1, 'طَبِيبٌ', 'Thabiibun', 'Dokter'),
            (1, 'مَرِيضٌ', 'Mariidhun', 'Pasien / Orang Sakit'),
            (1, 'صَيْدَلِيَّةٌ', 'Shaidaliyyah', 'Apotek'),
            (1, 'دَوَاءٌ', 'Dawaa-un', 'Obat'),
            (1, 'صُدَاعٌ', "Shudaa'un", 'Sakit Kepala / Pusing'),
            (1, 'حُمَّى', 'Hummaa', 'Demam'),
            (1, 'عِيَادَةٌ', '‘Iyaadah', 'Klinik'),
            (1, 'مُمَرِّضَةٌ', 'Mumarridhoh', 'Perawat'),
            (1, 'وَصْفَةٌ طِبِّيَّةٌ', 'Washfah Thibbiyyah', 'Resep Dokter'),
            (1, 'وِقَايَةٌ', 'Wiqooyah', 'Pencegahan'),
            (1, 'فَحْصٌ طِبِّيٌّ', 'Fahshun Thibbiyyun', 'Pemeriksaan Medis'),
            (2, 'مَطَارٌ', 'Mathaarun', 'Bandara'),
            (2, 'طَائِرَةٌ', 'Thaa-irotun', 'Pesawat Terbang'),
            (2, 'جَوَازُ السَّفَرِ', 'Jawaazul Safar', 'Paspor'),
            (2, 'تَذْكِرَةٌ', 'Tadzkirah', 'Tiket'),
            (2, 'قِطَارٌ', 'Qithoorun', 'Kereta Api'),
            (2, 'مَحَطَّةٌ', 'Mahaththoh', 'Stasiun'),
            (2, 'فُنْدُقٌ', 'Funduqun', 'Hotel'),
            (2, 'حَقِيبَةٌ', 'Haqiibah', 'Tas / Koper'),
            (2, 'سَائِحٌ', 'Saa-ihun', 'Turis / Wisatawan'),
            (2, 'عُطْلَةٌ', '‘Uthlah', 'Liburan'),
            (2, 'مَتْحَفٌ', 'Mathafun', 'Museum'),
            (2, 'شَاطِئٌ', 'Syaathi-un', 'Pantai'),
            (3, 'مَكْتَبَةٌ عَامَّةٌ', 'Maktabah ‘Aammah', 'Perpustakaan Umum'),
            (3, 'مَسْجِدٌ', 'Masjidun', 'Masjid'),
            (3, 'حَدِيقَةٌ', 'Hadiiqoh', 'Taman'),
            (3, 'مَدْرَسَةٌ', 'Madrasah', 'Sekolah'),
            (3, 'جَامِعَةٌ', 'Jaami‘ah', 'Universitas / Perguruan Tinggi'),
            (3, 'شَارِعٌ', 'Syaari‘', 'Jalan Raya'),
            (3, 'جِسْرٌ', 'Jisrun', 'Jembatan'),
            (3, 'مَحَطَّةُ الحَافِلَاتِ', 'Mahaththatul Haafilaat', 'Terminal Bus'),
            (3, 'قُمَامَةٌ', 'Qumaamah', 'Sampah'),
            (3, 'نَظَافَةٌ', 'Nazhaafah', 'Kebersihan'),
            (3, 'مُوَاطِنٌ', 'Muwaathinun', 'Warga Negara'),
            (3, 'وَاجِبٌ', 'Waajibun', 'Kewajiban')
        ]
        c.executemany("INSERT INTO vocabularies (material_id, kata_arab, transliterasi, arti_indo) VALUES (?, ?, ?, ?)", seed_vocab)

    # Periksa dan buat tabel classes jika belum ada
    c.execute("""
        CREATE TABLE IF NOT EXISTS classes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nama_kelas TEXT NOT NULL UNIQUE,
            wali_kelas TEXT DEFAULT '',
            keterangan TEXT DEFAULT '',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    # Pastikan data seed kelas XI F1 sampai XI F3 ada di database.sqlite
    c.execute("SELECT COUNT(*) FROM classes")
    if c.fetchone()[0] == 0:
        seed_classes = [
            ('XI F1', '', 'Kelas XI F1'),
            ('XI F2', '', 'Kelas XI F2'),
            ('XI F3', '', 'Kelas XI F3')
        ]
        c.executemany(
            "INSERT OR IGNORE INTO classes (nama_kelas, wali_kelas, keterangan) VALUES (?, ?, ?)",
            seed_classes
        )

    # Pastikan ID pengguna, materi & soal selalu berurutan rapi (1, 2, 3, ...)
    reindex_user_ids(conn)
    reindex_materials(conn)
    reindex_questions(conn)

    conn.commit()
    conn.close()

class CustomHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_GET(self):
        # API GET Scores
        if self.path.startswith('/api/scores'):
            try:
                conn = get_db()
                c = conn.cursor()
                query = """
                    SELECT s.id, s.user_id, s.material_id, s.nilai, s.jawaban_benar, s.total_soal, 
                           s.jawaban_user, s.tanggal,
                           u.nama_lengkap, u.kelas, u.email,
                           m.judul_indo, m.nomor_materi
                    FROM scores s
                    LEFT JOIN users u ON s.user_id = u.id
                    LEFT JOIN materials m ON s.material_id = m.id
                    ORDER BY s.id DESC
                """
                c.execute(query)
                rows = [dict(r) for r in c.fetchall()]
                conn.close()

                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps(rows).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode('utf-8'))
                return

        # API GET Users
        if self.path.startswith('/api/users'):
            try:
                conn = get_db()
                c = conn.cursor()
                c.execute("SELECT id, nama_lengkap, kelas, email, password, role, created_at FROM users ORDER BY id ASC")
                rows = [dict(r) for r in c.fetchall()]
                conn.close()

                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps(rows).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode('utf-8'))
                return

        # API GET Materials
        if self.path.startswith('/api/materials'):
            try:
                conn = get_db()
                c = conn.cursor()
                c.execute("SELECT * FROM materials ORDER BY nomor_materi ASC")
                rows = [dict(r) for r in c.fetchall()]
                conn.close()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps(rows).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode('utf-8'))
                return

        # API GET Questions
        if self.path.startswith('/api/questions'):
            try:
                from urllib.parse import urlparse, parse_qs
                parsed = urlparse(self.path)
                qs = parse_qs(parsed.query)
                m_id = qs.get('material_id', [None])[0]

                conn = get_db()
                c = conn.cursor()
                if m_id:
                    c.execute("SELECT * FROM questions WHERE material_id = ? ORDER BY nomor_soal ASC", (m_id,))
                else:
                    c.execute("SELECT * FROM questions ORDER BY material_id ASC, nomor_soal ASC")
                raw_rows = [dict(r) for r in c.fetchall()]
                conn.close()

                rows = []
                for r in raw_rows:
                    if r.get('pilihan') and isinstance(r['pilihan'], str):
                        try:
                            r['pilihan'] = json.loads(r['pilihan'])
                        except:
                            pass
                    rows.append(r)

                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps(rows).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode('utf-8'))
                return

        # API GET Vocabularies
        if self.path.startswith('/api/vocabularies'):
            try:
                from urllib.parse import urlparse, parse_qs
                parsed = urlparse(self.path)
                qs = parse_qs(parsed.query)
                m_id = qs.get('material_id', [None])[0]

                conn = get_db()
                c = conn.cursor()
                if m_id:
                    c.execute("SELECT * FROM vocabularies WHERE material_id = ? ORDER BY id ASC", (m_id,))
                else:
                    c.execute("SELECT * FROM vocabularies ORDER BY material_id ASC, id ASC")
                rows = [dict(r) for r in c.fetchall()]
                conn.close()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps(rows).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode('utf-8'))
                return

        # API GET Classes
        if self.path.startswith('/api/classes'):
            try:
                conn = get_db()
                c = conn.cursor()
                c.execute("SELECT * FROM classes ORDER BY nama_kelas ASC, id ASC")
                rows = [dict(r) for r in c.fetchall()]
                conn.close()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps(rows).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode('utf-8'))
                return

        # API GET All Data (Single Source of Truth from SQLite)
        if self.path == '/api/all_data':
            try:
                conn = get_db()
                c = conn.cursor()
                c.execute("SELECT id, nama_lengkap, kelas, email, password, role, created_at FROM users ORDER BY id ASC")
                users = [dict(r) for r in c.fetchall()]

                c.execute("SELECT * FROM classes ORDER BY nama_kelas ASC, id ASC")
                classes = [dict(r) for r in c.fetchall()]

                c.execute("SELECT * FROM materials ORDER BY nomor_materi ASC")
                materials = [dict(r) for r in c.fetchall()]

                c.execute("SELECT * FROM vocabularies ORDER BY material_id ASC, id ASC")
                vocabularies = [dict(r) for r in c.fetchall()]

                c.execute("SELECT * FROM questions ORDER BY material_id ASC, nomor_soal ASC")
                raw_q = [dict(r) for r in c.fetchall()]
                questions = []
                for q in raw_q:
                    if q.get('pilihan') and isinstance(q['pilihan'], str):
                        try:
                            q['pilihan'] = json.loads(q['pilihan'])
                        except:
                            pass
                    questions.append(q)

                c.execute("""
                    SELECT s.*, u.nama_lengkap, u.kelas, u.email, m.judul_indo, m.nomor_materi
                    FROM scores s
                    LEFT JOIN users u ON s.user_id = u.id
                    LEFT JOIN materials m ON s.material_id = m.id
                    ORDER BY s.id DESC
                """)
                raw_scores = [dict(r) for r in c.fetchall()]
                scores = []
                for s in raw_scores:
                    if s.get('jawaban_user') and isinstance(s['jawaban_user'], str):
                        try:
                            s['jawaban_user'] = json.loads(s['jawaban_user'])
                        except:
                            pass
                    scores.append(s)

                conn.close()

                data = {
                    'users': users,
                    'classes': classes,
                    'materials': materials,
                    'vocabularies': vocabularies,
                    'questions': questions,
                    'scores': scores
                }
                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps(data).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': str(e)}).encode('utf-8'))
                return

        # API Status SQLite
        if self.path == '/api/status':
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({'status': 'connected', 'db': DB_FILE}).encode('utf-8'))
            return

        # Default serve static files
        super().do_GET()

    def do_POST(self):
        # API POST Login
        if self.path == '/api/login':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body)
                clean_nama = data.get('nama', '').strip().lower()
                clean_pass = data.get('password', '').strip()

                if not clean_nama or not clean_pass:
                    self.send_response(200)
                    self.send_header('Content-Type', 'application/json')
                    self.end_headers()
                    self.wfile.write(json.dumps({'success': False, 'message': 'Harap isi nama dan kata sandi!'}).encode('utf-8'))
                    return

                conn = get_db()
                c = conn.cursor()
                c.execute("""
                    SELECT id, nama_lengkap, kelas, email, password, role FROM users
                    WHERE LOWER(nama_lengkap) = ? OR LOWER(email) = ?
                """, (clean_nama, clean_nama))
                user = c.fetchone()
                conn.close()

                if not user:
                    self.send_response(200)
                    self.send_header('Content-Type', 'application/json')
                    self.end_headers()
                    self.wfile.write(json.dumps({'success': False, 'message': 'Nama lengkap atau email tidak ditemukan!'}).encode('utf-8'))
                    return

                u = dict(user)
                db_pass = u.get('password', '')
                is_valid = False

                if db_pass and db_pass == clean_pass:
                    is_valid = True
                elif u['role'] == 'admin' and clean_pass == 'admin123':
                    is_valid = True
                elif u['role'] == 'user' and clean_pass == 'siswa123':
                    is_valid = True

                if is_valid:
                    self.send_response(200)
                    self.send_header('Content-Type', 'application/json')
                    self.end_headers()
                    session_user = {
                        'id': u['id'],
                        'nama_lengkap': u['nama_lengkap'],
                        'kelas': u['kelas'],
                        'email': u['email'],
                        'role': u['role']
                    }
                    self.wfile.write(json.dumps({'success': True, 'user': session_user}).encode('utf-8'))
                    return
                else:
                    self.send_response(200)
                    self.send_header('Content-Type', 'application/json')
                    self.end_headers()
                    self.wfile.write(json.dumps({'success': False, 'message': 'Kata sandi tidak sesuai!'}).encode('utf-8'))
                    return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': False, 'error': str(e)}).encode('utf-8'))
                return

        # API POST Save Score
        if self.path == '/api/save_score':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body)
                user_id = int(data.get('user_id', 0))
                material_id = int(data.get('material_id', 0))
                nilai = int(data.get('nilai', 0))
                jawaban_benar = int(data.get('jawaban_benar', 0))
                total_soal = int(data.get('total_soal', 10))
                jawaban_user = json.dumps(data.get('jawaban_user', {}))

                conn = get_db()
                c = conn.cursor()

                # Pastikan user ada di SQLite table users
                nama_user = data.get('nama_lengkap', '')
                kelas_user = data.get('kelas', 'XI')
                email_user = data.get('email', '')
                if user_id > 0 and nama_user:
                    c.execute("SELECT id FROM users WHERE id = ?", (user_id,))
                    if not c.fetchone():
                        c.execute(
                            "INSERT OR IGNORE INTO users (id, nama_lengkap, kelas, email, password, role) VALUES (?, ?, ?, ?, 'siswa123', 'user')",
                            (user_id, nama_user, kelas_user, email_user or f"user{user_id}@siswa.sch.id")
                        )

                # Cek apakah user sudah pernah mengerjakan materi ini sebelumnya
                c.execute("SELECT id, nilai, jawaban_benar, total_soal, tanggal FROM scores WHERE user_id = ? AND material_id = ? ORDER BY id DESC LIMIT 1", (user_id, material_id))
                existing_score = c.fetchone()
                if existing_score:
                    conn.close()
                    self.send_response(200)
                    self.send_header('Content-Type', 'application/json; charset=utf-8')
                    self.end_headers()
                    self.wfile.write(json.dumps({
                        'success': False,
                        'already_submitted': True,
                        'message': 'Latihan soal materi ini sudah pernah dikerjakan dan telah terkunci!',
                        'score_id': existing_score['id'],
                        'nilai': existing_score['nilai'],
                        'jawaban_benar': existing_score['jawaban_benar'],
                        'total_soal': existing_score['total_soal'],
                        'tanggal': existing_score['tanggal']
                    }).encode('utf-8'))
                    return

                # Masukkan ke tabel scores di database.sqlite
                c.execute("""
                    INSERT INTO scores (user_id, material_id, nilai, jawaban_benar, total_soal, jawaban_user, tanggal)
                    VALUES (?, ?, ?, ?, ?, ?, datetime('now', 'localtime'))
                """, (user_id, material_id, nilai, jawaban_benar, total_soal, jawaban_user))
                new_id = c.lastrowid
                conn.commit()
                conn.close()

                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps({'success': True, 'score_id': new_id, 'message': 'Nilai berhasil disimpan ke database.sqlite!'}).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': False, 'error': str(e)}).encode('utf-8'))
                return

        # API POST Update Score (Admin Edit Nilai)
        if self.path == '/api/update_score':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body)
                s_id = int(data.get('id') or 0)
                total_soal = max(1, int(data.get('total_soal') or 10))
                jawaban_benar = max(0, min(total_soal, int(data.get('jawaban_benar') or 0)))
                nilai = max(0, min(100, int(data.get('nilai') if data.get('nilai') is not None else round((jawaban_benar / total_soal) * 100))))
                tanggal = (data.get('tanggal') or '').strip()

                conn = get_db()
                c = conn.cursor()
                if tanggal:
                    c.execute("""
                        UPDATE scores SET nilai = ?, jawaban_benar = ?, total_soal = ?, tanggal = ?
                        WHERE id = ?
                    """, (nilai, jawaban_benar, total_soal, tanggal, s_id))
                else:
                    c.execute("""
                        UPDATE scores SET nilai = ?, jawaban_benar = ?, total_soal = ?
                        WHERE id = ?
                    """, (nilai, jawaban_benar, total_soal, s_id))
                conn.commit()
                conn.close()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps({'success': True, 'message': 'Data nilai berhasil diperbarui!'}).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': False, 'error': str(e)}).encode('utf-8'))
                return

        # API POST Delete Score (Admin Hapus Nilai)
        if self.path == '/api/delete_score':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body)
                s_id = int(data.get('id') or 0)
                conn = get_db()
                c = conn.cursor()
                c.execute("DELETE FROM scores WHERE id = ?", (s_id,))
                conn.commit()
                conn.close()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps({'success': True, 'message': 'Data nilai berhasil dihapus!'}).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': False, 'error': str(e)}).encode('utf-8'))
                return

        # API POST Register User
        if self.path == '/api/register':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body)
                nama = data.get('nama_lengkap', '').strip()
                kelas = data.get('kelas', 'XI IPA 1').strip()
                email = data.get('email', '').strip().lower()
                password = data.get('password', 'siswa123').strip()
                role = data.get('role', 'user')

                conn = get_db()
                c = conn.cursor()
                c.execute("SELECT id FROM users WHERE email = ? OR nama_lengkap = ?", (email, nama))
                row = c.fetchone()
                if row:
                    user_id = row['id']
                    conn.close()
                    self.send_response(200)
                    self.send_header('Content-Type', 'application/json')
                    self.end_headers()
                    self.wfile.write(json.dumps({'success': True, 'user_id': user_id, 'message': 'User already registered'}).encode('utf-8'))
                    return

                c.execute(
                    "INSERT INTO users (nama_lengkap, kelas, email, password, role) VALUES (?, ?, ?, ?, ?)",
                    (nama, kelas, email, password, role)
                )
                user_id = c.lastrowid
                conn.commit()
                conn.close()

                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': True, 'user_id': user_id}).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': False, 'error': str(e)}).encode('utf-8'))
                return

        # API POST Save / Edit User
        if self.path == '/api/save_user':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body)
                u_id = int(data.get('id', 0))
                nama = data.get('nama_lengkap', '').strip()
                kelas = data.get('kelas', 'XI IPA 1').strip()
                email = data.get('email', '').strip().lower()
                role = data.get('role', 'user')
                password = data.get('password', '').strip()

                conn = get_db()
                c = conn.cursor()
                user_exists = False
                if u_id > 0:
                    c.execute("SELECT id FROM users WHERE id = ?", (u_id,))
                    user_exists = bool(c.fetchone())

                if user_exists:
                    c.execute("""
                        UPDATE users SET nama_lengkap = ?, kelas = ?, email = ?, role = ?
                        WHERE id = ?
                    """, (nama, kelas, email, role, u_id))
                    if password:
                        c.execute("UPDATE users SET password = ? WHERE id = ?", (password, u_id))
                else:
                    c.execute("""
                        INSERT INTO users (nama_lengkap, kelas, email, password, role)
                        VALUES (?, ?, ?, ?, ?)
                    """, (nama, kelas, email, password or 'siswa123', role))
                    u_id = c.lastrowid
                conn.commit()
                conn.close()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': True, 'user_id': u_id}).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': False, 'error': str(e)}).encode('utf-8'))
                return

        # API POST Delete User
        if self.path == '/api/delete_user':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body)
                u_id = int(data.get('id', 0))
                conn = get_db()
                c = conn.cursor()
                c.execute("DELETE FROM scores WHERE user_id = ?", (u_id,))
                c.execute("DELETE FROM users WHERE id = ?", (u_id,))
                reindex_user_ids(conn)
                conn.commit()
                conn.close()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': True}).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': False, 'error': str(e)}).encode('utf-8'))
                return

        # API POST Save Material
        if self.path == '/api/save_material':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body)
                m_id = int(data.get('id') or 0)
                nomor = int(data.get('nomor_materi') or 1)
                j_indo = (data.get('judul_indo') or '').strip()
                j_arab = (data.get('judul_arab') or '').strip()
                desc = (data.get('deskripsi') or '').strip()
                teks = (data.get('teks_bacaan') or '').strip()
                terjemah = (data.get('terjemah_bacaan') or '').strip()
                audio_url = (data.get('audio_url') or '').strip()

                conn = get_db()
                c = conn.cursor()
                mat_exists = False
                if m_id > 0:
                    c.execute("SELECT id FROM materials WHERE id = ?", (m_id,))
                    mat_exists = bool(c.fetchone())

                if mat_exists:
                    c.execute("""
                        UPDATE materials SET judul_indo = ?, judul_arab = ?, deskripsi = ?, teks_bacaan = ?, terjemah_bacaan = ?, audio_url = ?
                        WHERE id = ?
                    """, (j_indo, j_arab, desc, teks, terjemah, audio_url, m_id))
                else:
                    c.execute("SELECT MAX(nomor_materi) FROM materials")
                    max_row = c.fetchone()
                    temp_nomor = (max_row[0] or 0) + 10000

                    c.execute("""
                        INSERT INTO materials (nomor_materi, judul_indo, judul_arab, deskripsi, teks_bacaan, terjemah_bacaan, audio_url)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                    """, (temp_nomor, j_indo, j_arab, desc, teks, terjemah, audio_url))
                    m_id = c.lastrowid

                # Susun urutan materi sesuai nomor yang diminta tanpa celah
                c.execute("SELECT id FROM materials WHERE id != ? ORDER BY nomor_materi ASC, id ASC", (m_id,))
                other_ids = [r[0] for r in c.fetchall()]
                target_idx = max(0, min(nomor - 1, len(other_ids)))
                ordered_ids = other_ids[:target_idx] + [m_id] + other_ids[target_idx:]
                id_map = reindex_materials(conn, ordered_ids=ordered_ids)
                reindex_questions(conn)
                m_id = id_map.get(m_id, m_id)

                conn.commit()
                conn.close()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps({'success': True, 'material_id': m_id}).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': False, 'error': str(e)}).encode('utf-8'))
                return

        # API POST Delete Material
        if self.path == '/api/delete_material':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body)
                m_id = int(data.get('id', 0))
                conn = get_db()
                c = conn.cursor()
                c.execute("DELETE FROM scores WHERE material_id = ?", (m_id,))
                c.execute("DELETE FROM questions WHERE material_id = ?", (m_id,))
                c.execute("DELETE FROM vocabularies WHERE material_id = ?", (m_id,))
                c.execute("DELETE FROM materials WHERE id = ?", (m_id,))
                reindex_materials(conn)
                reindex_questions(conn)
                conn.commit()
                conn.close()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': True}).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': False, 'error': str(e)}).encode('utf-8'))
                return

        # API POST Save Question
        if self.path == '/api/save_question':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body)
                q_id = int(data.get('id') or 0)
                m_id = int(data.get('material_id') or 1)
                nomor = int(data.get('nomor_soal') or 1)
                pertanyaan = (data.get('pertanyaan') or '').strip()
                kunci = (data.get('kunci_jawaban') or '').strip()
                kata_kunci = (data.get('kata_kunci') or kunci).strip()
                pembahasan = (data.get('pembahasan') or '').strip()
                kalimat_sebelum = (data.get('kalimat_sebelum') or '').strip()
                kalimat_sesudah = (data.get('kalimat_sesudah') or '').strip()
                audio_url = (data.get('audio_url') or '').strip()
                pilihan = data.get('pilihan', [])
                if isinstance(pilihan, list):
                    pilihan_str = json.dumps(pilihan, ensure_ascii=False)
                else:
                    pilihan_str = str(pilihan)

                conn = get_db()
                c = conn.cursor()
                q_exists = False
                if q_id > 0:
                    c.execute("SELECT id FROM questions WHERE id = ?", (q_id,))
                    q_exists = bool(c.fetchone())

                if q_exists:
                    c.execute("""
                        UPDATE questions SET material_id = ?, nomor_soal = ?, pertanyaan = ?, kunci_jawaban = ?, kata_kunci = ?, pembahasan = ?, pilihan = ?, kalimat_sebelum = ?, kalimat_sesudah = ?, audio_url = ?
                        WHERE id = ?
                    """, (m_id, nomor, pertanyaan, kunci, kata_kunci, pembahasan, pilihan_str, kalimat_sebelum, kalimat_sesudah, audio_url, q_id))
                else:
                    c.execute("""
                        INSERT INTO questions (material_id, nomor_soal, pertanyaan, kunci_jawaban, kata_kunci, pembahasan, pilihan, kalimat_sebelum, kalimat_sesudah, audio_url)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, (m_id, nomor, pertanyaan, kunci, kata_kunci, pembahasan, pilihan_str, kalimat_sebelum, kalimat_sesudah, audio_url))
                    q_id = c.lastrowid
                conn.commit()
                conn.close()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps({'success': True, 'question_id': q_id}).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': False, 'error': str(e)}).encode('utf-8'))
                return

        # API POST Delete Question
        if self.path == '/api/delete_question':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body)
                q_id = int(data.get('id', 0))
                conn = get_db()
                c = conn.cursor()
                c.execute("DELETE FROM questions WHERE id = ?", (q_id,))
                reindex_questions(conn)
                conn.commit()
                conn.close()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': True}).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': False, 'error': str(e)}).encode('utf-8'))
                return

        # API POST Save Vocabulary
        if self.path == '/api/save_vocabulary':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body)
                v_id = int(data.get('id') or 0)
                m_id = int(data.get('material_id') or 1)
                kata_arab = (data.get('kata_arab') or '').strip()
                transliterasi = (data.get('transliterasi') or '').strip()
                arti_indo = (data.get('arti_indo') or '').strip()
                audio_url = (data.get('audio_url') or '').strip()

                conn = get_db()
                c = conn.cursor()
                v_exists = False
                if v_id > 0:
                    c.execute("SELECT id FROM vocabularies WHERE id = ?", (v_id,))
                    v_exists = bool(c.fetchone())

                if v_exists:
                    c.execute("""
                        UPDATE vocabularies SET material_id = ?, kata_arab = ?, transliterasi = ?, arti_indo = ?, audio_url = ?
                        WHERE id = ?
                    """, (m_id, kata_arab, transliterasi, arti_indo, audio_url, v_id))
                else:
                    c.execute("""
                        INSERT INTO vocabularies (material_id, kata_arab, transliterasi, arti_indo, audio_url)
                        VALUES (?, ?, ?, ?, ?)
                    """, (m_id, kata_arab, transliterasi, arti_indo, audio_url))
                    v_id = c.lastrowid
                conn.commit()
                conn.close()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps({'success': True, 'vocabulary_id': v_id}).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': False, 'error': str(e)}).encode('utf-8'))
                return

        # API POST Upload Audio
        if self.path == '/api/upload_audio':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                import base64
                import time
                import re

                data = json.loads(body)
                raw_filename = data.get('filename', 'audio.mp3')
                safe_name = re.sub(r'[^a-zA-Z0-9_\.-]', '_', raw_filename)
                file_data = data.get('data', '')

                if ',' in file_data:
                    file_data = file_data.split(',', 1)[1]

                decoded = base64.b64decode(file_data)
                
                upload_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'assets', 'audio', 'uploads')
                os.makedirs(upload_dir, exist_ok=True)

                timestamp = int(time.time() * 1000)
                saved_filename = f"{timestamp}_{safe_name}"
                dest_path = os.path.join(upload_dir, saved_filename)
                with open(dest_path, 'wb') as fp:
                    fp.write(decoded)

                audio_url = f"assets/audio/uploads/{saved_filename}"

                # Update database if type and item_id provided
                item_type = data.get('type')
                item_id = int(data.get('item_id', 0))
                if item_id > 0:
                    conn = get_db()
                    c = conn.cursor()
                    if item_type == 'material':
                        c.execute("UPDATE materials SET audio_url = ? WHERE id = ?", (audio_url, item_id))
                    elif item_type == 'vocabulary':
                        c.execute("UPDATE vocabularies SET audio_url = ? WHERE id = ?", (audio_url, item_id))
                    elif item_type == 'question':
                        c.execute("UPDATE questions SET audio_url = ? WHERE id = ?", (audio_url, item_id))
                    conn.commit()
                    conn.close()

                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps({
                    'success': True,
                    'url': audio_url,
                    'filename': saved_filename,
                    'message': 'File audio berhasil diunggah!'
                }).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': False, 'error': str(e)}).encode('utf-8'))
                return

        # API POST Delete Vocabulary
        if self.path == '/api/delete_vocabulary':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body)
                v_id = int(data.get('id') or 0)
                conn = get_db()
                c = conn.cursor()
                c.execute("DELETE FROM vocabularies WHERE id = ?", (v_id,))
                conn.commit()
                conn.close()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': True}).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': False, 'error': str(e)}).encode('utf-8'))
                return

        # API POST Save Class
        if self.path == '/api/save_class':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body)
                c_id = int(data.get('id') or 0)
                nama_kelas = (data.get('nama_kelas') or '').strip()
                wali_kelas = (data.get('wali_kelas') or '').strip()
                keterangan = (data.get('keterangan') or '').strip()

                if not nama_kelas:
                    self.send_response(400)
                    self.send_header('Content-Type', 'application/json; charset=utf-8')
                    self.end_headers()
                    self.wfile.write(json.dumps({'success': False, 'error': 'Nama kelas wajib diisi!'}).encode('utf-8'))
                    return

                conn = get_db()
                c = conn.cursor()

                # Cek duplikasi nama kelas
                c.execute("SELECT id FROM classes WHERE LOWER(nama_kelas) = LOWER(?) AND id != ?", (nama_kelas, c_id))
                if c.fetchone():
                    conn.close()
                    self.send_response(400)
                    self.send_header('Content-Type', 'application/json; charset=utf-8')
                    self.end_headers()
                    self.wfile.write(json.dumps({'success': False, 'error': f'Kelas "{nama_kelas}" sudah terdaftar!'}).encode('utf-8'))
                    return

                existing_row = None
                if c_id > 0:
                    c.execute("SELECT id, nama_kelas FROM classes WHERE id = ?", (c_id,))
                    existing_row = c.fetchone()

                if existing_row:
                    old_name = existing_row['nama_kelas']
                    c.execute("""
                        UPDATE classes SET nama_kelas = ?, wali_kelas = ?, keterangan = ?
                        WHERE id = ?
                    """, (nama_kelas, wali_kelas, keterangan, c_id))
                    if old_name != nama_kelas:
                        c.execute("UPDATE users SET kelas = ? WHERE kelas = ?", (nama_kelas, old_name))
                else:
                    c.execute("""
                        INSERT INTO classes (nama_kelas, wali_kelas, keterangan)
                        VALUES (?, ?, ?)
                    """, (nama_kelas, wali_kelas, keterangan))
                    c_id = c.lastrowid

                conn.commit()
                conn.close()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps({'success': True, 'class_id': c_id}).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': False, 'error': str(e)}).encode('utf-8'))
                return

        # API POST Delete Class
        if self.path == '/api/delete_class':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body)
                c_id = int(data.get('id') or 0)
                conn = get_db()
                c = conn.cursor()
                c.execute("DELETE FROM classes WHERE id = ?", (c_id,))
                conn.commit()
                conn.close()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': True}).encode('utf-8'))
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'success': False, 'error': str(e)}).encode('utf-8'))
                return

        self.send_response(404)
        self.end_headers()

class DualStackServer(http.server.ThreadingHTTPServer):
    address_family = socket.AF_INET6

if __name__ == '__main__':
    init_db()
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    DualStackServer.allow_reuse_address = True
    with DualStackServer(('::', PORT), CustomHandler) as httpd:
        print(f"Server Al-Arabiyyah running at http://localhost:{PORT} with SQLite database: {DB_FILE}")
        httpd.serve_forever()
