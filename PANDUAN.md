# Panduan Bumi Manise

Toko online React. Data disimpan di Supabase, situs tayang di GitHub Pages.

## 1. Mencoba di komputer

Pasang [Node.js](https://nodejs.org) versi LTS. Buka folder ini di terminal, lalu:

```
npm install
npm run dev
```

Buka alamat yang muncul, biasanya http://localhost:5173

## 2. Menerbitkan ke GitHub Pages

1. Buat repositori baru di GitHub, misalnya `bumi-manise`. Pilih **Public** (Pages gratis untuk repositori publik).
2. Di repositori itu, buka **Settings > Pages**, lalu pada **Source** pilih **GitHub Actions**.
3. Di terminal, dari folder ini (ganti `NAMA-ANDA`):

```
git init -b main
git add .
git commit -m "Toko Bumi Manise"
git remote add origin https://github.com/NAMA-ANDA/bumi-manise.git
git push -u origin main
```

4. Di halaman repositori, pilih **Add file > Create new file**. Beri nama persis `.github/workflows/deploy.yml`, tempel isi berikut, lalu **Commit changes**. Langkah ini cukup sekali.

```yaml
name: Terbitkan ke GitHub Pages
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.pages.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
      - id: pages
        uses: actions/deploy-pages@v4
```

5. Di terminal, jalankan `git pull` supaya file itu juga ada di komputer.

Pantau di tab **Actions**. Setelah selesai, toko ada di `https://NAMA-ANDA.github.io/bumi-manise/`.
Setiap `git push` berikutnya menerbitkan ulang toko.

## 3. Membuat admin

1. Buka proyek **Bumi Manise** di Supabase, buka **Authentication > Users > Add user > Create new user**.
   Isi email dan kata sandi, centang **Auto Confirm User**.
2. Buka **SQL Editor**, jalankan baris ini dengan email Anda:

```sql
insert into private.admins (user_id)
select id from auth.users where email = 'EMAIL-ANDA';
```

3. Buka toko, klik **Masuk** di atas, pilih **Pengelola toko**, lalu masuk.

Admin keluar sendiri setelah satu jam tanpa kegiatan.

## 4. Sebelum toko dibuka

Di halaman admin:

- **Keuangan > Rekening dan ongkir**: isi nomor rekening, unggah QRIS, dan isi tarif ongkos kirim per wilayah.
- **Info toko**: isi nomor WhatsApp, alamat, dan foto spanduk.
- **Produk**: hapus atau ubah 10 produk contoh. Setiap produk bisa punya sampai 8 foto.

## 5. Alur pesanan dan pembayaran

1. Pembeli memesan (dengan akun Google kalau diwajibkan). Nomor rekening, QRIS, dan jumlahnya langsung tampil.
   Kalau wilayahnya di luar daftar tarif, pembeli bisa membayar harga barang dulu dan ongkirnya menyusul.
2. Pembeli membayar, lalu mengirim foto bukti. Status menjadi **Pembayaran dicek**.
3. Di admin, klik **Cek pembayaran**, lihat mutasi rekening, lalu ketik jumlah uang yang masuk.
   - Cocok: klik **Setujui dan proses**. Stok berkurang dan uangnya tercatat di Keuangan.
   - Kurang: klik **Tolak bukti** dan pilih alasannya. Pembeli bisa mengirim ulang.
4. Isi nomor resi, klik **Kirim pesanan**, lalu **Tandai selesai** setelah barang sampai.

**Tolak pesanan** membatalkan pesanan dan menampilkan alasannya ke pembeli. **Hapus** menghilangkan pesanan selamanya, dan hanya bisa untuk pesanan yang belum dibayar atau sudah dibatalkan.

Jangan menyetujui hanya dari fotonya, karena tangkapan layar bisa dipalsukan.
Pesanan yang dibatalkan mengembalikan stok otomatis. Kalau sudah dibayar, uangnya Anda kembalikan sendiri; jumlahnya terlihat di Keuangan.

## 6. Login Google untuk pembeli

Cukup sekali. Selama belum dipasang, pembeli tetap bisa memesan tanpa masuk.

**A. Di Google** (https://console.cloud.google.com)

1. Buat proyek baru, beri nama `Bumi Manise`.
2. Cari **Google Auth Platform**, klik **Get started**. Isi nama aplikasi `Bumi Manise` dan email Anda. Untuk **Audience** pilih **External**.
3. Buka **Clients > Create client**, pilih **Web application**.
   - **Authorized JavaScript origins**: `https://bumi-manise.pages.dev`
   - **Authorized redirect URIs**: `https://hxaasahwfcwmjhdcgrbh.supabase.co/auth/v1/callback`
4. Klik **Create**. Simpan **Client ID** dan **Client secret** yang muncul.
5. Buka **Branding**. Isi **Application home page** `https://bumi-manise.pages.dev` dan **Application privacy policy link** `https://bumi-manise.pages.dev/privasi`, lalu **Save**. Jangan unggah logo, karena Google akan meminta verifikasi.
6. Buka **Audience**. Kalau statusnya masih **Testing**, klik **Publish app**. Tanpa ini, hanya akun yang Anda daftarkan yang bisa masuk.

**B. Di Supabase**, proyek **Bumi Manise**

1. **Authentication > Sign In / Providers > Google**: nyalakan, tempel Client ID dan Client secret, lalu **Save**.
2. **Authentication > URL Configuration**:
   - **Site URL**: `https://bumi-manise.pages.dev`
   - **Redirect URLs**: tambahkan `https://bumi-manise.pages.dev/**`

**C. Di toko**: masuk sebagai admin, buka **Info toko**, nyalakan **Pembeli wajib masuk dengan Google**.

Client secret hanya ditempel di Supabase. Jangan dimasukkan ke folder ini, GitHub, atau chat.

## 7. Pelanggan

Menu **Pelanggan** di admin menampilkan setiap akun yang pernah masuk: nama, email, jumlah pesanan, dan total belanja.
Klik **Blokir** untuk akun yang iseng. Akun itu masih bisa melihat produk, tetapi tidak bisa memesan. Blokir bisa dibuka lagi kapan saja.

## Isi folder

- `src/pages`: halaman toko dan admin
- `src/styles.css`: warna dan tata letak (warna ada di paling atas)
- `public/foto`: foto beranda dan produk contoh
- `supabase`: skema database, sudah terpasang. Simpan sebagai cadangan, tidak perlu dijalankan lagi.
- `.github/workflows/deploy.yml`: penerbitan otomatis (Anda buat di langkah 2)

Kunci di `src/lib/api.js` adalah kunci publik dan aman ada di GitHub. Jangan pernah menaruh kunci `secret` atau `service_role` di folder ini.
