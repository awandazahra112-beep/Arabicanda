/**
 * rich-editor.js - Editor Materi Rich Text & Pembuat Tabel ala Microsoft Word
 * Mendukung teks campuran (paragraf + tabel di posisi mana saja), RTL (Arab) & LTR (Indonesia),
 * Word-style grid picker, ukuran kustom, kontrol baris/kolom, navigasi Tab, dan tempel dari Word.
 */
(function (window, document) {
    'use strict';

    const instances = {};
    const ALLOWED_TAGS = new Set([
        'P', 'DIV', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S',
        'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TFOOT',
        'TR', 'TH', 'TD', 'H2', 'H3', 'H4', 'SPAN', 'BLOCKQUOTE'
    ]);

    function escapeHtml(text) {
        return String(text || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function hasHtmlMarkup(str) {
        return /<(table|thead|tbody|tr|td|th|p|div|br|ul|ol|li|strong|b|em|i|u|h[1-6]|blockquote)\b/i.test(str || '');
    }

    function plainTextToHtml(text) {
        const str = String(text || '').trim();
        if (!str) return '';
        const lines = str.split(/\r?\n/);
        return lines.map(line => {
            const safe = escapeHtml(line);
            return `<p>${safe || '<br>'}</p>`;
        }).join('');
    }

    function sanitizeNode(node, defaultDir) {
        if (node.nodeType === Node.TEXT_NODE) {
            return document.createTextNode(node.nodeValue);
        }
        if (node.nodeType !== Node.ELEMENT_NODE) {
            return null;
        }

        const tag = node.tagName.toUpperCase();
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'EMBED' || tag === 'META' || tag === 'LINK' || tag === 'TITLE') {
            return null;
        }

        if (!ALLOWED_TAGS.has(tag)) {
            const frag = document.createDocumentFragment();
            Array.from(node.childNodes).forEach(child => {
                const cleanChild = sanitizeNode(child, defaultDir);
                if (cleanChild) frag.appendChild(cleanChild);
            });
            return frag;
        }

        const el = document.createElement(tag.toLowerCase());

        // Pertahankan atribut yang aman
        if (tag === 'TABLE') {
            el.className = 'material-table';
            const dir = node.getAttribute('dir') || defaultDir;
            if (dir === 'rtl' || dir === 'ltr') el.setAttribute('dir', dir);
        } else if (tag === 'TD' || tag === 'TH') {
            const colspan = parseInt(node.getAttribute('colspan'), 10);
            const rowspan = parseInt(node.getAttribute('rowspan'), 10);
            if (colspan > 1 && colspan <= 20) el.setAttribute('colspan', String(colspan));
            if (rowspan > 1 && rowspan <= 50) el.setAttribute('rowspan', String(rowspan));
        }

        // Pertahankan text-align jika ada
        const align = node.style && node.style.textAlign;
        if (align && ['left', 'right', 'center', 'justify'].includes(align.toLowerCase())) {
            el.style.textAlign = align.toLowerCase();
        } else if (node.getAttribute('align')) {
            const a = node.getAttribute('align').toLowerCase();
            if (['left', 'right', 'center', 'justify'].includes(a)) {
                el.style.textAlign = a;
            }
        }

        Array.from(node.childNodes).forEach(child => {
            const cleanChild = sanitizeNode(child, defaultDir);
            if (cleanChild) el.appendChild(cleanChild);
        });

        // Pastikan sel tabel tidak benar-benar kosong agar tetap mudah diklik
        if ((tag === 'TD' || tag === 'TH') && el.innerHTML.trim() === '') {
            el.innerHTML = '<br>';
        }

        return el;
    }

    function sanitizeHtml(rawHtml, defaultDir) {
        const wrapper = document.createElement('div');
        wrapper.innerHTML = rawHtml || '';
        const out = document.createElement('div');
        Array.from(wrapper.childNodes).forEach(child => {
            const clean = sanitizeNode(child, defaultDir);
            if (clean) out.appendChild(clean);
        });
        return out.innerHTML;
    }

    function placeCaretInNode(node, atEnd) {
        if (!node) return;
        const range = document.createRange();
        const sel = window.getSelection();
        try {
            if (node.nodeType === Node.TEXT_NODE) {
                const pos = atEnd ? node.length : 0;
                range.setStart(node, pos);
                range.collapse(true);
            } else {
                range.selectNodeContents(node);
                range.collapse(!atEnd);
            }
            sel.removeAllRanges();
            sel.addRange(range);
        } catch (e) {
            // Abaikan jika range tidak valid
        }
    }

    function createEditorInstance(textareaId, options) {
        const textarea = document.getElementById(textareaId);
        if (!textarea) return null;

        // Jika sudah pernah diinisialisasi, kembalikan instance yang ada
        if (instances[textareaId]) return instances[textareaId];

        const opts = Object.assign({
            dir: textarea.getAttribute('dir') || 'ltr',
            placeholder: textarea.getAttribute('placeholder') || 'Ketik teks atau sisipkan tabel...'
        }, options || {});

        const isRtl = opts.dir === 'rtl';

        // Sembunyikan textarea asli (tetap digunakan untuk sinkronisasi nilai form)
        textarea.removeAttribute('required');
        textarea.style.display = 'none';

        // Wrapper utama
        const wrapper = document.createElement('div');
        wrapper.className = `rich-editor-wrapper ${isRtl ? 'rich-editor-rtl' : 'rich-editor-ltr'}`;
        wrapper.dataset.for = textareaId;

        // Toolbar utama
        const toolbar = document.createElement('div');
        toolbar.className = 'rich-editor-toolbar';
        toolbar.innerHTML = `
            <div class="re-toolbar-group">
                <button type="button" class="re-btn" data-cmd="bold" title="Tebal (Ctrl+B)"><strong>B</strong></button>
                <button type="button" class="re-btn" data-cmd="italic" title="Miring (Ctrl+I)"><em>I</em></button>
                <button type="button" class="re-btn" data-cmd="underline" title="Garis Bawah (Ctrl+U)"><u>U</u></button>
            </div>
            <div class="re-toolbar-sep"></div>
            <div class="re-toolbar-group">
                <button type="button" class="re-btn" data-cmd="justifyRight" title="Rata Kanan">≡R</button>
                <button type="button" class="re-btn" data-cmd="justifyCenter" title="Rata Tengah">≡C</button>
                <button type="button" class="re-btn" data-cmd="justifyLeft" title="Rata Kiri">≡L</button>
                <button type="button" class="re-btn" data-cmd="insertUnorderedList" title="Daftar Poin">• Daftar</button>
                <button type="button" class="re-btn" data-cmd="insertOrderedList" title="Daftar Bernomor">1. Daftar</button>
            </div>
            <div class="re-toolbar-sep"></div>
            <div class="re-toolbar-group re-table-picker-anchor">
                <button type="button" class="re-btn re-btn-table-insert" data-action="toggle-table-picker" title="Sisipkan Tabel seperti di Microsoft Word">
                    <span>📊</span> <span>Sisipkan Tabel</span> <span class="re-caret">▾</span>
                </button>
                <div class="re-table-popover" style="display:none;">
                    <div class="re-popover-header">
                        <span class="re-popover-title">Sisipkan Tabel</span>
                        <span class="re-grid-label">Pilih ukuran grid</span>
                    </div>
                    <div class="re-grid-matrix"></div>
                    <label class="re-header-check">
                        <input type="checkbox" class="re-opt-header" checked>
                        <span>Jadikan baris pertama sebagai Header</span>
                    </label>
                    <div class="re-custom-size">
                        <span class="re-custom-title">Atau ukuran kustom:</span>
                        <div class="re-custom-inputs">
                            <label>Baris <input type="number" class="re-input-rows" min="1" max="50" value="4"></label>
                            <span>×</span>
                            <label>Kolom <input type="number" class="re-input-cols" min="1" max="12" value="3"></label>
                            <button type="button" class="re-btn-insert-custom">Sisipkan</button>
                        </div>
                    </div>
                </div>
            </div>
            <div class="re-toolbar-sep"></div>
            <div class="re-toolbar-group">
                <button type="button" class="re-btn" data-action="insert-p-top" title="Tambah baris teks di paling atas">⬆ Teks Atas</button>
                <button type="button" class="re-btn" data-action="insert-p-bottom" title="Tambah baris teks di paling bawah">⬇ Teks Bawah</button>
            </div>
        `;

        // Toolbar kontekstual tabel (muncul saat kursor berada di dalam tabel)
        const tableBar = document.createElement('div');
        tableBar.className = 'rich-editor-tablebar';
        tableBar.style.display = 'none';
        tableBar.innerHTML = `
            <span class="re-tablebar-badge">🛠️ Edit Tabel:</span>
            <button type="button" class="re-tbtn" data-tact="add-row-above" title="Tambah baris di atas baris aktif">⬆ +Baris Atas</button>
            <button type="button" class="re-tbtn" data-tact="add-row-below" title="Tambah baris di bawah baris aktif">⬇ +Baris Bawah</button>
            <button type="button" class="re-tbtn" data-tact="add-col-before" title="Tambah kolom sebelum kolom aktif">➕ +Kolom Sebelum</button>
            <button type="button" class="re-tbtn" data-tact="add-col-after" title="Tambah kolom sesudah kolom aktif">➕ +Kolom Sesudah</button>
            <button type="button" class="re-tbtn" data-tact="toggle-header-row" title="Ubah baris aktif menjadi Header / Biasa">🏷️ Header Baris</button>
            <span class="re-toolbar-sep"></span>
            <button type="button" class="re-tbtn" data-tact="para-before-table" title="Tulis teks di atas tabel ini">¶ Teks di Atas Tabel</button>
            <button type="button" class="re-tbtn" data-tact="para-after-table" title="Tulis teks di bawah tabel ini">¶ Teks di Bawah Tabel</button>
            <span class="re-toolbar-sep"></span>
            <button type="button" class="re-tbtn re-tbtn-danger" data-tact="del-row" title="Hapus baris aktif">🗑️ Baris</button>
            <button type="button" class="re-tbtn re-tbtn-danger" data-tact="del-col" title="Hapus kolom aktif">🗑️ Kolom</button>
            <button type="button" class="re-tbtn re-tbtn-danger" data-tact="del-table" title="Hapus seluruh tabel ini">✕ Hapus Tabel</button>
        `;

        // Area editor contenteditable
        const editorEl = document.createElement('div');
        editorEl.className = `rich-editor-content ${isRtl ? 'arabic-rich-content' : 'indo-rich-content'}`;
        editorEl.contentEditable = 'true';
        editorEl.setAttribute('dir', opts.dir);
        editorEl.setAttribute('data-placeholder', opts.placeholder);
        editorEl.setAttribute('role', 'textbox');
        editorEl.setAttribute('aria-multiline', 'true');

        // Footer tips singkat
        const footer = document.createElement('div');
        footer.className = 'rich-editor-footer';
        footer.innerHTML = `
            <span>💡 Tip: Klik <strong>Sisipkan Tabel</strong> untuk membuat tabel seperti di Word. Gunakan tombol <strong>Tab</strong> untuk berpindah sel atau menambah baris baru, dan klik di luar tabel / tombol <strong>Teks Atas/Bawah</strong> untuk menulis paragraf biasa.</span>
        `;

        wrapper.appendChild(toolbar);
        wrapper.appendChild(tableBar);
        wrapper.appendChild(editorEl);
        wrapper.appendChild(footer);
        textarea.parentNode.insertBefore(wrapper, textarea.nextSibling);

        // Bangun Grid Matrix 8x8 ala Microsoft Word
        const popover = toolbar.querySelector('.re-table-popover');
        const gridMatrix = toolbar.querySelector('.re-grid-matrix');
        const gridLabel = toolbar.querySelector('.re-grid-label');
        const optHeader = toolbar.querySelector('.re-opt-header');
        const inputRows = toolbar.querySelector('.re-input-rows');
        const inputCols = toolbar.querySelector('.re-input-cols');
        const btnInsertCustom = toolbar.querySelector('.re-btn-insert-custom');

        const GRID_ROWS = 8;
        const GRID_COLS = 8;
        const gridCells = [];

        for (let r = 1; r <= GRID_ROWS; r++) {
            for (let c = 1; c <= GRID_COLS; c++) {
                const cellBtn = document.createElement('button');
                cellBtn.type = 'button';
                cellBtn.className = 're-grid-cell';
                cellBtn.dataset.r = String(r);
                cellBtn.dataset.c = String(c);
                cellBtn.setAttribute('aria-label', `${r} baris x ${c} kolom`);
                gridMatrix.appendChild(cellBtn);
                gridCells.push(cellBtn);
            }
        }

        function highlightGrid(rows, cols) {
            gridCells.forEach(cell => {
                const cr = parseInt(cell.dataset.r, 10);
                const cc = parseInt(cell.dataset.c, 10);
                cell.classList.toggle('active', cr <= rows && cc <= cols);
            });
            gridLabel.textContent = rows > 0 && cols > 0
                ? `${rows} Baris × ${cols} Kolom`
                : 'Pilih ukuran grid';
        }

        gridMatrix.addEventListener('mouseover', (e) => {
            const cell = e.target.closest('.re-grid-cell');
            if (!cell) return;
            highlightGrid(parseInt(cell.dataset.r, 10), parseInt(cell.dataset.c, 10));
        });

        gridMatrix.addEventListener('mouseleave', () => {
            highlightGrid(0, 0);
        });

        // State seleksi & sel aktif
        let savedRange = null;
        let activeCell = null;

        function saveSelection() {
            const sel = window.getSelection();
            if (sel && sel.rangeCount > 0) {
                const range = sel.getRangeAt(0);
                if (editorEl.contains(range.commonAncestorContainer)) {
                    savedRange = range.cloneRange();
                }
            }
        }

        function restoreSelection() {
            editorEl.focus();
            if (savedRange) {
                const sel = window.getSelection();
                sel.removeAllRanges();
                sel.addRange(savedRange);
                return true;
            }
            return false;
        }

        function getClosestCell(node) {
            if (!node) return null;
            const el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
            if (!el || !editorEl.contains(el)) return null;
            return el.closest('td, th');
        }

        function updateActiveCellState() {
            const sel = window.getSelection();
            let cell = null;
            if (sel && sel.rangeCount > 0) {
                cell = getClosestCell(sel.anchorNode);
            }
            // Bersihkan highlight sel sebelumnya
            editorEl.querySelectorAll('.re-active-table').forEach(t => t.classList.remove('re-active-table'));
            activeCell = cell;
            if (activeCell) {
                const tbl = activeCell.closest('table');
                if (tbl) tbl.classList.add('re-active-table');
                tableBar.style.display = 'flex';
            } else {
                tableBar.style.display = 'none';
            }
        }

        function syncToTextarea() {
            textarea.value = api.getValue();
        }

        function buildTableElement(rows, cols, withHeader) {
            const table = document.createElement('table');
            table.className = 'material-table';
            table.setAttribute('dir', opts.dir);

            let firstCell = null;

            if (withHeader) {
                const thead = document.createElement('thead');
                const tr = document.createElement('tr');
                for (let c = 0; c < cols; c++) {
                    const th = document.createElement('th');
                    th.innerHTML = '<br>';
                    tr.appendChild(th);
                    if (!firstCell) firstCell = th;
                }
                thead.appendChild(tr);
                table.appendChild(thead);
            }

            const tbody = document.createElement('tbody');
            const bodyRows = withHeader ? Math.max(0, rows - 1) : rows;
            for (let r = 0; r < bodyRows; r++) {
                const tr = document.createElement('tr');
                for (let c = 0; c < cols; c++) {
                    const td = document.createElement('td');
                    td.innerHTML = '<br>';
                    tr.appendChild(td);
                    if (!firstCell) firstCell = td;
                }
                tbody.appendChild(tr);
            }
            if (tbody.children.length > 0 || !withHeader) {
                table.appendChild(tbody);
            }

            return { table, firstCell };
        }

        function insertTableAtCursor(rows, cols, withHeader) {
            const safeRows = Math.max(1, Math.min(50, parseInt(rows, 10) || 3));
            const safeCols = Math.max(1, Math.min(12, parseInt(cols, 10) || 3));

            const { table, firstCell } = buildTableElement(safeRows, safeCols, !!withHeader);
            const afterP = document.createElement('p');
            afterP.innerHTML = '<br>';

            restoreSelection();
            const sel = window.getSelection();
            let inserted = false;

            if (sel && sel.rangeCount > 0) {
                const range = sel.getRangeAt(0);
                if (editorEl.contains(range.commonAncestorContainer)) {
                    // Jika kursor berada di dalam tabel yang sudah ada, sisipkan tabel baru setelah tabel tsb
                    const existingTable = getClosestCell(range.commonAncestorContainer)?.closest('table');
                    if (existingTable && existingTable.parentNode) {
                        existingTable.parentNode.insertBefore(table, existingTable.nextSibling);
                        existingTable.parentNode.insertBefore(afterP, table.nextSibling);
                        inserted = true;
                    } else {
                        // Cari blok tingkat atas di dalam editorEl
                        let topBlock = range.startContainer;
                        while (topBlock && topBlock.parentNode !== editorEl) {
                            topBlock = topBlock.parentNode;
                        }
                        if (topBlock && topBlock.parentNode === editorEl) {
                            const isEmptyBlock = topBlock.nodeType === Node.ELEMENT_NODE &&
                                (topBlock.tagName === 'P' || topBlock.tagName === 'DIV') &&
                                topBlock.textContent.trim() === '' &&
                                !topBlock.querySelector('table');

                            if (isEmptyBlock) {
                                editorEl.insertBefore(table, topBlock);
                                editorEl.insertBefore(afterP, topBlock);
                                topBlock.remove();
                            } else {
                                // Sisipkan tepat setelah blok tempat kursor berada
                                editorEl.insertBefore(table, topBlock.nextSibling);
                                editorEl.insertBefore(afterP, table.nextSibling);
                            }
                            inserted = true;
                        }
                    }
                }
            }

            if (!inserted) {
                editorEl.appendChild(table);
                editorEl.appendChild(afterP);
            }

            popover.style.display = 'none';
            highlightGrid(0, 0);

            if (firstCell) {
                editorEl.focus();
                placeCaretInNode(firstCell, false);
                saveSelection();
                updateActiveCellState();
            }
            syncToTextarea();
        }

        // Klik pada sel grid picker
        gridMatrix.addEventListener('click', (e) => {
            const cell = e.target.closest('.re-grid-cell');
            if (!cell) return;
            const r = parseInt(cell.dataset.r, 10);
            const c = parseInt(cell.dataset.c, 10);
            insertTableAtCursor(r, c, optHeader.checked);
        });

        // Klik tombol Sisipkan ukuran kustom
        btnInsertCustom.addEventListener('click', () => {
            insertTableAtCursor(inputRows.value, inputCols.value, optHeader.checked);
        });

        // Cegah hilangnya seleksi saat klik tombol toolbar (kecuali input angka di dalam popover)
        toolbar.addEventListener('mousedown', (e) => {
            if (e.target.closest('input')) return;
            saveSelection();
            e.preventDefault();
        });

        tableBar.addEventListener('mousedown', (e) => {
            saveSelection();
            e.preventDefault();
        });

        // Event handler tombol toolbar utama
        toolbar.addEventListener('click', (e) => {
            const btn = e.target.closest('button');
            if (!btn || btn.classList.contains('re-grid-cell') || btn.classList.contains('re-btn-insert-custom')) return;

            const cmd = btn.dataset.cmd;
            const action = btn.dataset.action;

            if (cmd) {
                restoreSelection();
                document.execCommand(cmd, false, null);
                saveSelection();
                updateActiveCellState();
                syncToTextarea();
                return;
            }

            if (action === 'toggle-table-picker') {
                const isOpen = popover.style.display === 'block';
                // Tutup popover editor lain
                document.querySelectorAll('.re-table-popover').forEach(p => { p.style.display = 'none'; });
                popover.style.display = isOpen ? 'none' : 'block';
                return;
            }

            if (action === 'insert-p-top') {
                const p = document.createElement('p');
                p.innerHTML = '<br>';
                editorEl.insertBefore(p, editorEl.firstChild);
                editorEl.focus();
                placeCaretInNode(p, false);
                saveSelection();
                updateActiveCellState();
                syncToTextarea();
                return;
            }

            if (action === 'insert-p-bottom') {
                const p = document.createElement('p');
                p.innerHTML = '<br>';
                editorEl.appendChild(p);
                editorEl.focus();
                placeCaretInNode(p, false);
                saveSelection();
                updateActiveCellState();
                syncToTextarea();
            }
        });

        // Helper manipulasi tabel kontekstual
        function getAllTableRows(table) {
            return Array.from(table.querySelectorAll('tr'));
        }

        function createRowLike(refRow, forceTag) {
            const tr = document.createElement('tr');
            const colCount = Math.max(1, refRow.children.length);
            for (let i = 0; i < colCount; i++) {
                const tagName = forceTag || (refRow.children[i] ? refRow.children[i].tagName.toLowerCase() : 'td');
                const cell = document.createElement(tagName);
                cell.innerHTML = '<br>';
                tr.appendChild(cell);
            }
            return tr;
        }

        tableBar.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-tact]');
            if (!btn || !activeCell || !editorEl.contains(activeCell)) return;

            const action = btn.dataset.tact;
            const tr = activeCell.closest('tr');
            const table = activeCell.closest('table');
            if (!tr || !table) return;

            const cellIndex = Array.from(tr.children).indexOf(activeCell);

            if (action === 'add-row-above') {
                const isInThead = tr.parentElement && tr.parentElement.tagName === 'THEAD';
                const newRow = createRowLike(tr, isInThead ? 'th' : 'td');
                tr.parentNode.insertBefore(newRow, tr);
                placeCaretInNode(newRow.children[Math.min(cellIndex, newRow.children.length - 1)], false);
            } else if (action === 'add-row-below') {
                const isInThead = tr.parentElement && tr.parentElement.tagName === 'THEAD';
                const newRow = createRowLike(tr, 'td');
                if (isInThead) {
                    let tbody = table.querySelector('tbody');
                    if (!tbody) {
                        tbody = document.createElement('tbody');
                        table.appendChild(tbody);
                    }
                    tbody.insertBefore(newRow, tbody.firstChild);
                } else {
                    tr.parentNode.insertBefore(newRow, tr.nextSibling);
                }
                placeCaretInNode(newRow.children[Math.min(cellIndex, newRow.children.length - 1)], false);
            } else if (action === 'add-col-before' || action === 'add-col-after') {
                const insertIdx = action === 'add-col-before' ? cellIndex : cellIndex + 1;
                let focusCell = null;
                getAllTableRows(table).forEach(row => {
                    const isHeaderRow = row.children[0] && row.children[0].tagName === 'TH';
                    const newCell = document.createElement(isHeaderRow ? 'th' : 'td');
                    newCell.innerHTML = '<br>';
                    const refCell = row.children[insertIdx] || null;
                    row.insertBefore(newCell, refCell);
                    if (row === tr) focusCell = newCell;
                });
                if (focusCell) placeCaretInNode(focusCell, false);
            } else if (action === 'toggle-header-row') {
                const currentlyTh = activeCell.tagName === 'TH';
                const targetTag = currentlyTh ? 'td' : 'th';
                let newFocus = null;
                Array.from(tr.children).forEach((cell, idx) => {
                    const replacement = document.createElement(targetTag);
                    replacement.innerHTML = cell.innerHTML || '<br>';
                    if (cell.style.textAlign) replacement.style.textAlign = cell.style.textAlign;
                    tr.replaceChild(replacement, cell);
                    if (idx === cellIndex) newFocus = replacement;
                });
                if (newFocus) placeCaretInNode(newFocus, false);
            } else if (action === 'para-before-table') {
                const p = document.createElement('p');
                p.innerHTML = '<br>';
                table.parentNode.insertBefore(p, table);
                editorEl.focus();
                placeCaretInNode(p, false);
            } else if (action === 'para-after-table') {
                const p = document.createElement('p');
                p.innerHTML = '<br>';
                table.parentNode.insertBefore(p, table.nextSibling);
                editorEl.focus();
                placeCaretInNode(p, false);
            } else if (action === 'del-row') {
                const allRows = getAllTableRows(table);
                if (allRows.length <= 1) {
                    const p = document.createElement('p');
                    p.innerHTML = '<br>';
                    table.parentNode.replaceChild(p, table);
                    placeCaretInNode(p, false);
                } else {
                    const rowIdx = allRows.indexOf(tr);
                    const nextRow = allRows[rowIdx + 1] || allRows[rowIdx - 1];
                    const parentSec = tr.parentNode;
                    tr.remove();
                    if (parentSec && (parentSec.tagName === 'THEAD' || parentSec.tagName === 'TBODY') && parentSec.children.length === 0) {
                        parentSec.remove();
                    }
                    if (nextRow && nextRow.children.length > 0) {
                        placeCaretInNode(nextRow.children[Math.min(cellIndex, nextRow.children.length - 1)], false);
                    }
                }
            } else if (action === 'del-col') {
                const colCount = tr.children.length;
                if (colCount <= 1) {
                    const p = document.createElement('p');
                    p.innerHTML = '<br>';
                    table.parentNode.replaceChild(p, table);
                    placeCaretInNode(p, false);
                } else {
                    getAllTableRows(table).forEach(row => {
                        if (row.children[cellIndex]) {
                            row.children[cellIndex].remove();
                        }
                    });
                    const targetCell = tr.children[Math.min(cellIndex, tr.children.length - 1)];
                    if (targetCell) placeCaretInNode(targetCell, false);
                }
            } else if (action === 'del-table') {
                const p = document.createElement('p');
                p.innerHTML = '<br>';
                table.parentNode.replaceChild(p, table);
                placeCaretInNode(p, false);
            }

            saveSelection();
            updateActiveCellState();
            syncToTextarea();
        });

        // Navigasi Tab & Shift+Tab di dalam tabel ala Microsoft Word
        editorEl.addEventListener('keydown', (e) => {
            if (e.key === 'Tab') {
                const sel = window.getSelection();
                const cell = sel && sel.rangeCount > 0 ? getClosestCell(sel.anchorNode) : null;
                if (cell) {
                    e.preventDefault();
                    const table = cell.closest('table');
                    const allCells = Array.from(table.querySelectorAll('th, td'));
                    const idx = allCells.indexOf(cell);
                    if (e.shiftKey) {
                        if (idx > 0) placeCaretInNode(allCells[idx - 1], true);
                    } else {
                        if (idx < allCells.length - 1) {
                            placeCaretInNode(allCells[idx + 1], true);
                        } else {
                            // Di sel terakhir -> otomatis tambah baris baru di bawah!
                            const tr = cell.closest('tr');
                            const newRow = createRowLike(tr, 'td');
                            let tbody = table.querySelector('tbody');
                            if (!tbody) {
                                tbody = document.createElement('tbody');
                                table.appendChild(tbody);
                            }
                            tbody.appendChild(newRow);
                            placeCaretInNode(newRow.children[0], false);
                            syncToTextarea();
                        }
                    }
                    saveSelection();
                    updateActiveCellState();
                }
            }
        });

        // Paste bersih dari Word / Google Docs / Excel (mempertahankan tabel & teks)
        editorEl.addEventListener('paste', (e) => {
            const clipboard = e.clipboardData || window.clipboardData;
            if (!clipboard) return;
            const htmlData = clipboard.getData('text/html');
            if (htmlData && hasHtmlMarkup(htmlData)) {
                e.preventDefault();
                const clean = sanitizeHtml(htmlData, opts.dir);
                document.execCommand('insertHTML', false, clean);
                saveSelection();
                updateActiveCellState();
                syncToTextarea();
            }
        });

        // Sinkronisasi & pantau posisi kursor
        editorEl.addEventListener('input', () => {
            saveSelection();
            updateActiveCellState();
            syncToTextarea();
        });
        editorEl.addEventListener('keyup', () => {
            saveSelection();
            updateActiveCellState();
        });
        editorEl.addEventListener('mouseup', () => {
            saveSelection();
            updateActiveCellState();
        });
        editorEl.addEventListener('focus', () => {
            wrapper.classList.add('focused');
            updateActiveCellState();
        });
        editorEl.addEventListener('blur', () => {
            wrapper.classList.remove('focused');
            syncToTextarea();
        });

        // Tutup popover tabel jika klik di luar
        document.addEventListener('click', (e) => {
            if (!wrapper.contains(e.target)) {
                popover.style.display = 'none';
            }
        });

        const api = {
            setValue: function (val) {
                const raw = String(val || '');
                if (!raw.trim()) {
                    editorEl.innerHTML = '';
                } else if (hasHtmlMarkup(raw)) {
                    editorEl.innerHTML = sanitizeHtml(raw, opts.dir);
                } else {
                    editorEl.innerHTML = plainTextToHtml(raw);
                }
                textarea.value = api.getValue();
                updateActiveCellState();
            },
            getValue: function () {
                const clone = editorEl.cloneNode(true);
                clone.querySelectorAll('.re-active-table').forEach(t => t.classList.remove('re-active-table'));
                const hasTable = !!clone.querySelector('table');
                const plainText = (clone.textContent || '').replace(/\u00a0/g, ' ').trim();
                if (!hasTable && !plainText) {
                    return '';
                }
                return sanitizeHtml(clone.innerHTML, opts.dir).trim();
            },
            isEmpty: function () {
                return api.getValue() === '';
            },
            focus: function () {
                editorEl.focus();
            },
            sync: syncToTextarea
        };

        // Muat nilai awal jika textarea sudah berisi teks
        if (textarea.value) {
            api.setValue(textarea.value);
        }

        instances[textareaId] = api;
        return api;
    }

    window.RichMaterialEditor = {
        init: createEditorInstance,
        get: function (textareaId) { return instances[textareaId] || null; },
        setValue: function (textareaId, val) {
            const inst = instances[textareaId];
            if (inst) inst.setValue(val);
            else {
                const el = document.getElementById(textareaId);
                if (el) el.value = val || '';
            }
        },
        getValue: function (textareaId) {
            const inst = instances[textareaId];
            if (inst) return inst.getValue();
            const el = document.getElementById(textareaId);
            return el ? el.value : '';
        },
        isEmpty: function (textareaId) {
            const inst = instances[textareaId];
            if (inst) return inst.isEmpty();
            const el = document.getElementById(textareaId);
            return !el || !el.value.trim();
        },
        focus: function (textareaId) {
            const inst = instances[textareaId];
            if (inst) inst.focus();
            else {
                const el = document.getElementById(textareaId);
                if (el) el.focus();
            }
        }
    };
})(window, document);
