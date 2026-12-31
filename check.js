// V4: bỏ báo "M15 đỏ→tím"; thêm báo khi giá trị khung "Dự báo 30p" đạt từ ngưỡng FC_MIN trở lên (mặc định +0,036%; đổi bằng file fc_min.txt hoặc biến FC_MIN). V3 (cho trang V3.78): ▲ báo cả trong lẫn ngoài chu kỳ H2 (có ghi chú). V2: báo khi có TÍN HIỆU VÀO (mũi tên), ★ hồng (M1), ■ cam (M3), ◆ tím (M15). Kèm ảnh biểu đồ. Mỗi lượt chạy gộp thành 1 thông báo.
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const TOPIC=process.env.NTFY_TOPIC||"",WINDOW_MIN=+(process.env.WINDOW_MIN||180),DRY=!!process.env.DRY_RUN,MOCK=process.env.MOCK_JSON;
let FC_MIN=0.036;try{const t=fs.readFileSync('fc_min.txt','utf8').trim().replace(',','.');if(t!==''&&isFinite(+t))FC_MIN=+t;}catch(e){}if(process.env.FC_MIN&&isFinite(+process.env.FC_MIN))FC_MIN=+process.env.FC_MIN;
const NAME={sig:"Tin hieu vao",m1:"Sao hong M1",m3:"Vuong cam M3",m15:"Thoi tim M15"};
const VN={sig:"▲ Tín hiệu vào",m1:"★ M1",m3:"■ M3",m15:"◆ M15",fc:"📈 Dự báo 30p",sigd:"▼ Tín hiệu ra",m1d:"☆ M1 giảm",m3d:"□ M3 giảm",m15d:"◇ M15 giảm"};
const enc=s=>/^[\x20-\x7e]*$/.test(s)?s:"=?UTF-8?B?"+Buffer.from(s,"utf8").toString("base64")+"?=";
(async()=>{
  const b=await chromium.launch();const p=await b.newPage({viewport:{width:1100,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
  if(MOCK){const T=JSON.parse(fs.readFileSync(MOCK));await p.route(/okx\.com\/api\/v5\/market\//,r=>{const u=new URL(r.request().url());const B=T[u.searchParams.get('bar')];const lim=+u.searchParams.get('limit');let hi=B.length;if(u.pathname.endsWith('/history-candles')){const a=+u.searchParams.get('after');let lo=0,h=B.length;while(lo<h){const m=(lo+h)>>1;if(B[m][0]<a)lo=m+1;else h=m;}hi=lo;}
    r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify({code:'0',msg:'',data:B.slice(Math.max(0,hi-lim),hi).reverse().map(x=>[String(x[0]),String(x[1]),String(x[2]),String(x[3]),String(x[4]),'0','0','0','1'])})});});}
  try{const od=fs.readFileSync('order.txt','utf8').split(/[\s,]+/).filter(Boolean);if(od.length)await p.addInitScript(o=>{try{localStorage.setItem('cmoOrd',JSON.stringify(o));}catch(e){}},od);}catch(e){} // V5.1: thứ tự khung chỉ báo lấy từ order
  await p.goto('file://'+path.resolve('index.html'));
  try{await p.waitForFunction(()=>typeof AN!=='undefined'&&AN.M3&&AN.M3.m1&&AN.M3.r,null,{timeout:240000});}
  catch(e){const msg=await p.evaluate(()=>document.getElementById('msg').textContent).catch(()=>"?");console.error("Không tải được dữ liệu:",msg,errs);await b.close();process.exit(2);}
  const res=await p.evaluate((FCMIN)=>{const a=AN.M3,B=a.B,r=a.r,out=[],T=e=>B[e].t+18e4,al=r.al,th=S.mkth;
    const hasCy=S.hc&&typeof HC!=="undefined"&&HC,inCy=c=>hasCy&&HC.some(q=>q.s<=c&&c<q.end); // V3.78: ▲ báo cả trong lẫn ngoài chu kỳ H2, chỉ ghi chú thêm để phân biệt
    for(const e of r.ev){if((e.L||1)>=S.lvl)out.push({k:"sig",t:T(e.c),price:B[e.c].c,txt:"mức "+(e.L||1)+(hasCy?(inCy(e.c)?", trong chu kỳ H2":", ngoài chu kỳ H2"):"")});}
    for(const q of a.m1){const h=al.H1[q.ie],m=al.M30[q.ie],f=al.M15[q.ie],t3=al.M3[q.ie];if(!(h<th&&m<th&&f<th&&t3<th))continue;out.push({k:"m1",t:T(q.e),price:B[q.e].c,txt:"CMO M1 "+q.v.toFixed(0)+" (trước "+q.pv.toFixed(0)+")"});}
    const P3=r.pv.M3||[];for(let k=1;k<P3.length;k++){const p=P3[k],q=P3[k-1],e=p.i+S.n;if(e>=B.length||!(p.v>=q.v))continue;const h=al.H1[e],m=al.M30[e],f=al.M15[e];if(!(h<th&&m<th&&f<th))continue;out.push({k:"m3",t:T(e),price:B[e].c,txt:"CMO M3 "+p.v.toFixed(0)+" (trước "+q.v.toFixed(0)+")"});}
    const P15=r.pv.M15||[];for(let k=1;k<P15.length;k++){const p=P15[k],q=P15[k-1],e=p.i+5;if(e>=B.length||!(p.v>=q.v))continue;const h=al.H1[e],m=al.M30[e];if(!(h<th&&m<th))continue;out.push({k:"m15",t:T(e),price:B[e].c,txt:"CMO M15 "+p.v.toFixed(0)+" (trước "+q.v.toFixed(0)+")"});}
    if(typeof FC!=="undefined"&&a.fc){const st=a.fc.st,val=i=>{const k=st[i];return k>=0&&FC.tab[k]?FC.tab[k].z10[1]:NaN;};for(let i=Math.max(3,B.length-400);i<B.length;i++){const v=val(i),pv=val(i-1);if(v>=FCMIN&&pv<FCMIN)out.push({k:"fc",t:T(i),price:B[i].c,txt:"Dự báo 30p "+(v>=0?"+":"")+v.toFixed(3)+"% (nhóm "+(st[i]+1)+"/20) ≥ ngưỡng "+(FCMIN>=0?"+":"")+FCMIN+"%"});}}
    if(AN.INV){const a2=AN.INV,r2=a2.r,A=r2.al,mt=th;
      for(const e of r2.ev){if((e.L||1)>=S.lvl)out.push({k:"sigd",t:T(e.c),price:B[e.c].c,txt:"mức "+(e.L||1)});}
      for(const q of a2.m1||[]){if(!(A.H1[q.ie]<mt&&A.M30[q.ie]<mt&&A.M15[q.ie]<mt&&A.M3[q.ie]<mt))continue;out.push({k:"m1d",t:T(q.e),price:B[q.e].c,txt:"CMO M1 "+(-q.v).toFixed(0)+" (trước "+(-q.pv).toFixed(0)+")"});}
      const Q3=r2.pv.M3||[];for(let k=1;k<Q3.length;k++){const p=Q3[k],q=Q3[k-1],e=p.i+S.n;if(e>=B.length||!(p.v>=q.v))continue;if(!(A.H1[e]<mt&&A.M30[e]<mt&&A.M15[e]<mt))continue;out.push({k:"m3d",t:T(e),price:B[e].c,txt:"CMO M3 "+(-p.v).toFixed(0)+" (trước "+(-q.v).toFixed(0)+")"});}
      const Q15=r2.pv.M15||[];for(let k=1;k<Q15.length;k++){const p=Q15[k],q=Q15[k-1],e=p.i+5;if(e>=B.length||!(p.v>=q.v))continue;if(!(A.H1[e]<mt&&A.M30[e]<mt))continue;out.push({k:"m15d",t:T(e),price:B[e].c,txt:"CMO M15 "+(-p.v).toFixed(0)+" (trước "+(-q.v).toFixed(0)+")"});}}
    return{out,last:B[B.length-1].t+18e4,px:B[B.length-1].c};},FC_MIN);
  // V7: tắt báo các loại trong MUTE_KINDS (mặc định: sao hồng M1 tăng 'm1' và giảm 'm1d'). Muốn bật lại: đặt MUTE_KINDS trong file workflow, ví dụ "" (không tắt) hoặc "m1,m1d,sig".
  const MUTE=(process.env.MUTE_KINDS===undefined?"m1,m1d":process.env.MUTE_KINDS).split(",").map(x=>x.trim()).filter(Boolean);res.out=res.out.filter(s=>!MUTE.includes(s.k));
  let st={};try{const raw=fs.readFileSync('last.txt','utf8').trim();st=raw.startsWith('{')?JSON.parse(raw):{m1:+raw||0};}catch(e){}
  const now=Date.now(),ID=s=>s.k+"_"+s.t;
  if(!st.seen){st.seen={};for(const s of res.out)if(s.t<=(st[s.k]||0))st.seen[ID(s)]=s.t;} // chuyển từ cách nhớ cũ (mốc thời gian) sang nhớ từng tín hiệu
  if(!st.initD){for(const s of res.out)if(s.k.endsWith("d")&&s.t<now-20*6e4)st.seen[ID(s)]=s.t;st.initD=1;}
  if(!st.initFC){for(const s of res.out)if(s.k==="fc"&&s.t<now-20*6e4)st.seen[ID(s)]=s.t;st.initFC=1;} // loại mới: không báo dồn các điểm cũ // loại mới: không báo dồn các điểm cũ
  const FC_GAP=+(process.env.FC_GAP_MIN||15)*6e4; // V6 chống lặp: (1) chỉ báo tín hiệu MỚI HƠN tín hiệu cùng loại đã báo gần nhất; (2) 'Dự báo 30p' cách nhau ít nhất FC_GAP_MIN phút (giá trị dự báo hay nhấp nháy quanh ngưỡng)
  const fresh=res.out.filter(s=>!st.seen[ID(s)]&&s.t>now-WINDOW_MIN*6e4&&s.t<=now+6e4&&s.t>(st[s.k]||0)&&(s.k!=="fc"||s.t>=(st.fcT||0)+FC_GAP)).sort((x,y)=>x.t-y.t);
  console.log(`Nến M3 mới nhất đóng lúc ${new Date(res.last).toISOString()}; tổng ${res.out.length} điểm; mới cần báo: ${fresh.length}; theo loại ${JSON.stringify(res.out.reduce((o,s)=>(o[s.k]=(o[s.k]||0)+1,o),{}))}`);
  // ảnh biểu đồ (chụp MỖI lượt, để trang xem trên điện thoại luôn có ảnh mới)
  const hh=t=>new Date(t+7*36e5).toISOString().slice(11,16);
  const recent=[...res.out].sort((x,y)=>x.t-y.t).slice(-3).map(s=>VN[s.k]+" "+hh(s.t)).join(" ; ");
  const bar="NEAR "+res.px+" · nến M3 đóng "+hh(res.last)+" · cập nhật "+hh(now)+" (giờ VN) · gần nhất: "+(recent||"chưa có")+" · hãy nhận định tỉnh táo-dũng cảm";
  // V4: chờ dữ liệu ngoài (BTC H1, funding, sợ hãi/tham lam) tải xong để điểm "Sức mạnh thị trường" đủ 11 dấu hiệu như trên máy tính; quá 60 giây thì chụp luôn
  try{await p.waitForFunction(()=>typeof EXT!=="undefined"&&EXT.st&&EXT.st.btc&&EXT.st.fund&&EXT.st.fng,null,{timeout:60000});}catch(e){console.error("Dữ liệu ngoài chưa tải xong, vẫn chụp ảnh");}
  try{const ex=await p.evaluate(()=>JSON.stringify(EXT.st));console.log("Nguồn ngoài:",ex);}catch(e){}
  let png=null;try{await p.evaluate(txt=>{const rl=document.getElementById('rail');if(rl)rl.style.display='none';paused=true;S.cnt=140;S.pos=-(S.padR||10);fit();draw();document.getElementById('tip').style.display='none';const w=document.getElementById('cvw');let d=document.getElementById('snapbar');if(!d){d=document.createElement('div');d.id='snapbar';d.style.cssText='font:600 15px sans-serif;padding:8px 10px;background:#fff;color:#111;border-bottom:1px solid #ccc';w.parentNode.insertBefore(d,w);}d.textContent=txt;},bar);
    const a=await p.locator('#snapbar').boundingBox(),c=await p.locator('#cvw').boundingBox();
    png=await p.screenshot({type:'jpeg',quality:72,fullPage:true,clip:{x:Math.min(a.x,c.x),y:a.y,width:Math.max(a.width,c.width),height:c.y+c.height-a.y}});
    const dir=process.env.SNAP_DIR||'snap_out';fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'snap.jpg'),png);}catch(e){console.error("không chụp được ảnh",e.message);}
  await b.close();
  // V5: gửi ảnh biểu đồ định kỳ vào CHỦ ĐỀ RIÊNG (NTFY_TOPIC_CHART), chế độ không kêu (Priority 2 = low). Cứ CHART_EVERY_MIN phút (mặc định 3) một ảnh. Nhớ mốc bằng chính ntfy: nếu chủ đề đã có tin trong khoảng đó thì bỏ qua lượt này.
  const CT=process.env.NTFY_TOPIC_CHART||"",EVERY=+(process.env.CHART_EVERY_MIN||3);
  if(CT&&png&&!DRY){try{const cu='https://ntfy.sh/'+encodeURIComponent(CT);let skip=false;
    try{const rr=await fetch(cu+'/json?poll=1&since='+(EVERY*60-20)+'s');const tx=await rr.text();skip=tx.split('\n').some(l=>{try{return JSON.parse(l).event==='message';}catch(e){return false;}});}catch(e){console.error('không hỏi được ntfy',e.message);}
    if(skip)console.log('chart: chưa tới nhịp, bỏ qua');
    else{const r=await fetch(cu,{method:'PUT',body:png,headers:{Filename:'bieu-do.jpg',Title:enc('NEAR '+res.px+' · '+hh(now)),Message:enc('Ảnh biểu đồ định kỳ, nến M3 đóng '+hh(res.last)+' (giờ VN)'),Priority:'2',Tags:'chart_with_upwards_trend'}});console.log('chart ntfy',r.status);}
  }catch(e){console.error('chart lỗi',e.message);}}
  if(!fresh.length)return;
  // V6: GHI MỐC ĐÃ BÁO TRƯỚC KHI GỬI (workflow lưu last.txt cả khi lượt chạy bị lỗi/quá giờ), tránh báo lại ở lượt sau. Gửi lỗi thì trả mốc cũ.
  const stOld=JSON.stringify(st);
  for(const s of fresh){st[s.k]=Math.max(st[s.k]||0,s.t);st.seen[ID(s)]=s.t;if(s.k==="fc")st.fcT=Math.max(st.fcT||0,s.t);}
  for(const id in st.seen)if(st.seen[id]<now-2*864e5)delete st.seen[id];
  if(!DRY)fs.writeFileSync('last.txt',JSON.stringify(st));
  const undo=()=>{try{fs.writeFileSync('last.txt',stOld);}catch(e){}};
  const kinds=[...new Set(fresh.map(s=>s.k))];
  const title="NEAR: "+kinds.map(k=>VN[k]).join(" + "),last=fresh[fresh.length-1];
  const msg="NEAR "+last.price.toFixed(4)+" · "+fresh.slice(-6).map(s=>VN[s.k]+" "+hh(s.t)+" ("+s.txt+")").join(" ; ")+(fresh.length>6?" ; … và "+(fresh.length-6)+" điểm cũ hơn":"")+" · giờ VN."+(Date.now()-last.t>10*6e4?" (báo trễ "+Math.round((Date.now()-last.t)/6e4)+" phút do GitHub chạy chậm)":"")+" Hãy nhận định tỉnh táo-dũng cảm.";
  const pri=(kinds.includes("sig")||kinds.includes("sigd"))?"5":"4";
  if(DRY||!TOPIC){console.log("[DRY]",title,"\n"+msg);undo();}
  else{const url='https://ntfy.sh/'+encodeURIComponent(TOPIC);let r;
    if(png){r=await fetch(url,{method:'PUT',body:png,headers:{Filename:'bieu-do.jpg',Title:enc(title),Message:enc(msg),Priority:pri,Tags:'chart_with_upwards_trend'}});console.log('ntfy anh',r.status);}
    if(!png||!r.ok){r=await fetch(url,{method:'POST',body:msg,headers:{Title:enc(title),Priority:pri}});console.log('ntfy chu',r.status);}
    if(!r.ok){undo();process.exit(3);}}
})();
