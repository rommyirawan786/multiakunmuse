MULTI AKUN - cara pakai (Windows)

1. Pasang Node.js (nodejs.org), lalu buka CMD di folder ini.
2. Ganti nama aplikasi dengan namamu:
     node set-name.js "Nama Kamu"
3. npm install
4. Coba jalankan:   npm start
5. Buat installer:  npm run dist   (hasil: folder dist/ berisi file setup .exe)

Setiap akun punya sesi login terpisah (cookie/penyimpanan sendiri) dan bisa diberi proxy sendiri.
Jumlah akun tidak dibatasi. Data akun tersimpan di komputer ini.
Setiap kali merilis versi baru, ubah "version" di package.json agar nomor versi berbeda.

Lewat GitHub (tanpa Node.js di komputer):
1. Upload semua isi folder ini ke repository GitHub (pastikan folder .github ikut).
2. Buka tab Actions > "Build Windows installer" > Run workflow (isi nama aplikasi jika mau).
3. Setelah selesai, unduh "installer-windows" dari bagian Artifacts di halaman run tersebut.

Ekspor / Impor (v1.0.2):
- Tiap akun bisa diisi email dan sandi (sandi disimpan terenkripsi di komputer ini).
- "Ekspor" di baris akun, atau "Ekspor semua": menyimpan file JSON berisi cookies (+ email & sandi jika kotaknya dicentang).
- "Impor": pilih file JSON hasil ekspor untuk membuat akun beserta cookies-nya. File berisi daftar cookies saja
  (mis. dari ekstensi browser) akan dimasukkan ke akun yang sedang dibuka.
- PENTING: file ekspor berisi data login dalam bentuk teks biasa. Simpan di tempat aman dan jangan dibagikan.
