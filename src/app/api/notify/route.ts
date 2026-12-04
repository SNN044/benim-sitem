import { NextResponse } from 'next/server';

async function sendEmailJS(templateId: string, params: Record<string, any>) {
  const res = await fetch('https://emailjs.com', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: process.env.EMAILJS_SERVICE_ID,
      template_id: templateId,
      user_id: process.env.EMAILJS_PUBLIC_KEY,
      accessToken: process.env.EMAILJS_PRIVATE_KEY,
      template_params: params,
    }),
  });
  if (!res.ok) throw new Error(await res.text());
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { type, user } = body;

    if (type === 'USER_APPROVED') {
      await sendEmailJS(process.env.EMAILJS_APPROVED_TEMPLATE_ID!, {
        to_email: user.email,
        to_name: user.full_name,
        apartment_no: user.apartment_no,
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('EmailJS hatasi:', error);
    return NextResponse.json({ error: 'E-posta gönderilemedi' }, { status: 500 });
  }
}
