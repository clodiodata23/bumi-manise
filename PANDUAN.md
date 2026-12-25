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

3. Buka toko dengan tambahan `#/admin` di ujung alamat, lalu masuk.

## 4. Sebelum toko dibuka

Di halaman admin:

- **Info toko**: isi nomor WhatsApp dan cara bayar. Tanpa nomor, tombol WhatsApp tidak muncul.
- **Produk**: hapus atau ubah 10 produk contoh, lalu masukkan produk dan foto asli.

## 5. Alur pesanan

1. Pembeli memesan, statusnya **Menunggu konfirmasi**.
2. Isi ongkos kirim, lalu tekan **Chat** untuk mengabari totalnya.
3. Setelah uang masuk, ubah status ke **Sudah dibayar**. Stok berkurang otomatis.
4. Isi nomor resi, ubah ke **Sedang dikirim**, lalu **Selesai**.

Jika status diubah ke **Dibatalkan**, stok kembali otomatis.

## Isi folder

- `src/pages`: halaman toko dan admin
- `src/styles.css`: warna dan tata letak (warna ada di paling atas)
- `supabase`: skema database, sudah terpasang. Simpan sebagai cadangan, tidak perlu dijalankan lagi.
- `.github/workflows/deploy.yml`: penerbitan otomatis (Anda buat di langkah 2)

Kunci di `src/lib/api.js` adalah kunci publik dan aman ada di GitHub. Jangan pernah menaruh kunci `secret` atau `service_role` di folder ini.
