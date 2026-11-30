// Mở đúng trang biểu đồ V3.17 bằng trình duyệt ẩn, đọc các ngôi sao hồng ★ M1 mới nhất, gửi thông báo ntfy.
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const TOPIC=process.env.NTFY_TOPIC||"",WINDOW_MIN=+(process.env.WINDOW_MIN||30),DRY=!!process.env.DRY_RUN,MOCK=process.env.MOCK_JSON;
(async()=>{
  const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  if(MOCK){const T=JSON.parse(fs.readFileSync(MOCK));await p.route(/okx\.com\/api\/v5\/market\//,r=>{const u=new URL(r.request().url());const B=T[u.searchParams.get('bar')];const lim=+u.searchParams.get('limit');let hi=B.length;if(u.pathname.endsWith('/history-candles')){const a=+u.searchParams.get('after');let lo=0,h=B.length;while(lo<h){const m=(lo+h)>>1;if(B[m][0]<a)lo=m+1;else h=m;}hi=lo;}
    r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify({code:'0',msg:'',data:B.slice(Math.max(0,hi-lim),hi).reverse().map(x=>[String(x[0]),String(x[1]),String(x[2]),String(x[3]),String(x[4]),'0','0','0','1'])})});});}
  await p.goto('file://'+path.resolve('index.html'));
  try{await p.waitForFunction(()=>typeof AN!=='undefined'&&AN.M3&&AN.M3.m1,null,{timeout:240000});}
  catch(e){const msg=await p.evaluate(()=>document.getElementById('msg').textContent).catch(()=>"?");console.error("Không tải được dữ liệu:",msg,errs);await b.close();process.exit(2);}
  const res=await p.evaluate(()=>{const a=AN.M3,B=a.B,r=a.r,out=[];for(const q of a.m1){const h=r.al.H1[q.ie],m=r.al.M30[q.ie],f=r.al.M15[q.ie],t3=r.al.M3[q.ie];if(!(h<S.mkth&&m<S.mkth&&f<S.mkth&&t3<S.mkth))continue;out.push({t:B[q.e].t+18e4,price:B[q.e].c,v:q.v,pv:q.pv,h,m,f,t3});}
    return{stars:out,last:B[B.length-1].t+18e4,lastPrice:B[B.length-1].c};});
  await b.close();
  const last=+fs.readFileSync('last.txt','utf8').trim()||0,now=Date.now();
  const fresh=res.stars.filter(s=>s.t>last&&s.t>now-WINDOW_MIN*6e4&&s.t<=now+6e4).sort((x,y)=>x.t-y.t);
  console.log(`Tổng ${res.stars.length} sao trong dữ liệu; nến M3 mới nhất đóng lúc ${new Date(res.last).toISOString()}; sao mới cần báo: ${fresh.length}`);
  for(const s of fresh){
    const hhmm=new Date(s.t+7*36e5).toISOString().slice(11,16);
    const body=`NEAR ${s.price.toFixed(4)} · lúc ${hhmm} (giờ VN)\nCMO M1 ${s.v.toFixed(0)} (đáy trước ${s.pv.toFixed(0)})\nM3 ${s.t3.toFixed(0)} · M15 ${s.f.toFixed(0)} · M30 ${s.m.toFixed(0)} · H1 ${s.h.toFixed(0)}\nChỉ là nhắc nhở, chưa có bằng chứng thắng được thị trường.`;
    if(DRY||!TOPIC){console.log("[DRY] ★ M1\n"+body);}
    else{const r=await fetch('https://ntfy.sh/'+encodeURIComponent(TOPIC),{method:'POST',body,headers:{Title:'Sao hong M1 - NEAR',Priority:'4',Tags:'star'}});console.log('ntfy',r.status);if(!r.ok)process.exit(3);}
    fs.writeFileSync('last.txt',String(s.t));
  }
})();
