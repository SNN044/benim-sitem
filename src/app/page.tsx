"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import emailjs from "@emailjs/browser";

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
  pending_full_name?: string | null;
  pending_apartment_no?: number | null;
  has_profile_request?: boolean;
};

type MonthlyDue = {
  id?: number;
  user_id: string;
  apartment_no: number;
  period: string;
  amount: number;
  status: "paid" | "pending" | "review";
  payment_date: string | null;
  receipt_url: string | null;
};

const PERIODS = [
  { value: "2026-10", label: "Ekim 2026" },
  { value: "2026-11", label: "Kasım 2026" },
  { value: "2026-12", label: "Aralık 2026" },
  { value: "2027-01", label: "Ocak 2027" },
  { value: "2027-02", label: "Şubat 2027" },
];

export default function CinarApartmaniPortal() {
  const [loading, setLoading] = useState(true);
  const [sessionUser, setSessionUser] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);

  const [authMode, setAuthMode] = useState<"login" | "register" | "forgot">("login");
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [apartmentNo, setApartmentNo] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState("dashboard");
  const [selectedPeriod, setSelectedPeriod] = useState("2026-12");
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [monthlyDues, setMonthlyDues] = useState<MonthlyDue[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [issues, setIssues] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);

  const [profPhone, setProfPhone] = useState("");
  const [profReqName, setProfReqName] = useState("");
  const [profReqApt, setProfReqApt] = useState("");
  const [editingUser, setEditingUser] = useState<Profile | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editApt, setEditApt] = useState("");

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
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setIsResettingPassword(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function checkSession() {
    try {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setSessionUser(session.user);
        await fetchUserProfile(session.user.id);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function fetchUserProfile(userId: string) {
    const { data } = await supabase.from("profiles").select("*").eq("id", userId).single();
    if (data) {
      setCurrentUser(data);
      setProfPhone(data.phone || "");
      setProfReqName(data.full_name || "");
      setProfReqApt(data.apartment_no?.toString() || "");
      if (data.is_approved) await fetchAllData();
    }
  }

  async function fetchAllData() {
    const [profRes, duesRes, expRes, issRes, ancRes] = await Promise.all([
      supabase.from("profiles").select("*").order("apartment_no", { ascending: true }),
      supabase.from("monthly_dues").select("*"),
      supabase.from("expenses").select("*").order("id", { ascending: false }),
      supabase.from("issues").select("*").order("id", { ascending: false }),
      supabase.from("announcements").select("*").order("id", { ascending: false }),
    ]);
    if (profRes.data) setProfiles(profRes.data);
    if (duesRes.data) setMonthlyDues(duesRes.data);
    if (expRes.data) setExpenses(expRes.data);
    if (issRes.data) setIssues(issRes.data);
    if (ancRes.data) setAnnouncements(ancRes.data);
  }

  async function handlePasswordResetRequest(e: React.FormEvent) {
    e.preventDefault();
    setAuthLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    if (error) showToast("Hata: " + error.message, "warning");
    else { showToast("Şifre sıfırlama bağlantısı e-postanıza gönderildi!", "success"); setAuthMode("login"); }
    setAuthLoading(false);
  }

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    setAuthLoading(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) showToast("Şifre güncellenemedi: " + error.message, "warning");
    else { showToast("Şifreniz güncellendi! Giriş yapabilirsiniz.", "success"); setIsResettingPassword(false); setNewPassword(""); }
    setAuthLoading(false);
  }

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthLoading(true);
    if (authMode === "login") {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) showToast("Giriş başarısız: E-posta veya şifre hatalı.", "warning");
      else if (data.user) { setSessionUser(data.user); await fetchUserProfile(data.user.id); }
    } else {
      const aptNum = parseInt(apartmentNo);
      if (isNaN(aptNum) || aptNum < 1 || aptNum > 28) {
        showToast("Lütfen 1 ile 28 arasında geçerli bir daire numarası girin.", "warning");
        setAuthLoading(false);
        return;
      }
      const { data, error } = await supabase.auth.signUp({
        email, password, options: { data: { full_name: fullName, phone, apartment_no: aptNum } }
      });
      if (error) showToast("Kayıt hatası: " + error.message, "warning");
      else if (data.user) { setSessionUser(data.user); await fetchUserProfile(data.user.id); showToast("Kaydınız alındı! Yönetici onayı bekleniyor.", "success"); }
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
      try {
        await emailjs.send("service_3948271", "template_zr45tej", { to_email: user.email, to_name: user.full_name, apartment_no: user.apartment_no }, "D1VycJLPlokqLhW4R");
        showToast(`Daire ${user.apartment_no} onaylandı ve mail gönderildi!`, "success");
      } catch {
        showToast(`Daire ${user.apartment_no} onaylandı!`, "success");
      }
      fetchAllData();
    }
  }
  async function deleteUserCompletely(user: Profile) {
    if (!confirm(`${user.full_name} (Daire ${user.apartment_no}) kaydını silmek istediğinize emin misiniz?`)) return;
    const { error } = await supabase.rpc("delete_user_by_admin", { target_user_id: user.id });
    if (error) showToast("Silme hatası: " + error.message, "warning");
    else { showToast(`${user.full_name} silindi.`, "success"); fetchAllData(); }
  }

  async function toggleAdminRole(user: Profile) {
    const newRole = user.role === "admin" ? "resident" : "admin";
    const { error } = await supabase.from("profiles").update({ role: newRole }).eq("id", user.id);
    if (!error) { showToast(`Yetki güncellendi: ${newRole === "admin" ? "Yönetici" : "Sakin"}`, "success"); fetchAllData(); }
  }

  async function handleUpdateOwnPhone(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) return;
    const { error } = await supabase.from("profiles").update({ phone: profPhone }).eq("id", currentUser.id);
    if (!error) { showToast("Telefon numaranız güncellendi!", "success"); fetchUserProfile(currentUser.id); }
  }

  async function handleRequestProfileChange(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) return;
    const aptNum = parseInt(profReqApt);
    if (isNaN(aptNum) || aptNum < 1 || aptNum > 28) { showToast("Geçerli bir daire no (1-28) girin.", "warning"); return; }
    const { error } = await supabase.from("profiles").update({ pending_full_name: profReqName, pending_apartment_no: aptNum, has_profile_request: true }).eq("id", currentUser.id);
    if (!error) { showToast("Değişiklik talebiniz yönetici onayına gönderildi!", "success"); fetchUserProfile(currentUser.id); }
  }

  async function approveProfileChange(user: Profile) {
    const newName = user.pending_full_name || user.full_name;
    const newApt = user.pending_apartment_no || user.apartment_no;
    const { error } = await supabase.from("profiles").update({ full_name: newName, apartment_no: newApt, floor: Math.ceil(newApt / 4), pending_full_name: null, pending_apartment_no: null, has_profile_request: false }).eq("id", user.id);
    if (!error) { showToast("Profil değişikliği onaylandı!", "success"); fetchAllData(); }
  }

  async function rejectProfileChange(user: Profile) {
    const { error } = await supabase.from("profiles").update({ pending_full_name: null, pending_apartment_no: null, has_profile_request: false }).eq("id", user.id);
    if (!error) { showToast("Talep reddedildi.", "warning"); fetchAllData(); }
  }

  function openEditUserModal(user: Profile) {
    setEditingUser(user); setEditName(user.full_name); setEditPhone(user.phone); setEditApt(user.apartment_no.toString()); setActiveModal("editUser");
  }

  async function handleAdminSaveUser(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    const aptNum = parseInt(editApt);
    const { error } = await supabase.from("profiles").update({ full_name: editName, phone: editPhone, apartment_no: aptNum, floor: Math.ceil(aptNum / 4), has_profile_request: false, pending_full_name: null, pending_apartment_no: null }).eq("id", editingUser.id);
    if (!error) { showToast("Kullanıcı bilgileri güncellendi!", "success"); setActiveModal(null); setEditingUser(null); fetchAllData(); }
  }

  async function markPeriodAsPaid(apt: Profile, period: string) {
    const today = new Date().toLocaleDateString("tr-TR");
    const { error } = await supabase.from("monthly_dues").upsert({ user_id: apt.id, apartment_no: apt.apartment_no, period, amount: 1500, status: "paid", payment_date: today }, { onConflict: "user_id,period" });
    if (!error) { showToast(`Daire ${apt.apartment_no} (${period}) aidatı ödendi yapıldı!`, "success"); fetchAllData(); }
  }

  async function revertPeriodPayment(apt: Profile, period: string, hasReceipt: boolean) {
    const { error } = await supabase.from("monthly_dues").update({ status: hasReceipt ? "review" : "pending", payment_date: null }).eq("user_id", apt.id).eq("period", period);
    if (!error) { showToast(`Daire ${apt.apartment_no} (${period}) ödemesi geri alındı!`, "warning"); fetchAllData(); }
  }

  async function handleReceiptUpload(e: React.ChangeEvent<HTMLInputElement>, period: string) {
    if (!e.target.files || e.target.files.length === 0 || !currentUser) return;
    const file = e.target.files[0];
    setUploading(true);
    const fileName = `${currentUser.id}_${period}_${Date.now()}.${file.name.split(".").pop()}`;
    const { error: uploadError } = await supabase.storage.from("dekontlar").upload(fileName, file);
    if (uploadError) { showToast("Dekont yükleme hatası: " + uploadError.message, "warning"); setUploading(false); return; }
    const { data: urlData } = supabase.storage.from("dekontlar").getPublicUrl(fileName);
    const { error: dbError } = await supabase.from("monthly_dues").upsert({ user_id: currentUser.id, apartment_no: currentUser.apartment_no, period, amount: 1500, status: "review", receipt_url: urlData.publicUrl }, { onConflict: "user_id,period" });
    if (!dbError) { showToast("Dekontunuz yüklendi! Yönetici onayı bekleniyor.", "success"); fetchAllData(); }
    setUploading(false);
  }

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("expenses").insert([{ title: expTitle, category: expCategory, amount: parseFloat(expAmount), expense_date: new Date().toLocaleDateString("tr-TR") }]);
    if (!error) { showToast("Gider kasaya işlendi.", "success"); setExpTitle(""); setExpAmount(""); setActiveModal(null); fetchAllData(); }
  }

  async function handleAddIssue(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) return;
    const { error } = await supabase.from("issues").insert([{ user_id: currentUser.id, apartment_no: currentUser.apartment_no, user_name: currentUser.full_name, subject: issueSubject, description: issueDesc, status: "open", issue_date: new Date().toLocaleDateString("tr-TR") }]);
    if (!error) { showToast("Arıza talebiniz yönetime iletildi!", "success"); setIssueSubject(""); setIssueDesc(""); setActiveModal(null); fetchAllData(); }
  }

  async function updateIssueStatus(id: number, status: string) {
    const { error } = await supabase.from("issues").update({ status }).eq("id", id);
    if (!error) { showToast("Arıza durumu güncellendi.", "success"); fetchAllData(); }
  }

  async function handleAddAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("announcements").insert([{ title: ancTitle, category: ancCategory, content: ancContent, announcement_date: new Date().toLocaleDateString("tr-TR") }]);
    if (!error) { showToast("Duyuru yayınlandı!", "success"); setAncTitle(""); setAncContent(""); setActiveModal(null); fetchAllData(); }
  }
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <p className="text-sm font-semibold text-slate-600">Çınar Apartmanı Portalı Yükleniyor...</p>
      </div>
    );
  }

  if (isResettingPassword) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900 text-center">Yeni Şifre Belirle</h2>
          <form onSubmit={handleUpdatePassword} className="space-y-3">
            <input type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Yeni şifreniz" className="w-full border rounded-xl px-3 py-2.5 text-xs outline-none" />
            <button disabled={authLoading} type="submit" className="w-full bg-sky-600 text-white py-3 rounded-xl text-xs font-bold">
              {authLoading ? "Güncelleniyor..." : "Şifremi Güncelle"}
            </button>
          </form>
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
        <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border overflow-hidden">
          <div className="bg-gradient-to-r from-sky-700 to-sky-500 p-6 text-white text-center">
            <h1 className="text-xl font-bold">Çınar Apartmanı</h1>
            <p className="text-xs text-sky-100 mt-1">28 Bağımsız Bölüm Yönetim Portalı</p>
          </div>
          <div className="p-6">
            <div className="flex bg-slate-100 p-1 rounded-xl mb-5">
              <button type="button" onClick={() => setAuthMode("login")} className={`flex-1 py-2 text-xs font-bold rounded-lg transition ${authMode !== "register" ? "bg-white text-sky-700 shadow-sm" : "text-slate-500"}`}>Giriş Yap</button>
              <button type="button" onClick={() => setAuthMode("register")} className={`flex-1 py-2 text-xs font-bold rounded-lg transition ${authMode === "register" ? "bg-white text-sky-700 shadow-sm" : "text-slate-500"}`}>Kayıt Ol</button>
            </div>
            <form onSubmit={authMode === "forgot" ? handlePasswordResetRequest : handleAuth} className="space-y-3">
              {authMode === "register" && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">İsim Soyisim</label>
                    <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Örn: Ahmet Yılmaz" className="w-full border rounded-xl px-3 py-2.5 text-xs outline-none" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Daire No (1-28)</label>
                      <input type="number" min={1} max={28} required value={apartmentNo} onChange={(e) => setApartmentNo(e.target.value)} placeholder="Örn: 12" className="w-full border rounded-xl px-3 py-2.5 text-xs outline-none" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Telefon</label>
                      <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="05XX XXX XX XX" className="w-full border rounded-xl px-3 py-2.5 text-xs outline-none" />
                    </div>
                  </div>
                </>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">E-posta Adresi</label>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ornek@email.com" className="w-full border rounded-xl px-3 py-2.5 text-xs outline-none" />
              </div>
              {authMode !== "forgot" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Şifre</label>
                  <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="En az 6 karakter" className="w-full border rounded-xl px-3 py-2.5 text-xs outline-none" />
                </div>
              )}
              {authMode === "login" && (
                <div className="flex justify-end">
                  <button type="button" onClick={() => setAuthMode("forgot")} className="text-[11px] font-semibold text-sky-600 hover:underline">Şifremi Unuttum?</button>
                </div>
              )}
              {authMode === "forgot" && (
                <div className="flex justify-end">
                  <button type="button" onClick={() => setAuthMode("login")} className="text-[11px] font-semibold text-slate-500 hover:underline">← Giriş Ekranına Dön</button>
                </div>
              )}
              <button disabled={authLoading} type="submit" className="w-full bg-sky-600 hover:bg-sky-700 text-white py-3 rounded-xl text-xs font-bold shadow-md transition mt-2">
                {authLoading ? "İşlem yapılıyor..." : authMode === "forgot" ? "Sıfırlama Bağlantısı Gönder" : authMode === "login" ? "Portala Giriş Yap" : "Kayıt Başvurusu Gönder"}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }
  if (!currentUser.is_approved) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border p-6 text-center space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Yönetici Onayı Bekleniyor</h2>
          <p className="text-xs text-slate-600">Merhaba <strong>{currentUser.full_name}</strong>, Daire {currentUser.apartment_no} üyelik kaydınız alınmıştır. Yönetici onayından sonra giriş yapabilirsiniz.</p>
          <button onClick={handleLogout} className="w-full bg-slate-900 text-white py-2.5 rounded-xl text-xs font-bold">Çıkış Yap</button>
        </div>
      </div>
    );
  }

  const isAdmin = currentUser.role === "admin";
  const approvedProfiles = profiles.filter((p) => p.is_approved);
  const pendingApprovals = profiles.filter((p) => !p.is_approved);
  const profileRequests = approvedProfiles.filter((p) => p.has_profile_request);
  const periodDues = monthlyDues.filter((d) => d.period === selectedPeriod);
  const paidCount = periodDues.filter((d) => d.status === "paid").length;
  const aidatPercentage = Math.round((paidCount / 28) * 100);
  const openIssuesCount = issues.filter((i) => i.status !== "resolved").length;
  const totalIncome = monthlyDues.filter((d) => d.status === "paid").length * 1500;
  const totalExpense = expenses.reduce((acc, cur) => acc + Number(cur.amount), 0);
  const kasaBakiye = totalIncome - totalExpense;
  const myPeriodDue = periodDues.find((d) => d.user_id === currentUser.id);
  const myStatus = myPeriodDue?.status || "pending";

  const filteredApartments = approvedProfiles.filter((apt) => {
    const aptStatus = periodDues.find((d) => d.user_id === apt.id)?.status || "pending";
    const matchesSearch = apt.apartment_no.toString().includes(searchTerm) || apt.full_name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "all" || aptStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="min-h-screen flex flex-col">
      {toast && (
        <div className={`fixed top-4 right-4 z-50 p-3.5 rounded-xl shadow-xl text-xs font-semibold text-white ${toast.type === "success" ? "bg-emerald-600" : toast.type === "warning" ? "bg-amber-600" : "bg-slate-900"}`}>{toast.msg}</div>
      )}

      <nav className="bg-white border-b border-slate-200 shadow-sm sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex justify-between h-16 items-center">
          <div>
            <h1 className="font-bold text-slate-900 text-base sm:text-lg">Çınar Apartmanı</h1>
            <p className="text-xs text-slate-500">28 Bağımsız Bölüm Yönetimi</p>
          </div>
          <div className="hidden md:flex items-center space-x-1">
            {[
              { id: "dashboard", label: "Ana Sayfa" },
              { id: "apartments", label: "Daireler & Üyeler", badge: isAdmin && (pendingApprovals.length + profileRequests.length) > 0 ? (pendingApprovals.length + profileRequests.length) : null },
              { id: "finance", label: "Finans & Kasa" },
              { id: "issues", label: "Arıza & Talep", badge: openIssuesCount },
              { id: "announcements", label: "Duyurular" },
              { id: "profile", label: "Profilim" },
            ].map((tab) => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`px-3 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${activeTab === tab.id ? "text-sky-600 bg-sky-50" : "text-slate-600 hover:bg-slate-50"}`}>
                {tab.label}
                {tab.badge ? <span className="bg-amber-100 text-amber-800 text-xs px-2 py-0.5 rounded-full font-bold">{tab.badge}</span> : null}
              </button>
            ))}
          </div>
          <div className="flex items-center space-x-3">
            <button onClick={() => setActiveTab("profile")} className="text-right hidden sm:block">
              <div className="text-xs font-bold text-slate-800">{currentUser.full_name} ({isAdmin ? "Yönetici" : `Daire ${currentUser.apartment_no}`})</div>
              <div className="text-[11px] text-sky-600 font-semibold">Profilim</div>
            </button>
            <button onClick={handleLogout} className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-xs font-bold text-slate-700">Çıkış</button>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 pb-24 md:pb-8">
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm mb-6 flex justify-between items-center">
          <span className="text-xs font-bold text-slate-700">İncelenen Aidat Dönemi:</span>
          <select value={selectedPeriod} onChange={(e) => setSelectedPeriod(e.target.value)} className="bg-sky-50 border border-sky-200 text-sky-900 text-xs font-bold rounded-xl px-4 py-2 outline-none">
            {PERIODS.map((p) => (<option key={p.value} value={p.value}>{p.label}</option>))}
          </select>
        </div>

        {activeTab === "dashboard" && (
          <div className="space-y-6">
            {isAdmin && (pendingApprovals.length > 0 || profileRequests.length > 0) && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex justify-between items-center">
                <div className="text-xs font-bold text-amber-900">{pendingApprovals.length} Yeni Üyelik ve {profileRequests.length} Profil Değişiklik Talebi Bekliyor</div>
                <button onClick={() => setActiveTab("apartments")} className="bg-amber-600 text-white px-4 py-2 rounded-xl text-xs font-bold">Talepleri İncele</button>
              </div>
            )}
            {!isAdmin && (
              <div className="bg-gradient-to-r from-sky-700 to-sky-500 rounded-2xl p-6 text-white shadow-xl flex flex-col md:flex-row justify-between gap-4">
                <div>
                  <span className="bg-white/20 text-xs px-3 py-1 rounded-full font-semibold">Daire {currentUser.apartment_no} - Kat {currentUser.floor}</span>
                  <h2 className="text-xl font-bold mt-2">Hoş Geldiniz, {currentUser.full_name}</h2>
                </div>
                <div className="bg-white/10 border border-white/20 rounded-xl p-4 space-y-2">
                  <div className="text-xs">Aylık Aidat ({PERIODS.find((p) => p.value === selectedPeriod)?.label})</div>
                  <div className="text-2xl font-black">₺1.500,00 ({myStatus === "paid" ? "Ödendi" : myStatus === "review" ? "Dekont İnceleniyor" : "Ödenmedi"})</div>
                  {myStatus !== "paid" && (
                    <label className="inline-block bg-white text-sky-700 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer">
                      {uploading ? "Yükleniyor..." : "Dekont Yükle (Fotoğraf/PDF)"}
                      <input type="file" accept="image/*,.pdf" disabled={uploading} onChange={(e) => handleReceiptUpload(e, selectedPeriod)} className="hidden" />
                    </label>
                  )}
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl p-5 border">
                <p className="text-xs text-slate-500 uppercase">Genel Kasa Bakiyesi</p>
                <h3 className="text-2xl font-extrabold text-slate-900 mt-1">₺{kasaBakiye.toLocaleString("tr-TR")}</h3>
              </div>
              <div className="bg-white rounded-2xl p-5 border">
                <p className="text-xs text-slate-500 uppercase">Dönem Tahsilatı</p>
                <h3 className="text-2xl font-extrabold text-slate-900 mt-1">%{aidatPercentage} ({paidCount} / 28)</h3>
              </div>
              <div className="bg-white rounded-2xl p-5 border">
                <p className="text-xs text-slate-500 uppercase">Açık Arızalar</p>
                <h3 className="text-2xl font-extrabold text-slate-900 mt-1">{openIssuesCount}</h3>
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl border flex flex-wrap gap-2">
              {isAdmin && (
                <>
                  <button onClick={() => setActiveModal("expense")} className="bg-slate-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold">+ Gider Ekle</button>
                  <button onClick={() => setActiveModal("announcement")} className="bg-purple-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold">Duyuru Yayınla</button>
                </>
              )}
              <button onClick={() => setActiveModal("issue")} className="bg-amber-500 text-white px-4 py-2.5 rounded-xl text-xs font-bold">Arıza Bildir</button>
            </div>
          </div>
        )}
        {activeTab === "apartments" && (
          <div className="space-y-6">
            {isAdmin && pendingApprovals.length > 0 && (
              <div className="bg-white p-5 rounded-2xl border-2 border-amber-300 space-y-3">
                <h2 className="text-base font-bold text-amber-900">Onay Bekleyen Yeni Kayıtlar ({pendingApprovals.length})</h2>
                {pendingApprovals.map((u) => (
                  <div key={u.id} className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between">
                    <div className="text-xs"><strong>Daire {u.apartment_no} - {u.full_name}</strong> ({u.phone} • {u.email})</div>
                    <div className="flex gap-2">
                      <button onClick={() => approveUser(u)} className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold">Onayla</button>
                      <button onClick={() => deleteUserCompletely(u)} className="bg-rose-100 text-rose-700 px-3 py-1.5 rounded-lg text-xs font-bold">Sil</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {isAdmin && profileRequests.length > 0 && (
              <div className="bg-white p-5 rounded-2xl border-2 border-sky-300 space-y-3">
                <h2 className="text-base font-bold text-sky-900">Profil Değişiklik Talepleri ({profileRequests.length})</h2>
                {profileRequests.map((u) => (
                  <div key={u.id} className="p-3 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-between text-xs">
                    <div>Mevcut: <strong>{u.full_name} (Daire {u.apartment_no})</strong> → Talep: <strong>{u.pending_full_name} (Daire {u.pending_apartment_no})</strong></div>
                    <div className="flex gap-2">
                      <button onClick={() => approveProfileChange(u)} className="bg-sky-600 text-white px-3 py-1.5 rounded-lg font-bold">Onayla</button>
                      <button onClick={() => rejectProfileChange(u)} className="bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg font-bold">Reddet</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap gap-3 justify-between items-center">
              <h2 className="text-lg font-bold text-slate-900">Çınar Apartmanı - 28 Bağımsız Bölüm</h2>
              <div className="flex gap-2">
                <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Daire No veya İsim..." className="px-3 py-2 bg-slate-50 border rounded-xl text-xs" />
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="bg-slate-50 border text-xs rounded-xl px-3 py-2">
                  <option value="all">Tüm Durumlar</option>
                  <option value="paid">Ödendi</option>
                  <option value="review">Dekont Var</option>
                  <option value="pending">Borçlu</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredApartments.map((apt) => {
                const dueRecord = periodDues.find((d) => d.user_id === apt.id);
                const aptStatus = dueRecord?.status || "pending";
                const isPaid = aptStatus === "paid";
                return (
                  <div key={apt.id} className={`bg-white rounded-2xl border p-4 space-y-3 ${isPaid ? "border-emerald-200" : "border-rose-200"}`}>
                    <div className="flex justify-between items-center border-b pb-2">
                      <span className="text-xs font-bold bg-slate-100 px-2 py-0.5 rounded">Daire {apt.apartment_no} (Kat {apt.floor})</span>
                      {apt.role === "admin" && <span className="text-[10px] font-bold bg-sky-100 text-sky-800 px-1.5 py-0.5 rounded">Yönetici</span>}
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-sm">{apt.full_name}</h4>
                      <p className="text-xs text-slate-500">{apt.phone}</p>
                    </div>
                    {isPaid ? (
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-lg text-center">Ödendi ({dueRecord?.payment_date})</div>
                        {isAdmin && <button onClick={() => revertPeriodPayment(apt, selectedPeriod, !!dueRecord?.receipt_url)} className="w-full text-[11px] font-bold text-rose-600 border border-rose-200 py-1 rounded-lg">↺ Ödemeyi Geri Al</button>}
                      </div>
                    ) : (
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-rose-700 bg-rose-100 px-2 py-1 rounded-lg">{aptStatus === "review" ? "Dekont Var" : "Borçlu"}</span>
                        {isAdmin && <button onClick={() => markPeriodAsPaid(apt, selectedPeriod)} className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-lg">Ödendi Yap</button>}
                      </div>
                    )}
                    {dueRecord?.receipt_url && (isAdmin || apt.id === currentUser.id) && (
                      <a href={dueRecord.receipt_url} target="_blank" rel="noreferrer" className="block text-center text-xs font-bold text-sky-700 bg-sky-50 py-1 rounded-lg border border-sky-200">Dekontu Görüntüle</a>
                    )}
                    {isAdmin && (
                      <div className="pt-2 border-t flex gap-1">
                        <button onClick={() => openEditUserModal(apt)} className="flex-1 text-[11px] font-bold bg-slate-100 py-1 rounded">Düzenle</button>
                        {apt.id !== currentUser.id && (
                          <>
                            <button onClick={() => toggleAdminRole(apt)} className="flex-1 text-[11px] font-bold bg-sky-50 text-sky-700 py-1 rounded">{apt.role === "admin" ? "Yetki Al" : "Yönetici Yap"}</button>
                            <button onClick={() => deleteUserCompletely(apt)} className="px-2 text-[11px] font-bold bg-rose-50 text-rose-700 py-1 rounded">Sil</button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {activeTab === "finance" && (
          <div className="space-y-4">
            <div className="bg-white p-5 rounded-2xl border flex justify-between items-center">
              <h2 className="text-lg font-bold">Kasa Giderleri (Toplam: ₺{totalExpense.toLocaleString("tr-TR")})</h2>
              {isAdmin && <button onClick={() => setActiveModal("expense")} className="bg-sky-600 text-white px-4 py-2 rounded-xl text-xs font-bold">+ Gider Ekle</button>}
            </div>
            <div className="bg-white rounded-2xl border divide-y">
              {expenses.map((exp) => (
                <div key={exp.id} className="p-4 flex justify-between text-xs">
                  <div><strong>{exp.title}</strong> ({exp.category} • {exp.expense_date})</div>
                  <span className="font-bold text-rose-600">-₺{Number(exp.amount).toLocaleString("tr-TR")}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "issues" && (
          <div className="space-y-4">
            <div className="bg-white p-5 rounded-2xl border flex justify-between items-center">
              <h2 className="text-lg font-bold">Arıza & Talepler</h2>
              <button onClick={() => setActiveModal("issue")} className="bg-amber-500 text-white px-4 py-2 rounded-xl text-xs font-bold">+ Arıza Bildir</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {issues.map((iss) => (
                <div key={iss.id} className="bg-white p-4 rounded-2xl border space-y-2 text-xs">
                  <div className="flex justify-between font-bold"><span>Daire {iss.apartment_no} ({iss.user_name})</span><span>{iss.status}</span></div>
                  <h4 className="font-bold text-sm">{iss.subject}</h4>
                  <p className="text-slate-600">{iss.description}</p>
                  {(isAdmin || iss.user_id === currentUser.id) && (
                    <select value={iss.status} onChange={(e) => updateIssueStatus(iss.id, e.target.value)} className="border rounded px-2 py-1 font-bold">
                      <option value="open">İnceleniyor</option>
                      <option value="in_progress">Yapılıyor</option>
                      <option value="resolved">Çözüldü</option>
                    </select>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "announcements" && (
          <div className="space-y-4">
            <div className="bg-white p-5 rounded-2xl border flex justify-between items-center">
              <h2 className="text-lg font-bold">Duyurular</h2>
              {isAdmin && <button onClick={() => setActiveModal("announcement")} className="bg-purple-600 text-white px-4 py-2 rounded-xl text-xs font-bold">+ Yeni Duyuru</button>}
            </div>
            {announcements.map((anc) => (
              <div key={anc.id} className="bg-white p-5 rounded-2xl border space-y-1">
                <div className="text-xs text-purple-700 font-bold">{anc.category} • {anc.announcement_date}</div>
                <h3 className="font-bold text-base">{anc.title}</h3>
                <p className="text-xs text-slate-600">{anc.content}</p>
              </div>
            ))}
          </div>
        )}

        {activeTab === "profile" && (
          <div className="max-w-xl mx-auto space-y-6">
            <div className="bg-white p-6 rounded-2xl border space-y-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{currentUser.full_name}</h2>
                <p className="text-xs text-slate-500">{currentUser.email} • Daire {currentUser.apartment_no} (Kat {currentUser.floor})</p>
              </div>
              <form onSubmit={handleUpdateOwnPhone} className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">Telefon Numaranız (Anında Güncellenir)</label>
                <div className="flex gap-2">
                  <input type="tel" required value={profPhone} onChange={(e) => setProfPhone(e.target.value)} className="flex-1 border rounded-xl px-3 py-2 text-xs" />
                  <button type="submit" className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold">Güncelle</button>
                </div>
              </form>
            </div>

            <div className="bg-white p-6 rounded-2xl border space-y-4">
              <h3 className="text-xs font-bold uppercase text-slate-500">İsim / Daire No Değişikliği (Yönetici Onayına Gider)</h3>
              {currentUser.has_profile_request && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                  Bekleyen Talep: {currentUser.pending_full_name} • Daire {currentUser.pending_apartment_no}
                </div>
              )}
              <form onSubmit={handleRequestProfileChange} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" required value={profReqName} onChange={(e) => setProfReqName(e.target.value)} placeholder="Ad Soyad" className="border rounded-xl px-3 py-2 text-xs" />
                  <input type="number" min={1} max={28} required value={profReqApt} onChange={(e) => setProfReqApt(e.target.value)} placeholder="Daire No" className="border rounded-xl px-3 py-2 text-xs" />
                </div>
                <button type="submit" className="bg-sky-600 text-white px-4 py-2 rounded-xl text-xs font-bold">Onaya Gönder</button>
              </form>
            </div>
          </div>
        )}
      </main>
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t z-30 grid grid-cols-6 h-14 items-center">
        {[
          { id: "dashboard", label: "Özet" },
          { id: "apartments", label: "Daireler" },
          { id: "finance", label: "Finans" },
          { id: "issues", label: "Arıza" },
          { id: "announcements", label: "Duyuru" },
          { id: "profile", label: "Profil" },
        ].map((tab) => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`text-[10px] font-bold ${activeTab === tab.id ? "text-sky-600" : "text-slate-500"}`}>{tab.label}</button>
        ))}
      </nav>

      {activeModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-40 flex items-center justify-center p-4">
          {activeModal === "editUser" && editingUser && (
            <form onSubmit={handleAdminSaveUser} className="bg-white rounded-2xl p-6 w-full max-w-md space-y-3">
              <h3 className="font-bold text-base">Üye Düzenle</h3>
              <input required value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Ad Soyad" className="w-full border rounded-xl px-3 py-2 text-xs" />
              <input required value={editPhone} onChange={(e) => setEditPhone(e.target.value)} placeholder="Telefon" className="w-full border rounded-xl px-3 py-2 text-xs" />
              <input required type="number" min={1} max={28} value={editApt} onChange={(e) => setEditApt(e.target.value)} placeholder="Daire No" className="w-full border rounded-xl px-3 py-2 text-xs" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 text-xs font-bold">İptal</button>
                <button type="submit" className="bg-sky-600 text-white px-4 py-2 rounded-xl text-xs font-bold">Kaydet</button>
              </div>
            </form>
          )}
          {activeModal === "expense" && (
            <form onSubmit={handleAddExpense} className="bg-white rounded-2xl p-6 w-full max-w-md space-y-3">
              <h3 className="font-bold text-base">Yeni Gider Ekle</h3>
              <input required value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="Gider Başlığı" className="w-full border rounded-xl px-3 py-2 text-xs" />
              <select value={expCategory} onChange={(e) => setExpCategory(e.target.value)} className="w-full border rounded-xl px-3 py-2 text-xs">
                <option value="Tamirat & Bakım">Tamirat & Bakım</option>
                <option value="Elektrik & Su">Elektrik & Su</option>
                <option value="Temizlik">Temizlik</option>
                <option value="Diğer">Diğer</option>
              </select>
              <input required type="number" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder="Tutar (TL)" className="w-full border rounded-xl px-3 py-2 text-xs" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 text-xs font-bold">İptal</button>
                <button type="submit" className="bg-slate-900 text-white px-4 py-2 rounded-xl text-xs font-bold">Kaydet</button>
              </div>
            </form>
          )}
          {activeModal === "issue" && (
            <form onSubmit={handleAddIssue} className="bg-white rounded-2xl p-6 w-full max-w-md space-y-3">
              <h3 className="font-bold text-base">Arıza Bildir</h3>
              <input required value={issueSubject} onChange={(e) => setIssueSubject(e.target.value)} placeholder="Konu" className="w-full border rounded-xl px-3 py-2 text-xs" />
              <textarea required rows={3} value={issueDesc} onChange={(e) => setIssueDesc(e.target.value)} placeholder="Açıklama" className="w-full border rounded-xl px-3 py-2 text-xs" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 text-xs font-bold">İptal</button>
                <button type="submit" className="bg-amber-500 text-white px-4 py-2 rounded-xl text-xs font-bold">Gönder</button>
              </div>
            </form>
          )}
          {activeModal === "announcement" && (
            <form onSubmit={handleAddAnnouncement} className="bg-white rounded-2xl p-6 w-full max-w-md space-y-3">
              <h3 className="font-bold text-base">Yeni Duyuru</h3>
              <input required value={ancTitle} onChange={(e) => setAncTitle(e.target.value)} placeholder="Duyuru Başlığı" className="w-full border rounded-xl px-3 py-2 text-xs" />
              <select value={ancCategory} onChange={(e) => setAncCategory(e.target.value)} className="w-full border rounded-xl px-3 py-2 text-xs">
                <option value="Önemli Duyuru">Önemli Duyuru</option>
                <option value="Toplantı Kararı">Toplantı Kararı</option>
                <option value="Genel">Genel</option>
              </select>
              <textarea required rows={4} value={ancContent} onChange={(e) => setAncContent(e.target.value)} placeholder="Metin" className="w-full border rounded-xl px-3 py-2 text-xs" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 text-xs font-bold">İptal</button>
                <button type="submit" className="bg-purple-600 text-white px-4 py-2 rounded-xl text-xs font-bold">Yayınla</button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
