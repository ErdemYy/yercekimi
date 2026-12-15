# Yerçekimi

**Create Your Own Universe**

Yerçekimi, kendi gök cisimlerini tasarlayabileceğin, Newton fiziğiyle çalışan sistemler kurabileceğin ve onları üç boyutlu olarak gözlemleyebileceğin bir Windows uygulamasıdır.

## Ekran görüntüleri

Uygulamanın görsel dili; sinematik ölçek, fiziksel yörüngeler ve üretilebilir gezegen materyalleri üzerine kuruludur.

| Güneş sistemi | Gezegen stüdyosu |
|---|---|
| ![Güneş sistemi](Release/Screenshots/01-gunes-sistemi.png) | ![Gezegen stüdyosu](Release/Screenshots/02-gezegen-studyosu.png) |

| Kütleçekimi alanı | Kara delik sinematiği |
|---|---|
| ![Kütleçekimi alanı](Release/Screenshots/03-kutlecekimi-alani.png) | ![Kara delik sinematiği](Release/Screenshots/04-kara-delik-sinematik.png) |

| Çarpışma simülasyonu | Dünya yakın planı |
|---|---|
| ![Çarpışma simülasyonu](Release/Screenshots/05-carpisma.png) | ![Dünya yakın planı](Release/Screenshots/06-dunya-yakin.png) |

## Başlatma

Masaüstündeki **Yerçekimi** kısayolunu veya [Release/Yerçekimi.exe](Release/Yerçekimi.exe) dosyasını aç. Uygulama Windows 11 x64, Microsoft Edge WebView2 Runtime ve WebGL2 destekli bir grafik sürücüsü kullanır. Grafik motoru, yazı tipleri ve bütün görsel ve ses varlıkları uygulamayla birlikte gelir. WebView2 bilgisayarda kurulduktan sonra internet bağlantısı gerekmez.

Kısayolu yeniden oluşturmak için proje kökünde PowerShell 7 ile `./scripts/New-DesktopShortcut.ps1` çalıştır. Script, Windows'un bildirdiği masaüstü klasörünü kullanır. `-Launch` seçeneği doğrulanan kısayolu açar.

## İlk gözlem

1. Alt katalogdan bir gök cismi seç. **F** ile odaklan, fareyle döndür ve kaydırma tekerleğiyle yaklaş.
2. Sol araç çubuğundan bir cisim ekle veya **Gezegen Stüdyosu** ile materyalini düzenle. Merkezi cisim ve uzaklık seçerek bir yörünge başlatabilirsin.
3. **Space** ile zamanı durdur, alt panelden hızı değiştir veya tek fizik adımı ilerlet.
4. **G** ile Newton potansiyeli ızgarasını, **O** ile yörüngeleri, **H** ile arayüzsüz görünümü aç. **F11** tam ekranı açar.
5. **Ctrl+S** ile yerel kayıt al. Evren arşivinden JSON içe ve dışa aktarabilirsin. Görselleştirme menüsü temiz sahneyi PNG olarak yakalar.
6. **Deney** modunda başlangıç koşullarına, manuel anlık görüntüye veya son kayda dön. **Ctrl+Z** bir düzenleme öncesindeki simülasyon anını yükler ve zamanı duraklatır.

Uygulama ilk açılışta sinematik ölçek kullanır. Bu mod görsel yarıçapları büyütür ve yakın uydu ayrımlarını açar. Yörünge, momentum ve çarpışma hesabı fiziksel değerlerle yürür. Gerçek ölçek seçeneği **Ayarlar → Görüntü** altında bulunur. Kara delik diski, merceklenme, alan ızgarası ve sesler görsel ve işitsel yaklaşımlardır.

## Yerel veriler

Arşiv ve tercihler Tauri'nin uygulama veri dizinindeki `com.yercekimi.studio/library.json` dosyasına yazılır. Windows konumunu kullanıcı profili belirler. Otomatik kayıt etkinse son çalışma durumu da arşivlenir. Pencere konumunu ve boyutunu Tauri Window State saklar. Arşivden JSON dışa aktarımı, taşınabilir yedek olarak kullanılabilir.

## Kaynaktan derleme

Node.js, Rust MSVC hedefi, Visual Studio C++ Build Tools, Windows SDK ve WebView2 Runtime gerekir. Paketleme kuruluma özel bir WebView2 önyükleyicisi kullanır. WebView2 bilgisayarda yoksa yükleyici ilk kurulumda internet isteyebilir. [Tauri Windows paketleme belgesi](https://v2.tauri.app/distribute/windows-installer/)

```powershell
npm ci
npm run verify:physics
npm run build
npm run tauri -- build
```

Yerel görsel kontrolleri yapmak için bir terminalde `npm run dev`, diğerinde `node scripts/smoke-ui.mjs` çalıştır. Test yerel Chrome veya Edge kullanır. Varsayılan test yolu yazılım tabanlı WebGL ile aynı görselleri üretir. Sistem GPU'sunu kullanmak için `YERCEKIMI_USE_GPU=1` ortam değişkenini ayarla.

Varlıkları yeniden üretmek için Pillow yüklü Python ile `python scripts/make-assets.py` çalıştır. Vite sunucusu açıkken `node scripts/capture-assets.mjs` ve ardından `python scripts/finish-assets.py` çalıştır. Render stüdyosu geliştirme sayfasında çalışır. Hazır varlıklar kaynak ağacında bulunur.

- [Mimari](docs/ARCHITECTURE.md)
- [Fizik modeli](docs/PHYSICS_MODEL.md)
- [Render motoru](docs/RENDERING_ENGINE.md)
- [Teslim raporu](docs/FINAL_REPORT.md)
- [Varlık lisansları](ASSET_LICENSES.md)

