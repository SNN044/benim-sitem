"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

type Profile = {
  id: string;
  email: string;
  phone: string;
  full_name: string;
  apartment_no: number;
  floor: number;
  role: "admin" | "resident";
  is_approved: boolean;
  is_owner: boolean;
  dues_status: "paid" | "pending";
  dues_amount: number;
  payment_date: string | null;
};

export default function CinarApartmaniPortal() {
  const [loading, setLoading] = useState(true);
  const [sessionUser, setSessionUser] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);

  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [apartmentNo, setApartmentNo] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState("dashboard");
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [issues, setIssues] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);

  const [expTitle, setExpTitle] = useState("");
  const [expCategory, setExpCategory] = useState("Tamirat & Bakım");
  const [expAmount, setExpAmount] = useState("");
  const [issueSubject, setIssueSubject] = useState("");
  const [issueDesc, setIssueDesc] = useState("");
  const [ancTitle, setAncTitle] = useState("");
  const [ancCategory, setAncCategory] = useState("Önemli Duyuru");
  const [ancContent, setAncContent] = useState("");

  const showToast = (msg: string, type = "info") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    checkSession();
  }, []);

  async function checkSession() {
    setLoading(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      setSessionUser(session.user);
      await fetchUserProfile(session.user.id);
    }
    setLoading(false);
  }

  async function fetchUserProfile(userId: string) {
    const { data } = await supabase.from("profiles").select("*").eq("id", userId).single();
    if (data) {
      setCurrentUser(data);
      if (data.is_approved) {
        await fetchAllData();
      }
    }
  }

  async function fetchAllData() {
    const [profRes, expRes, issRes, ancRes] = await Promise.all([
      supabase.from("profiles").select("*").order("apartment_no", { ascending: true }),
      supabase.from("expenses").select("*").order("id", { ascending: false }),
      supabase.from("issues").select("*").order("id", { ascending: false }),
      supabase.from("announcements").select("*").order("id", { ascending: false }),
    ]);

    if (profRes.data) setProfiles(profRes.data);
    if (expRes.data) setExpenses(expRes.data);
    if (issRes.data) setIssues(issRes.data);
    if (ancRes.data) setAnnouncements(ancRes.data);
  }

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthLoading(true);

    if (authMode === "login") {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        showToast("Giriş başarısız: E-posta veya şifre hatalı.", "warning");
      } else if (data.user) {
        setSessionUser(data.user);
        await fetchUserProfile(data.user.id);
      }
    } else {
      const aptNum = parseInt(apartmentNo);
      if (isNaN(aptNum) || aptNum < 1 || aptNum > 28) {
        showToast("Lütfen 1 ile 28 arasında geçerli bir daire numarası girin.", "warning");
        setAuthLoading(false);
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            phone: phone,
            apartment_no: aptNum,
          },
        },
      });

      if (error) {
        showToast("Kayıt hatası: " + error.message, "warning");
      } else if (data.user) {
        await fetch("/api/notify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "NEW_REGISTRATION",
            user: { full_name: fullName, email, phone, apartment_no: aptNum },
          }),
        });

        setSessionUser(data.user);
        await fetchUserProfile(data.user.id);
        showToast("Kaydınız alındı! Yönetici onayı bekleniyor.", "success");
      }
    }
    setAuthLoading(false);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setSessionUser(null);
    setCurrentUser(null);
  }

  async function approveUser(user: Profile) {
    const { error } = await supabase.from("profiles").update({ is_approved: true }).eq("id", user.id);
    if (!error) {
      await fetch("/api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "USER_APPROVED", user }),
      });
      showToast(`Daire ${user.apartment_no} (${user.full_name}) onaylandı ve bilgi maili gönderildi.`, "success");
      fetchAllData();
    }
  }

  async function rejectUser(user: Profile) {
    const { error } = await supabase.from("profiles").delete().eq("id", user.id);
    if (!error) {
      showToast(`Daire ${user.apartment_no} kaydı silindi.`, "warning");
      fetchAllData();
    }
  }

  async function markAsPaid(aptId: string, aptNo: number) {
    const today = new Date().toLocaleDateString("tr-TR");
    const { error } = await supabase
      .from("profiles")
      .update({ dues_status: "paid", payment_date: today })
      .eq("id", aptId);
    if (!error) {
      showToast(`Daire ${aptNo} aidatı ödendi olarak işaretlendi!`, "success");
      fetchAllData();
    }
  }

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("expenses").insert([
      {
        title: expTitle,
        category: expCategory,
        amount: parseFloat(expAmount),
        expense_date: new Date().toLocaleDateString("tr-TR"),
      },
    ]);
    if (!error) {
      showToast("Gider kasaya işlendi.", "success");
      setExpTitle("");
      setExpAmount("");
      setActiveModal(null);
      fetchAllData();
    }
  }

  async function handleAddIssue(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) return;
    const { error } = await supabase.from("issues").insert([
      {
        user_id: currentUser.id,
        apartment_no: currentUser.apartment_no,
        user_name: currentUser.full_name,
        subject: issueSubject,
        description: issueDesc,
        status: "open",
        issue_date: new Date().toLocaleDateString("tr-TR"),
      },
    ]);
    if (!error) {
      showToast("Arıza talebiniz yönetime iletildi!", "success");
      setIssueSubject("");
      setIssueDesc("");
      setActiveModal(null);
      fetchAllData();
    }
  }

  async function updateIssueStatus(id: number, status: string) {
    const { error } = await supabase.from("issues").update({ status }).eq("id", id);
    if (!error) {
      showToast("Arıza durumu güncellendi.", "success");
      fetchAllData();
    }
  }

  async function handleAddAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("announcements").insert([
      {
        title: ancTitle,
        category: ancCategory,
        content: ancContent,
        announcement_date: new Date().toLocaleDateString("tr-TR"),
      },
    ]);
    if (!error) {
      showToast("Duyuru yayınlandı!", "success");
      setAncTitle("");
      setAncContent("");
      setActiveModal(null);
      fetchAllData();
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="text-center space-y-3">
          <i className="fa-solid fa-spinner fa-spin text-3xl text-sky-600"></i>
          <p className="text-sm font-semibold text-slate-600">Çınar Apartmanı Portalı Yükleniyor...</p>
        </div>
      </div>
    );
  }

  if (!sessionUser || !currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        {toast && (
          <div className={`fixed top-4 right-4 z-50 p-3.5 rounded-xl shadow-xl text-xs font-semibold text-white ${toast.type === "success" ? "bg-emerald-600" : toast.type === "warning" ? "bg-amber-600" : "bg-slate-900"}`}>
            {toast.msg}
          </div>
        )}

        <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
          <div className="bg-gradient-to-r from-sky-700 to-sky-500 p-6 text-white text-center">
            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center mx-auto mb-3 text-2xl">
              <i className="fa-solid fa-city"></i>
            </div>
            <h1 className="text-xl font-bold">Çınar Apartmanı</h1>
            <p className="text-xs text-sky-100 mt-1">28 Bağımsız Bölüm Yönetim Portalı</p>
          </div>

          <div className="p-6">
            <div className="flex bg-slate-100 p-1 rounded-xl mb-5">
              <button
                type="button"
                onClick={() => setAuthMode("login")}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition ${authMode === "login" ? "bg-white text-sky-700 shadow-sm" : "text-slate-500"}`}
              >
                Giriş Yap
              </button>

<button
type="button"
onClick={() => setAuthMode("register")}
className={flex-1 py-2 text-xs font-bold rounded-lg transition ${authMode === "register" ? "bg-white text-sky-700 shadow-sm" : "text-slate-500"}}
>
Kayıt Ol

{authMode === "register" && (
<>
İsim Soyisim
<input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Örn: Ahmet Yılmaz" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-sky-500 outline-none" />


Daire No (1-28)
<input type="number" min={1} max={28} required value={apartmentNo} onChange={(e) => setApartmentNo(e.target.value)} placeholder="Örn: 12" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-sky-500 outline-none" />

Telefon Numarası
<input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="05XX XXX XX XX" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-sky-500 outline-none" />


</>
)}
E-posta Adresi
<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ornek@email.com" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-sky-500 outline-none" />
Şifre
<input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="En az 6 karakter" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-sky-500 outline-none" />
{authLoading ? "İşlem yapılıyor..." : authMode === "login" ? "Portala Giriş Yap" : "Kayıt Başvurusu Gönder"}





);
}
if (!currentUser.is_approved) {
return (





Yönetici Onayı Bekleniyor
Merhaba {currentUser.full_name}, Çınar Apartmanı Daire {currentUser.apartment_no} için üyelik kaydınız alınmıştır. Güvenlik gereği yönetici onayından sonra portal içeriğine erişebilirsiniz.
Kaydınız onaylandığında {currentUser.email} adresine bilgilendirme e-postası gönderilecektir.


Çıkış Yap



);
}
const isAdmin = currentUser.role === "admin";
const approvedProfiles = profiles.filter((p) => p.is_approved);
const pendingApprovals = profiles.filter((p) => !p.is_approved);
const paidCount = approvedProfiles.filter((p) => p.dues_status === "paid").length;
const aidatPercentage = Math.round((paidCount / 28) * 100);
const openIssuesCount = issues.filter((i) => i.status !== "resolved").length;
const totalIncome = paidCount * 1500;
const totalExpense = expenses.reduce((acc, cur) => acc + Number(cur.amount), 0);
const kasaBakiye = totalIncome - totalExpense;
const filteredApartments = approvedProfiles.filter((apt) => {
const matchesSearch = apt.apartment_no.toString().includes(searchTerm) || apt.full_name.toLowerCase().includes(searchTerm.toLowerCase());
const matchesStatus = statusFilter === "all" || apt.dues_status === statusFilter;
return matchesSearch && matchesStatus;
});
return (

{toast && (
<div className={fixed top-4 right-4 z-50 p-3.5 rounded-xl shadow-xl text-xs font-semibold text-white ${toast.type === "success" ? "bg-emerald-600" : toast.type === "warning" ? "bg-amber-600" : "bg-slate-900"}}>
{toast.msg}

)}



Çınar Apartmanı
28 Bağımsız Bölüm Yönetimi
{[
{ id: "dashboard", icon: "fa-chart-pie", label: "Ana Sayfa" },
{ id: "apartments", icon: "fa-door-closed", label: "Daireler & Aidat", badge: isAdmin && pendingApprovals.length > 0 ? pendingApprovals.length : null },
{ id: "finance", icon: "fa-wallet", label: "Finans & Kasa" },
{ id: "issues", icon: "fa-screwdriver-wrench", label: "Arıza & Talep", badge: openIssuesCount },
{ id: "announcements", icon: "fa-bullhorn", label: "Duyurular" },
].map((tab) => (
<button
key={tab.id}
onClick={() => setActiveTab(tab.id)}
className={px-3 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${ activeTab === tab.id ? "text-sky-600 bg-sky-50" : "text-slate-600 hover:text-sky-600 hover:bg-slate-50" }}
>
<i className={fa-solid ${tab.icon}}> {tab.label}
{tab.badge ? (
{tab.badge}
) : null}

))}
{currentUser.full_name} ({isAdmin ? "Yönetici" : Daire ${currentUser.apartment_no}})

{isAdmin ? "Tam Yetkili Yönetim" : Kat ${currentUser.floor}}







{activeTab === "dashboard" && (

{isAdmin && pendingApprovals.length > 0 && (






{pendingApprovals.length} Yeni Üyelik Onayı Bekliyor
Yeni kayıt olan daire sakinlerini onaylamak için Daireler sekmesine gidin.
<button onClick={() => setActiveTab("apartments")} className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-xl text-xs font-bold">
Onayları İncele


)}
{!isAdmin && (




Daire {currentUser.apartment_no} - Kat {currentUser.floor}

Hoş Geldiniz, {currentUser.full_name}
Çınar Apartmanı Güncel Aidat Durumunuz:
Aylık Aidat Tutarı

₺1.500,00{" "}
<span className={text-xs font-normal ${currentUser.dues_status === "paid" ? "text-emerald-200" : "text-rose-200"}}>
({currentUser.dues_status === "paid" ? "Ödendi" : "Ödenmedi"})





)}
Kasa Bakiyesi
₺{kasaBakiye.toLocaleString("tr-TR")}
+₺{totalIncome.toLocaleString("tr-TR")} Tahsilat



Aidat Tahsilatı
%{aidatPercentage}
Daire Ödedi




<div className="bg-sky-500 h-full rounded-full" style={{ width: ${aidatPercentage}% }}>

Açık Arızalar
{openIssuesCount}
Müdahale Bekliyor




Hızlı İşlemler

{isAdmin && (
<>
<button onClick={() => setActiveModal("expense")} className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
 + Gider / Fatura Ekle

<button onClick={() => setActiveModal("announcement")} className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
 Duyuru Yayınla

</>
)}
<button onClick={() => setActiveModal("issue")} className="bg-amber-500 hover:bg-amber-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
 Arıza Bildir


 Son Duyurular

<button onClick={() => setActiveTab("announcements")} className="text-xs text-sky-600 font-bold">Tümünü Gör →


{announcements.slice(0, 3).map((anc) => (


{anc.category}
{anc.announcement_date}

{anc.title}

))}
{announcements.length === 0 && Henüz duyuru yayınlanmadı.}

 Son Arıza ve Talepler

<button onClick={() => setActiveTab("issues")} className="text-xs text-sky-600 font-bold">Tümünü Gör →


{issues.slice(0, 3).map((iss) => (


{iss.subject}
Daire {iss.apartment_no} • {iss.issue_date}

<span className={text-[10px] font-bold px-2.5 py-0.5 rounded-full ${iss.status === "resolved" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}}>
{iss.status === "resolved" ? "Çözüldü" : iss.status === "in_progress" ? "Yapılıyor" : "İnceleniyor"}


))}
{issues.length === 0 && Açık arıza kaydı bulunmuyor.}




)}
{activeTab === "apartments" && (

{isAdmin && pendingApprovals.length > 0 && (


 Onay Bekleyen Yeni Kayıtlar ({pendingApprovals.length})


{pendingApprovals.map((u) => (


Daire {u.apartment_no}
{u.full_name}
{u.phone} • {u.email}
<button onClick={() => approveUser(u)} className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold">
Onayla

<button onClick={() => rejectUser(u)} className="bg-rose-100 hover:bg-rose-200 text-rose-700 px-3 py-1 rounded-lg text-[11px] font-bold">
Reddet



))}


)}
Çınar Apartmanı - 28 Bağımsız Bölüm
Aylık Aidat: ₺1.500,00
<input
type="text"
value={searchTerm}
onChange={(e) => setSearchTerm(e.target.value)}
placeholder="Daire No veya İsim Ara..."
className="pl-3 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none"
/>
<select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="bg-slate-50 border border-slate-200 text-xs rounded-xl px-3 py-2 font-medium">
Tüm Durumlar
🟢 Ödendi
🔴 Borçlu


{filteredApartments.map((apt) => {
const isPaid = apt.dues_status === "paid";
return (
<div key={apt.id} className={bg-white rounded-2xl border p-4 shadow-sm flex flex-col justify-between ${isPaid ? "border-emerald-200 bg-emerald-50/20" : "border-rose-200 bg-rose-50/20"}}>


Daire {apt.apartment_no}
Kat {apt.floor}


{apt.full_name}
{apt.phone}
Aylık Aidat:
<span className={text-xs font-black ${isPaid ? "text-emerald-600" : "text-rose-600"}}>₺1.500,00

{isPaid ? (

 Ödendi ({apt.payment_date})

) : (
<>

 Borçlu

{isAdmin && (
<button onClick={() => markAsPaid(apt.id, apt.apartment_no)} className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg">
Ödendi Yap

)}
</>
)}


);
})}


)}
{activeTab === "finance" && (



Kasa Defteri ve Apartman Giderleri
Toplam Harcama: ₺{totalExpense.toLocaleString("tr-TR")}
{isAdmin && (
<button onClick={() => setActiveModal("expense")} className="bg-sky-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold">
+ Yeni Gider Ekle

)}
{expenses.map((exp) => (


{exp.title}
{exp.category} • {exp.expense_date}

-₺{Number(exp.amount).toLocaleString("tr-TR")}

))}
{expenses.length === 0 && Henüz gider kaydı eklenmemiş.}


)}
{activeTab === "issues" && (



Arıza, Şikayet ve Talepler
Sadece kendi açtığınız talepleri düzenleyebilir veya yeni talep oluşturabilirsiniz.
<button onClick={() => setActiveModal("issue")} className="bg-amber-500 text-white px-4 py-2.5 rounded-xl text-xs font-bold">
+ Arıza Bildir

{issues.map((iss) => (


Daire {iss.apartment_no} ({iss.user_name})
{iss.status === "resolved" ? "🟢 Çözüldü" : iss.status === "in_progress" ? "🔵 Yapılıyor" : "🟡 İnceleniyor"}

{iss.subject}
{iss.description}
{(isAdmin || iss.user_id === currentUser.id) && (

<select
value={iss.status}
onChange={(e) => updateIssueStatus(iss.id, e.target.value)}
className="text-xs border border-slate-200 rounded-lg px-2 py-1 bg-slate-50 font-bold"
>
🟡 İnceleniyor
🔵 Yapılıyor
🟢 Çözüldü


)}

))}


)}
{activeTab === "announcements" && (



Çınar Apartmanı Duyuruları
Yönetim tarafından yayınlanan duyuru ve kararlar.
{isAdmin && (
<button onClick={() => setActiveModal("announcement")} className="bg-purple-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold">
+ Yeni Duyuru

)}
{announcements.map((anc) => (


{anc.category}
{anc.announcement_date}

{anc.title}
{anc.content}
))}


)}
{[
{ id: "dashboard", icon: "fa-chart-pie", label: "Özet" },
{ id: "apartments", icon: "fa-door-closed", label: "Daireler" },
{ id: "finance", icon: "fa-wallet", label: "Finans" },
{ id: "issues", icon: "fa-screwdriver-wrench", label: "Arızalar" },
{ id: "announcements", icon: "fa-bullhorn", label: "Duyuru" },
].map((tab) => (
<button
key={tab.id}
onClick={() => setActiveTab(tab.id)}
className={flex flex-col items-center justify-center ${activeTab === tab.id ? "text-sky-600" : "text-slate-500"}}
>
<i className={fa-solid ${tab.icon} text-lg}>
{tab.label}

))}

{activeModal && (

{activeModal === "expense" && (

Yeni Gider Ekle
<input required value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="Gider Başlığı" className="w-full border rounded-xl px-3 py-2 text-xs" />
<select value={expCategory} onChange={(e) => setExpCategory(e.target.value)} className="w-full border rounded-xl px-3 py-2 text-xs">
Tamirat & Bakım
Elektrik & Su
Temizlik
Diğer

<input required type="number" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder="Tutar (TL)" className="w-full border rounded-xl px-3 py-2 text-xs" />

<button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 text-xs font-bold text-slate-600">İptal
Kaydet


)}
{activeModal === "issue" && (

Arıza & Talep Bildir
<input required value={issueSubject} onChange={(e) => setIssueSubject(e.target.value)} placeholder="Konu" className="w-full border rounded-xl px-3 py-2 text-xs" />
<textarea required rows={3} value={issueDesc} onChange={(e) => setIssueDesc(e.target.value)} placeholder="Açıklama" className="w-full border rounded-xl px-3 py-2 text-xs" />

<button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 text-xs font-bold text-slate-600">İptal
Gönder


)}
{activeModal === "announcement" && (

Yeni Duyuru Yayınla
<input required value={ancTitle} onChange={(e) => setAncTitle(e.target.value)} placeholder="Duyuru Başlığı" className="w-full border rounded-xl px-3 py-2 text-xs" />
<select value={ancCategory} onChange={(e) => setAncCategory(e.target.value)} className="w-full border rounded-xl px-3 py-2 text-xs">
Önemli Duyuru
Toplantı Kararı
Genel

<textarea required rows={4} value={ancContent} onChange={(e) => setAncContent(e.target.value)} placeholder="Duyuru Metni" className="w-full border rounded-xl px-3 py-2 text-xs" />

<button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 text-xs font-bold text-slate-600">İptal
Yayınla


)}

)}

);
}
