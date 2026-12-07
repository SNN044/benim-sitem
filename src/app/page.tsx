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

  // Profil ve Yönetici Düzenleme State
  const [profPhone, setProfPhone] = useState("");
  const [profReqName, setProfReqName] = useState("");
  const [profReqApt, setProfReqApt] = useState("");
  const [editingUser, setEditingUser] = useState<Profile | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editApt, setEditApt] = useState("");

  // Form Inputs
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
      if (event === "PASSWORD_RECOVERY") {
        setIsResettingPassword(true);
      }
    });
    return () => subscription.unsubscribe();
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
      setProfPhone(data.phone || "");
      setProfReqName(data.full_name || "");
      setProfReqApt(data.apartment_no?.toString() || "");
      if (data.is_approved) {
        await fetchAllData();
      }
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
    if (error) {
      showToast("Hata: " + error.message, "warning");
    } else {
      showToast("Şifre sıfırlama bağlantısı e-posta adresinize gönderildi!", "success");
      setAuthMode("login");
    }
    setAuthLoading(false);
  }

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    setAuthLoading(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      showToast("Şifre güncellenemedi: " + error.message, "warning");
    } else {
      showToast("Şifreniz başarıyla güncellendi! Giriş yapabilirsiniz.", "success");
      setIsResettingPassword(false);
      setNewPassword("");
    }
    setAuthLoading(false);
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
        options: { data: { full_name: fullName, phone: phone, apartment_no: aptNum } },
      });

      if (error) {
        showToast("Kayıt hatası: " + error.message, "warning");
      } else if (data.user) {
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
      try {
        await emailjs.send(
          "service_fsy1z2t",
          "template_zr45tej",
          { to_email: user.email, to_name: user.full_name, apartment_no: user.apartment_no },
          "D1VycJLPlokqLhW4R"
        );
        showToast(`Daire ${user.apartment_no} onaylandı ve mail gönderildi!`, "success");
      } catch (err: any) {
        showToast("Üye onaylandı ama mail hatası: " + (err?.text || "Hata"), "warning");
      }
      fetchAllData();
    }
  }

  async function deleteUserCompletely(user: Profile) {
    if (!confirm(`${user.full_name} (Daire ${user.apartment_no}) kaydını sistemden tamamen silmek istediğinize emin misiniz?`)) return;
    const { error } = await supabase.rpc("delete_user_by_admin", { target_user_id: user.id });
    if (error) {
      showToast("Silme hatası: " + error.message, "warning");
    } else {
      showToast(`${user.full_name} sistemden tamamen silindi.`, "success");
      fetchAllData();
    }
  }

  async function toggleAdminRole(user: Profile) {
    const newRole = user.role === "admin" ? "resident" : "admin";
    const { error } = await supabase.from("profiles").update({ role: newRole }).eq("id", user.id);
    if (!error) {
      showToast(`${user.full_name} yetkisi güncellendi: ${newRole === "admin" ? "Yönetici" : "Sakin"}`, "success");
      fetchAllData();
    }
  }
  async function handleUpdateOwnPhone(e: React.FormEvent) {
    e.preventDefault();
  if (!currentUser) return <div className="min-h-screen flex items-center justify-center bg-slate-100"><button onClick={handleLogout} className="bg-sky-600 text-white px-5 py-3 rounded-xl text-sm font-bold shadow-lg">Oturumu Yenile ve Giriş Yap</button></div>;
    const { error } = await supabase.from("profiles").update({ phone: profPhone }).eq("id", currentUser.id);
    if (!error) {
      showToast("Telefon numaranız güncellendi!", "success");
      fetchUserProfile(currentUser.id);
    }
  }

  async function handleRequestProfileChange(e: React.FormEvent) {
    e.preventDefault();
  if (!currentUser) return <div className="min-h-screen flex items-center justify-center bg-slate-100"><button onClick={handleLogout} className="bg-sky-600 text-white px-5 py-3 rounded-xl text-sm font-bold shadow-lg">Oturumu Yenile ve Giriş Yap</button></div>;
    const aptNum = parseInt(profReqApt);
    if (isNaN(aptNum) || aptNum < 1 || aptNum > 28) {
      showToast("Geçerli bir daire numarası (1-28) girin.", "warning");
      return;
    }
    const { error } = await supabase
      .from("profiles")
      .update({ pending_full_name: profReqName, pending_apartment_no: aptNum, has_profile_request: true })
      .eq("id", currentUser.id);
    if (!error) {
      showToast("Bilgi değişiklik talebiniz yönetici onayına gönderildi!", "success");
      fetchUserProfile(currentUser.id);
    }
  }

  async function approveProfileChange(user: Profile) {
    const newName = user.pending_full_name || user.full_name;
    const newApt = user.pending_apartment_no || user.apartment_no;
    const newFloor = Math.ceil(newApt / 4);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: newName, apartment_no: newApt, floor: newFloor, pending_full_name: null, pending_apartment_no: null, has_profile_request: false })
      .eq("id", user.id);
    if (!error) {
      showToast(`${newName} profil değişikliği onaylandı!`, "success");
      fetchAllData();
    }
  }

  async function rejectProfileChange(user: Profile) {
    const { error } = await supabase
      .from("profiles")
      .update({ pending_full_name: null, pending_apartment_no: null, has_profile_request: false })
      .eq("id", user.id);
    if (!error) {
      showToast("Değişiklik talebi reddedildi.", "warning");
      fetchAllData();
    }
  }

  function openEditUserModal(user: Profile) {
    setEditingUser(user);
    setEditName(user.full_name);
    setEditPhone(user.phone);
    setEditApt(user.apartment_no.toString());
    setActiveModal("editUser");
  }

  async function handleAdminSaveUser(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    const aptNum = parseInt(editApt);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: editName, phone: editPhone, apartment_no: aptNum, floor: Math.ceil(aptNum / 4), has_profile_request: false, pending_full_name: null, pending_apartment_no: null })
      .eq("id", editingUser.id);
    if (!error) {
      showToast("Kullanıcı bilgileri güncellendi!", "success");
      setActiveModal(null);
      setEditingUser(null);
      fetchAllData();
    }
  }

  async function markPeriodAsPaid(apt: Profile, period: string) {
    const today = new Date().toLocaleDateString("tr-TR");
    const { error } = await supabase.from("monthly_dues").upsert(
      { user_id: apt.id, apartment_no: apt.apartment_no, period, amount: 1500, status: "paid", payment_date: today },
      { onConflict: "user_id,period" }
    );
    if (!error) {
      showToast(`Daire ${apt.apartment_no} (${period}) aidatı ödendi yapıldı!`, "success");
      fetchAllData();
    }
  }

  async function revertPeriodPayment(apt: Profile, period: string, hasReceipt: boolean) {
    const newStatus = hasReceipt ? "review" : "pending";
    const { error } = await supabase
      .from("monthly_dues")
      .update({ status: newStatus, payment_date: null })
      .eq("user_id", apt.id)
      .eq("period", period);
    if (!error) {
      showToast(`Daire ${apt.apartment_no} (${period}) ödemesi geri alındı!`, "warning");
      fetchAllData();
    }
  }

  async function handleReceiptUpload(e: React.ChangeEvent<HTMLInputElement>, period: string) {
    if (!e.target.files || e.target.files.length === 0 || !currentUser) return;
    const file = e.target.files[0];
    setUploading(true);
    const fileExt = file.name.split(".").pop();
    const fileName = `${currentUser.id}_${period}_${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage.from("dekontlar").upload(fileName, file);
    if (uploadError) {
      showToast("Dekont yükleme hatası: " + uploadError.message, "warning");
      setUploading(false);
      return;
    }

    const { data: urlData } = supabase.storage.from("dekontlar").getPublicUrl(fileName);
    const { error: dbError } = await supabase.from("monthly_dues").upsert(
      { user_id: currentUser.id, apartment_no: currentUser.apartment_no, period, amount: 1500, status: "review", receipt_url: urlData.publicUrl },
      { onConflict: "user_id,period" }
    );
    if (!dbError) {
      showToast("Dekontunuz yüklendi! Yönetici onayı bekleniyor.", "success");
      fetchAllData();
    }
    setUploading(false);
  }

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("expenses").insert([
      { title: expTitle, category: expCategory, amount: parseFloat(expAmount), expense_date: new Date().toLocaleDateString("tr-TR") },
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
  if (!currentUser) return <div className="min-h-screen flex items-center justify-center bg-slate-100"><button onClick={handleLogout} className="bg-sky-600 text-white px-5 py-3 rounded-xl text-sm font-bold shadow-lg">Oturumu Yenile ve Giriş Yap</button></div>;
    const { error } = await supabase.from("issues").insert([
      { user_id: currentUser.id, apartment_no: currentUser.apartment_no, user_name: currentUser.full_name, subject: issueSubject, description: issueDesc, status: "open", issue_date: new Date().toLocaleDateString("tr-TR") },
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
      { title: ancTitle, category: ancCategory, content: ancContent, announcement_date: new Date().toLocaleDateString("tr-TR") },
    ]);
    if (!error) {
      showToast("Duyuru yayınlandı!", "success");
      setAncTitle("");
      setAncContent("");
      setActiveModal(null);
      fetchAllData();
    }  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="text-center space-y-3">
          <i className="fa-solid fa-spinner fa-spin text-3xl text-sky-600"></i>
          <p className="text-sm font-semibold text-slate-600">Çınar Apartmanı Portalı Yükleniyor...</p>
        </div>
      </div>
    );
  }

  if (isResettingPassword) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900 text-center">Yeni Şifre Belirle</h2>
          <p className="text-xs text-slate-500 text-center">Lütfen hesabınız için en az 6 karakterli yeni şifrenizi girin.</p>
          <form onSubmit={handleUpdatePassword} className="space-y-3">
            <input type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Yeni şifreniz" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-xs outline-none" />
            <button disabled={authLoading} type="submit" className="w-full bg-sky-600 hover:bg-sky-700 text-white py-3 rounded-xl text-xs font-bold">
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
              <button type="button" onClick={() => setAuthMode("login")} className={`flex-1 py-2 text-xs font-bold rounded-lg transition ${authMode === "login" || authMode === "forgot" ? "bg-white text-sky-700 shadow-sm" : "text-slate-500"}`}>
                Giriş Yap
              </button>
              <button type="button" onClick={() => setAuthMode("register")} className={`flex-1 py-2 text-xs font-bold rounded-lg transition ${authMode === "register" ? "bg-white text-sky-700 shadow-sm" : "text-slate-500"}`}>
                Kayıt Ol
              </button>
            </div>

            <form onSubmit={authMode === "forgot" ? handlePasswordResetRequest : handleAuth} className="space-y-3">
              {authMode === "register" && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">İsim Soyisim</label>
                    <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Örn: Ahmet Yılmaz" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-sky-500 outline-none" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Daire No (1-28)</label>
                      <input type="number" min={1} max={28} required value={apartmentNo} onChange={(e) => setApartmentNo(e.target.value)} placeholder="Örn: 12" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-sky-500 outline-none" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Telefon Numarası</label>
                      <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="05XX XXX XX XX" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-sky-500 outline-none" />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">E-posta Adresi</label>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ornek@email.com" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-sky-500 outline-none" />
              </div>

              {authMode !== "forgot" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Şifre</label>
                  <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="En az 6 karakter" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-sky-500 outline-none" />
                </div>
              )}

              {authMode === "login" && (
                <div className="flex justify-end">
                  <button type="button" onClick={() => setAuthMode("forgot")} className="text-[11px] font-semibold text-sky-600 hover:underline">
                    Şifremi Unuttum?
                  </button>
                </div>
              )}

              {authMode === "forgot" && (
                <div className="flex justify-end">
                  <button type="button" onClick={() => setAuthMode("login")} className="text-[11px] font-semibold text-slate-500 hover:underline">
                    ← Giriş Ekranına Dön
                  </button>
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
  if (!currentUser) return <div className="min-h-screen flex items-center justify-center bg-slate-100"><button onClick={handleLogout} className="bg-sky-600 text-white px-5 py-3 rounded-xl text-sm font-bold shadow-lg">Oturumu Yenile ve Giriş Yap</button></div>;
    if (!currentUser.is_approved) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-slate-200 p-6 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto text-2xl">
            <i className="fa-solid fa-clock"></i>
          </div>
          <h2 className="text-lg font-bold text-slate-900">Yönetici Onayı Bekleniyor</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Merhaba <strong>{currentUser.full_name}</strong>, <strong>Çınar Apartmanı Daire {currentUser.apartment_no}</strong> için üyelik kaydınız alınmıştır. Güvenlik gereği yönetici onayından sonra portal içeriğine erişebilirsiniz.
          </p>
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-[11px] text-slate-500">
            Kaydınız onaylandığında <strong>{currentUser.email}</strong> adresine bilgilendirme e-postası gönderilecektir.
          </div>
          <button onClick={handleLogout} className="w-full bg-slate-900 text-white py-2.5 rounded-xl text-xs font-bold">
            Çıkış Yap
          </button>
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

  const allPaidDuesCount = monthlyDues.filter((d) => d.status === "paid").length;
  const totalIncome = allPaidDuesCount * 1500;
  const totalExpense = expenses.reduce((acc, cur) => acc + Number(cur.amount), 0);
  const kasaBakiye = totalIncome - totalExpense;

  const myPeriodDue = periodDues.find((d) => d.user_id === currentUser.id);
  const myStatus = myPeriodDue?.status || "pending";

  const filteredApartments = approvedProfiles.filter((apt) => {
    const dueRecord = periodDues.find((d) => d.user_id === apt.id);
    const aptStatus = dueRecord?.status || "pending";
    const matchesSearch = apt.apartment_no.toString().includes(searchTerm) || apt.full_name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "all" || aptStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="min-h-screen flex flex-col">
      {toast && (
        <div className={`fixed top-4 right-4 z-50 p-3.5 rounded-xl shadow-xl text-xs font-semibold text-white ${toast.type === "success" ? "bg-emerald-600" : toast.type === "warning" ? "bg-amber-600" : "bg-slate-900"}`}>
          {toast.msg}
        </div>
      )}

      <nav className="bg-white border-b border-slate-200 shadow-sm sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-600 to-sky-400 flex items-center justify-center text-white shadow-md">
                <i className="fa-solid fa-city text-lg"></i>
              </div>
              <div>
                <h1 className="font-bold text-slate-900 text-base sm:text-lg leading-tight">Çınar Apartmanı</h1>
                <p className="text-xs text-slate-500">28 Bağımsız Bölüm Yönetimi</p>
              </div>
            </div>

            <div className="hidden md:flex items-center space-x-1">
              {[
                { id: "dashboard", icon: "fa-chart-pie", label: "Ana Sayfa" },
                { id: "apartments", icon: "fa-door-closed", label: "Daireler & Üyeler", badge: isAdmin && (pendingApprovals.length + profileRequests.length) > 0 ? (pendingApprovals.length + profileRequests.length) : null },
                { id: "finance", icon: "fa-wallet", label: "Finans & Kasa" },
                { id: "issues", icon: "fa-screwdriver-wrench", label: "Arıza & Talep", badge: openIssuesCount },
                { id: "announcements", icon: "fa-bullhorn", label: "Duyurular" },
                { id: "profile", icon: "fa-user-gear", label: "Profilim" },
              ].map((tab) => (
                <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`px-3 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${activeTab === tab.id ? "text-sky-600 bg-sky-50" : "text-slate-600 hover:text-sky-600 hover:bg-slate-50"}`}>
                  <i className={`fa-solid ${tab.icon}`}></i> {tab.label}
                  {tab.badge ? <span className="bg-amber-100 text-amber-800 text-xs px-2 py-0.5 rounded-full font-bold">{tab.badge}</span> : null}
                </button>
              ))}
            </div>

            <div className="flex items-center space-x-3">
              <button onClick={() => setActiveTab("profile")} className="text-right hidden sm:block hover:opacity-80">
                <div className="text-xs font-bold text-slate-800">{currentUser.full_name} ({isAdmin ? "Yönetici" : `Daire ${currentUser.apartment_no}`})</div>
                <div className="text-[11px] text-sky-600 font-semibold">Profilim & Ayarlar</div>
              </button>
              <button onClick={handleLogout} title="Çıkış Yap" className="w-9 h-9 rounded-full bg-slate-100 hover:bg-rose-100 hover:text-rose-600 border border-slate-200 flex items-center justify-center text-slate-600 text-sm transition">
                <i className="fa-solid fa-right-from-bracket"></i>
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 pb-24 md:pb-8">
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <i className="fa-solid fa-calendar-days text-sky-600"></i>
            <span className="text-xs font-bold text-slate-700">İncelenen Aidat Dönemi:</span>
          </div>
          <select value={selectedPeriod} onChange={(e) => setSelectedPeriod(e.target.value)} className="bg-sky-50 border border-sky-200 text-sky-900 text-xs font-bold rounded-xl px-4 py-2 outline-none">
            {PERIODS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </div>

        {activeTab === "dashboard" && (
          <div className="space-y-6">
            {isAdmin && (pendingApprovals.length > 0 || profileRequests.length > 0) && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                    <i className="fa-solid fa-user-clock"></i>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-amber-900">
                      {pendingApprovals.length} Yeni Üyelik ve {profileRequests.length} Profil Değişiklik Talebi Bekliyor
                    </h3>
                    <p className="text-xs text-amber-700">Talepleri incelemek ve onaylamak için Daireler & Üyeler sekmesine gidin.</p>
                  </div>
                </div>
                <button onClick={() => setActiveTab("apartments")} className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-xl text-xs font-bold">
                  Talepleri İncele
                </button>
              </div>
            )}

            {!isAdmin && (
              <div className="bg-gradient-to-r from-sky-700 via-sky-600 to-sky-500 rounded-2xl p-6 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="bg-white/20 text-white text-xs px-3 py-1 rounded-full font-semibold">
                      Daire {currentUser.apartment_no} - Kat {currentUser.floor}
                    </span>
                    <h2 className="text-xl sm:text-2xl font-bold">Hoş Geldiniz, {currentUser.full_name}</h2>
                    <p className="text-sky-100 text-xs sm:text-sm">
                      Seçili Dönem ({PERIODS.find((p) => p.value === selectedPeriod)?.label}) Aidat Durumunuz:
                    </p>
                  </div>
                  <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-xl p-4 space-y-2">
                    <div className="text-xs text-sky-100">Aylık Aidat Tutarı</div>
                    <div className="text-2xl font-black text-white">
                      ₺1.500,00{" "}
                      <span className={`text-xs font-normal ${myStatus === "paid" ? "text-emerald-200" : myStatus === "review" ? "text-amber-200" : "text-rose-200"}`}>
                        ({myStatus === "paid" ? "Ödendi" : myStatus === "review" ? "Dekont İnceleniyor" : "Ödenmedi"})
                      </span>
                    </div>

                    {myStatus !== "paid" && (
                      <label className="inline-flex items-center gap-2 bg-white text-sky-700 hover:bg-sky-50 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition shadow-sm">
                        <i className="fa-solid fa-upload"></i>
                        <span>{uploading ? "Yükleniyor..." : myStatus === "review" ? "Yeni Dekont Yükle" : "Dekont Yükle (Fotoğraf/PDF)"}</span>
                        <input type="file" accept="image/*,.pdf" disabled={uploading} onChange={(e) => handleReceiptUpload(e, selectedPeriod)} className="hidden" />
                      </label>
                    )}
                  </div>
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">Genel Kasa Bakiyesi</p>
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">₺{kasaBakiye.toLocaleString("tr-TR")}</h3>
                    <p className="text-xs text-emerald-600 font-medium mt-1">+₺{totalIncome.toLocaleString("tr-TR")} Toplam Tahsilat</p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl">
                    <i className="fa-solid fa-vault"></i>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">Dönem Tahsilatı</p>
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">%{aidatPercentage}</h3>
                    <p className="text-xs text-slate-600 font-medium mt-1">
                      <span className="font-bold text-slate-800">{paidCount} / 28</span> Daire Ödedi
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center text-xl">
                    <i className="fa-solid fa-circle-check"></i>
                  </div>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full mt-3 overflow-hidden">
                  <div className="bg-sky-500 h-full rounded-full" style={{ width: `${aidatPercentage}%` }}></div>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">Açık Arızalar</p>
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">{openIssuesCount}</h3>
                    <p className="text-xs text-amber-600 font-medium mt-1">Müdahale Bekliyor</p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-xl">
                    <i className="fa-solid fa-wrench"></i>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <h4 className="text-xs font-bold uppercase text-slate-400 mb-3">Hızlı İşlemler</h4>
              <div className="flex flex-wrap gap-2">
                {isAdmin && (
                  <>
                    <button onClick={() => setActiveModal("expense")} className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
                      <i className="fa-solid fa-receipt"></i> + Gider / Fatura Ekle
                    </button>
                    <button onClick={() => setActiveModal("announcement")} className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
                      <i className="fa-solid fa-bullhorn"></i> Duyuru Yayınla
                    </button>
                  </>
                )}
                <button onClick={() => setActiveModal("issue")} className="bg-amber-500 hover:bg-amber-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
                  <i className="fa-solid fa-circle-exclamation"></i> Arıza Bildir
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                    <i className="fa-solid fa-bullhorn text-purple-600"></i> Son Duyurular
                  </h3>
                  <button onClick={() => setActiveTab("announcements")} className="text-xs text-sky-600 font-bold">Tümünü Gör →</button>
                </div>
                <div className="space-y-3">
                  {announcements.slice(0, 3).map((anc) => (
                    <div key={anc.id} className="p-3 bg-purple-50/50 border border-purple-100 rounded-xl space-y-1">
                      <div className="flex justify-between text-[10px]">
                        <span className="font-bold text-purple-700 uppercase">{anc.category}</span>
                        <span className="text-slate-400">{anc.announcement_date}</span>
                      </div>
                      <div className="font-bold text-slate-800 text-xs">{anc.title}</div>
                    </div>
                  ))}
                  {announcements.length === 0 && <p className="text-xs text-slate-400">Henüz duyuru yayınlanmadı.</p>}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                    <i className="fa-solid fa-screwdriver-wrench text-amber-500"></i> Son Arıza ve Talepler
                  </h3>
                  <button onClick={() => setActiveTab("issues")} className="text-xs text-sky-600 font-bold">Tümünü Gör →</button>
                </div>
                <div className="space-y-3">
                  {issues.slice(0, 3).map((iss) => (
                    <div key={iss.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold text-slate-800">{iss.subject}</div>
                        <div className="text-[10px] text-slate-500">Daire {iss.apartment_no} • {iss.issue_date}</div>
                      </div>
                      <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${iss.status === "resolved" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                        {iss.status === "resolved" ? "Çözüldü" : iss.status === "in_progress" ? "Yapılıyor" : "İnceleniyor"}
                      </span>
                    </div>
                  ))}
                  {issues.length === 0 && <p className="text-xs text-slate-400">Açık arıza kaydı bulunmuyor.</p>}
                </div>
              </div>
            </div>
          </div>
        )}
        {activeTab === "apartments" && (
          <div className="space-y-6">
            {isAdmin && pendingApprovals.length > 0 && (
              <div className="bg-white p-5 rounded-2xl border-2 border-amber-300 shadow-sm space-y-4">
                <h2 className="text-base font-bold text-amber-900 flex items-center gap-2">
                  <i className="fa-solid fa-user-check text-amber-600"></i> Onay Bekleyen Yeni Kayıtlar ({pendingApprovals.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {pendingApprovals.map((u) => (
                    <div key={u.id} className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 flex items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-bold bg-amber-200 text-amber-900 px-2 py-0.5 rounded">Daire {u.apartment_no}</span>
                        <h4 className="font-bold text-slate-900 text-sm mt-1">{u.full_name}</h4>
                        <p className="text-xs text-slate-600">{u.phone} • {u.email}</p>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <button onClick={() => approveUser(u)} className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold">Onayla</button>
                        <button onClick={() => deleteUserCompletely(u)} className="bg-rose-100 hover:bg-rose-200 text-rose-700 px-3 py-1 rounded-lg text-[11px] font-bold">Reddet / Sil</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {isAdmin && profileRequests.length > 0 && (
              <div className="bg-white p-5 rounded-2xl border-2 border-sky-300 shadow-sm space-y-4">
                <h2 className="text-base font-bold text-sky-900 flex items-center gap-2">
                  <i className="fa-solid fa-user-pen text-sky-600"></i> Profil Değişiklik Talepleri ({profileRequests.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {profileRequests.map((u) => (
                    <div key={u.id} className="p-4 rounded-xl bg-sky-50/60 border border-sky-200 flex items-center justify-between gap-3">
                      <div className="space-y-1 text-xs">
                        <div className="font-bold text-slate-800">{u.full_name} (Daire {u.apartment_no})</div>
                        <div className="text-sky-800 font-semibold">
                          Yeni Talep: <strong>{u.pending_full_name}</strong> • <strong>Daire {u.pending_apartment_no}</strong>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <button onClick={() => approveProfileChange(u)} className="bg-sky-600 hover:bg-sky-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold">Onayla</button>
                        <button onClick={() => rejectProfileChange(u)} className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-3 py-1 rounded-lg text-[11px] font-bold">Reddet</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3 items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Çınar Apartmanı - 28 Bağımsız Bölüm</h2>
                <p className="text-xs text-slate-500">Seçili Dönem: {PERIODS.find((p) => p.value === selectedPeriod)?.label} • Aidat: ₺1.500,00</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Daire No veya İsim Ara..." className="pl-3 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none" />
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="bg-slate-50 border border-slate-200 text-xs rounded-xl px-3 py-2 font-medium">
                  <option value="all">Tüm Durumlar</option>
                  <option value="paid">🟢 Ödendi</option>
                  <option value="review">🟡 Dekont İnceleniyor</option>
                  <option value="pending">🔴 Borçlu</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredApartments.map((apt) => {
                const dueRecord = periodDues.find((d) => d.user_id === apt.id);
                const aptStatus = dueRecord?.status || "pending";
                const isPaid = aptStatus === "paid";
                const isReview = aptStatus === "review";

                return (
                  <div key={apt.id} className={`bg-white rounded-2xl border p-4 shadow-sm flex flex-col justify-between ${isPaid ? "border-emerald-200 bg-emerald-50/20" : isReview ? "border-amber-300 bg-amber-50/20" : "border-rose-200 bg-rose-50/20"}`}>
                    <div>
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">Daire {apt.apartment_no}</span>
                        <div className="flex items-center gap-1">
                          {apt.role === "admin" && <span className="text-[10px] font-bold bg-sky-100 text-sky-800 px-1.5 py-0.5 rounded">Yönetici</span>}
                          <span className="text-[10px] font-semibold text-slate-400">Kat {apt.floor}</span>
                        </div>
                      </div>
                      <div className="mt-3">
                        <h4 className="font-bold text-slate-800 text-sm truncate">{apt.full_name}</h4>
                        <p className="text-[11px] text-slate-500">{apt.phone}</p>
                        {isAdmin && <p className="text-[10px] text-slate-400 truncate">{apt.email}</p>}
                      </div>
                      <div className="mt-3 pt-2 border-t border-dashed border-slate-200 flex items-center justify-between">
                        <span className="text-xs text-slate-500">Aidat:</span>
                        <span className={`text-xs font-black ${isPaid ? "text-emerald-600" : isReview ? "text-amber-600" : "text-rose-600"}`}>₺1.500,00</span>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                      <div className="flex items-center justify-between gap-1">
                        {isPaid ? (
                          <div className="w-full space-y-1">
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-lg w-full justify-center">
                              <i className="fa-solid fa-circle-check"></i> Ödendi ({dueRecord?.payment_date})
                            </span>
                            {isAdmin && (
                              <button onClick={() => revertPeriodPayment(apt, selectedPeriod, !!dueRecord?.receipt_url)} className="w-full text-[10px] font-bold text-rose-600 hover:bg-rose-50 py-1 rounded border border-rose-200">
                                ↺ Ödemeyi Geri Al
                              </button>
                            )}
                          </div>
                        ) : (
                          <>
                            <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg ${isReview ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-700"}`}>
                              {isReview ? "🟡 Dekont Var" : "🔴 Borçlu"}
                            </span>
                            {isAdmin && (
                              <button onClick={() => markPeriodAsPaid(apt, selectedPeriod)} className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg">
                                Ödendi Yap
                              </button>
                            )}
                          </>
                        )}
                      </div>

                      {dueRecord?.receipt_url && (isAdmin || apt.id === currentUser.id) && (
                        <a href={dueRecord.receipt_url} target="_blank" rel="noreferrer" className="block text-center text-[11px] font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 py-1 rounded-lg border border-sky-200">
                          <i className="fa-solid fa-file-invoice mr-1"></i> Dekontu Görüntüle
                        </a>
                      )}

                      {isAdmin && (
                        <div className="pt-1 border-t border-slate-100 flex gap-1">
                          <button onClick={() => openEditUserModal(apt)} className="flex-1 text-[10px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 py-1 rounded">
                            Düzenle
                          </button>
                          {apt.id !== currentUser.id && (
                            <>
                              <button onClick={() => toggleAdminRole(apt)} className="flex-1 text-[10px] font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 py-1 rounded">
                                {apt.role === "admin" ? "Yetki Al" : "Yönetici Yap"}
                              </button>
                              <button onClick={() => deleteUserCompletely(apt)} title="Üyeyi Sil" className="px-2 text-[10px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 py-1 rounded">
                                <i className="fa-solid fa-trash"></i>
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {activeTab === "finance" && (
          <div className="space-y-6">
            <div className="flex justify-between items-center bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Kasa Defteri ve Apartman Giderleri</h2>
                <p className="text-xs text-slate-500">Toplam Harcama: ₺{totalExpense.toLocaleString("tr-TR")}</p>
              </div>
              {isAdmin && (
                <button onClick={() => setActiveModal("expense")} className="bg-sky-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold">+ Yeni Gider Ekle</button>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100">
              {expenses.map((exp) => (
                <div key={exp.id} className="p-4 flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-slate-800 text-sm">{exp.title}</h4>
                    <span className="text-[11px] text-slate-500">{exp.category} • {exp.expense_date}</span>
                  </div>
                  <span className="text-sm font-black text-rose-600">-₺{Number(exp.amount).toLocaleString("tr-TR")}</span>
                </div>
              ))}
              {expenses.length === 0 && <p className="p-6 text-xs text-slate-400 text-center">Henüz gider kaydı eklenmemiş.</p>}
            </div>
          </div>
        )}

        {activeTab === "issues" && (
          <div className="space-y-6">
            <div className="flex justify-between items-center bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Arıza, Şikayet ve Talepler</h2>
                <p className="text-xs text-slate-500">Sadece kendi açtığınız talepleri düzenleyebilir veya yeni talep oluşturabilirsiniz.</p>
              </div>
              <button onClick={() => setActiveModal("issue")} className="bg-amber-500 text-white px-4 py-2.5 rounded-xl text-xs font-bold">+ Arıza Bildir</button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {issues.map((iss) => (
                <div key={iss.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold bg-slate-100 px-2 py-0.5 rounded">Daire {iss.apartment_no} ({iss.user_name})</span>
                    <span className="text-xs font-bold text-amber-700">{iss.status === "resolved" ? "🟢 Çözüldü" : iss.status === "in_progress" ? "🔵 Yapılıyor" : "🟡 İnceleniyor"}</span>
                  </div>
                  <h4 className="font-bold text-slate-800 text-sm">{iss.subject}</h4>
                  <p className="text-xs text-slate-600">{iss.description}</p>
                  {(isAdmin || iss.user_id === currentUser.id) && (
                    <div className="pt-2 border-t border-slate-100 flex justify-end">
                      <select value={iss.status} onChange={(e) => updateIssueStatus(iss.id, e.target.value)} className="text-xs border border-slate-200 rounded-lg px-2 py-1 bg-slate-50 font-bold">
                        <option value="open">🟡 İnceleniyor</option>
                        <option value="in_progress">🔵 Yapılıyor</option>
                        <option value="resolved">🟢 Çözüldü</option>
                      </select>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
        {activeTab === "announcements" && (
          <div className="space-y-6">
            <div className="flex justify-between items-center bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Çınar Apartmanı Duyuruları</h2>
                <p className="text-xs text-slate-500">Yönetim tarafından yayınlanan duyuru ve kararlar.</p>
              </div>
              {isAdmin && (
                <button onClick={() => setActiveModal("announcement")} className="bg-purple-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold">+ Yeni Duyuru</button>
              )}
            </div>

            <div className="space-y-4">
              {announcements.map((anc) => (
                <div key={anc.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-2">
                  <div className="flex justify-between">
                    <span className="bg-purple-100 text-purple-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full">{anc.category}</span>
                    <span className="text-xs text-slate-400">{anc.announcement_date}</span>
                  </div>
                  <h3 className="font-bold text-slate-900 text-base">{anc.title}</h3>
                  <p className="text-xs text-slate-600">{anc.content}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "profile" && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                <div className="w-12 h-12 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center text-xl font-bold">
                  {currentUser.full_name.charAt(0)}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{currentUser.full_name}</h2>
                  <p className="text-xs text-slate-500">{currentUser.email} • Daire {currentUser.apartment_no} (Kat {currentUser.floor})</p>
                </div>
              </div>

              <form onSubmit={handleUpdateOwnPhone} className="space-y-3">
                <h3 className="text-xs font-bold uppercase text-slate-400">Hızlı Güncelleme (Anında Değişir)</h3>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Telefon Numaranız</label>
                  <div className="flex gap-2">
                    <input type="tel" required value={profPhone} onChange={(e) => setProfPhone(e.target.value)} className="flex-1 border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none" />
                    <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold">Telefonu Güncelle</button>
                  </div>
                </div>
              </form>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="text-xs font-bold uppercase text-slate-400">İsim veya Daire No Değişikliği (Yönetici Onayına Gider)</h3>
              {currentUser.has_profile_request && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                  <strong>Bekleyen Talebiniz Var:</strong> {currentUser.pending_full_name} • Daire {currentUser.pending_apartment_no} (Yönetici onayı bekleniyor)
                </div>
              )}
              <form onSubmit={handleRequestProfileChange} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Ad Soyad</label>
                    <input type="text" required value={profReqName} onChange={(e) => setProfReqName(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Daire No (1-28)</label>
                    <input type="number" min={1} max={28} required value={profReqApt} onChange={(e) => setProfReqApt(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none" />
                  </div>
                </div>
                <button type="submit" className="bg-sky-600 hover:bg-sky-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold">
                  Değişiklik Talebini Yöneticiye Gönder
                </button>
              </form>
            </div>
          </div>
        )}
      </main>
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-30">
        <div className="grid grid-cols-6 h-16">
          {[
            { id: "dashboard", icon: "fa-chart-pie", label: "Özet" },
            { id: "apartments", icon: "fa-door-closed", label: "Daireler" },
            { id: "finance", icon: "fa-wallet", label: "Finans" },
            { id: "issues", icon: "fa-screwdriver-wrench", label: "Arızalar" },
            { id: "announcements", icon: "fa-bullhorn", label: "Duyuru" },
            { id: "profile", icon: "fa-user-gear", label: "Profil" },
          ].map((tab) => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`flex flex-col items-center justify-center ${activeTab === tab.id ? "text-sky-600" : "text-slate-500"}`}>
              <i className={`fa-solid ${tab.icon} text-base`}></i>
              <span className="text-[9px] font-medium mt-1">{tab.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {activeModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40 flex items-center justify-center p-4">
          {activeModal === "editUser" && editingUser && (
            <form onSubmit={handleAdminSaveUser} className="bg-white rounded-2xl p-6 w-full max-w-md space-y-3">
              <h3 className="font-bold text-base">Üye Bilgilerini Düzenle</h3>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Ad Soyad</label>
                <input required value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full border rounded-xl px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Telefon Numarası</label>
                <input required value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className="w-full border rounded-xl px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Daire No (1-28)</label>
                <input required type="number" min={1} max={28} value={editApt} onChange={(e) => setEditApt(e.target.value)} className="w-full border rounded-xl px-3 py-2 text-xs" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 text-xs font-bold text-slate-600">İptal</button>
                <button type="submit" className="bg-sky-600 text-white px-4 py-2 rounded-xl text-xs font-bold">Değişiklikleri Kaydet</button>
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
                <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 text-xs font-bold text-slate-600">İptal</button>
                <button type="submit" className="bg-slate-900 text-white px-4 py-2 rounded-xl text-xs font-bold">Kaydet</button>
              </div>
            </form>
          )}

          {activeModal === "issue" && (
            <form onSubmit={handleAddIssue} className="bg-white rounded-2xl p-6 w-full max-w-md space-y-3">
              <h3 className="font-bold text-base">Arıza & Talep Bildir</h3>
              <input required value={issueSubject} onChange={(e) => setIssueSubject(e.target.value)} placeholder="Konu" className="w-full border rounded-xl px-3 py-2 text-xs" />
              <textarea required rows={3} value={issueDesc} onChange={(e) => setIssueDesc(e.target.value)} placeholder="Açıklama" className="w-full border rounded-xl px-3 py-2 text-xs" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 text-xs font-bold text-slate-600">İptal</button>
                <button type="submit" className="bg-amber-500 text-white px-4 py-2 rounded-xl text-xs font-bold">Gönder</button>
              </div>
            </form>
          )}

          {activeModal === "announcement" && (
            <form onSubmit={handleAddAnnouncement} className="bg-white rounded-2xl p-6 w-full max-w-md space-y-3">
              <h3 className="font-bold text-base">Yeni Duyuru Yayınla</h3>
              <input required value={ancTitle} onChange={(e) => setAncTitle(e.target.value)} placeholder="Duyuru Başlığı" className="w-full border rounded-xl px-3 py-2 text-xs" />
              <select value={ancCategory} onChange={(e) => setAncCategory(e.target.value)} className="w-full border rounded-xl px-3 py-2 text-xs">
                <option value="Önemli Duyuru">Önemli Duyuru</option>
                <option value="Toplantı Kararı">Toplantı Kararı</option>
                <option value="Genel">Genel</option>
              </select>
              <textarea required rows={4} value={ancContent} onChange={(e) => setAncContent(e.target.value)} placeholder="Duyuru Metni" className="w-full border rounded-xl px-3 py-2 text-xs" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 text-xs font-bold text-slate-600">İptal</button>
                <button type="submit" className="bg-purple-600 text-white px-4 py-2 rounded-xl text-xs font-bold">Yayınla</button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
}