# Fizik modeli

İç birimler astronomik birim (AU), Dünya kütlesi ve simülasyon günüdür. Yarıçap Dünya yarıçapıyla saklanır ve temas testinden önce AU'ya çevrilir. Arayüz yarıçapı kilometreye, hızı kilometre/saniyeye, yoğunluğu g/cm³'e ve yüzey çekimini m/s²'ye dönüştürür.

## Kuvvet ve integrasyon

Her cisim çifti için göreli konum kullanılır. İvme büyüklüğünü `G m / (r² + ε²)^(3/2)` katsayısının yer değiştirme vektörüyle çarpımı verir. İki cisme ters yönlerde katkı eklenir. `ε = 10⁻⁹ AU` yalnız çok küçük ayrımlarda tekilliği yumuşatır. İvmeler `Float64Array`, diğer fizik alanları çift hassasiyetli JS sayıları kullanır.

Velocity Verlet, hızın yarım adımı, konumun tam adımı, ivmelerin yeniden hesaplanması ve son yarım hız adımı sırasını izler. Temel zaman adımı 1/48 gün. Yakın temas, göreli hız ve karakteristik yörünge zamanına bakılarak adım ikiye bölünür. Bir karede cisim sayısına göre 128 veya 360 alt adım ve yaklaşık 7 ms fizik bütçesi kullanılır. Biriken zaman güvenle işlenemediğinde arayüz ulaşılan hızı gösterir. Ani çarpışmada otomatik yavaşlatma seçeneği kalan zaman birikimini keser. Render, ardışık fizik konumları arasında enterpolasyon yapar.

## Temas

İki adımın göreli konumları arasındaki doğru parçası, birleşik fiziksel yarıçapla kesişim için test edilir. Birleşme toplam kütleyi, kütle ağırlıklı hızı ve toplam küresel hacmi kullanır. Yüksek özgül göreli enerjide model kütlenin sınırlı bir payını en fazla beş parçaya dağıtır ve kalan gövdenin hızı ile konumunu kütle merkezi çevresinde düzeltir. Parça sayısı 64 gök cismi sınırına tabidir. Fiziksel parçalar karşılıklı çekime girer. Işık, şok halkası ve görsel enkaz grafik katmanında hesaplanır.

Kara delik yarıçapı Schwarzschild ölçeğinden türetilir. Temas modeli bu yarıçapın üç katını basitleştirilmiş yutulma sınırı olarak kullanır. Yutulan kütle kara deliğe eklenir. Kütleçekimi Newton yasasını kullanmaya devam eder.

## Yörüngeler ve ölçek

Dairesel başlangıç hızı `√(G(m₁+m₂)/r)` formülüyle hesaplanır. Dinamik çizgiler, kaydedilen geçmiş ve seçili cismin anlık göreli konum ve hızından çıkarılan iki cisim koniğini gösterir. Çok cisimli sistemde bu tahmin zamanla değişir. Başlangıç Güneş Sistemi, yaklaşık kütle ve yarıçaplarla hazırlanmış bir senaryodur. Gezegen yerleri tarihli efemeris verisinden gelmez.

Sinematik boyutlandırma ve uydu ayrımı yalnız render katmanında uygulanır. Gaz devi halkaları sürekli shader yüzeyidir. Kuşak aracı, merkezi cismin çevresinde analitik hareket eden görsel GPU örnekleri üretir. Asteroit fabrika şablonuyla eklenen ayrı cisimler tam kütleçekimine katılır.

Çözücü Newton mekaniğine ve küresel temaslara dayanır. Gelgit, biçim değişimi, termodinamik ve genel görelilik araştırma modellerini kapsamaz. Tekrarlanabilir yakın doğrulama için `npm run verify:physics`.

