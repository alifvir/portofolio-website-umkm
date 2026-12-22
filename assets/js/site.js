// Menu ponsel dan kode promo.
//
// Aturan promo: satu perangkat boleh mengklaim satu kode PER PAKET, sekali.
// Sudah memakai UMKMMAJU (Website UMKM) tetap boleh memakai MURAHBANGET
// (Company Profile), tetapi tidak bisa memakai kode Website UMKM kedua.
// Setelah hitungan mundur sebuah paket habis, paket itu tidak bisa dipromo lagi
// di perangkat tersebut. Penandanya disimpan di localStorage, bukan dihapus,
// jadi memuat ulang halaman tidak mengembalikan promo.
//
// Tidak ada server, jadi tidak ada data pribadi yang dikirim ke mana pun.

(function () {
  "use strict";

  var HARI = 24 * 60 * 60 * 1000;
  var SIMPAN = "promoWebsiteUMKM";

  /* ------------------------------------------------------- menu ponsel */

  var tombol = document.querySelector("[data-nav-tombol]");
  var nav = document.querySelector("[data-nav]");

  if (tombol && nav) {
    var tutupNav = function () {
      nav.setAttribute("data-terbuka", "false");
      tombol.setAttribute("aria-expanded", "false");
    };

    tombol.addEventListener("click", function () {
      var terbuka = nav.getAttribute("data-terbuka") === "true";
      nav.setAttribute("data-terbuka", terbuka ? "false" : "true");
      tombol.setAttribute("aria-expanded", terbuka ? "false" : "true");
    });

    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) tutupNav();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        tutupNav();
        tombol.focus();
      }
    });

    document.addEventListener("click", function (e) {
      if (!nav.contains(e.target) && !tombol.contains(e.target)) tutupNav();
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth >= 960) tutupNav();
    });
  }

  /* ------------------------------------------------------- penjaga gulir

     Input kode promo tinggal di bilah yang menempel di atas. Posisi tata
     letaknya ada di paling atas dokumen, jadi saat difokus peramban mengira
     elemen itu jauh di atas layar dan menggulir halaman ke atas. Akibatnya
     layar melompat begitu pengunjung mulai mengetik. Gulirnya dikembalikan. */

  (function () {
    var bilah = document.querySelector("[data-promo]");
    if (!bilah) return;

    var tenang =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    var pulihkan = function (y) {
      var asal = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = "auto";
      window.scrollTo(0, y);
      document.documentElement.style.scrollBehavior = asal;
    };

    bilah.addEventListener(
      "focusin",
      function () {
        var y = window.scrollY;
        if (tenang) {
          pulihkan(y);
          return;
        }
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            pulihkan(y);
          });
        });
        setTimeout(function () {
          pulihkan(y);
        }, 60);
      },
      true
    );
  })();

  /* ------------------------------------------------------- kode promo */

  var wadah = document.querySelector("[data-promo]");
  var sumber = document.getElementById("data-promo");
  if (!wadah || !sumber) return;

  var data;
  try {
    data = JSON.parse(sumber.textContent);
  } catch (e) {
    return;
  }

  var daftarKode = data.kode || [];
  var masaUmum = data.masa_hari || 7;

  /* Durasi promo bisa beda per kode: kode dari tautan Threads lebih panjang
     daripada kode yang diketik sendiri, supaya calon punya waktu berpikir. */
  function masaUntuk(cocok) {
    return (cocok && cocok.masa_hari) || masaUmum;
  }

  var form = wadah.querySelector("[data-promo-form]");
  var input = wadah.querySelector("[data-promo-input]");
  var pesan = wadah.querySelector("[data-promo-pesan]");
  var aktif = wadah.querySelector("[data-promo-aktif]");
  var teksAktif = wadah.querySelector("[data-promo-teks]");
  var waktu = wadah.querySelector("[data-promo-waktu]");

  function rupiah(n) {
    return "Rp" + n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  function dua(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function sisaTeks(habis) {
    var sisa = habis - Date.now();
    if (sisa < 0) sisa = 0;
    var h = Math.floor(sisa / 3600000);
    var m = Math.floor((sisa % 3600000) / 60000);
    var s = Math.floor((sisa % 60000) / 1000);
    if (h >= 24) return Math.floor(h / 24) + " hari " + dua(h % 24) + ":" + dua(m) + ":" + dua(s);
    return dua(h) + ":" + dua(m) + ":" + dua(s);
  }

  /* Yang disimpan: satu klaim per PAKET, dikunci menurut nama paket.
       {umkm: {kode, paket, mulai, habis}, profil: {...}}
     Penanda yang sudah kedaluwarsa SENGAJA dibiarkan, supaya paket yang sama
     tidak bisa diklaim ulang. Paket lain yang belum pernah diklaim tetap boleh
     memakai kodenya sendiri. Format lama (satu objek {kode, habis}) dibaca
     sebagai klaim untuk paketnya. */
  function bacaSemua() {
    try {
      var teks = localStorage.getItem(SIMPAN);
      if (!teks) return {};
      var d = JSON.parse(teks);
      if (!d || typeof d !== "object") return {};
      var hasil = {};
      if (d.kode && d.habis) {
        hasil[d.paket || "umkm"] = d;
        return hasil;
      }
      Object.keys(d).forEach(function (k) {
        var e = d[k];
        if (e && e.kode && e.habis) hasil[k] = e;
      });
      return hasil;
    } catch (e) {
      return {};
    }
  }

  var klaimMap = bacaSemua();

  function simpanSemua() {
    try {
      localStorage.setItem(SIMPAN, JSON.stringify(klaimMap));
    } catch (e) {
      /* mode privat: promo tetap jalan selama halaman terbuka */
    }
  }

  /* Semua harga di halaman ditandai data-harga + data-paket.
     Teks aslinya disimpan sekali di awal supaya selalu bisa dipulihkan. */
  var semuaHarga = Array.prototype.slice.call(document.querySelectorAll("[data-harga]"));
  semuaHarga.forEach(function (el) {
    el.setAttribute("data-asli", el.innerHTML);
  });

  var semuaCoret = Array.prototype.slice.call(document.querySelectorAll("[data-coret]"));
  var semuaHitung = Array.prototype.slice.call(document.querySelectorAll("[data-hitung]"));

  function daftarPaketPromo() {
    var u = [];
    daftarKode.forEach(function (k) {
      if (u.indexOf(k.paket) < 0) u.push(k.paket);
    });
    return u;
  }

  function klaimAktif(paket) {
    var d = klaimMap[paket];
    return d && Date.now() < d.habis ? d : null;
  }

  function cariKode(isi) {
    for (var i = 0; i < daftarKode.length; i++) {
      if (daftarKode[i].kode === isi) return daftarKode[i];
    }
    return null;
  }

  function tulisPesan(teks, salah) {
    if (!pesan) return;
    pesan.hidden = false;
    pesan.textContent = teks;
    pesan.setAttribute("data-salah", salah ? "true" : "false");
  }

  var jeda = null;

  /* Menggambar ulang seluruh halaman dari klaimMap. Dipanggil tiap detik. */
  function segarkan() {
    var aktifs = [];
    daftarPaketPromo().forEach(function (p) {
      var d = klaimAktif(p);
      if (d) aktifs.push(d);
    });

    semuaHarga.forEach(function (el) {
      var promo = Number(el.getAttribute("data-harga-promo") || 0);
      var asli = el.getAttribute("data-asli");
      var d = promo ? klaimAktif(el.getAttribute("data-paket")) : null;
      el.innerHTML = d ? rupiah(promo) : asli;
    });

    semuaCoret.forEach(function (el) {
      el.hidden = !klaimAktif(el.getAttribute("data-coret"));
    });

    semuaHitung.forEach(function (el) {
      var d = klaimAktif(el.getAttribute("data-hitung"));
      el.hidden = !d;
      var isi = el.querySelector("[data-sisa]");
      if (d && isi) isi.textContent = sisaTeks(d.habis);
    });

    /* Bilah atas: ringkasan kode yang sedang aktif. */
    if (aktif) aktif.hidden = aktifs.length === 0;
    if (aktifs.length) {
      var paling = aktifs[0];
      aktifs.forEach(function (d) {
        if (d.habis < paling.habis) paling = d;
      });
      if (teksAktif) {
        if (aktifs.length === 1) {
          var c = cariKode(paling.kode);
          if (c) {
            /* Kode kampanye tidak ditulis di bilah atas, supaya tidak ikut
               terbaca orang lain di layar. Yang tampil hanya besar potongannya. */
            teksAktif.textContent = c.hanya_tautan
              ? "Kode promo aktif, " + c.diskon + "%"
              : "Kode " + c.kode + " aktif, " + c.diskon + "%";
            teksAktif.setAttribute("title", "Berlaku untuk " + c.label);
          }
        } else {
          teksAktif.textContent = aktifs.length + " kode promo aktif";
          teksAktif.setAttribute(
            "title",
            aktifs
              .map(function (d) {
                var c = cariKode(d.kode);
                return c ? c.label : d.paket;
              })
              .join(", ")
          );
        }
      }
      if (waktu) waktu.textContent = sisaTeks(paling.habis);
    }

    /* Formulir: tetap terbuka selama masih ada paket yang belum diklaim. */
    var belum = daftarPaketPromo().filter(function (p) {
      return !klaimMap[p];
    });
    if (form) {
      var habisSemua = belum.length === 0;
      form.hidden = habisSemua && aktifs.length > 0;
      var isiForm = form.querySelectorAll("input, button");
      for (var i = 0; i < isiForm.length; i++) {
        isiForm[i].disabled = habisSemua;
        if (habisSemua) isiForm[i].setAttribute("aria-disabled", "true");
        else isiForm[i].removeAttribute("aria-disabled");
      }
      if (habisSemua && aktifs.length === 0) {
        if (input) input.value = "";
        tulisPesan(
          "Jatah promo di perangkat ini sudah terpakai. Harga promo tidak bisa dipakai lagi di sini.",
          true
        );
      }
    }

    if (!aktifs.length && jeda) {
      clearInterval(jeda);
      jeda = null;
    }
  }

  function mulaiDetik() {
    if (jeda) return;
    jeda = setInterval(segarkan, 1000);
  }

  /* Kode kampanye bertanda `hanya_tautan` cuma boleh masuk lewat ?kode=.
     Kalau diketik di formulir, diperlakukan seperti kode tidak dikenal, supaya
     kode itu tidak bisa disebar ulang dari halaman. */
  function cariKodeKetik(isi) {
    var cocok = cariKode(isi);
    if (cocok && cocok.hanya_tautan) return null;
    return cocok;
  }

  /* Dipakai dua pintu: formulir di bilah atas, dan tautan referal ?kode=...
     Aturannya: satu klaim per paket. Kode untuk paket yang belum pernah
     diklaim di perangkat ini tetap diterima, walau paket lain sudah dipakai. */
  function klaim(mentah, dariTautan) {
    var isi = (mentah || "").trim().toUpperCase();

    if (!isi) {
      tulisPesan("Kode promonya diisi dulu ya.", true);
      return false;
    }

    var cocok = dariTautan ? cariKode(isi) : cariKodeKetik(isi);
    if (!cocok) {
      tulisPesan("Kode tidak dikenali. Coba periksa lagi hurufnya.", true);
      return false;
    }

    var lama = klaimMap[cocok.paket];
    if (lama) {
      if (lama.kode === cocok.kode && Date.now() < lama.habis) {
        /* Kode yang sama dibuka lagi (refresh tautan): sudah aktif, bukan galat. */
        if (dariTautan) {
          if (pesan) pesan.hidden = true;
        } else {
          tulisPesan("Kode " + cocok.kode + " sudah aktif. Harganya sudah berlaku di halaman ini.", false);
        }
        segarkan();
        mulaiDetik();
        return true;
      }
      tulisPesan(
        "Promo " +
          cocok.label +
          " sudah pernah dipakai di perangkat ini. Kode untuk paket lain masih bisa dipakai.",
        true
      );
      return false;
    }

    var sekarang = Date.now();
    klaimMap[cocok.paket] = {
      kode: cocok.kode,
      paket: cocok.paket,
      mulai: sekarang,
      habis: sekarang + masaUntuk(cocok) * HARI,
    };
    simpanSemua();
    if (input) input.value = "";
    if (pesan) pesan.hidden = true;
    segarkan();
    mulaiDetik();
    return true;
  }

  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      klaim(input && input.value, false);
    });
  }

  /* Tautan referal: /?kode=... langsung mengaktifkan promo, tanpa mengetik.
     Kode bertanda `hanya_tautan` hanya bisa masuk lewat pintu ini. */
  function kodeDariTautan() {
    var cocok;
    try {
      cocok = new URLSearchParams(window.location.search).get("kode");
    } catch (e) {
      return "";
    }
    return (cocok || "").trim().toUpperCase();
  }

  /* Keadaan saat halaman dibuka. */
  var dariTautan = kodeDariTautan();
  if (dariTautan) klaim(dariTautan, true);
  segarkan();
  if (
    daftarPaketPromo().some(function (p) {
      return klaimAktif(p);
    })
  )
    mulaiDetik();
})();
