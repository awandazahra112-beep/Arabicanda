/**
 * main.js - Skrip Antarmuka Interaktif Aplikasi Pembelajaran Bahasa Arab
 */

document.addEventListener('DOMContentLoaded', function() {
    // Auto-dismiss alert setelah 6 detik
    const alerts = document.querySelectorAll('.alert');
    alerts.forEach(alert => {
        setTimeout(() => {
            alert.style.transition = 'opacity 0.5s ease';
            alert.style.opacity = '0';
            setTimeout(() => alert.remove(), 500);
        }, 6000);
    });

    // Indikator aktif pada Dock Navigasi Bawah
    const currentPath = window.location.pathname.split('/').pop() || 'index.html';
    const dockItems = document.querySelectorAll('.dock-item');
    
    dockItems.forEach(item => {
        const href = item.getAttribute('href');
        if (href && (href === currentPath || (href.includes('materi') && currentPath.includes('materi')))) {
            dockItems.forEach(d => d.classList.remove('active'));
            item.classList.add('active');
        }
    });

    console.log('Al-Arabiyyah Lil Hayah (Kelas 11) Web App loaded successfully.');
});
