# 🚗 Oto Yıkama Ajanda

Oto yıkama dükkanınız için günlük gelir-gider takip uygulaması.

## Özellikler
- 🔐 Admin şifresi koruması (şifre: `oto55`)
- 📅 Takvim üzerinde günlük kayıt
- 💰 Gelir / Gider girişi
- 📊 Aylık ve günlük özet
- 💾 Otomatik kayıt (cihaza kaydedilir)
- 🗑️ Uzun basarak kayıt silme

---

## GitHub'dan APK Almak İçin Adımlar

### 1. Expo Hesabı Aç (Ücretsiz)
https://expo.dev adresine git ve ücretsiz hesap aç.

### 2. Expo Token Al
- expo.dev → Settings → Access Tokens → "Create Token"
- Token'ı kopyala

### 3. GitHub'a Token Ekle
- GitHub repo → Settings → Secrets and variables → Actions
- "New repository secret" tıkla:
  - **Name:** `EXPO_TOKEN`
  - **Value:** Az önce kopyaladığın token

### 4. Expo Projesi Oluştur
Bilgisayarında (opsiyonel - sadece proje ID almak için):
```bash
npm install -g eas-cli
npx expo login
eas init
```
Çıkan `projectId`'yi `app.json` içindeki `extra.eas.projectId` alanına yaz.

### 5. GitHub'a Push Et
```bash
git init
git add .
git commit -m "İlk commit"
git remote add origin https://github.com/KULLANICI/REPO.git
git push -u origin main
```

### 6. APK İndir
- GitHub → Actions sekmesi → Build workflow çalışıyor mu bak
- Build bittikten sonra: https://expo.dev → Projects → Builds
- APK dosyasını indir ve telefonuna kur! 📲

---

## Yerel Test (Bilgisayarda)
```bash
npm install
npx expo start
# Expo Go uygulamasıyla QR kodu okut
```

---

## Notlar
- Tüm veriler cihazda `AsyncStorage`'a kaydedilir, internet gerekmez
- Şifreyi değiştirmek için `app/_layout.tsx` içinde `ADMIN_PASSWORD` değerini düzenle
