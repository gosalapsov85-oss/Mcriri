import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { setVapidDetails, sendNotification, type PushSubscription } from "web-push";
import { SUPABASE_URL } from "@/config/site-config";

export const runtime = "nodejs";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function POST(request: Request) {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL || SUPABASE_URL;
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const publicKey=process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey=process.env.VAPID_PRIVATE_KEY;
  if(!url || url.includes('PASTE_YOUR') || !key || !publicKey || !privateKey) return NextResponse.json({error:'Уведомления не настроены'}, {status:503});
  try {
    if(Number(request.headers.get('content-length') || 0)>2048) return NextResponse.json({error:'Некорректный запрос'},{status:400});
    const input=await request.json();
    if(typeof input.chat!=='string'||!uuid.test(input.chat)||typeof input.message!=='string'||!uuid.test(input.message)||typeof input.secret!=='string'||!/^[0-9a-f]{64}$/.test(input.secret)) return NextResponse.json({error:'Некорректный запрос'},{status:400});
    setVapidDetails(process.env.VAPID_SUBJECT || 'https://mcriri.ru',publicKey,privateKey);
    const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data,error}=await client.rpc('push_claim',{p_chat:input.chat,p_message:input.message,p_secret:input.secret});
    if(error) return NextResponse.json({error:'Не удалось подготовить уведомление'},{status:502});
    const subscriptions=Array.isArray(data)?data as PushSubscription[]:[];
    await Promise.all(subscriptions.map(async sub=>{
      try {
        const target=new URL(sub.endpoint);
        if(target.protocol!=='https:'||target.hostname!=='fcm.googleapis.com'||target.port||!target.pathname.startsWith('/fcm/send/')) return;
        await sendNotification(sub,JSON.stringify({title:'МС Рири 💿',body:'Новое сообщение от клиента',url:'/admin'}),{TTL:3600});
      } catch(e) {
        const status=(e as {statusCode?:number}).statusCode;
        if(status===404||status===410) await client.rpc('push_remove_expired',{p_endpoint:sub.endpoint});
      }
    }));
    return NextResponse.json({ok:true});
  } catch { return NextResponse.json({error:'Не удалось отправить уведомление'},{status:500}); }
}
