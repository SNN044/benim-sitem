import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.ADMIN_EMAIL,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { type, user, period } = body;

    if (type === 'NEW_REGISTRATION') {
      await transporter.sendMail({
        from: `"Çınar Apartmanı Yönetimi" <${process.env.ADMIN_EMAIL}>`,
        to: process.env.ADMIN_EMAIL,
        subject: `Yeni Üyelik Onayı Bekleniyor: Daire ${user.apartment_no}`,
        html: `
          <h3>Yeni Daire Sakini Kaydı</h3>
          <p>Çınar Apartmanı portalına yeni bir kayıt başvurusu yapıldı:</p>
          <ul>
            <li><strong>Ad Soyad:</strong> ${user.full_name}</li>
            <li><strong>Daire No:</strong> ${user.apartment_no}</li>
            <li><strong>Telefon:</strong> ${user.phone}</li>
            <li><strong>E-posta:</strong> ${user.email}</li>
          </ul>
          <p>Portala giriş yaparak <strong>Daireler & Aidat</strong> sekmesinden kaydı onaylayabilirsiniz.</p>
        `,
      });
    } else if (type === 'USER_APPROVED') {
      await transporter.sendMail({
        from: `"Çınar Apartmanı Yönetimi" <${process.env.ADMIN_EMAIL}>`,
        to: user.email,
        subject: 'Çınar Apartmanı Portalı Üyeliğiniz Onaylandı',
        html: `
          <h3>Merhaba ${user.full_name},</h3>
          <p><strong>Çınar Apartmanı Daire ${user.apartment_no}</strong> için oluşturduğunuz üyelik kaydı yönetici tarafından onaylanmıştır.</p>
          <p>Artık kayıt olduğunuz e-posta adresi ve şifrenizle portala giriş yaparak aidat durumunuzu görüntüleyebilir ve dekont yükleyebilirsiniz.</p>
        `,
      });
    } else if (type === 'DUES_PAID') {
      await transporter.sendMail({
        from: `"Çınar Apartmanı Yönetimi" <${process.env.ADMIN_EMAIL}>`,
        to: user.email,
        subject: `Aidat Ödemeniz Onaylandı (${period})`,
        html: `
          <h3>Merhaba ${user.full_name},</h3>
          <p><strong>Çınar Apartmanı Daire ${user.apartment_no}</strong> için <strong>${period}</strong> dönemine ait <strong>₺1.500,00</strong> tutarındaki aidat ödemeniz yönetici tarafından onaylanmıştır.</p>
          <p>Teşekkür eder, iyi günler dileriz.</p>
        `,
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Mail gonderme hatasi:", error);
    return NextResponse.json({ error: 'E-posta gönderilemedi' }, { status: 500 });
  }
}
