# Render motoru

Three.js ve WebGL2, fizik verilerinden bağımsız bir sahne kurar. Kayan referans noktası kameranın hedefini yerel koordinatlara yaklaştırır. Gerçek ve sinematik ölçek aynı fizik durumundan çizilir. ACES Filmic ton eşleme, multisample kenar yumuşatma, sınırlı korona ve sahne vignette'i ortak görüntüyü oluşturur.

## Gök cisimleri

Yüzey GLSL'de üç boyutlu çok ölçekli gürültü, yerel regolit ayrıntısı ve ekran türevlerinden elde edilen yüzey normal perturbasyonu kullanır. Kayalık, buzlu, okyanuslu, volkanik ve bantlı gaz gezegenleri ayrı albedo, pürüz ve ışınım terimleriyle çizilir. Dünya benzeri görünümlerde kıta eşiği, okyanus yansıması, kutup buzu ve seyrek gece ışıkları vardır. Kayalık materyallerde işlemsel kraterler kullanılır. Asteroit ve kuyruklu yıldız çekirdeğinin ağ geometrisi düzensiz biçimlendirilir.

Bulutlar dönen ayrı bir katmandır. Atmosfer, görüş açısına ve en fazla üç yıldız yönüne bağlı Rayleigh ve Mie esintili saçılım kullanır. Gaz devi bantları enleme göre hareket eder. Halkalar ince yoğunluk bantları ve boşluklar kullanır. Gezegenin disk üzerindeki gölgesi her aktif yıldız doğrultusunda hesaplanır.

Yıldızlarda granülasyon, lekeler, kenar kararması ve kontrollü korona bulunur. Kara delik modelinde koyu merkez, asimetrik yığılma diski ve yerel ekran yönelimli parlak merceklenme yaklaşımı vardır. Sahnenin tamamına bir göreli ışın izleyici uygulanmaz. Kuyruklu yıldız kuyruğunun yönü ve görünürlüğü en yakın yıldızla değişir.

## Yardımcı çizimler ve dışa aktarım

Yörünge tahminleri ve geçmiş izler, hız vektörü, kütle merkezi ve potansiyel ızgarası canlı fizik verilerinden üretilir. Izgara eğimi Newton potansiyelinin ölçeksiz bir çizimidir. Sinematik mod teknik çizimleri gizler. PNG yakalama mevcut kamerayla sahneyi yeniden çizer ve arayüzü ve teknik çizimleri dışarıda tutar. Yüksek çözünürlükte uzun kenar 4096 pikselle sınırlandırılır.

Kalite profilleri aygıt piksel oranını, küre ağını, yıldız sayısını, alan örneklem sıklığını ve GPU parçacık bütçesini değiştirir. Asteroit kuşakları ve çarpışma enkazı GPU instancing kullanır. Yıldız arka planı tek nokta geometrisiyle çizilir.

## İkon üretimi

`scripts/render-studio.ts` gezegen önizlemelerini ve ikonu uygulamanın aynı gök cismi materyali ve atmosfer koduyla 3D olarak çizer. `scripts/finish-assets.py` stüdyo renderını grafit zeminle birleştirir, dokuz PNG boyutu ve yedi alt çözünürlük içeren Windows ICO üretir. Sistem tepsisi için ayrı sadeleştirilmiş işaret bulunur.

