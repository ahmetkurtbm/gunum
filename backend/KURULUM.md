# Google bağlantısı kurulumu (yaklaşık 5 dakika, ücretsiz)

1. https://script.google.com adresinde **Yeni proje** aç, adını `Pusula` yap.
2. `Code.gs` içeriğini silip bu klasördeki `Code.gs` dosyasını yapıştır, kaydet.
3. Üstteki fonksiyon listesinden `kur` seç, **Çalıştır**. İzin ekranını onayla.
   Günlükte çıkan **Gizli anahtar**ı kopyala.
4. **Dağıt → Yeni dağıtım → Web uygulaması**: "Şu kullanıcı olarak çalıştır: Ben", "Erişimi olanlar: Herkes". Sonunda `/exec` ile biten adresi kopyala.
5. Telefonda Pusula → Akış → dişli → **Google bağlantısı**: adresi ve anahtarı yapıştır.

## Bilmen gerekenler

- İzin ekranı Gmail'in **tamamına** erişim ister (GmailApp daha dar izin sunmuyor). Kod yalnızca okur.
- "Erişimi olanlar: Herkes" adrese herkesin istek atabileceği anlamına gelir; veriyi yalnızca anahtar korur. Anahtarı kimseyle paylaşma, repoya yazma. Şüphelenirsen `kur` fonksiyonunu yeniden çalıştır, eski anahtar geçersiz olur.
- `Code.gs` değişirse **Dağıtımı yönet → Düzenle → Yeni sürüm** ile aynı adresi güncelle.

## İş başvurularını aktarmak

`is-basvurulari` klasöründe:

```powershell
node gunum-aktar.mjs
```

Ortam değişkenleri `PUSULA_URL` ve `PUSULA_KEY` tanımlıysa doğrudan arka uca gönderir; değilse `gunum-aktar.json` dosyasını yazar, içeriğini uygulamada İş sekmesine yapıştırırsın.
