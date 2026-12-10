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
  resident_type?: string;
  is_archived?: boolean;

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
type ExtraCharge = {
  id: number;
  user_id: string;
  apartment_no: number;
  title: string;
  amount: number;
  status: "paid" | "pending" | "review";
  payment_date: string | null;
  receipt_url: string | null;
  created_date: string;
};

const PERIODS = [
  { value: "2026-10", label: "Ekim 2026" },
  { value: "2026-11", label: "Kasım 2026" },
  { value: "2026-12", label: "Aralık 2026" },
  { value: "2027-01", label: "Ocak 2027" },
  { value: "2027-02", label: "Şubat 2027" },
  { value: "2027-03", label: "Mart 2027" },
  { value: "2027-04", label: "Nisan 2027" },
  { value: "2027-05", label: "Mayıs 2027" },
  { value: "2027-06", label: "Haziran 2027" },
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
  const [extraCharges, setExtraCharges] = useState<ExtraCharge[]>([]);
  const [selectedPeriodsForReceipt, setSelectedPeriodsForReceipt] = useState<string[]>(["2026-12"]);
  const [receiptTargetApt, setReceiptTargetApt] = useState<{ user_id: string; apartment_no: number; full_name: string } | null>(null);
  const [adminMultiApt, setAdminMultiApt] = useState<Profile | null>(null);
  const [adminSelectedPeriods, setAdminSelectedPeriods] = useState<string[]>([]);
  const [chargeTitle, setChargeTitle] = useState("");
  const [chargeTotalAmount, setChargeTotalAmount] = useState("");
  const [chargeMode, setChargeMode] = useState<"split" | "fixed">("split");
  const [uploadingExtraId, setUploadingExtraId] = useState<number | null>(null);
  const [selectedChargeUserIds, setSelectedChargeUserIds] = useState<string[]>([]);
  const [extraFilter, setExtraFilter] = useState("all");
  const [bankInfo, setBankInfo] = useState({
    iban: "xxx",
    account_holder: "xxx",
    bank_name: "xxx",
    branch_code: "xxx",
    account_number: "xxx",
    monthly_aidat_amount: 1500,
  });
  const [isEditingBank, setIsEditingBank] = useState(false);
  const [expFile, setExpFile] = useState<File | null>(null);
  const [editingExpense, setEditingExpense] = useState<any | null>(null);
    const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<{ sender: "bot" | "user"; text: string; actionLabel?: string; actionFn?: () => void }[]>([
    {
      sender: "bot",
      text: "Merhaba! Ben Çınar Apartmanı Asistanı. Aidat durumunuz, IBAN bilgileri, dekont yükleme, ek masraflar veya arıza bildirimi hakkında bana soru sorabilirsiniz.",
    },
  ]);
  const [oldPassword, setOldPassword] = useState("");
  const [changeNewPass, setChangeNewPass] = useState("");
  const [changeConfirmPass, setChangeConfirmPass] = useState("");
  const [passChanging, setPassChanging] = useState(false);

  const [issueFile, setIssueFile] = useState<File | null>(null);
  const [ancFile, setAncFile] = useState<File | null>(null);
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
    function handleAskAssistant(customQuestion?: string) {
    const qRaw = customQuestion ?? chatInput;
    const q = qRaw.trim().toLowerCase();
    if (!q) return;

    const userMsg = { sender: "user" as const, text: qRaw.trim() };
    let reply = "Bu konuda size yardımcı olabilmem için 'Aidat borcum', 'IBAN nedir', 'Dekont yükle', 'Kasa durumu', 'Ek masraf' veya 'Arıza bildir' şeklinde sorabilirsiniz.";
    let actionLabel: string | undefined;
    let actionFn: (() => void) | undefined;

    const myUnpaidExtras = extraCharges.filter((c) => c.user_id === currentUser?.id && c.status !== "paid");
    const periodLabel = PERIODS.find((p) => p.value === selectedPeriod)?.label || selectedPeriod;

    if (q.includes("iban") || q.includes("banka") || q.includes("hesap") || q.includes("nereye")) {
      reply = `Apartman resmi IBAN numarası: ${bankInfo.iban} (Alıcı: ${bankInfo.account_holder} - ${bankInfo.bank_name}). Tek tıkla kopyalamak için aşağıdaki butona basabilirsiniz.`;
      actionLabel = "IBAN ve Banka Bilgilerini Aç";
      actionFn = () => { setIsEditingBank(false); setActiveModal("bankInfo"); setChatOpen(false); };
    } else if (q.includes("dekont") || q.includes("ödeme") || q.includes("nasıl öderim") || q.includes("peşin") || q.includes("çoklu")) {
      reply = `Aylık aidat tutarı ₺${currentAidatAmount.toLocaleString("tr-TR")}'dir. Tek bir ay veya birden fazla gelecek ayı seçerek dekontunuzu (JPG/PNG/PDF, maks. 5 MB) hemen yükleyebilirsiniz.`;
      actionLabel = "Dekont Yükleme Ekranını Aç";
      actionFn = () => { setReceiptTargetApt(null); setActiveModal("receipt"); setChatOpen(false); };
    } else if (q.includes("aidat") || q.includes("borc") || q.includes("borç") || q.includes("durum")) {
      const durumMetni = myStatus === "paid" ? "Ödendi ✅" : myStatus === "review" ? "Dekont İnceleniyor ⏳" : `Ödenmedi (₺${currentAidatAmount.toLocaleString("tr-TR")} borç görünüyor) ❌`;
      reply = `Daire ${currentUser?.apartment_no} için ${periodLabel} dönemi aidat durumunuz: ${durumMetni}. Ayrıca ${myUnpaidExtras.length} adet ödenmemiş ek masraf kaydınız bulunuyor.`;
      if (myStatus !== "paid") {
        actionLabel = "Hemen Dekont Yükle";
        actionFn = () => { setReceiptTargetApt(null); setActiveModal("receipt"); setChatOpen(false); };
      }
    } else if (q.includes("ek masraf") || q.includes("demirbaş") || q.includes("kapı") || q.includes("tamir")) {
      reply = `Adınıza tanımlı ödenmemiş ${myUnpaidExtras.length} adet ek masraf/demirbaş kaydı var. Detayları görmek ve dekont yüklemek için Ek Masraflar sekmesine geçebilirsiniz.`;
      actionLabel = "Ek Masraflar Sekmesine Git";
      actionFn = () => { setActiveTab("extra"); setChatOpen(false); };
    } else if (q.includes("kasa") || q.includes("bakiye") || q.includes("gider") || q.includes("fatura") || q.includes("bütçe")) {
      reply = `Güncel apartman kasa bakiyesi: ₺${kasaBakiye.toLocaleString("tr-TR")} (Toplam Tahsilat: ₺${totalIncome.toLocaleString("tr-TR")}, Toplam Gider: ₺${totalExpense.toLocaleString("tr-TR")}). Tüm gider faturalarını Finans & Kasa sekmesinden inceleyebilirsiniz.`;
      actionLabel = "Finans & Kasa Sekmesine Git";
      actionFn = () => { setActiveTab("finance"); setChatOpen(false); };
    } else if (q.includes("arıza") || q.includes("bozuk") || q.includes("su") || q.includes("asansör") || q.includes("şikayet") || q.includes("talep")) {
      reply = `Apartmanda şu an ${openIssuesCount} adet açık arıza kaydı bulunuyor. Yeni bir arıza veya talep bildirmek için fotoğraf ekleyerek kayıt oluşturabilirsiniz.`;
      actionLabel = "Arıza Bildirim Formunu Aç";
      actionFn = () => { setActiveModal("issue"); setChatOpen(false); };
    } else if (q.includes("duyuru") || q.includes("toplantı") || q.includes("karar")) {
      reply = `Apartman yönetiminin yayınladığı toplam ${announcements.length} adet duyuru ve toplantı kararı bulunuyor.`;
      actionLabel = "Duyurular Sekmesine Git";
      actionFn = () => { setActiveTab("announcements"); setChatOpen(false); };
    } else if (q.includes("profil") || q.includes("telefon") || q.includes("şifre") || q.includes("isim")) {
      reply = `Telefon numaranızı Profilim sekmesinden anında güncelleyebilir, isim veya daire değişikliği talebinizi yönetici onayına gönderebilirsiniz.`;
      actionLabel = "Profilim Sekmesine Git";
      actionFn = () => { setActiveTab("profile"); setChatOpen(false); };
    }

    setChatMessages((prev) => [...prev, userMsg, { sender: "bot", text: reply, actionLabel, actionFn }]);
    if (!customQuestion) setChatInput("");
  }

  function validateReceiptFile(file: File): boolean {
    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"];
    if (!allowedTypes.includes(file.type)) {
      showToast("Geçersiz dosya formatı! Sadece JPG, PNG, WEBP veya PDF yükleyebilirsiniz.", "warning");
      return false;
    }
    const maxSizeMB = 5;
    if (file.size > maxSizeMB * 1024 * 1024) {
      showToast(`Dosya boyutu çok büyük! Maksimum ${maxSizeMB} MB yükleyebilirsiniz.`, "warning");
      return false;
    }
    return true;
  }

  function sanitizeFileName(text: string): string {
    return text
      .replace(/ğ/g, "g").replace(/Ğ/g, "G")
      .replace(/ü/g, "u").replace(/Ü/g, "U")
      .replace(/ş/g, "s").replace(/Ş/g, "S")
      .replace(/ı/g, "i").replace(/İ/g, "I")
      .replace(/ö/g, "o").replace(/Ö/g, "O")
      .replace(/ç/g, "c").replace(/Ç/g, "C")
      .replace(/[^a-zA-Z0-9_-]/g, "_");
  }
  async function uploadGeneralAttachment(folder: string, file: File | null): Promise<string | null> {
    if (!file) return null;
    if (!validateReceiptFile(file)) return null;
    const ext = file.name.split(".").pop();
    const safeName = sanitizeFileName(file.name.replace(`.${ext}`, ""));
    const path = `${folder}/${safeName}_${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("dekontlar").upload(path, file);
    if (error) {
      showToast("Dosya yükleme hatası: " + error.message, "warning");
      return null;
    }
    const { data } = supabase.storage.from("dekontlar").getPublicUrl(path);
    return data.publicUrl;
  }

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
    const [profRes, duesRes, expRes, issRes, ancRes, extRes, bankRes] = await Promise.all([
      supabase.from("profiles").select("*").order("apartment_no", { ascending: true }),
      supabase.from("monthly_dues").select("*"),
      supabase.from("expenses").select("*").order("id", { ascending: false }),
      supabase.from("issues").select("*").order("id", { ascending: false }),
      supabase.from("announcements").select("*").order("id", { ascending: false }),
      supabase.from("extra_charges").select("*").order("id", { ascending: false }),
      supabase.from("bank_settings").select("*").eq("id", 1).single(),
    ]);
    if (profRes.data) setProfiles(profRes.data);
    if (duesRes.data) setMonthlyDues(duesRes.data);
    if (expRes.data) setExpenses(expRes.data);
    if (issRes.data) setIssues(issRes.data);
    if (ancRes.data) setAnnouncements(ancRes.data);
    if (extRes.data) setExtraCharges(extRes.data);
    if (bankRes.data) setBankInfo(bankRes.data);
  }
  async function handleSaveBankInfo(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase
      .from("bank_settings")
      .upsert({ id: 1, ...bankInfo }, { onConflict: "id" });
    if (!error) {
      showToast("IBAN ve Banka bilgileri güncellendi!", "success");
      setIsEditingBank(false);
      fetchAllData();
    } else {
      showToast("Kayıt hatası: " + error.message, "warning");
    }
  }

  function copyToClipboard(label: string, text: string) {
    navigator.clipboard.writeText(text);
    showToast(`${label} panoya kopyalandı!`, "success");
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
  async function handleChangePasswordInProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) return;

    if (changeNewPass.length < 6) {
      showToast("Yeni parolanız en az 6 karakter olmalıdır.", "warning");
      return;
    }

    if (changeNewPass !== changeConfirmPass) {
      showToast("Yeni parolalar birbiriyle uyuşmuyor! Lütfen kontrol edin.", "warning");
      return;
    }

    if (oldPassword === changeNewPass) {
      showToast("Yeni parolanız eski parolanızla aynı olamaz.", "warning");
      return;
    }

    setPassChanging(true);

    // 1. Önce eski parolayı doğrulayalım
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: currentUser.email,
      password: oldPassword,
    });

    if (verifyError) {
      showToast("Mevcut (eski) parolanızı hatalı girdiniz!", "warning");
      setPassChanging(false);
      return;
    }

    // 2. Eski parola doğruysa yeni parolayı kaydedelim
    const { error: updateError } = await supabase.auth.updateUser({
      password: changeNewPass,
    });

    setPassChanging(false);

    if (updateError) {
      showToast("Parola güncellenemedi: " + updateError.message, "warning");
    } else {
      showToast("Parolanız başarıyla güncellendi!", "success");
      setOldPassword("");
      setChangeNewPass("");
      setChangeConfirmPass("");
    }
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
  async function toggleArchiveMember(user: Profile) {
    const nextState = !user.is_archived;
    if (nextState && !confirm(`${user.full_name} (Daire ${user.apartment_no}) taşındı olarak işaretlenip pasif arşive alınsın mı? (Geçmiş ödeme kayıtları korunur)`)) return;
    const { error } = await supabase.from("profiles").update({ is_archived: nextState }).eq("id", user.id);
    if (!error) {
      showToast(nextState ? `${user.full_name} taşınan üye arşivine alındı.` : `${user.full_name} tekrar aktif üye yapıldı.`, "success");
      fetchAllData();
    }
  }

  async function toggleResidentType(user: Profile) {
    const nextType = user.resident_type === "Kiracı" ? "Malik" : "Kiracı";
    const { error } = await supabase.from("profiles").update({ resident_type: nextType }).eq("id", user.id);
    if (!error) {
      showToast(`${user.full_name} → ${nextType} olarak güncellendi.`, "success");
      fetchAllData();
    }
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
    const { error } = await supabase.from("monthly_dues").upsert(
      { user_id: apt.id, apartment_no: apt.apartment_no, period, amount: 1500, status: "paid", payment_date: today },
      { onConflict: "apartment_no,period" }
    );
    if (!error) {
      const periodLabel = PERIODS.find((p) => p.value === period)?.label || period;
      try {
        await emailjs.send(
          "service_3948271",
          "BURAYA_2_TEMPLATE_ID_YAZIN",
          { to_email: apt.email, to_name: apt.full_name, apartment_no: apt.apartment_no, period: periodLabel },
          "D1VycJLPlokqLhW4R"
        );
      } catch {}
      showToast(`Daire ${apt.apartment_no} (${periodLabel}) aidatı ödendi yapıldı!`, "success");
      fetchAllData();
    }
  }

  function handleDownloadBudgetPDF() {
    const periodLabel = PERIODS.find((p) => p.value === selectedPeriod)?.label || selectedPeriod;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    const rows = expenses.map((e) => `<tr><td style="padding:8px;border:1px solid #ddd">${e.expense_date}</td><td style="padding:8px;border:1px solid #ddd">${e.title}</td><td style="padding:8px;border:1px solid #ddd">${e.category}</td><td style="padding:8px;border:1px solid #ddd;text-align:right">₺${Number(e.amount).toLocaleString("tr-TR")}</td></tr>`).join("");
    printWindow.document.write(`
      <html><head><title>Çınar Apartmanı Bütçe Raporu (${periodLabel})</title></head>
      <body style="font-family:sans-serif;padding:30px;color:#1e293b">
        <h2>Çınar Apartmanı - Şeffaf Kasa ve Bütçe Raporu</h2>
        <p><strong>İncelenen Dönem:</strong> ${periodLabel} | <strong>Rapor Tarihi:</strong> ${new Date().toLocaleDateString("tr-TR")}</p>
        <div style="display:flex;gap:20px;margin:20px 0;padding:15px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px">
          <div><strong>Toplam Tahsilat:</strong> ₺${totalIncome.toLocaleString("tr-TR")}</div>
          <div><strong>Toplam Gider:</strong> ₺${totalExpense.toLocaleString("tr-TR")}</div>
          <div><strong>Net Kasa Bakiyesi:</strong> ₺${kasaBakiye.toLocaleString("tr-TR")}</div>
        </div>
        <h3>Apartman Gider Kalemleri</h3>
        <table style="width:100%;border-collapse:collapse;font-size:13px">
          <thead><tr style="background:#f1f5f9"><th style="padding:8px;border:1px solid #ddd;text-align:left">Tarih</th><th style="padding:8px;border:1px solid #ddd;text-align:left">Açıklama</th><th style="padding:8px;border:1px solid #ddd;text-align:left">Kategori</th><th style="padding:8px;border:1px solid #ddd;text-align:right">Tutar</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="4" style="padding:8px;text-align:center">Kayıtlı gider bulunmuyor</td></tr>'}</tbody>
        </table>
        <script>window.onload = () => { window.print(); }</script>
      </body></html>
    `);
    printWindow.document.close();
  }

  async function revertPeriodPayment(apt: Profile, period: string, hasReceipt: boolean) {
    const { error } = await supabase
      .from("monthly_dues")
      .update({ status: hasReceipt ? "review" : "pending", payment_date: null })
      .eq("apartment_no", apt.apartment_no)
      .eq("period", period);
    if (!error) {
      showToast(`Daire ${apt.apartment_no} (${period}) ödemesi geri alındı!`, "warning");
      fetchAllData();
    }
  }
  async function deleteAidatReceipt(aptNo: number, period: string, receiptUrl: string | null) {
    if (!confirm(`Daire ${aptNo} (${period}) için yüklenen dekontu silmek istediğinize emin misiniz?`)) return;
    if (receiptUrl && receiptUrl.includes("/dekontlar/")) {
      const storagePath = receiptUrl.split("/dekontlar/")[1];
      if (storagePath) {
        await supabase.storage.from("dekontlar").remove([decodeURIComponent(storagePath)]);
      }
    }
    const { error } = await supabase
      .from("monthly_dues")
      .update({ status: "pending", receipt_url: null, payment_date: null })
      .eq("apartment_no", aptNo)
      .eq("period", period);
    if (!error) {
      showToast(`Daire ${aptNo} dekontu silindi. Yeniden dekont yüklenebilir.`, "warning");
      fetchAllData();
    }
  }

  async function deleteExtraReceipt(charge: ExtraCharge) {
    if (!confirm("Yüklenen ek masraf dekontunu silmek istediğinize emin misiniz?")) return;
    if (charge.receipt_url && charge.receipt_url.includes("/dekontlar/")) {
      const storagePath = charge.receipt_url.split("/dekontlar/")[1];
      if (storagePath) {
        await supabase.storage.from("dekontlar").remove([decodeURIComponent(storagePath)]);
      }
    }
    const { error } = await supabase
      .from("extra_charges")
      .update({ status: "pending", receipt_url: null, payment_date: null })
      .eq("id", charge.id);
    if (!error) {
      showToast("Ek masraf dekontu silindi. Yeniden yüklenebilir.", "warning");
      fetchAllData();
    }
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
  function togglePeriodSelection(period: string, list: string[], setter: (v: string[]) => void) {
    if (list.includes(period)) {
      if (list.length > 1) setter(list.filter((p) => p !== period));
    } else {
      setter([...list, period]);
    }
  }

  async function handleMultiPeriodReceiptUpload(e: React.ChangeEvent<HTMLInputElement>) {
    if (!e.target.files || e.target.files.length === 0 || !currentUser) return;
    const file = e.target.files[0];
    if (!validateReceiptFile(file)) {
      e.target.value = "";
      return;
    }

    const targetUserId = receiptTargetApt ? receiptTargetApt.user_id : currentUser.id;
    const targetAptNo = receiptTargetApt ? receiptTargetApt.apartment_no : currentUser.apartment_no;
    const targetName = sanitizeFileName(receiptTargetApt ? receiptTargetApt.full_name : currentUser.full_name);
    const periodsTag = selectedPeriodsForReceipt.join("_");
    const ext = file.name.split(".").pop();

    setUploading(true);
    const fileName = `Aidat_Arsivi/Daire_${targetAptNo}_${targetName}_${periodsTag}_${Date.now()}.${ext}`;
    const { error: uploadError } = await supabase.storage.from("dekontlar").upload(fileName, file);
    if (uploadError) {
      showToast("Dekont yükleme hatası: " + uploadError.message, "warning");
      setUploading(false);
      return;
    }
    const { data: urlData } = supabase.storage.from("dekontlar").getPublicUrl(fileName);
    const rows = selectedPeriodsForReceipt.map((p) => ({
      user_id: targetUserId,
      apartment_no: targetAptNo,
      period: p,
      amount: 1500,
      status: "review",
      receipt_url: urlData.publicUrl,
    }));
    const { error: dbError } = await supabase.from("monthly_dues").upsert(rows, { onConflict: "apartment_no,period" });
    if (!dbError) {
      showToast(`Daire ${targetAptNo} (${targetName}) için ${selectedPeriodsForReceipt.length} aylık dekont arşivlendi!`, "success");
      setActiveModal(null);
      setReceiptTargetApt(null);
      fetchAllData();
    }
    setUploading(false);
  }

  async function handleAdminMultiPay(e: React.FormEvent) {
    e.preventDefault();
    if (!adminMultiApt || adminSelectedPeriods.length === 0) return;
    const today = new Date().toLocaleDateString("tr-TR");
    const rows = adminSelectedPeriods.map((p) => ({
      user_id: adminMultiApt.id,
      apartment_no: adminMultiApt.apartment_no,
      period: p,
      amount: 1500,
      status: "paid",
      payment_date: today,
    }));
    const { error } = await supabase.from("monthly_dues").upsert(rows, { onConflict: "apartment_no,period" });
    if (!error) {
      showToast(`Daire ${adminMultiApt.apartment_no} için ${adminSelectedPeriods.length} aylık peşin ödeme işlendi!`, "success");
      setActiveModal(null);
      setAdminMultiApt(null);
      fetchAllData();
    }
  }

  async function handleCreateExtraCharge(e: React.FormEvent) {
    e.preventDefault();
    const rawVal = parseFloat(chargeTotalAmount);
    if (isNaN(rawVal) || rawVal <= 0) return;

    const targetUsers = profiles.filter((p) => p.is_approved && selectedChargeUserIds.includes(p.id));
    if (targetUsers.length === 0) {
      showToast("Lütfen en az 1 daire seçin.", "warning");
      return;
    }

    const perAptAmount = chargeMode === "split" ? Math.ceil(rawVal / targetUsers.length) : rawVal;
    const today = new Date().toLocaleDateString("tr-TR");

    const rows = targetUsers.map((u) => ({
      user_id: u.id,
      apartment_no: u.apartment_no,
      title: chargeTitle,
      amount: perAptAmount,
      status: "pending",
      created_date: today,
    }));

    const { error } = await supabase.from("extra_charges").insert(rows);
    if (!error) {
      showToast(`"${chargeTitle}" için ${targetUsers.length} daireye ₺${perAptAmount.toLocaleString("tr-TR")} borç tanımlandı!`, "success");
      setChargeTitle("");
      setChargeTotalAmount("");
      setSelectedChargeUserIds([]);
      setActiveModal(null);
      fetchAllData();
    } else {
      showToast("Kayıt hatası: " + error.message, "warning");
    }
  }

  async function deleteExtraCharge(id: number) {
    if (!confirm("Bu ek masraf kaydını silmek istediğinize emin misiniz?")) return;
    const { error } = await supabase.from("extra_charges").delete().eq("id", id);
    if (!error) {
      showToast("Ek masraf kaydı silindi.", "warning");
      fetchAllData();
    }
  }


 async function handleExtraReceiptUpload(e: React.ChangeEvent<HTMLInputElement>, chargeId: number) {
    if (!e.target.files || e.target.files.length === 0 || !currentUser) return;
    const file = e.target.files[0];
    if (!validateReceiptFile(file)) {
      e.target.value = "";
      return;
    }

    const chargeItem = extraCharges.find((c) => c.id === chargeId);
    const owner = profiles.find((p) => p.id === chargeItem?.user_id);
    const aptNo = chargeItem?.apartment_no || currentUser.apartment_no;
    const ownerName = sanitizeFileName(owner?.full_name || currentUser.full_name);
    const titleTag = sanitizeFileName(chargeItem?.title || "Ek_Masraf");
    const ext = file.name.split(".").pop();

    setUploadingExtraId(chargeId);
    const fileName = `Ek_Masraf_Arsivi/Daire_${aptNo}_${ownerName}_${titleTag}_${Date.now()}.${ext}`;
    const { error: uploadError } = await supabase.storage.from("dekontlar").upload(fileName, file);
    if (!uploadError) {
      const { data: urlData } = supabase.storage.from("dekontlar").getPublicUrl(fileName);
      await supabase.from("extra_charges").update({ status: "review", receipt_url: urlData.publicUrl }).eq("id", chargeId);
      showToast(`Daire ${aptNo} (${ownerName}) ek masraf dekontu arşivlendi!`, "success");
      fetchAllData();
    }
    setUploadingExtraId(null);
  }
  async function markExtraChargePaid(chargeId: number) {
    const today = new Date().toLocaleDateString("tr-TR");
    const { error } = await supabase.from("extra_charges").update({ status: "paid", payment_date: today }).eq("id", chargeId);
    if (!error) {
      showToast("Ek masraf ödemesi onaylandı!", "success");
      fetchAllData();
    }
  }

  async function revertExtraChargePaid(charge: ExtraCharge) {
    const { error } = await supabase.from("extra_charges").update({ status: charge.receipt_url ? "review" : "pending", payment_date: null }).eq("id", charge.id);
    if (!error) {
      showToast("Ek masraf ödemesi geri alındı!", "warning");
      fetchAllData();
    }
  }

  async function handleSaveExpense(e: React.FormEvent) {
    e.preventDefault();
    setUploading(true);
    let attachmentUrl = editingExpense ? editingExpense.receipt_url : null;
    if (expFile) {
      const uploaded = await uploadGeneralAttachment("Gider_Faturalari", expFile);
      if (uploaded) attachmentUrl = uploaded;
    }

    if (editingExpense) {
      const { error } = await supabase
        .from("expenses")
        .update({ title: expTitle, category: expCategory, amount: parseFloat(expAmount), receipt_url: attachmentUrl })
        .eq("id", editingExpense.id);
      setUploading(false);
      if (!error) {
        showToast("Gider kaydı güncellendi!", "success");
        setEditingExpense(null); setExpTitle(""); setExpAmount(""); setExpFile(null); setActiveModal(null);
        fetchAllData();
      } else {
        showToast("Güncelleme hatası: " + error.message, "warning");
      }
    } else {
      const { error } = await supabase.from("expenses").insert([
        { title: expTitle, category: expCategory, amount: parseFloat(expAmount), expense_date: new Date().toLocaleDateString("tr-TR"), receipt_url: attachmentUrl },
      ]);
      setUploading(false);
      if (!error) {
        showToast("Gider kasaya işlendi!", "success");
        setExpTitle(""); setExpAmount(""); setExpFile(null); setActiveModal(null);
        fetchAllData();
      } else {
        showToast("Kayıt hatası: " + error.message, "warning");
      }
    }
  }

  async function deleteExpense(exp: any) {
    if (!confirm(`"${exp.title}" gider kaydını kasadan silmek istediğinize emin misiniz?`)) return;
    const { error } = await supabase.from("expenses").delete().eq("id", exp.id);
    if (!error) {
      showToast("Gider kaydı silindi.", "warning");
      fetchAllData();
    }
  }

  function openEditExpenseModal(exp: any) {
    setEditingExpense(exp);
    setExpTitle(exp.title);
    setExpCategory(exp.category);
    setExpAmount(exp.amount.toString());
    setExpFile(null);
    setActiveModal("expense");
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
        <div className="text-center space-y-3">
          <i className="fa-solid fa-spinner fa-spin text-3xl text-brand-600"></i>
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
          <form onSubmit={handleUpdatePassword} className="space-y-3">
            <input type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Yeni şifreniz" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-xs outline-none" />
            <button disabled={authLoading} type="submit" className="w-full bg-brand-600 hover:bg-brand-700 text-white py-3 rounded-xl text-xs font-bold">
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
          <div className={`fixed top-4 right-4 z-50 p-3.5 rounded-xl shadow-xl text-xs font-semibold text-white flex items-center gap-2 ${toast.type === "success" ? "bg-emerald-600" : toast.type === "warning" ? "bg-amber-600" : "bg-slate-900"}`}>
            <i className="fa-solid fa-circle-info"></i> {toast.msg}
          </div>
        )}
        <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
          <div className="bg-gradient-to-r from-brand-700 via-brand-600 to-sky-500 p-6 text-white text-center">
            <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center mx-auto mb-3 text-2xl shadow-md">
              <i className="fa-solid fa-city"></i>
            </div>
            <h1 className="text-xl font-bold">Çınar Apartmanı</h1>
            <p className="text-xs text-brand-100 mt-1">28 Bağımsız Bölüm Yönetim Portalı</p>
          </div>
          <div className="p-6">
            <div className="flex bg-slate-100 p-1 rounded-xl mb-5">
              <button type="button" onClick={() => setAuthMode("login")} className={`flex-1 py-2 text-xs font-bold rounded-lg transition ${authMode !== "register" ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}>Giriş Yap</button>
              <button type="button" onClick={() => setAuthMode("register")} className={`flex-1 py-2 text-xs font-bold rounded-lg transition ${authMode === "register" ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}>Kayıt Ol</button>
            </div>
            <form onSubmit={authMode === "forgot" ? handlePasswordResetRequest : handleAuth} className="space-y-3">
              {authMode === "register" && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">İsim Soyisim</label>
                    <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Örn: Ahmet Yılmaz" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-brand-500 outline-none" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Daire No (1-28)</label>
                      <input type="number" min={1} max={28} required value={apartmentNo} onChange={(e) => setApartmentNo(e.target.value)} placeholder="Örn: 12" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-brand-500 outline-none" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Telefon</label>
                      <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="05XX XXX XX XX" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-brand-500 outline-none" />
                    </div>
                  </div>
                </>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">E-posta Adresi</label>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ornek@email.com" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-brand-500 outline-none" />
              </div>
              {authMode !== "forgot" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Şifre</label>
                  <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="En az 6 karakter" className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-brand-500 outline-none" />
                </div>
              )}
              {authMode === "login" && (
                <div className="flex justify-end">
                  <button type="button" onClick={() => setAuthMode("forgot")} className="text-[11px] font-semibold text-brand-600 hover:underline">Şifremi Unuttum?</button>
                </div>
              )}
              {authMode === "forgot" && (
                <div className="flex justify-end">
                  <button type="button" onClick={() => setAuthMode("login")} className="text-[11px] font-semibold text-slate-500 hover:underline">← Giriş Ekranına Dön</button>
                </div>
              )}
              <button disabled={authLoading} type="submit" className="w-full bg-brand-600 hover:bg-brand-700 text-white py-3 rounded-xl text-xs font-bold shadow-md transition mt-2">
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
        <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-slate-200 p-6 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto text-2xl">
            <i className="fa-solid fa-clock"></i>
          </div>
          <h2 className="text-lg font-bold text-slate-900">Yönetici Onayı Bekleniyor</h2>
          <p className="text-xs text-slate-600">Merhaba <strong>{currentUser.full_name}</strong>, Daire {currentUser.apartment_no} üyelik kaydınız alınmıştır. Yönetici onayından sonra giriş yapabilirsiniz.</p>
          <button onClick={handleLogout} className="w-full bg-slate-900 text-white py-2.5 rounded-xl text-xs font-bold">Çıkış Yap</button>
        </div>
      </div>
    );
  }

  const isAdmin = currentUser.role === "admin";
  const currentAidatAmount = Number(bankInfo.monthly_aidat_amount) || 1500;
  const approvedProfiles = profiles.filter((p) => p.is_approved && !p.is_archived);
  const archivedProfiles = profiles.filter((p) => p.is_approved && p.is_archived);
  const pendingApprovals = profiles.filter((p) => !p.is_approved);
  const profileRequests = approvedProfiles.filter((p) => p.has_profile_request);
  const periodDues = monthlyDues.filter((d) => d.period === selectedPeriod);
  const paidCount = periodDues.filter((d) => d.status === "paid").length;
  const aidatPercentage = Math.round((paidCount / 28) * 100);
  const openIssuesCount = issues.filter((i) => i.status !== "resolved").length;
  const extraIncome = extraCharges.filter((c) => c.status === "paid").reduce((acc, cur) => acc + Number(cur.amount), 0);
  const totalIncome = monthlyDues.filter((d) => d.status === "paid").length * 1500 + extraIncome;
  const totalExpense = expenses.reduce((acc, cur) => acc + Number(cur.amount), 0);
  const kasaBakiye = totalIncome - totalExpense;
   const myPeriodDue = periodDues.find((d) => d.apartment_no === currentUser.apartment_no);
  const myStatus = myPeriodDue?.status || "pending";
  const uniqueAptNumbers = Array.from(new Set(approvedProfiles.map((p) => p.apartment_no))).sort((a, b) => a - b);
 const filteredApartments = uniqueAptNumbers
    .map((aptNo) => {
      const members = approvedProfiles.filter((p) => p.apartment_no === aptNo);
      return { primary: members[0], members };
    })
    .filter(({ primary, members }) => {
      const aptStatus = periodDues.find((d) => d.apartment_no === primary.apartment_no)?.status || "pending";
      const matchesSearch =
        primary.apartment_no.toString().includes(searchTerm) ||
        members.some((m) => m.full_name.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchesStatus = statusFilter === "all" || aptStatus === statusFilter;
      return matchesSearch && matchesStatus;
    });

  return (
    <div className="min-h-screen flex flex-col">
      {toast && (
        <div className={`fixed top-4 right-4 z-50 p-3.5 rounded-xl shadow-xl text-xs font-semibold text-white flex items-center gap-2 ${toast.type === "success" ? "bg-emerald-600" : toast.type === "warning" ? "bg-amber-600" : "bg-slate-900"}`}>
          <i className="fa-solid fa-circle-check"></i> {toast.msg}
        </div>
      )}

      <header className="bg-slate-900 text-white text-xs py-2 px-4 shadow-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-brand-500 text-white">
              <i className="fa-solid fa-building text-xs mr-1.5"></i> 28 Daire Dahili Portal
            </span>
            <span className="text-slate-300 hidden sm:inline">| {isAdmin ? "Yönetici Yetkili Oturum" : `Daire ${currentUser.apartment_no} Sakin Paneli`}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-300 hidden sm:inline">Aidat Dönemi:</span>
            <select value={selectedPeriod} onChange={(e) => setSelectedPeriod(e.target.value)} className="bg-slate-800 border border-slate-700 text-white text-xs font-bold rounded-lg px-2.5 py-1 outline-none">
              {PERIODS.map((p) => (<option key={p.value} value={p.value}>{p.label}</option>))}
            </select>
          </div>
        </div>
      </header>

      <nav className="bg-white border-b border-slate-200 shadow-sm sticky top-[41px] sm:top-[37px] z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex justify-between h-16 items-center">
                 <button onClick={() => setActiveTab("dashboard")} className="flex items-center space-x-3 text-left hover:opacity-85 transition cursor-pointer">
         <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-sky-400 flex items-center justify-center text-white shadow-md shadow-brand-500/20">
           <i className="fa-solid fa-city text-lg"></i>
         </div>
         <div>
           <h1 className="font-bold text-slate-900 text-base sm:text-lg leading-tight">Çınar Apartmanı</h1>
           <p className="text-xs text-slate-500">28 Bağımsız Bölüm Yönetimi</p>
         </div>
       </button>
          <div className="hidden md:flex items-center space-x-1">
            {[
              { id: "dashboard", icon: "fa-chart-pie", label: "Ana Sayfa" },
              { id: "apartments", icon: "fa-door-closed", label: "Daireler & Üyeler", badge: isAdmin && (pendingApprovals.length + profileRequests.length) > 0 ? (pendingApprovals.length + profileRequests.length) : null },
              { id: "finance", icon: "fa-wallet", label: "Finans & Kasa" },
              { id: "extra", icon: "fa-hammer", label: "Ek Masraflar", badge: extraCharges.filter((c) => c.status !== "paid" && (isAdmin || c.user_id === currentUser.id)).length || null },
              { id: "issues", icon: "fa-screwdriver-wrench", label: "Arıza & Talep", badge: openIssuesCount },
              { id: "announcements", icon: "fa-bullhorn", label: "Duyurular" },
              { id: "profile", icon: "fa-user-gear", label: "Profilim" },
            ].map((tab) => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`px-3 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ${activeTab === tab.id ? "text-brand-600 bg-brand-50" : "text-slate-600 hover:text-brand-600 hover:bg-slate-50"}`}>
                <i className={`fa-solid ${tab.icon}`}></i> {tab.label}
                {tab.badge ? <span className="bg-amber-100 text-amber-800 text-xs px-2 py-0.5 rounded-full font-bold">{tab.badge}</span> : null}
              </button>
            ))}
          </div>

          <div className="flex items-center space-x-3">
            <button onClick={() => setActiveTab("profile")} className="text-right hidden sm:block hover:opacity-80">
              <div className="text-xs font-bold text-slate-800">{currentUser.full_name} ({isAdmin ? "Yönetici" : `Daire ${currentUser.apartment_no}`})</div>
              <div className="text-[11px] text-slate-500">{isAdmin ? "Tam Yetkili Yönetim" : `Kat ${currentUser.floor} • Profilim`}</div>
            </button>
            <div onClick={() => setActiveTab("profile")} className="w-9 h-9 rounded-full bg-slate-200 border border-slate-300 flex items-center justify-center text-slate-600 font-bold text-sm shadow-inner cursor-pointer">
              {currentUser.full_name.charAt(0)}
            </div>
            <button onClick={handleLogout} title="Çıkış Yap" className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 flex items-center gap-1 text-xs font-bold transition shrink-0">
              <span>⎋</span>
              <span>Çıkış</span>
            </button>
          </div>
        </div>
      </nav>
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 pb-24 md:pb-8">
        {activeTab === "dashboard" && (
          <div className="space-y-6">
            {isAdmin && (pendingApprovals.length > 0 || profileRequests.length > 0) && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-center gap-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                    <i className="fa-solid fa-user-clock"></i>
                  </div>
                  <div className="text-xs font-bold text-amber-900">
                    {pendingApprovals.length} Yeni Üyelik ve {profileRequests.length} Profil Değişiklik Talebi Onay Bekliyor
                  </div>
                </div>
                <button onClick={() => setActiveTab("apartments")} className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-sm">
                  Talepleri İncele
                </button>
              </div>
            )}

            {true && (
              <div className="bg-gradient-to-r from-brand-700 via-brand-600 to-sky-600 rounded-2xl p-6 text-white shadow-xl shadow-brand-600/15 relative overflow-hidden">
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="bg-white/20 text-white text-xs px-3 py-1 rounded-full font-semibold backdrop-blur-sm">
                      Daire {currentUser.apartment_no} - Kat {currentUser.floor}
                    </span>
                    <h2 className="text-xl sm:text-2xl font-bold">Hoş Geldiniz, {currentUser.full_name}</h2>
                    <p className="text-brand-100 text-xs sm:text-sm">
                      {PERIODS.find((p) => p.value === selectedPeriod)?.label} Aidat Ödeme Durumu:
                    </p>
                  </div>

                  <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-xl p-4 flex items-center justify-between sm:justify-start gap-4">
                    <div>
                      <div className="text-xs text-brand-100">Güncel Aidat Tutarınız</div>
                      <div className="text-2xl font-black text-white">
                        ₺1.500{" "}
                        <span className={`text-xs font-normal ${myStatus === "paid" ? "text-emerald-200" : myStatus === "review" ? "text-amber-200" : "text-rose-200"}`}>
                          ({myStatus === "paid" ? "Ödendi" : myStatus === "review" ? "Dekont İnceleniyor" : "Ödenmedi"})
                        </span>
                      </div>
                    </div>
                    {myStatus !== "paid" && (
                      <button onClick={() => setActiveModal("receipt")} className="bg-white text-brand-700 hover:bg-brand-50 px-4 py-2.5 rounded-lg text-xs font-bold transition shadow-lg flex items-center gap-2">
                        <i className="fa-solid fa-file-arrow-up"></i> Dekont Yükle
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
            {extraCharges.filter((c) => c.user_id === currentUser.id).length > 0 && (
              <div className="bg-white rounded-2xl border-2 border-indigo-200 p-5 shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-indigo-900 flex items-center gap-2">
                  <i className="fa-solid fa-hammer text-indigo-600"></i> Ek Masraf ve Demirbaş Ödemeleriniz
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {extraCharges.filter((c) => c.user_id === currentUser.id).map((ch) => (
                    <div key={ch.id} className="p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-100 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-slate-900 text-xs">{ch.title}</div>
                        <div className="text-sm font-black text-indigo-700 mt-0.5">₺{Number(ch.amount).toLocaleString("tr-TR")}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          Durum: <strong>{ch.status === "paid" ? `Ödendi (${ch.payment_date})` : ch.status === "review" ? "Dekont İnceleniyor" : "Ödenmedi"}</strong>
                        </div>
                      </div>
                      {ch.status !== "paid" && (
                        <label className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 rounded-lg text-[11px] font-bold cursor-pointer shadow-sm shrink-0">
                          {uploadingExtraId === ch.id ? "Yükleniyor..." : "Dekont Yükle"}
                          <input type="file" accept="image/*,.pdf" disabled={uploadingExtraId === ch.id} onChange={(e) => handleExtraReceiptUpload(e, ch.id)} className="hidden" />
                        </label>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Kasa Bakiyesi</p>
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">₺{kasaBakiye.toLocaleString("tr-TR")}</h3>
                    <p className="text-xs text-emerald-600 font-medium mt-1 flex items-center gap-1">
                      <i className="fa-solid fa-arrow-up text-[10px]"></i> +₺{totalIncome.toLocaleString("tr-TR")} Toplam Tahsilat
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 text-xl">
                    <i className="fa-solid fa-vault"></i>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Aidat Tahsilatı</p>
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">%{aidatPercentage}</h3>
                    <p className="text-xs text-slate-600 font-medium mt-1">
                      <span className="font-bold text-slate-800">{paidCount} / 28</span> Daire Ödedi
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-600 text-xl">
                    <i className="fa-solid fa-circle-check"></i>
                  </div>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full mt-3 overflow-hidden">
                  <div className="bg-sky-500 h-full rounded-full transition-all duration-500" style={{ width: `${aidatPercentage}%` }}></div>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Açık Arızalar</p>
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">{openIssuesCount}</h3>
                    <p className="text-xs text-amber-600 font-medium mt-1 flex items-center gap-1">
                      <i className="fa-solid fa-triangle-exclamation text-[10px]"></i> Müdahale Bekliyor
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 text-xl">
                    <i className="fa-solid fa-wrench"></i>
                  </div>
                </div>
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Hızlı İşlemler</h4>
              <div className="flex flex-wrap gap-2">
                {isAdmin && (
                  <>
                    <button onClick={() => setActiveTab("apartments")} className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm">
                      <i className="fa-solid fa-door-closed"></i> Daire & Aidat Yönetimi
                    </button>
                    <button onClick={() => { setEditingExpense(null); setExpTitle(""); setExpAmount(""); setExpFile(null); setActiveModal("expense"); }} className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm">
                      <i className="fa-solid fa-receipt"></i> + Gider / Fatura Ekle
                    </button>
                    <button onClick={() => setActiveModal("announcement")} className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm">
                      <i className="fa-solid fa-bullhorn"></i> Duyuru Yayınla
                    </button>
                    <button onClick={() => { setSelectedChargeUserIds(approvedProfiles.map((p) => p.id)); setActiveModal("extraCharge"); }} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm">
                      <i className="fa-solid fa-hammer"></i> + Ek Masraf / Demirbaş Dağıt
                    </button>
                  </>
                )}
                {myStatus !== "paid" && (
                  <button onClick={() => setActiveModal("receipt")} className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm">
                    <i className="fa-solid fa-file-arrow-up"></i> Dekont Yükle
                  </button>
                )}
                <button onClick={handleDownloadBudgetPDF} className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2">
                  <i className="fa-solid fa-file-pdf text-rose-600"></i> Aylık Bütçe Raporu (PDF)
                </button>
                <button onClick={() => setActiveModal("issue")} className="bg-amber-500 hover:bg-amber-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm">
                  <i className="fa-solid fa-circle-exclamation"></i> Arıza Bildir
                </button>
              </div>
                          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-100 text-sky-600 flex items-center justify-center">
                  <i className="fa-solid fa-building-columns"></i>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Aidat & Ek Masraf Ödeme Hesabı</h4>
                  <p className="text-[11px] text-slate-500">Apartman resmi IBAN ve banka hesap bilgilerini görüntüleyin veya kopyalayın.</p>
                </div>
              </div>
              <button onClick={() => { setIsEditingBank(false); setActiveModal("bankInfo"); }} className="bg-sky-600 hover:bg-sky-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition shadow-sm shrink-0">
                IBAN ve Banka Bilgileri
              </button>
            </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                    <i className="fa-solid fa-bullhorn text-purple-600"></i> Son Duyurular
                  </h3>
                  <button onClick={() => setActiveTab("announcements")} className="text-xs text-brand-600 font-bold hover:underline">Tümünü Gör →</button>
                </div>
                <div className="space-y-3">
                  {announcements.slice(0, 3).map((anc) => (
                    <div key={anc.id} className="p-3 bg-purple-50/50 border border-purple-100 rounded-xl space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wide">{anc.category}</span>
                        <span className="text-[10px] text-slate-400">{anc.announcement_date}</span>
                      </div>
                      <div className="font-bold text-slate-800 text-xs truncate">{anc.title}</div>
                    </div>
                  ))}
                  {announcements.length === 0 && <p className="text-xs text-slate-400">Henüz duyuru yayınlanmadı.</p>}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                    <i className="fa-solid fa-screwdriver-wrench text-amber-500"></i> Arıza ve Talepler
                  </h3>
                  <button onClick={() => setActiveTab("issues")} className="text-xs text-brand-600 font-bold hover:underline">Tümünü Gör →</button>
                </div>
                <div className="space-y-3">
                  {issues.slice(0, 3).map((iss) => (
                    <div key={iss.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs">
                      <div className="space-y-0.5 max-w-[200px] sm:max-w-xs">
                        <div className="font-bold text-slate-800 truncate">{iss.subject}</div>
                        <div className="text-[10px] text-slate-500">Daire {iss.apartment_no} • {iss.issue_date}</div>
                      </div>
                      <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${iss.status === "resolved" ? "bg-emerald-100 text-emerald-800" : iss.status === "in_progress" ? "bg-sky-100 text-sky-800" : "bg-amber-100 text-amber-800"}`}>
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
              <div className="bg-white p-5 rounded-2xl border-2 border-amber-300 shadow-sm space-y-3">
                <h2 className="text-base font-bold text-amber-900 flex items-center gap-2">
                  <i className="fa-solid fa-user-check text-amber-600"></i> Onay Bekleyen Yeni Kayıtlar ({pendingApprovals.length})
                </h2>
                {pendingApprovals.map((u) => (
                  <div key={u.id} className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs">
                      <span className="bg-amber-200 text-amber-900 font-bold px-2 py-0.5 rounded mr-2">Daire {u.apartment_no}</span>
                      <strong className="text-slate-900 text-sm">{u.full_name}</strong>
                      <div className="text-slate-600 mt-1">{u.phone} • {u.email}</div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => approveUser(u)} className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-bold shadow-sm">
                        <i className="fa-solid fa-check mr-1"></i> Onayla
                      </button>
                      <button onClick={() => deleteUserCompletely(u)} className="bg-rose-100 hover:bg-rose-200 text-rose-700 px-3 py-1.5 rounded-lg text-xs font-bold">
                        <i className="fa-solid fa-trash mr-1"></i> Sil
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {isAdmin && profileRequests.length > 0 && (
              <div className="bg-white p-5 rounded-2xl border-2 border-sky-300 shadow-sm space-y-3">
                <h2 className="text-base font-bold text-sky-900 flex items-center gap-2">
                  <i className="fa-solid fa-user-pen text-sky-600"></i> Profil Değişiklik Talepleri ({profileRequests.length})
                </h2>
                {profileRequests.map((u) => (
                  <div key={u.id} className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      Mevcut: <strong>{u.full_name} (Daire {u.apartment_no})</strong> → Talep: <strong className="text-sky-800">{u.pending_full_name} (Daire {u.pending_apartment_no})</strong>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => approveProfileChange(u)} className="bg-brand-600 hover:bg-brand-700 text-white px-3.5 py-1.5 rounded-lg font-bold shadow-sm">Onayla</button>
                      <button onClick={() => rejectProfileChange(u)} className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-3 py-1.5 rounded-lg font-bold">Reddet</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3 items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">28 Bağımsız Bölüm Durumu</h2>
                <p className="text-xs text-slate-500">Aylık Aidat: ₺1.500 | Dönem: {PERIODS.find((p) => p.value === selectedPeriod)?.label}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                  <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Daire No veya İsim Ara..." className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-brand-500 outline-none" />
                </div>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="bg-slate-50 border border-slate-200 text-xs rounded-xl px-3 py-2 font-medium text-slate-700 focus:ring-2 focus:ring-brand-500 outline-none">
                  <option value="all">Tüm Durumlar</option>
                  <option value="paid">🟢 Ödendi</option>
                  <option value="review">🟡 Dekont İnceleniyor</option>
                  <option value="pending">🔴 Borçlu / Gecikmiş</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredApartments.map(({ primary: apt, members }) => {
                const dueRecord = periodDues.find((d) => d.apartment_no === apt.apartment_no);
                const aptStatus = dueRecord?.status || "pending";
                const isPaid = aptStatus === "paid";
                const isReview = aptStatus === "review";

                return (
                  <div key={apt.id} className={`bg-white rounded-2xl border p-4 shadow-sm transition hover:shadow-md flex flex-col justify-between ${isPaid ? "border-emerald-200 bg-emerald-50/20" : isReview ? "border-amber-300 bg-amber-50/20" : "border-rose-200 bg-rose-50/20"}`}>
                    <div>
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">Daire {apt.apartment_no}</span>
                        <div className="flex items-center gap-1">
                          {apt.role === "admin" && <span className="text-[10px] font-bold bg-sky-100 text-sky-800 px-1.5 py-0.5 rounded">Yönetici</span>}
                          <span className="text-[10px] font-semibold text-slate-400">Kat {apt.floor}</span>
                        </div>
                      </div>
                      <div className="mt-3 space-y-2">
                        {members.map((member) => (
                          <div key={member.id} className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                            <div className="flex items-center justify-between gap-1">
                              <h4 className="font-bold text-slate-800 text-xs truncate">{member.full_name}</h4>
                              <div className="flex items-center gap-1 shrink-0">
                                <span className={`text-[9px] font-bold px-1.5 rounded ${member.resident_type === "Kiracı" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                                  {member.resident_type || "Malik"}
                                </span>
                                {member.role === "admin" && <span className="text-[9px] font-bold bg-sky-100 text-sky-800 px-1.5 rounded">Yönetici</span>}
                              </div>
                            </div>
                            <p className="text-[11px] text-slate-500">{member.phone}</p>
                            {isAdmin && (
                              <div className="flex flex-wrap gap-1 mt-1.5 pt-1 border-t border-slate-200/70">
                                <button onClick={() => openEditUserModal(member)} className="text-[10px] font-bold text-slate-700 bg-white border px-2 py-0.5 rounded">Düzenle</button>
                                <button onClick={() => toggleResidentType(member)} className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                                  {member.resident_type === "Kiracı" ? "Malik Yap" : "Kiracı Yap"}
                                </button>
                                {member.id !== currentUser.id && (
                                  <>
                                    <button onClick={() => toggleAdminRole(member)} className="text-[10px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded">
                                      {member.role === "admin" ? "Yetki Al" : "Yönetici"}
                                    </button>
                                    <button onClick={() => toggleArchiveMember(member)} className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">Taşındı</button>
                                    <button onClick={() => deleteUserCompletely(member)} className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded">Sil</button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                      <div className="mt-3 pt-2 border-t border-dashed border-slate-200 flex items-center justify-between">
                        <span className="text-xs text-slate-500">Aidat:</span>
                        <span className={`text-xs font-black ${isPaid ? "text-emerald-600" : isReview ? "text-amber-600" : "text-rose-600"}`}>₺1.500</span>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                      {isPaid ? (
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-lg w-full justify-center">
                            <i className="fa-solid fa-circle-check"></i> Ödendi ({dueRecord?.payment_date})
                          </span>
                          {isAdmin && (
                            <button onClick={() => revertPeriodPayment(apt, selectedPeriod, !!dueRecord?.receipt_url)} className="w-full text-[10px] font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 py-1 rounded-lg transition">
                              <i className="fa-solid fa-rotate-left mr-1"></i> Ödemeyi Geri Al
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-1">
                          <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg ${isReview ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-700"}`}>
                            <i className={`fa-solid ${isReview ? "fa-clock" : "fa-circle-xmark"}`}></i> {isReview ? "Dekont Var" : "Borçlu"}
                          </span>
                          {isAdmin ? (
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => {
                                  setReceiptTargetApt({ user_id: apt.id, apartment_no: apt.apartment_no, full_name: apt.full_name });
                                  setSelectedPeriodsForReceipt([selectedPeriod]);
                                  setActiveModal("receipt");
                                }}
                                className="bg-sky-100 hover:bg-sky-200 text-sky-800 text-[10px] font-bold px-2 py-1 rounded-lg transition"
                                title="Bu daire adına dekont yükle"
                              >
                                Dekont Yükle
                              </button>
                              <button onClick={() => markPeriodAsPaid(apt, selectedPeriod)} className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold px-2 py-1 rounded-lg transition shadow-sm">
                                Ödendi Yap
                              </button>
                            </div>
                          ) : (
                            apt.id === currentUser.id && (
                              <button onClick={() => setActiveModal("receipt")} className="bg-brand-600 text-white text-[11px] font-bold px-2 py-1 rounded-lg">
                                Dekont Yükle
                              </button>
                            )
                          )}
                        </div>
                      )}

                      {dueRecord?.receipt_url && (isAdmin || apt.apartment_no === currentUser.apartment_no) && (
                        <div className="flex items-center gap-1">
                          <a href={dueRecord.receipt_url} target="_blank" rel="noreferrer" className="flex-1 text-center text-[11px] font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 py-1 rounded-lg border border-brand-100 transition">
                            📄 Dekontu Görüntüle
                          </a>
                          {!isPaid && (
                            <button
                              onClick={() => deleteAidatReceipt(apt.apartment_no, selectedPeriod, dueRecord.receipt_url)}
                              title="Yanlış yüklenen dekontu sil"
                              className="px-2 py-1 text-[11px] font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition"
                            >
                              Sil
                            </button>
                          )}
                        </div>
                      )}
                      {extraCharges.filter((c) => c.user_id === apt.id).map((ch) => (
                        <div key={ch.id} className="p-2 rounded-lg bg-indigo-50/70 border border-indigo-100 text-[10px] space-y-1">
                          <div className="flex justify-between font-bold text-indigo-900">
                            <span className="truncate">{ch.title}</span>
                            <span>₺{Number(ch.amount).toLocaleString("tr-TR")}</span>
                          </div>
                          <div className="flex items-center justify-between gap-1">
                            <span className={ch.status === "paid" ? "text-emerald-700 font-bold" : ch.status === "review" ? "text-amber-700 font-bold" : "text-rose-600 font-bold"}>
                              {ch.status === "paid" ? `Ödendi (${ch.payment_date})` : ch.status === "review" ? "Dekont Var" : "Borçlu"}
                            </span>
                            {ch.receipt_url && (isAdmin || apt.id === currentUser.id) && (
                              <a href={ch.receipt_url} target="_blank" rel="noreferrer" className="text-brand-700 underline font-bold">Dekont</a>
                            )}
                            {isAdmin && ch.status !== "paid" && (
                              <button onClick={() => markExtraChargePaid(ch.id)} className="bg-indigo-600 text-white px-1.5 py-0.5 rounded font-bold">Onayla</button>
                            )}
                            {isAdmin && ch.status === "paid" && (
                              <button onClick={() => revertExtraChargePaid(ch)} className="text-rose-600 underline font-bold">Geri Al</button>
                            )}
                          </div>
                        </div>
                      ))}

                      {isAdmin && (
                        <div className="pt-1.5 border-t border-slate-100 flex gap-1">
                          <button onClick={() => openEditUserModal(apt)} className="flex-1 text-[10px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 py-1 rounded transition">
                            <i className="fa-solid fa-pen mr-1"></i> Düzenle
                          </button>
                            <button onClick={() => { setAdminMultiApt(apt); setAdminSelectedPeriods([selectedPeriod]); setActiveModal("adminMultiPay"); }} className="flex-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 py-1 rounded transition">
                            Çoklu Ay
                          </button>

                          {apt.id !== currentUser.id && (
                            <>
                              <button onClick={() => toggleAdminRole(apt)} className="flex-1 text-[10px] font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 py-1 rounded transition">
                                {apt.role === "admin" ? "Yetki Al" : "Yönetici Yap"}
                              </button>
                              <button onClick={() => deleteUserCompletely(apt)} title="Üyeyi Sil" className="px-2 text-[10px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 py-1 rounded transition">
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
                {activeTab === "extra" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Ek Masraf ve Demirbaş Ödemeleri</h2>
                <p className="text-xs text-slate-500">Aylık aidattan bağımsız olağan dışı masraf, tamirat ve demirbaş payları.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select value={extraFilter} onChange={(e) => setExtraFilter(e.target.value)} className="bg-slate-50 border border-slate-200 text-xs rounded-xl px-3 py-2 font-medium text-slate-700 outline-none">
                  <option value="all">Tüm Durumlar</option>
                  <option value="paid">🟢 Ödendi</option>
                  <option value="review">🟡 Dekont İnceleniyor</option>
                  <option value="pending">🔴 Borçlu</option>
                </select>
                {isAdmin && (
                  <button onClick={() => { setSelectedChargeUserIds(approvedProfiles.map((p) => p.id)); setActiveModal("extraCharge"); }} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm">
                    + Yeni Ek Masraf Tanımla
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {extraCharges
                .filter((ch) => (isAdmin || ch.user_id === currentUser.id) && (extraFilter === "all" || ch.status === extraFilter))
                .map((ch) => {
                  const owner = profiles.find((p) => p.id === ch.user_id);
                  const isPaid = ch.status === "paid";
                  const isReview = ch.status === "review";

                  return (
                    <div key={ch.id} className={`bg-white rounded-2xl border p-5 shadow-sm flex flex-col justify-between space-y-4 ${isPaid ? "border-emerald-200 bg-emerald-50/20" : isReview ? "border-amber-300 bg-amber-50/20" : "border-indigo-200"}`}>
                      <div>
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-indigo-100 text-indigo-800">Daire {ch.apartment_no}</span>
                          <span className="text-[11px] text-slate-400">{ch.created_date}</span>
                        </div>
                        <h4 className="font-bold text-slate-900 text-sm mt-3">{ch.title}</h4>
                        <p className="text-xs text-slate-500 mt-0.5">{owner?.full_name || "Daire Sakini"}</p>
                        <div className="mt-3 pt-2 border-t border-dashed border-slate-200 flex items-center justify-between">
                          <span className="text-xs text-slate-500">Pay Tutarı:</span>
                          <span className="text-base font-black text-indigo-700">₺{Number(ch.amount).toLocaleString("tr-TR")}</span>
                        </div>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        {isPaid ? (
                          <div className="space-y-1.5">
                            <div className="text-xs font-bold text-emerald-700 bg-emerald-100 py-1.5 px-3 rounded-lg text-center">
                              ✓ Ödendi ({ch.payment_date})
                            </div>
                            {isAdmin && (
                              <button onClick={() => revertExtraChargePaid(ch)} className="w-full text-[11px] font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 py-1 rounded-lg">
                                ↺ Ödemeyi Geri Al
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-[11px] font-bold px-2.5 py-1 rounded-lg ${isReview ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-700"}`}>
                              {isReview ? "🟡 Dekont Var" : "🔴 Borçlu"}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <label className="bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer shadow-sm">
                                {uploadingExtraId === ch.id ? "Yükleniyor..." : "Dekont Yükle"}
                                <input type="file" accept="image/*,.pdf" disabled={uploadingExtraId === ch.id} onChange={(e) => handleExtraReceiptUpload(e, ch.id)} className="hidden" />
                              </label>
                              {isAdmin && (
                                <button onClick={() => markExtraChargePaid(ch.id)} className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-2.5 py-1.5 rounded-lg shadow-sm">
                                  Ödendi Yap
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {ch.receipt_url && (
                          <div className="flex items-center gap-1.5">
                            <a href={ch.receipt_url} target="_blank" rel="noreferrer" className="flex-1 text-center text-xs font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 py-1.5 rounded-lg border border-brand-200">
                              📄 Dekontu Görüntüle
                            </a>
                            {!isPaid && (
                              <button
                                onClick={() => deleteExtraReceipt(ch)}
                                title="Yanlış yüklenen dekontu sil"
                                className="px-2.5 py-1.5 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg"
                              >
                                Sil
                              </button>
                            )}
                          </div>
                        )}

                        {isAdmin && (
                          <button onClick={() => deleteExtraCharge(ch.id)} className="w-full text-[11px] font-bold text-slate-500 hover:text-rose-600 py-1">
                            Kaydı Sil
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              {extraCharges.filter((ch) => (isAdmin || ch.user_id === currentUser.id) && (extraFilter === "all" || ch.status === extraFilter)).length === 0 && (
                <div className="col-span-full bg-white p-8 rounded-2xl border border-slate-200 text-center text-xs text-slate-400">
                  Bu filtreye uygun ek masraf veya demirbaş kaydı bulunmuyor.
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "finance" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Kasa Defteri ve Apartman Giderleri</h2>
                <p className="text-xs text-slate-500">Tüm harcamalar belge ve faturalarıyla kayıt altındadır.</p>
              </div>
              {isAdmin && (
                <button onClick={() => { setEditingExpense(null); setExpTitle(""); setExpAmount(""); setExpFile(null); setActiveModal("expense"); }}
                     className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm">
                  <i className="fa-solid fa-plus"></i> Yeni Gider / Fatura Ekle
                </button>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-bold text-slate-800 text-sm">Harcama Kalemleri</h3>
                <span className="text-xs font-semibold text-slate-500">Toplam Harcama: ₺{totalExpense.toLocaleString("tr-TR")}</span>
              </div>
              <div className="divide-y divide-slate-100">
                {expenses.map((exp) => (
                  <div key={exp.id} className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50 transition">
                    <div className="flex items-start space-x-3">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 shrink-0">
                        <i className="fa-solid fa-receipt text-base"></i>
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-800 text-sm">{exp.title}</h4>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="bg-slate-100 text-slate-600 text-[10px] font-semibold px-2 py-0.5 rounded">{exp.category}</span>
                          <span className="text-[11px] text-slate-400"><i className="fa-regular fa-calendar mr-1"></i>{exp.expense_date}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                      {exp.receipt_url && (
                        <a
                          href={exp.receipt_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-bold text-brand-700 bg-brand-50 border border-brand-200 px-2.5 py-1.5 rounded-lg hover:bg-brand-100 transition"
                        >
                          📄 Fatura / Fiş
                        </a>
                      )}
                      <span className="text-sm font-black text-rose-600">-₺{Number(exp.amount).toLocaleString("tr-TR")}</span>
                      {isAdmin && (
                        <div className="flex items-center gap-1 ml-1">
                          <button
                            onClick={() => openEditExpenseModal(exp)}
                            className="text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded-lg transition"
                          >
                            Düzenle
                          </button>
                          <button
                            onClick={() => deleteExpense(exp)}
                            className="text-[11px] font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2 py-1 rounded-lg transition"
                          >
                            Sil
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {expenses.length === 0 && <p className="p-6 text-xs text-slate-400 text-center">Henüz gider kaydı eklenmemiş.</p>}
              </div>
            </div>
          </div>
        )}

        {activeTab === "issues" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Arıza, Şikayet ve Talepler</h2>
                <p className="text-xs text-slate-500">Sakinler tarafından bildirilen teknik işler ve çözümleri.</p>
              </div>
              <button onClick={() => setActiveModal("issue")} className="bg-amber-500 hover:bg-amber-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm">
                <i className="fa-solid fa-plus"></i> Arıza Bildir
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {issues.map((iss) => (
                <div key={iss.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                      <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">Daire {iss.apartment_no} ({iss.user_name})</span>
                      <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${iss.status === "resolved" ? "bg-emerald-100 text-emerald-800" : iss.status === "in_progress" ? "bg-sky-100 text-sky-800" : "bg-amber-100 text-amber-800"}`}>
                        {iss.status === "resolved" ? "🟢 Çözüldü" : iss.status === "in_progress" ? "🔵 Yapılıyor" : "🟡 İnceleniyor"}
                      </span>
                    </div>
                    <h4 className="font-bold text-slate-800 text-sm mt-3">{iss.subject}</h4>
                    <p className="text-xs text-slate-600 mt-1">{iss.description}</p>
                            {iss.attachment_url && (
                   <a href={iss.attachment_url} target="_blank" rel="noreferrer" className="inline-block mt-2 text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                     📷 Arıza Görselini / Belgesini Gör
                   </a>
                 )}

                  </div>
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-400 text-[11px]">{iss.issue_date}</span>
                    {(isAdmin || iss.user_id === currentUser.id) && (
                      <select value={iss.status} onChange={(e) => updateIssueStatus(iss.id, e.target.value)} className="text-xs border border-slate-200 rounded-lg px-2 py-1 bg-slate-50 font-bold outline-none">
                        <option value="open">🟡 İnceleniyor</option>
                        <option value="in_progress">🔵 Yapılıyor</option>
                        <option value="resolved">🟢 Çözüldü</option>
                      </select>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        {activeTab === "announcements" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Apartman Duyuruları</h2>
                <p className="text-xs text-slate-500">Yönetim tarafından yayınlanan resmi duyuru ve kararlar.</p>
              </div>
              {isAdmin && (
                <button onClick={() => setActiveModal("announcement")} className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm">
                  <i className="fa-solid fa-plus"></i> Yeni Duyuru Yayınla
                </button>
              )}
            </div>

            <div className="space-y-4">
              {announcements.map((anc) => (
                <div key={anc.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="bg-purple-100 text-purple-800 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full">{anc.category}</span>
                    <span className="text-xs text-slate-400 font-medium">{anc.announcement_date}</span>
                  </div>
                  <h3 className="font-bold text-slate-900 text-base">{anc.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{anc.content}</p>
                                 {anc.attachment_url && (
                 <a href={anc.attachment_url} target="_blank" rel="noreferrer" className="inline-block mt-2 text-xs font-bold text-purple-700 bg-purple-50 border border-purple-200 px-3 py-1 rounded-lg">
                   📎 Ekli Duyuru Belgesini / Tutanak PDF'ini Aç
                 </a>
               )}

                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "profile" && (
          <div className="max-w-xl mx-auto space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                <div className="w-12 h-12 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-lg font-bold">
                  {currentUser.full_name.charAt(0)}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{currentUser.full_name}</h2>
                  <p className="text-xs text-slate-500">{currentUser.email} • Daire {currentUser.apartment_no} (Kat {currentUser.floor})</p>
                </div>
              </div>
              <form onSubmit={handleUpdateOwnPhone} className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">Telefon Numaranız (Anında Güncellenir)</label>
                <div className="flex gap-2">
                  <input type="tel" required value={profPhone} onChange={(e) => setProfPhone(e.target.value)} className="flex-1 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-brand-500 outline-none" />
                  <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-sm">Güncelle</button>
                </div>
              </form>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">İsim / Daire No Değişikliği (Yönetici Onayına Gider)</h3>
              {currentUser.has_profile_request && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                  <i className="fa-solid fa-clock mr-1"></i> Bekleyen Talep: <strong>{currentUser.pending_full_name}</strong> • <strong>Daire {currentUser.pending_apartment_no}</strong>
                </div>
              )}
              <form onSubmit={handleRequestProfileChange} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" required value={profReqName} onChange={(e) => setProfReqName(e.target.value)} placeholder="Ad Soyad" className="border border-slate-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-brand-500 outline-none" />
                  <input type="number" min={1} max={28} required value={profReqApt} onChange={(e) => setProfReqApt(e.target.value)} placeholder="Daire No" className="border border-slate-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-brand-500 outline-none" />
                </div>
                <button type="submit" className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-sm">Değişiklik Talebini Onaya Gönder</button>
              </form>
            </div>
                        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                <i className="fa-solid fa-key text-brand-600"></i>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Parola Değiştir</h3>
              </div>
              <form onSubmit={handleChangePasswordInProfile} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Mevcut (Eski) Parolanız</label>
                  <input
                    type="password"
                    required
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    placeholder="Şu anki parolanızı girin"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Yeni Parola (En az 6 karakter)</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={changeNewPass}
                      onChange={(e) => setChangeNewPass(e.target.value)}
                      placeholder="Yeni parolanız"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-brand-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Yeni Parola (Tekrar Onay)</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={changeConfirmPass}
                      onChange={(e) => setChangeConfirmPass(e.target.value)}
                      placeholder="Yeni parolanızı tekrar girin"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-brand-500 outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={passChanging}
                  className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition"
                >
                  {passChanging ? "Parola Doğrulanıyor..." : "Parolayı Güncelle"}
                </button>
              </form>
            </div>

          </div>
        )}
      </main>
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-30 shadow-lg">
        <div className="grid grid-cols-7 h-16">
          {[
            { id: "dashboard", icon: "fa-chart-pie", label: "Özet" },
            { id: "apartments", icon: "fa-door-closed", label: "Daireler" },
            { id: "finance", icon: "fa-wallet", label: "Finans" },
            { id: "extra", icon: "fa-hammer", label: "Ek Masraf" },
            { id: "issues", icon: "fa-screwdriver-wrench", label: "Arızalar" },
            { id: "announcements", icon: "fa-bullhorn", label: "Duyuru" },
            { id: "profile", icon: "fa-user-gear", label: "Profil" },
          ].map((tab) => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`flex flex-col items-center justify-center ${activeTab === tab.id ? "text-brand-600" : "text-slate-500 hover:text-brand-600"}`}>
              <i className={`fa-solid ${tab.icon} text-base`}></i>
              <span className="text-[10px] font-medium mt-1">{tab.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {activeModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40 flex items-center justify-center p-4">
                    {activeModal === "bankInfo" && (
            <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-lg border border-slate-200 space-y-4">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <i className="fa-solid fa-building-columns text-sky-600"></i> IBAN ve Banka Bilgileri
                </h3>
                <button type="button" onClick={() => setActiveModal(null)} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-600 font-bold">
                  ✕
                </button>
              </div>

              {!isEditingBank ? (
                <div className="space-y-3">
                  {[
                    { label: "IBAN", value: bankInfo.iban },
                    { label: "Alıcı Adı", value: bankInfo.account_holder },
                    { label: "Şube Kodu", value: bankInfo.branch_code },
                    { label: "Hesap No", value: bankInfo.account_number },
                    { label: "Güncel Aylık Aidat Tutarı", value: `₺${currentAidatAmount.toLocaleString("tr-TR")}` },

                  ].map((item) => (
                    <div key={item.label} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-slate-500">{item.label}</div>
                        <div className="text-xs sm:text-sm font-bold text-slate-900 break-all mt-0.5">{item.value}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(item.label, item.value)}
                        className="px-3 py-1.5 rounded-lg bg-white hover:bg-sky-50 text-sky-700 border border-slate-200 text-xs font-bold shrink-0 shadow-sm transition"
                      >
                        Kopyala
                      </button>
                    </div>
                  ))}

                  <div className="flex flex-col sm:flex-row gap-2 pt-2">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setIsEditingBank(true)}
                        className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition shadow-sm"
                      >
                        Bilgileri Düzenle (Yönetici)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
                    >
                      Kapat / Çıkış
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSaveBankInfo} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">IBAN</label>
                    <input required value={bankInfo.iban} onChange={(e) => setBankInfo({ ...bankInfo, iban: e.target.value })} placeholder="TR00 0000..." className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Alıcı Adı</label>
                    <input required value={bankInfo.account_holder} onChange={(e) => setBankInfo({ ...bankInfo, account_holder: e.target.value })} placeholder="Çınar Apartmanı Yönetimi" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs" />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Banka</label>
                      <input required value={bankInfo.bank_name} onChange={(e) => setBankInfo({ ...bankInfo, bank_name: e.target.value })} placeholder="Banka Adı" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Şube Kodu</label>
                      <input required value={bankInfo.branch_code} onChange={(e) => setBankInfo({ ...bankInfo, branch_code: e.target.value })} placeholder="Şube Kodu" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Hesap No</label>
                      <input required value={bankInfo.account_number} onChange={(e) => setBankInfo({ ...bankInfo, account_number: e.target.value })} placeholder="Hesap No" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs" />
                    </div>
                  </div>
                      <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Güncel Aylık Aidat Tutarı (TL)</label>
                    <input
                      required
                      type="number"
                      value={bankInfo.monthly_aidat_amount}
                      onChange={(e) => setBankInfo({ ...bankInfo, monthly_aidat_amount: Number(e.target.value) })}
                      placeholder="1500"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-emerald-700"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button type="button" onClick={() => setIsEditingBank(false)} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100">Vazgeç</button>
                    <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-xl text-xs font-bold shadow-md">Bilgileri Kaydet</button>
                  </div>
                </form>
              )}
            </div>
          )}
                      {activeModal === "receipt" && (
            <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md border border-slate-200 space-y-4">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-base">
                  Dekont Yükle — Daire {receiptTargetApt ? `${receiptTargetApt.apartment_no} (${receiptTargetApt.full_name})` : `${currentUser.apartment_no} (${currentUser.full_name})`}
                </h3>
                <button type="button" onClick={() => { setActiveModal(null); setReceiptTargetApt(null); }} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-600 font-bold flex items-center justify-center transition">
                  ✕
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Ödeme Yapılacak Ayları Seçin:</label>
                  <div className="grid grid-cols-3 gap-1.5 max-h-36 overflow-y-auto p-1">
                    {PERIODS.map((p) => {
                      const checked = selectedPeriodsForReceipt.includes(p.value);
                      return (
                        <button type="button" key={p.value} onClick={() => togglePeriodSelection(p.value, selectedPeriodsForReceipt, setSelectedPeriodsForReceipt)} className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border text-left transition ${checked ? "bg-brand-600 text-white border-brand-600" : "bg-slate-50 text-slate-700 border-slate-200"}`}>
                          {checked ? "☑ " : "☐ "}{p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex justify-between items-center text-xs">
                  <span className="font-semibold text-emerald-900">Seçilen {selectedPeriodsForReceipt.length} Ay Toplamı:</span>
                  <span className="text-base font-black text-emerald-700">₺{(selectedPeriodsForReceipt.length * 1500).toLocaleString("tr-TR")}</span>
                </div>
                <div>
                  <label className="block border-2 border-dashed border-slate-200 hover:border-brand-500 rounded-xl p-4 text-center cursor-pointer bg-slate-50 transition">
                    <p className="text-xs text-slate-600 font-bold">{uploading ? "Dekont Yükleniyor..." : "📄 Dekont Görseli veya PDF Seçin"}</p>
                    <input type="file" accept="image/*,.pdf" disabled={uploading} onChange={handleMultiPeriodReceiptUpload} className="hidden" />
                  </label>
                </div>
                <div className="flex justify-end pt-1">
                <button type="button" onClick={() => { setActiveModal(null); setReceiptTargetApt(null); }} className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition">
                    İptal / Pencereyi Kapat
                  </button>
                </div>
              </div>
            </div>
          )}
                    {activeModal === "extraCharge" && (
            <form onSubmit={handleCreateExtraCharge} className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-lg border border-slate-200 space-y-3">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-base">Ek Masraf / Demirbaş Borçlandır</h3>
                <button type="button" onClick={() => setActiveModal(null)} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-600 font-bold">✕</button>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Masraf / Demirbaş Açıklaması</label>
                <input required value={chargeTitle} onChange={(e) => setChargeTitle(e.target.value)} placeholder="Örn: Giriş Kapısı Tamiri" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Dağıtım Şekli</label>
                  <select value={chargeMode} onChange={(e) => setChargeMode(e.target.value as "split" | "fixed")} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs">
                    <option value="split">Toplam Tutarı Seçili Dairelere Böl</option>
                    <option value="fixed">Daire Başı Sabit Tutar Gir</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{chargeMode === "split" ? "Toplam Masraf (TL)" : "Daire Başı Tutar (TL)"}</label>
                  <input required type="number" value={chargeTotalAmount} onChange={(e) => setChargeTotalAmount(e.target.value)} placeholder="Örn: 12000" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs" />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">Borçlandırılacak Daireler ({selectedChargeUserIds.length} Seçili):</label>
                  <div className="flex gap-2 text-[11px] font-bold">
                    <button type="button" onClick={() => setSelectedChargeUserIds(approvedProfiles.map((p) => p.id))} className="text-indigo-600 hover:underline">Tümünü Seç</button>
                    <span className="text-slate-300">|</span>
                    <button type="button" onClick={() => setSelectedChargeUserIds([])} className="text-slate-500 hover:underline">Temizle</button>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1.5 max-h-36 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-xl">
                  {approvedProfiles.map((apt) => {
                    const isChecked = selectedChargeUserIds.includes(apt.id);
                    return (
                      <button
                        type="button"
                        key={apt.id}
                        onClick={() =>
                          setSelectedChargeUserIds((prev) =>
                            prev.includes(apt.id) ? prev.filter((id) => id !== apt.id) : [...prev, apt.id]
                          )
                        }
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border text-left truncate transition ${isChecked ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-700 border-slate-200"}`}
                      >
                        {isChecked ? "☑ " : "☐ "}D.{apt.apartment_no}
                      </button>
                    );
                  })}
                </div>
              </div>

              {chargeTotalAmount && Number(chargeTotalAmount) > 0 && selectedChargeUserIds.length > 0 && (
                <div className="p-2.5 bg-indigo-50 border border-indigo-100 rounded-xl text-xs text-indigo-900 font-semibold">
                  Seçili {selectedChargeUserIds.length} Daire İçin Kişi Başı Tutar:{" "}
                  <strong>
                    ₺{(chargeMode === "split" ? Math.ceil(Number(chargeTotalAmount) / selectedChargeUserIds.length) : Number(chargeTotalAmount)).toLocaleString("tr-TR")}
                  </strong>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100">İptal</button>
                <button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded-xl text-xs font-bold shadow-md">
                  Seçili Dairelere Borç Yansıt
                </button>
              </div>
            </form>
          )}

          {activeModal === "adminMultiPay" && adminMultiApt && (
            <form onSubmit={handleAdminMultiPay} className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md border border-slate-200 space-y-3">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-base">Peşin Çoklu Ay Ödeme İşle (Daire {adminMultiApt.apartment_no})</h3>
                <button type="button" onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-600"><i className="fa-solid fa-xmark text-lg"></i></button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {PERIODS.map((p) => {
                  const checked = adminSelectedPeriods.includes(p.value);
                  return (
                    <button type="button" key={p.value} onClick={() => togglePeriodSelection(p.value, adminSelectedPeriods, setAdminSelectedPeriods)} className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border text-left ${checked ? "bg-emerald-600 text-white border-emerald-600" : "bg-slate-50 text-slate-700 border-slate-200"}`}>
                      {checked ? "☑ " : "☐ "}{p.label}
                    </button>
                  );
                })}
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex justify-between items-center text-xs">
                <span className="font-semibold text-emerald-900">Toplam Tahsilat ({adminSelectedPeriods.length} Ay):</span>
                <span className="text-base font-black text-emerald-700">₺{(adminSelectedPeriods.length * 1500).toLocaleString("tr-TR")}</span>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100">İptal</button>
                <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-xl text-xs font-bold shadow-md">Seçili Ayları Ödendi Yap</button>
              </div>
            </form>
          )}

          {activeModal === "editUser" && editingUser && (
            <form onSubmit={handleAdminSaveUser} className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md border border-slate-200 space-y-3">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-base">Üye Bilgilerini Düzenle</h3>
                <button type="button" onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-600"><i className="fa-solid fa-xmark text-lg"></i></button>
              </div>
              <input required value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Ad Soyad" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs" />
              <input required value={editPhone} onChange={(e) => setEditPhone(e.target.value)} placeholder="Telefon" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs" />
              <input required type="number" min={1} max={28} value={editApt} onChange={(e) => setEditApt(e.target.value)} placeholder="Daire No" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100">İptal</button>
                <button type="submit" className="bg-brand-600 hover:bg-brand-700 text-white px-5 py-2 rounded-xl text-xs font-bold shadow-md">Kaydet</button>
              </div>
            </form>
          )}
          {activeModal === "expense" && (
            <form onSubmit={handleSaveExpense} className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md border border-slate-200 space-y-3">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-base">
                  {editingExpense ? "Gider Kaydını Düzenle" : "Yeni Gider / Fatura Ekle"}
                </h3>
                <button type="button" onClick={() => { setActiveModal(null); setEditingExpense(null); }} className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-600 font-bold">
                  ✕
                </button>
              </div>
              <input required value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="Örn: Asansör Periyodik Bakım" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs" />
              <div className="grid grid-cols-2 gap-2">
                <select value={expCategory} onChange={(e) => setExpCategory(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs">
                  <option value="Tamirat & Bakım">🛠️ Tamirat & Bakım</option>
                  <option value="Elektrik & Su">⚡ Elektrik & Su</option>
                  <option value="Temizlik">🧹 Temizlik</option>
                  <option value="Bahçe & Peyzaj">🌳 Bahçe</option>
                  <option value="Diğer">📦 Diğer</option>
                </select>
                <input required type="number" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder="Tutar (TL)" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Fatura / Fiş Fotoğrafı veya PDF (İsteğe Bağlı)</label>
                <input type="file" accept="image/*,.pdf" onChange={(e) => setExpFile(e.target.files?.[0] || null)} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-600" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => { setActiveModal(null); setEditingExpense(null); }} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100">İptal</button>
                <button disabled={uploading} type="submit" className="bg-slate-900 hover:bg-slate-800 text-white px-5 py-2 rounded-xl text-xs font-bold shadow-md">
                  {uploading ? "Kaydediliyor..." : editingExpense ? "Değişiklikleri Kaydet" : "Kasaya İşle"}
                </button>
              </div>
            </form>
          )}

          {activeModal === "issue" && (
            <form onSubmit={handleAddIssue} className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md border border-slate-200 space-y-3">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-base">Arıza & Talep Bildir</h3>
                <button type="button" onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-600"><i className="fa-solid fa-xmark text-lg"></i></button>
              </div>
              <input required value={issueSubject} onChange={(e) => setIssueSubject(e.target.value)} placeholder="Konu" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs" />
              <textarea required rows={3} value={issueDesc} onChange={(e) => setIssueDesc(e.target.value)} placeholder="Sorunu kısaca detaylandırın..." className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs" />
                            <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Arıza Fotoğrafı veya PDF (İsteğe Bağlı)</label>
                <input type="file" accept="image/*,.pdf" onChange={(e) => setIssueFile(e.target.files?.[0] || null)} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-600" />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100">İptal</button>
                <button type="submit" className="bg-amber-500 hover:bg-amber-600 text-white px-5 py-2 rounded-xl text-xs font-bold shadow-md">Yönetime Gönder</button>
              </div>
            </form>
          )}

          {activeModal === "announcement" && (
            <form onSubmit={handleAddAnnouncement} className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md border border-slate-200 space-y-3">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-base">Yeni Duyuru Yayınla</h3>
                <button type="button" onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-600"><i className="fa-solid fa-xmark text-lg"></i></button>
              </div>
              <input required value={ancTitle} onChange={(e) => setAncTitle(e.target.value)} placeholder="Duyuru Başlığı" className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs" />
              <select value={ancCategory} onChange={(e) => setAncCategory(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs">
                <option value="Önemli Duyuru">⚠️ Önemli Duyuru</option>
                <option value="Toplantı Kararı">🗳️ Toplantı Kararı</option>
                <option value="Genel">📢 Genel Bilgilendirme</option>
              </select>
              <textarea required rows={4} value={ancContent} onChange={(e) => setAncContent(e.target.value)} placeholder="Duyuru detaylarını yazın..." className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs" />
                            <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Toplantı Tutanağı / Görsel Eki (İsteğe Bağlı)</label>
                <input type="file" accept="image/*,.pdf" onChange={(e) => setAncFile(e.target.files?.[0] || null)} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-600" />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100">İptal</button>
                <button type="submit" className="bg-purple-600 hover:bg-purple-700 text-white px-5 py-2 rounded-xl text-xs font-bold shadow-md">Yayınla</button>
              </div>
            </form>
          )}
        </div>
      )}
            {/* Ücretsiz Site İçi AI Asistan Baloncuğu */}
      <div className="fixed bottom-20 md:bottom-6 right-4 z-40">
        {chatOpen ? (
          <div className="bg-white w-80 sm:w-96 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
            <div className="bg-gradient-to-r from-brand-700 to-sky-600 p-3.5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-xs font-bold">🤖</span>
                <div>
                  <div className="text-xs font-bold">Çınar Asistan</div>
                  <div className="text-[10px] text-sky-100">Site İçi Akıllı Yardımcı</div>
                </div>
              </div>
              <button onClick={() => setChatOpen(false)} className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold">
                ✕
              </button>
            </div>

            <div className="p-3 h-64 overflow-y-auto space-y-2.5 bg-slate-50 text-xs">
              {chatMessages.map((m, idx) => (
                <div key={idx} className={`flex flex-col ${m.sender === "user" ? "items-end" : "items-start"}`}>
                  <div className={`px-3 py-2 rounded-2xl max-w-[85%] leading-relaxed ${m.sender === "user" ? "bg-brand-600 text-white rounded-br-none" : "bg-white border border-slate-200 text-slate-800 rounded-bl-none shadow-sm"}`}>
                    {m.text}
                  </div>
                  {m.actionLabel && m.actionFn && (
                    <button onClick={m.actionFn} className="mt-1.5 bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-xl shadow-sm transition">
                      {m.actionLabel} →
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="px-2.5 py-1.5 bg-white border-t border-slate-100 flex gap-1 overflow-x-auto">
              {["Aidat borcum", "IBAN nedir", "Kasa durumu", "Arıza bildir"].map((chip) => (
                <button key={chip} onClick={() => handleAskAssistant(chip)} className="text-[10px] font-bold bg-slate-100 hover:bg-sky-50 text-slate-700 hover:text-sky-700 px-2 py-1 rounded-lg shrink-0 transition">
                  {chip}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskAssistant();
              }}
              className="p-2 bg-white border-t border-slate-200 flex gap-1.5"
            >
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Sorunuzu yazın..."
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-brand-500"
              />
              <button type="submit" className="bg-brand-600 hover:bg-brand-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold">
                Gönder
              </button>
            </form>
          </div>
        ) : (
          <button
            onClick={() => setChatOpen(true)}
            className="bg-gradient-to-r from-brand-700 to-sky-600 hover:from-brand-800 hover:to-sky-700 text-white px-4 py-3 rounded-full shadow-xl flex items-center gap-2 text-xs font-bold transition"
          >
            <span className="text-base">🤖</span>
            <span>Çınar Asistan</span>
          </button>
        )}
      </div>

    </div>
  );
}
