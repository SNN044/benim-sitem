import { NextResponse } from 'next/server';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { type, user } = body;

    if (type === 'NEW_REGISTRATION') {
      await resend.emails.send({
        from: 'Apartman Yonetimi <onboarding@resend.dev>',
        to: process.env.ADMIN_EMAIL!,
        subject: `Yeni Üyelik Onayı Bekleniyor: Daire ${user.apartment_no}`,
        html: `
          <h3>Yeni Daire Sakini Kaydı</h3>
          <p>Apartman portalına yeni bir kayıt başvurusu yapıldı:</p>
          <ul>
            <li><strong>Ad Soyad:</strong> ${user.full_name}</li>
            <li><strong>Daire No:</strong> ${user.apartment_no}</li>
            <li><strong>Telefon:</strong> ${user.phone}</li>
            <li><strong>E-posta:</strong> ${user.email}</li>
          </ul>
          <p>Siteye giriş yaparak <strong>Daireler & Aidat</strong> sekmesinden kaydı onaylayabilirsiniz.</p>
        `,
      });
    } else if (type === 'USER_APPROVED') {
      await resend.emails.send({
        from: 'Apartman Yonetimi <onboarding@resend.dev>',
        to: user.email,
        subject: 'Apartman Yönetim Portalı Üyeliğiniz Onaylandı',
        html: `
          <h3>Merhaba ${user.full_name},</h3>
          <p><strong>Daire ${user.apartment_no}</strong> için oluşturduğunuz üyelik kaydı yönetici tarafından onaylanmıştır.</p>
          <p>Artık kayıt olduğunuz e-posta adresi ve şifrenizle portala giriş yaparak daire bilgilerinizi, aidat durumunuzu ve duyuruları görüntüleyebilirsiniz.</p>
        `,
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'E-posta gönderilemedi' }, { status: 500 });
  }
}
