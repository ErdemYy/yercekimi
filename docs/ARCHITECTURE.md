# Mimari

- `src/engine/model.ts` kayıt şeması, birimler, vektör işlemleri ve gök cismi türlerini tanımlar.
- `src/engine/factory.ts` 24 cisim şablonu, sekiz senaryo ve dairesel yörünge yerleştirmesi sağlar.
- `src/engine/gravity.ts` üç eksenli karşılıklı kuvvetleri, zaman integrasyonunu, ölçümleri ve iki cisimli yörünge örneklemesini yürütür. Three.js bağımlılığı yoktur.
- `src/engine/collisions.ts` süpürülmüş temas, birleşme, enkaz dağılımı ve kara delik yutulmasını çözer.
- `src/render/` kayan referans noktası, kamera, seçim, taşıma eksenleri, gök cismi materyalleri, görsel alan ızgarası, ekran çıktısı ve GPU parçacıklarını yönetir.
- `src/app/` React arayüzü, düzenleme geçmişi, yerelleştirme, kayıt şeması doğrulama ve Web Audio yönetimini içerir.
- `src-tauri/` Windows pencere ve tepsi entegrasyonu, platform diyalogları, tek örnek, kayıt dizini ve masaüstü uygulama paketlemesini sağlar.

Çizim, tek WebGL2 sahnesi üzerinde `requestAnimationFrame` ile yürür. Gezegen Stüdyosu açıldığında kendi önizleme bağlamını kullanır ve kapandığında serbest bırakır. React incelemeleri dörtte bir saniye aralıklarla tazelenir. Fizik alt adımları ve kare sınırı ayrı kontrol edilir. Arka plan yürütme etkinse WebView zamanlayıcısı kullanılır. Windows arka plan zamanlayıcılarını kısıtlayabilir.

Kayıtlar JSON v1 biçiminde, vektör ve referanslar doğrulanarak yüklenir. Arşiv Tauri uygulama veri dizinine yazılır. Rust yazımları serileştirir ve geçici dosyayı son konuma taşır. Dosya diyaloglarıyla seçilen içe aktarma ve çıktı dosyaları ile arşiv erişimi dışında frontend tarafına dosya sistemi yetkisi verilmez. Bir kapatma isteğinde uygulama son arşiv yazımını tamamlamak için pencereye olay gönderir. Platform işlemi üç saniye içinde sonlandırır.

Düzenleme geçmişi 30 anlık durum içerir. Geri alma, düzenleme öncesi fizik durumunu da geri yükler. Simülasyon çarpışmaları otomatik olarak geçmişe eklenmez. Deney modu ayrı başlangıç ve manuel anlık görüntü saklar.

