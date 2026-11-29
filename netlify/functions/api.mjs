import { getStore } from '@netlify/blobs';
import fs from 'node:fs';
import path from 'node:path';

const DB_STORE_NAME = 'al-arabiyyah-db';
const AUDIO_STORE_NAME = 'al-arabiyyah-audio';
const DB_KEY = 'database_v1';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-cache, no-store, must-revalidate',
  'Pragma': 'no-cache',
  'Expires': '0',
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function nowTimestamp() {
  // WIB (UTC+7) formatted as YYYY-MM-DD HH:MM:SS
  const d = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return d.toISOString().replace('T', ' ').substring(0, 19);
}

async function loadSeedData(origin) {
  const candidates = [
    path.join(process.cwd(), 'web-belajar-arab', 'assets', 'data', 'seed_data.json'),
    path.join(process.cwd(), 'assets', 'data', 'seed_data.json'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // Lanjut ke kandidat berikutnya
    }
  }
  if (origin) {
    try {
      const res = await fetch(`${origin}/assets/data/seed_data.json`);
      if (res.ok) {
        const parsed = await res.json();
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // Abaikan
    }
  }
  return {
    users: [
      {
        id: 1,
        nama_lengkap: 'admin',
        kelas: 'Guru Pengampu',
        email: 'admin@sekolah.sch.id',
        password: 'admin123',
        role: 'admin',
        created_at: nowTimestamp(),
      },
    ],
    classes: [
      { id: 1, nama_kelas: 'XI F1', wali_kelas: '', keterangan: 'Kelas XI F1', created_at: nowTimestamp() },
      { id: 2, nama_kelas: 'XI F2', wali_kelas: '', keterangan: 'Kelas XI F2', created_at: nowTimestamp() },
      { id: 3, nama_kelas: 'XI F3', wali_kelas: '', keterangan: 'Kelas XI F3', created_at: nowTimestamp() },
    ],
    materials: [],
    vocabularies: [],
    questions: [],
    scores: [],
  };
}

function normalizeDb(raw) {
  return {
    users: Array.isArray(raw?.users) ? raw.users : [],
    classes: Array.isArray(raw?.classes) ? raw.classes : [],
    materials: Array.isArray(raw?.materials) ? raw.materials : [],
    vocabularies: Array.isArray(raw?.vocabularies) ? raw.vocabularies : [],
    questions: Array.isArray(raw?.questions) ? raw.questions : [],
    scores: Array.isArray(raw?.scores) ? raw.scores : [],
  };
}

async function getDb(origin) {
  const store = getStore({ name: DB_STORE_NAME, consistency: 'strong' });
  let data = await store.get(DB_KEY, { type: 'json' });
  if (!data || !Array.isArray(data.users) || data.users.length === 0) {
    data = normalizeDb(await loadSeedData(origin));
    await store.setJSON(DB_KEY, data);
  } else {
    data = normalizeDb(data);
  }
  return { store, db: data };
}

async function saveDb(store, db) {
  await store.setJSON(DB_KEY, db);
}

function reindexUsers(db) {
  db.users.sort((a, b) => (a.id || 0) - (b.id || 0));
  const idMap = {};
  db.users.forEach((u, idx) => {
    const newId = idx + 1;
    idMap[u.id] = newId;
    u.id = newId;
  });
  db.scores.forEach((s) => {
    if (idMap[s.user_id] !== undefined) s.user_id = idMap[s.user_id];
  });
}

function reindexMaterials(db, orderedIds = null) {
  let sorted = [];
  if (Array.isArray(orderedIds)) {
    const byId = new Map(db.materials.map((m) => [m.id, m]));
    orderedIds.forEach((mid) => {
      if (byId.has(mid)) {
        sorted.push(byId.get(mid));
        byId.delete(mid);
      }
    });
    byId.forEach((m) => sorted.push(m));
  } else {
    sorted = db.materials.slice().sort((a, b) => (a.nomor_materi - b.nomor_materi) || (a.id - b.id));
  }
  const idMap = {};
  sorted.forEach((m, idx) => {
    const newNum = idx + 1;
    idMap[m.id] = newNum;
    m.nomor_materi = newNum;
    m.id = newNum;
  });
  db.materials = sorted;
  db.vocabularies.forEach((v) => {
    if (idMap[v.material_id] !== undefined) v.material_id = idMap[v.material_id];
  });
  db.questions.forEach((q) => {
    if (idMap[q.material_id] !== undefined) q.material_id = idMap[q.material_id];
  });
  db.scores.forEach((s) => {
    if (idMap[s.material_id] !== undefined) s.material_id = idMap[s.material_id];
  });
  return idMap;
}

function reindexQuestions(db) {
  const matIds = [...new Set(db.questions.map((q) => q.material_id))].sort((a, b) => a - b);
  matIds.forEach((mId) => {
    const matQs = db.questions
      .filter((q) => q.material_id === mId)
      .sort((a, b) => (a.nomor_soal - b.nomor_soal) || (a.id - b.id));
    matQs.forEach((q, idx) => {
      q.nomor_soal = idx + 1;
    });
  });
  db.questions.sort((a, b) => (a.material_id - b.material_id) || (a.nomor_soal - b.nomor_soal) || (a.id - b.id));
  const idMap = {};
  db.questions.forEach((q, idx) => {
    const newId = idx + 1;
    idMap[String(q.id)] = String(newId);
    q.id = newId;
  });
  db.scores.forEach((s) => {
    if (s.jawaban_user && typeof s.jawaban_user === 'object' && !Array.isArray(s.jawaban_user)) {
      const updated = {};
      for (const [k, v] of Object.entries(s.jawaban_user)) {
        if (idMap[k]) updated[idMap[k]] = v;
        else if (k.startsWith('q_') && idMap[k.slice(2)]) updated['q_' + idMap[k.slice(2)]] = v;
        else updated[k] = v;
      }
      s.jawaban_user = updated;
    }
  });
}

function enrichScores(db) {
  const userById = new Map(db.users.map((u) => [u.id, u]));
  const matById = new Map(db.materials.map((m) => [m.id, m]));
  return db.scores
    .slice()
    .sort((a, b) => (b.id || 0) - (a.id || 0))
    .map((s) => {
      const u = userById.get(s.user_id) || {};
      const m = matById.get(s.material_id) || {};
      return {
        ...s,
        nama_lengkap: u.nama_lengkap || s.nama_lengkap || 'Siswa',
        kelas: u.kelas || s.kelas || '-',
        email: u.email || s.email || '',
        judul_indo: m.judul_indo || s.judul_indo || `Materi ${s.material_id}`,
        nomor_materi: m.nomor_materi || s.nomor_materi || s.material_id,
      };
    });
}

function nextId(arr) {
  return arr.length > 0 ? Math.max(...arr.map((x) => Number(x.id) || 0)) + 1 : 1;
}

export default async function handler(req) {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const url = new URL(req.url);
  const pathname = url.pathname;

  try {
    // Serve uploaded audio from Netlify Blobs: GET /api/audio/:filename
    if (req.method === 'GET' && pathname.startsWith('/api/audio/')) {
      const filename = decodeURIComponent(pathname.replace('/api/audio/', ''));
      const audioStore = getStore({ name: AUDIO_STORE_NAME, consistency: 'strong' });
      const blob = await audioStore.getWithMetadata(filename, { type: 'arrayBuffer' });
      if (!blob || !blob.data) {
        return new Response('Audio not found', { status: 404, headers: CORS_HEADERS });
      }
      const contentType = blob.metadata?.contentType || 'audio/mpeg';
      return new Response(blob.data, {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=31536000',
        },
      });
    }

    const { store, db } = await getDb(url.origin);

    // ======================== GET ENDPOINTS ========================
    if (req.method === 'GET') {
      if (pathname === '/api/status') {
        return jsonResponse({ status: 'ok', backend: 'netlify-blobs' });
      }

      if (pathname === '/api/all_data') {
        return jsonResponse({
          users: db.users.slice().sort((a, b) => a.id - b.id),
          classes: db.classes.slice().sort((a, b) => (a.nama_kelas || '').localeCompare(b.nama_kelas || '')),
          materials: db.materials.slice().sort((a, b) => a.nomor_materi - b.nomor_materi),
          vocabularies: db.vocabularies.slice().sort((a, b) => (a.material_id - b.material_id) || (a.id - b.id)),
          questions: db.questions.slice().sort((a, b) => (a.material_id - b.material_id) || (a.nomor_soal - b.nomor_soal)),
          scores: enrichScores(db),
        });
      }

      if (pathname.startsWith('/api/scores')) {
        return jsonResponse(enrichScores(db));
      }

      if (pathname.startsWith('/api/users')) {
        return jsonResponse(db.users.slice().sort((a, b) => a.id - b.id));
      }

      if (pathname.startsWith('/api/materials')) {
        return jsonResponse(db.materials.slice().sort((a, b) => a.nomor_materi - b.nomor_materi));
      }

      if (pathname.startsWith('/api/questions')) {
        const mId = url.searchParams.get('material_id');
        let list = db.questions.slice();
        if (mId) list = list.filter((q) => Number(q.material_id) === Number(mId));
        list.sort((a, b) => (a.material_id - b.material_id) || (a.nomor_soal - b.nomor_soal));
        return jsonResponse(list);
      }

      if (pathname.startsWith('/api/vocabularies')) {
        const mId = url.searchParams.get('material_id');
        let list = db.vocabularies.slice();
        if (mId) list = list.filter((v) => Number(v.material_id) === Number(mId));
        list.sort((a, b) => (a.material_id - b.material_id) || (a.id - b.id));
        return jsonResponse(list);
      }

      if (pathname.startsWith('/api/classes')) {
        return jsonResponse(db.classes.slice().sort((a, b) => (a.nama_kelas || '').localeCompare(b.nama_kelas || '')));
      }

      return jsonResponse({ error: 'Not Found' }, 404);
    }

    // ======================== POST ENDPOINTS ========================
    if (req.method === 'POST') {
      const data = await req.json().catch(() => ({}));

      // 1. Login
      if (pathname === '/api/login') {
        const cleanNama = String(data.nama || '').trim().toLowerCase();
        const cleanPass = String(data.password || '').trim();
        if (!cleanNama || !cleanPass) {
          return jsonResponse({ success: false, message: 'Harap isi nama dan kata sandi!' });
        }
        const user = db.users.find(
          (u) =>
            String(u.nama_lengkap || '').trim().toLowerCase() === cleanNama ||
            String(u.email || '').trim().toLowerCase() === cleanNama
        );
        if (!user) {
          return jsonResponse({ success: false, message: 'Nama lengkap atau email tidak ditemukan!' });
        }
        const isValid =
          (user.password && user.password === cleanPass) ||
          (user.role === 'admin' && cleanPass === 'admin123') ||
          (user.role === 'user' && cleanPass === 'siswa123');
        if (!isValid) {
          return jsonResponse({ success: false, message: 'Kata sandi yang Anda masukkan salah!' });
        }
        return jsonResponse({
          success: true,
          user: {
            id: user.id,
            nama_lengkap: user.nama_lengkap,
            kelas: user.kelas,
            email: user.email,
            role: user.role,
          },
        });
      }

      // 2. Register
      if (pathname === '/api/register') {
        const nama = String(data.nama_lengkap || '').trim();
        const kelas = String(data.kelas || 'XI IPA 1').trim();
        const email = String(data.email || '').trim().toLowerCase();
        const password = String(data.password || 'siswa123').trim();
        const role = data.role === 'admin' ? 'admin' : 'user';

        if (!nama || !email) {
          return jsonResponse({ success: false, message: 'Nama lengkap dan email wajib diisi!' });
        }

        const existing = db.users.find(
          (u) =>
            String(u.email || '').trim().toLowerCase() === email ||
            String(u.nama_lengkap || '').trim().toLowerCase() === nama.toLowerCase()
        );
        if (existing) {
          return jsonResponse({
            success: false,
            already_exists: true,
            user_id: existing.id,
            message: 'Nama lengkap atau email sudah terdaftar!',
          });
        }

        const newUser = {
          id: nextId(db.users),
          nama_lengkap: nama,
          kelas,
          email,
          password,
          role,
          created_at: nowTimestamp(),
        };
        db.users.push(newUser);
        await saveDb(store, db);
        return jsonResponse({ success: true, user_id: newUser.id, user: newUser });
      }

      // 3. Save / Edit User
      if (pathname === '/api/save_user') {
        let uId = parseInt(data.id || 0, 10);
        const nama = String(data.nama_lengkap || '').trim();
        const kelas = String(data.kelas || 'XI IPA 1').trim();
        const email = String(data.email || '').trim().toLowerCase();
        const role = data.role || 'user';
        const password = String(data.password || '').trim();

        const idx = uId > 0 ? db.users.findIndex((u) => u.id === uId) : -1;
        if (idx !== -1) {
          db.users[idx] = {
            ...db.users[idx],
            nama_lengkap: nama,
            kelas,
            email,
            role,
            password: password || db.users[idx].password,
          };
        } else {
          uId = nextId(db.users);
          db.users.push({
            id: uId,
            nama_lengkap: nama,
            kelas,
            email,
            password: password || 'siswa123',
            role,
            created_at: nowTimestamp(),
          });
        }
        await saveDb(store, db);
        return jsonResponse({ success: true, user_id: uId });
      }

      // 4. Delete User
      if (pathname === '/api/delete_user') {
        const uId = parseInt(data.id || 0, 10);
        db.scores = db.scores.filter((s) => s.user_id !== uId);
        db.users = db.users.filter((u) => u.id !== uId);
        reindexUsers(db);
        await saveDb(store, db);
        return jsonResponse({ success: true });
      }

      // 5. Save Score
      if (pathname === '/api/save_score') {
        const userId = parseInt(data.user_id || 0, 10);
        const materialId = parseInt(data.material_id || 0, 10);
        const nilai = parseInt(data.nilai || 0, 10);
        const jawabanBenar = parseInt(data.jawaban_benar || 0, 10);
        const totalSoal = parseInt(data.total_soal || 10, 10);
        const jawabanUser = data.jawaban_user || {};

        if (userId > 0 && data.nama_lengkap) {
          if (!db.users.some((u) => u.id === userId)) {
            db.users.push({
              id: userId,
              nama_lengkap: String(data.nama_lengkap).trim(),
              kelas: String(data.kelas || 'XI').trim(),
              email: String(data.email || `user${userId}@siswa.sch.id`).trim().toLowerCase(),
              password: 'siswa123',
              role: 'user',
              created_at: nowTimestamp(),
            });
          }
        }

        const existingScore = db.scores.find((s) => s.user_id === userId && s.material_id === materialId);
        if (existingScore) {
          return jsonResponse({
            success: false,
            already_submitted: true,
            message: 'Latihan soal materi ini sudah pernah dikerjakan dan telah terkunci!',
            score_id: existingScore.id,
            nilai: existingScore.nilai,
            jawaban_benar: existingScore.jawaban_benar,
            total_soal: existingScore.total_soal,
            tanggal: existingScore.tanggal,
          });
        }

        const newScore = {
          id: nextId(db.scores),
          user_id: userId,
          material_id: materialId,
          nilai,
          jawaban_benar: jawabanBenar,
          total_soal: totalSoal,
          jawaban_user: jawabanUser,
          tanggal: nowTimestamp(),
        };
        db.scores.push(newScore);
        await saveDb(store, db);
        return jsonResponse({ success: true, score_id: newScore.id, message: 'Nilai berhasil disimpan ke cloud!' });
      }

      // 5b. Update Score (Admin Edit Nilai)
      if (pathname === '/api/update_score') {
        const sId = parseInt(data.id || 0, 10);
        const idx = db.scores.findIndex((s) => Number(s.id) === sId);
        if (idx === -1) {
          return jsonResponse({ success: false, message: 'Data nilai tidak ditemukan!' }, 404);
        }
        const totalSoal = Math.max(1, parseInt(data.total_soal || db.scores[idx].total_soal || 10, 10));
        const jawabanBenar = Math.max(0, Math.min(totalSoal, parseInt(data.jawaban_benar ?? db.scores[idx].jawaban_benar ?? 0, 10)));
        const rawNilai = data.nilai !== undefined && data.nilai !== ''
          ? parseInt(data.nilai, 10)
          : Math.round((jawabanBenar / totalSoal) * 100);
        const nilai = Math.max(0, Math.min(100, Number.isNaN(rawNilai) ? 0 : rawNilai));
        const tanggal = String(data.tanggal || '').trim();

        db.scores[idx] = {
          ...db.scores[idx],
          nilai,
          jawaban_benar: jawabanBenar,
          total_soal: totalSoal,
          tanggal: tanggal || db.scores[idx].tanggal,
        };
        await saveDb(store, db);
        return jsonResponse({ success: true, score: db.scores[idx], message: 'Data nilai berhasil diperbarui!' });
      }

      // 5c. Delete Score (Admin Hapus Nilai)
      if (pathname === '/api/delete_score') {
        const sId = parseInt(data.id || 0, 10);
        db.scores = db.scores.filter((s) => Number(s.id) !== sId);
        await saveDb(store, db);
        return jsonResponse({ success: true, message: 'Data nilai berhasil dihapus!' });
      }

      // 6. Save Material (dengan reindex nomor urut otomatis)
      if (pathname === '/api/save_material') {
        let mId = parseInt(data.id || 0, 10);
        const nomor = Math.max(1, parseInt(data.nomor_materi || 1, 10));
        const jIndo = String(data.judul_indo || '').trim();
        const jArab = String(data.judul_arab || '').trim();
        const desc = String(data.deskripsi || '').trim();
        const teks = String(data.teks_bacaan || '').trim();
        const terjemah = String(data.terjemah_bacaan || '').trim();
        const audioUrl = String(data.audio_url || '').trim();

        const idx = mId > 0 ? db.materials.findIndex((m) => m.id === mId) : -1;
        if (idx !== -1) {
          db.materials[idx] = {
            ...db.materials[idx],
            judul_indo: jIndo,
            judul_arab: jArab,
            deskripsi: desc,
            teks_bacaan: teks,
            terjemah_bacaan: terjemah,
            audio_url: audioUrl,
          };
        } else {
          mId = nextId(db.materials);
          db.materials.push({
            id: mId,
            nomor_materi: db.materials.length + 10000,
            judul_indo: jIndo,
            judul_arab: jArab,
            deskripsi: desc,
            teks_bacaan: teks,
            terjemah_bacaan: terjemah,
            audio_url: audioUrl,
            created_at: nowTimestamp(),
          });
        }

        const otherIds = db.materials
          .filter((m) => m.id !== mId)
          .sort((a, b) => (a.nomor_materi - b.nomor_materi) || (a.id - b.id))
          .map((m) => m.id);
        const targetIdx = Math.max(0, Math.min(nomor - 1, otherIds.length));
        const orderedIds = [...otherIds.slice(0, targetIdx), mId, ...otherIds.slice(targetIdx)];
        const idMap = reindexMaterials(db, orderedIds);
        reindexQuestions(db);
        mId = idMap[mId] || mId;

        await saveDb(store, db);
        return jsonResponse({ success: true, material_id: mId });
      }

      // 7. Delete Material
      if (pathname === '/api/delete_material') {
        const mId = parseInt(data.id || 0, 10);
        db.scores = db.scores.filter((s) => s.material_id !== mId);
        db.questions = db.questions.filter((q) => q.material_id !== mId);
        db.vocabularies = db.vocabularies.filter((v) => v.material_id !== mId);
        db.materials = db.materials.filter((m) => m.id !== mId);
        reindexMaterials(db);
        reindexQuestions(db);
        await saveDb(store, db);
        return jsonResponse({ success: true });
      }

      // 8. Save Question
      if (pathname === '/api/save_question') {
        let qId = parseInt(data.id || 0, 10);
        const mId = parseInt(data.material_id || 1, 10);
        const nomor = parseInt(data.nomor_soal || 1, 10);
        const pertanyaan = String(data.pertanyaan || '').trim();
        const kunci = String(data.kunci_jawaban || '').trim();
        const kataKunci = String(data.kata_kunci || kunci).trim();
        const pembahasan = String(data.pembahasan || '').trim();
        const kalimatSebelum = String(data.kalimat_sebelum || '').trim();
        const kalimatSesudah = String(data.kalimat_sesudah || '').trim();
        const audioUrl = String(data.audio_url || '').trim();
        const pilihan = Array.isArray(data.pilihan) ? data.pilihan : [];

        const idx = qId > 0 ? db.questions.findIndex((q) => q.id === qId) : -1;
        if (idx !== -1) {
          db.questions[idx] = {
            ...db.questions[idx],
            material_id: mId,
            nomor_soal: nomor,
            pertanyaan,
            kunci_jawaban: kunci,
            kata_kunci: kataKunci,
            pembahasan,
            pilihan,
            kalimat_sebelum: kalimatSebelum,
            kalimat_sesudah: kalimatSesudah,
            audio_url: audioUrl,
          };
        } else {
          qId = nextId(db.questions);
          db.questions.push({
            id: qId,
            material_id: mId,
            nomor_soal: nomor,
            pertanyaan,
            kunci_jawaban: kunci,
            kata_kunci: kataKunci,
            pembahasan,
            pilihan,
            kalimat_sebelum: kalimatSebelum,
            kalimat_sesudah: kalimatSesudah,
            audio_url: audioUrl,
          });
        }
        await saveDb(store, db);
        return jsonResponse({ success: true, question_id: qId });
      }

      // 9. Delete Question
      if (pathname === '/api/delete_question') {
        const qId = parseInt(data.id || 0, 10);
        db.questions = db.questions.filter((q) => q.id !== qId);
        reindexQuestions(db);
        await saveDb(store, db);
        return jsonResponse({ success: true });
      }

      // 10. Save Vocabulary
      if (pathname === '/api/save_vocabulary') {
        let vId = parseInt(data.id || 0, 10);
        const mId = parseInt(data.material_id || 1, 10);
        const kataArab = String(data.kata_arab || '').trim();
        const transliterasi = String(data.transliterasi || '').trim();
        const artiIndo = String(data.arti_indo || '').trim();
        const audioUrl = String(data.audio_url || '').trim();

        const idx = vId > 0 ? db.vocabularies.findIndex((v) => v.id === vId) : -1;
        if (idx !== -1) {
          db.vocabularies[idx] = {
            ...db.vocabularies[idx],
            material_id: mId,
            kata_arab: kataArab,
            transliterasi,
            arti_indo: artiIndo,
            audio_url: audioUrl,
          };
        } else {
          vId = nextId(db.vocabularies);
          db.vocabularies.push({
            id: vId,
            material_id: mId,
            kata_arab: kataArab,
            transliterasi,
            arti_indo: artiIndo,
            audio_url: audioUrl,
          });
        }
        await saveDb(store, db);
        return jsonResponse({ success: true, vocabulary_id: vId });
      }

      // 11. Delete Vocabulary
      if (pathname === '/api/delete_vocabulary') {
        const vId = parseInt(data.id || 0, 10);
        db.vocabularies = db.vocabularies.filter((v) => v.id !== vId);
        await saveDb(store, db);
        return jsonResponse({ success: true });
      }

      // 12. Save Class
      if (pathname === '/api/save_class') {
        let cId = parseInt(data.id || 0, 10);
        const namaKelas = String(data.nama_kelas || '').trim();
        const waliKelas = String(data.wali_kelas || '').trim();
        const keterangan = String(data.keterangan || '').trim();

        if (!namaKelas) {
          return jsonResponse({ success: false, error: 'Nama kelas wajib diisi!' }, 400);
        }
        const dup = db.classes.find(
          (c) => String(c.nama_kelas || '').toLowerCase() === namaKelas.toLowerCase() && c.id !== cId
        );
        if (dup) {
          return jsonResponse({ success: false, error: `Kelas "${namaKelas}" sudah terdaftar!` }, 400);
        }

        const idx = cId > 0 ? db.classes.findIndex((c) => c.id === cId) : -1;
        if (idx !== -1) {
          const oldName = db.classes[idx].nama_kelas;
          db.classes[idx] = {
            ...db.classes[idx],
            nama_kelas: namaKelas,
            wali_kelas: waliKelas,
            keterangan,
          };
          if (oldName !== namaKelas) {
            db.users.forEach((u) => {
              if (u.kelas === oldName) u.kelas = namaKelas;
            });
          }
        } else {
          cId = nextId(db.classes);
          db.classes.push({
            id: cId,
            nama_kelas: namaKelas,
            wali_kelas: waliKelas,
            keterangan,
            created_at: nowTimestamp(),
          });
        }
        await saveDb(store, db);
        return jsonResponse({ success: true, class_id: cId });
      }

      // 13. Delete Class
      if (pathname === '/api/delete_class') {
        const cId = parseInt(data.id || 0, 10);
        db.classes = db.classes.filter((c) => c.id !== cId);
        await saveDb(store, db);
        return jsonResponse({ success: true });
      }

      // 14. Upload Audio (simpan ke Netlify Blobs)
      if (pathname === '/api/upload_audio') {
        const rawFilename = String(data.filename || 'audio.mp3');
        const safeName = rawFilename.replace(/[^a-zA-Z0-9_.-]/g, '_');
        let fileData = String(data.data || '');
        let mimeType = 'audio/mpeg';
        const mimeMatch = fileData.match(/^data:([^;]+);base64,/);
        if (mimeMatch) {
          mimeType = mimeMatch[1];
          fileData = fileData.slice(mimeMatch[0].length);
        } else if (fileData.includes(',')) {
          fileData = fileData.split(',', 2)[1];
        }

        const buffer = Buffer.from(fileData, 'base64');
        const savedFilename = `${Date.now()}_${safeName}`;
        const audioStore = getStore({ name: AUDIO_STORE_NAME, consistency: 'strong' });
        await audioStore.set(savedFilename, buffer, { metadata: { contentType: mimeType } });

        const audioUrl = `/api/audio/${encodeURIComponent(savedFilename)}`;
        const itemType = data.type;
        const itemId = parseInt(data.item_id || 0, 10);
        if (itemId > 0) {
          if (itemType === 'material') {
            const m = db.materials.find((x) => x.id === itemId);
            if (m) m.audio_url = audioUrl;
          } else if (itemType === 'vocabulary') {
            const v = db.vocabularies.find((x) => x.id === itemId);
            if (v) v.audio_url = audioUrl;
          } else if (itemType === 'question') {
            const q = db.questions.find((x) => x.id === itemId);
            if (q) q.audio_url = audioUrl;
          }
          await saveDb(store, db);
        }

        return jsonResponse({
          success: true,
          url: audioUrl,
          filename: savedFilename,
          message: 'File audio berhasil diunggah ke cloud!',
        });
      }

      return jsonResponse({ error: 'Not Found' }, 404);
    }

    return jsonResponse({ error: 'Method Not Allowed' }, 405);
  } catch (err) {
    return jsonResponse({ success: false, error: err?.message || String(err) }, 500);
  }
}

export const config = {
  path: '/api/*',
};
