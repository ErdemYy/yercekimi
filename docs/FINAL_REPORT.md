# Yerçekimi · Windows teslim raporu

## Uygulama

Yerçekimi, Windows 11 x64 için Tauri 2 ve Rust ile paketlenen, React ve TypeScript arayüzlü bir uzay simülasyonu. Vite üretim derlemesi, Three.js WebGL2 ve GLSL sahnesi, procedural Web Audio efektleri ile yerel JSON kayıtları kullanıldı.

- Sekiz başlangıç senaryosu ve 24 şablon. Yıldızlar, kayalık ve gaz gezegenleri, buzlu cisimler, uydular, asteroitler, kuyruklu yıldız ve kara delik.
- Canlı gezegen stüdyosu, sahneye ekleme, dairesel yörüngeye yerleştirme, fırlatma, eksenlerle taşıma, inceleme, çoğaltma ve düzenleme geçmişi.
- Atmosfer ve bulut katmanları, bantlı gaz devleri, ince halkalar ve halka gölgesi, plazma granülasyonu, parçacıklı kuyruk, yaklaşık kara delik diski ve merceklenme.
- Yörünge geçmişi ve yaklaşık tahmin, kütleçekimi alanı, hız ve kuvvet vektörleri, gerçek ve sinematik ölçek. Serbest, yörünge, takip, yüzey ve sinematik kameralar.
- Yerel arşiv, otomatik kayıt, JSON ve PNG çıkışı, dört grafik profili, Türkçe ve İngilizce arayüz, sistem tepsisi, tek örnek ve pencere durumu.
- Özgün SVG marka işareti, dokuz boyutta PNG, çok çözünürlüklü ICO ve tepsi varyantı. Ana ikon aynı GLSL gezegen render motoruyla üretilen stüdyo görüntüsünden hazırlandı.

## Fizik doğrulaması

| Deney | Sonuç |
| --- | --- |
| Güneş ve Dünya kütlelerinde iki cisim, yaklaşık beş dönem | 87.662 adım, 1.826,29 simülasyon günü |
| En büyük bağıl enerji sapması | 8,85 × 10⁻¹⁴ |
| En büyük yarıçap sapması | 6,42 × 10⁻⁸ AU, yaklaşık 9,61 km |
| Son yörünge fazı sapması | −1,34 × 10⁻⁶ radyan |
| İki cisimli toplam momentum sapması | 5,51 × 10⁻¹⁶ Dünya kütlesi × AU/gün |
| Süpürülmüş birleşme | Ölçülen kütle sapması 0, momentum sapması 6,94 × 10⁻¹⁸ |
| Beş enkaz parçalı çarpışma | Kütle sapması 4,44 × 10⁻¹⁶ Dünya kütlesi, momentum sapması 10⁻¹⁷ mertebesinde |
| Kara delik yutulması | Ölçülen kütle sapması 0, momentum sapması 1,46 × 10⁻¹¹ |
| Güneş Sistemi senaryosu | 365 gün sonunda 10 cisim, sonlu fizik durumu |

Çözücü çift hassasiyetli Newton N-body ve Velocity Verlet kullanır. Yakın karşılaşmalarda ikinin kuvvetiyle küçültülen alt adımlar, yumuşatma ve süpürülmüş temas testi uygulanır. Çarpışma kütleyi ve doğrusal momentumu korur. Yutulma Schwarzschild ölçeğiyle belirlenen yaklaşık bir sınır kullanır. [Model ayrıntıları](PHYSICS_MODEL.md)

## Çalışma doğrulaması

- TypeScript kontrolü, Vite üretim derlemesi, Rust release derlemesi ve x64 NSIS paketlemesi çalıştırıldı.
- Yerel Chromium WebGL2 oturumunda cisim oluşturma, yörüngeye yerleştirme, inceleme, kütle düzenleme, silme ve geri alma, alan ızgarası, kaydetme ve kayıt açma, JSON ve PNG dışa aktarma, kara delik sinematiği, çarpışma, İngilizce arayüz ve tam ekran test edildi. Test sırasında uygulama kökü dışındaki ağ istekleri engellendi.
- Nihai EXE, gerçek Windows 11 masaüstü kısayolundan açıldı. Windows penceresinde canlı sahne ve özgün pencere ikonu görüldü. Kısayola tekrar tıklandığında aynı işlem açıldı. Tauri uygulama veri dizininde, ilerleyen 10 cisimli Güneş Sistemi otomatik kaydı okundu.
- Windows tam ekran düğmesi 1920 × 1080 görünümü açtı ve önceki pencere boyutuna döndü. Kurulum paketi üretildi. Temiz bir bilgisayarda kurulum akışı ayrıca sınanmadı.
- Güneş Sistemi, Dünya yakın planı, yıldız yüzeyi, stüdyo, alan, kara delik ve çarpışma görüntüleri canlı WebGL sahnesinden yakalandı. [Ekran görüntüleri](../Release/Screenshots)

## Ölçümün kapsamı

İki cisim ölçümü kontrollü dairesel başlangıç koşuluna aittir. Kaotik ve çok yakın sistemlerde hata ve ulaşılabilen zaman hızı değişir. Gerçek ölçek fiziği, sinematik görünümden bağımsızdır. Adaptif alt adımlar ve kare başına bütçe modelin ilerleme hızını sınırlayabilir.

64 gök cisminde 300 sabit integrasyon adımı, yerel Node.js testinde farklı sistem yüklerinde yaklaşık 41–140 ms sürdü. Bu ölçüm kuvvet, integrasyon ve temas testi süresini kapsar. Render süresi dahil değildir.

Windows release penceresinden alınan 1440 × 900 istemci alanı görüntüsünde, Dengeli profil ve 10 cisim açıkken kare hızı göstergesi 50 FPS gösterdi. Bu, sahnenin tek anlık örneğidir. [Windows release görüntüsü](../Release/Screenshots/08-windows-release.png)

Gezegen denizleri, kıtaları, plazma ve atmosferler işlemsel görsellerdir. Kara delik merceklenmesi yerelleştirilmiş bir gölgelendirici yaklaşımıdır. Halka ve kuşak parçacıkları görsel hareket kullanır. Video kaydı, derinlik bulanıklığı, tarihsel efemeris, tam genel görelilik ve iklim çözücüsü bu sürümün kapsamına alınmadı.

## Dosyalar

- Windows EXE `C:\Users\Erdem\Documents\Yerçekimi\Release\Yerçekimi.exe`
- Kurulum paketi `C:\Users\Erdem\Documents\Yerçekimi\Release\Yerçekimi_1.0.0_x64-setup.exe`
- Masaüstü kısayolu `C:\Users\Erdem\Desktop\Yerçekimi.lnk`
- Kısayol hedefi `C:\Users\Erdem\Documents\Yerçekimi\Release\Yerçekimi.exe`
- İkon `C:\Users\Erdem\Documents\Yerçekimi\Release\Yerçekimi.ico`

