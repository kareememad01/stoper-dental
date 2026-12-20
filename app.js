import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore, collection, doc, onSnapshot, query, where, addDoc, setDoc, updateDoc, deleteDoc, runTransaction, writeBatch, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

// ====== إعدادات Firebase (مفاتيح ويب عامة، الحماية من قواعد Firestore) ======
const firebaseConfig = {
  apiKey: 'AIzaSyCtnO15RtuNUaBN_Ey-V65ZJtx65N46Ki0',
  authDomain: 'stoper-dental.firebaseapp.com',
  projectId: 'stoper-dental',
  storageBucket: 'stoper-dental.firebasestorage.app',
  messagingSenderId: '1077117579876',
  appId: '1:1077117579876:web:8a41f572aff666bd632571'
};
const ADMIN_EMAIL = 'kareememad12007925@gmail.com';
const configured = !firebaseConfig.apiKey.includes('REPLACE');
let db = null, auth = null;
if (configured) { const app = initializeApp(firebaseConfig); db = getFirestore(app); auth = getAuth(app); }

const IMG = {
  cover: 'https://images.unsplash.com/photo-1629909613654-28e377c37b09?w=1600&q=80&auto=format&fit=crop',
  check: 'https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?w=900&q=80&auto=format&fit=crop',
  clean: 'https://images.unsplash.com/photo-1606811841689-23dfddce3e95?w=900&q=80&auto=format&fit=crop',
  clinic: 'https://images.unsplash.com/photo-1598256989800-fe5f95da9787?w=900&q=80&auto=format&fit=crop',
  docM: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=700&q=80&auto=format&fit=crop',
  docF: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=700&q=80&auto=format&fit=crop',
  docM2: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=700&q=80&auto=format&fit=crop'
};
const defaultSettings = { clinicName: 'عيادة الابتسامة لطب الأسنان', tagline: 'ابتسامة صحية بثقة — احجز موعدك أونلاين في دقيقة (بيانات تجريبية قابلة للتعديل من لوحة التحكم)', whatsapp: '01000000000', address: 'العنوان التجريبي — عدّله من الإعدادات', cover: IMG.cover, logo: '', openTime: '12:00', closeTime: '22:00', slotMinutes: 30, daysOff: [5] };
const sampleServices = [
  { id: 'sample-1', name: 'كشف وتشخيص', desc: 'فحص شامل للأسنان واللثة وخطة علاج واضحة.', price: 300, duration: 30, image: IMG.check, active: true, order: 1 },
  { id: 'sample-2', name: 'تنظيف وتلميع', desc: 'إزالة الجير والتصبغات وتلميع لابتسامة أنقى.', price: 600, duration: 45, image: IMG.clean, active: true, order: 2 },
  { id: 'sample-3', name: 'حشو تجميلي', desc: 'حشوات بلون السن الطبيعي بأحدث الخامات.', price: 900, duration: 45, image: IMG.clinic, active: true, order: 3 },
  { id: 'sample-4', name: 'علاج جذور', desc: 'علاج عصب بدون ألم بأجهزة حديثة.', price: 2500, duration: 60, image: IMG.check, active: true, order: 4 },
  { id: 'sample-5', name: 'تبييض الأسنان', desc: 'تبييض آمن يفتح لون الأسنان عدة درجات.', price: 3500, duration: 60, image: IMG.clean, active: true, order: 5 },
  { id: 'sample-6', name: 'استشارة تقويم وزراعة', desc: 'تقييم الحالة وخطة التقويم أو الزراعة والتكلفة.', price: 500, duration: 30, image: IMG.clinic, active: true, order: 6 }
];
const sampleDoctors = [
  { id: 'sample-d1', name: 'د. أحمد سامي', title: 'استشاري طب وتجميل الأسنان (اسم تجريبي)', specialty: 'تجميل وحشوات', image: IMG.docM, active: true, order: 1 },
  { id: 'sample-d2', name: 'د. سارة محمود', title: 'أخصائية علاج جذور (اسم تجريبي)', specialty: 'علاج جذور وتركيبات', image: IMG.docF, active: true, order: 2 },
  { id: 'sample-d3', name: 'د. عمر خالد', title: 'أخصائي تقويم وزراعة (اسم تجريبي)', specialty: 'تقويم وزراعة', image: IMG.docM2, active: true, order: 3 }
];
const DAYS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const STATUS = { pending: 'بانتظار التأكيد', confirmed: 'مؤكد', completed: 'اكتمل', cancelled: 'ملغي' };

let settings = { ...defaultSettings }, services = [], doctors = [], bookings = [], patients = [];
let loaded = { services: false, doctors: false };
let user = null, isAdmin = false, authReady = false, adminUnsubs = [], slotUnsub = null;
let sel = { serviceId: '', doctorId: '', date: todayStr(), time: '' };
let form = { name: '', phone: '', notes: '' };
let lastBooking = null, bookError = '';
let adminTab = 'dashboard';
let filt = { date: '', doctorId: '', status: '' };
let patientSearch = '', settingsDraft = null;

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function todayStr(){ const d = new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function fmtDate(ds){ if(!ds) return ''; try { return new Date(ds+'T12:00:00').toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long',year:'numeric'}); } catch(e){ return ds; } }
function fmtTime(t){ if(!t) return ''; const [h,m]=t.split(':').map(Number); const d=new Date(); d.setHours(h,m,0); return d.toLocaleTimeString('ar-EG',{hour:'numeric',minute:'2-digit'}); }
function money(n){ return Number(n||0).toLocaleString('ar-EG') + ' جنيه'; }
function normDigits(s){ return String(s||'').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^0-9]/g,''); }
function waNum(phone){ let d = normDigits(phone); if(d.startsWith('00')) d=d.slice(2); if(d.startsWith('0')) d='20'+d.slice(1); else if(d.length===10 && d.startsWith('1')) d='20'+d; return d; }

// In-page confirmation (native confirm() is unreliable in some embedded browsers)
let confirmBypass = false, lastConfirmData = null;
document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (el && ['seed','bk-cancel','bk-delete','patient-delete','del-treatment','del-payment','service-delete','doctor-delete'].includes(el.dataset.action)) lastConfirmData = { ...el.dataset };
}, true);
window.confirm = (msg) => {
  if (confirmBypass) { confirmBypass = false; return true; }
  openModal('<h3>⚠️ تأكيد</h3><p style="font-weight:800">' + esc(msg) + '</p><div class="actions" style="margin-top:16px"><button class="btn danger" id="confirmYes">نعم، تأكيد</button><button class="btn ghost" data-action="close-modal">إلغاء</button></div>');
  document.getElementById('confirmYes').onclick = () => {
    closeModal(); confirmBypass = true;
    if (lastConfirmData) { const b = document.createElement('button'); Object.assign(b.dataset, lastConfirmData); b.style.display = 'none'; document.body.appendChild(b); b.click(); b.remove(); }
  };
  return false;
};
function waLink(phone,msg){ return 'https://wa.me/'+waNum(phone)+'?text='+encodeURIComponent(msg); }
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove('show'),3400); }
function effServices(){ return (services.length?services:sampleServices).filter(s=>s.active!==false).sort((a,b)=>(a.order||0)-(b.order||0)); }
function effDoctors(){ return (doctors.length?doctors:sampleDoctors).filter(d=>d.active!==false).sort((a,b)=>(a.order||0)-(b.order||0)); }
function usingSample(){ return configured && loaded.services && services.length===0; }
function route(){ const h=location.hash; if(h.startsWith('#/admin')) return 'admin'; if(h.startsWith('#/privacy')) return 'privacy'; return 'public'; }
function render(){ if($('#modalRoot').children.length) return; const r=route(); if(r==='admin') renderAdmin(); else if(r==='privacy') renderPrivacy(); else renderPublic(); }

function headerHTML(){
  const logo = settings.logo ? '<img src="'+esc(settings.logo)+'" alt="شعار العيادة">' : '<span class="logo-fallback">🦷</span>';
  return '<header class="topbar"><div class="wrap topbar-in"><a class="brand" href="#/">'+logo+'<span>'+esc(settings.clinicName)+'<small>STOPER DENTAL</small></span></a>'
  + '<nav class="navlinks"><a class="hide-m" href="#services">الخدمات</a><a class="hide-m" href="#doctors">الأطباء</a><a href="#book">احجز موعد</a><a href="#/admin">لوحة التحكم</a></nav></div></header>';
}
function footerHTML(){
  return '<footer><div class="wrap foot"><div><b>'+esc(settings.clinicName)+'</b><br><span>'+esc(settings.address||'')+'</span><br><span>واتساب العيادة: '+esc(settings.whatsapp||'')+'</span></div>'
  + '<div><a href="#/privacy">سياسة الخصوصية</a> &nbsp;·&nbsp; <a href="#/admin">دخول الإدارة</a><br><span>نظام STOPER لإدارة عيادات الأسنان 🦷</span></div></div></footer>';
}

function slotTimes(){
  const [oh,om]=(settings.openTime||'12:00').split(':').map(Number);
  const [ch,cm]=(settings.closeTime||'22:00').split(':').map(Number);
  const step=Number(settings.slotMinutes)||30; const out=[];
  let cur=oh*60+om; const end=ch*60+cm;
  while(cur<end){ out.push(String(Math.floor(cur/60)).padStart(2,'0')+':'+String(cur%60).padStart(2,'0')); cur+=step; }
  return out;
}
let takenSlots = new Set();
function subscribeSlots(){
  if(slotUnsub){ slotUnsub(); slotUnsub=null; }
  takenSlots = new Set();
  if(!configured || !sel.doctorId || !sel.date) return;
  const q = query(collection(db,'slots'), where('doctorId','==',sel.doctorId), where('date','==',sel.date));
  slotUnsub = onSnapshot(q, snap=>{ takenSlots=new Set(snap.docs.map(d=>d.data().time)); if(route()==='public') render(); }, ()=>{});
}

function renderPublic(){
  const svcs=effServices(), docs=effDoctors();
  if(!svcs.find(s=>s.id===sel.serviceId) && svcs[0]) sel.serviceId=svcs[0].id;
  if(!docs.find(d=>d.id===sel.doctorId) && docs[0]){ sel.doctorId=docs[0].id; sel.time=''; subscribeSlots(); }
  const svc=svcs.find(s=>s.id===sel.serviceId), docSel=docs.find(d=>d.id===sel.doctorId);
  const dayOff = sel.date && (settings.daysOff||[]).includes(new Date(sel.date+'T12:00:00').getDay());
  const now=new Date();
  const slotsHTML = !sel.doctorId ? '<p class="hint">اختر الطبيب أولاً لعرض المواعيد المتاحة.</p>'
    : dayOff ? '<div class="notice">العيادة إجازة في هذا اليوم ('+DAYS[new Date(sel.date+'T12:00:00').getDay()]+'). اختر يوماً آخر.</div>'
    : '<div class="slots">'+slotTimes().map(t=>{
        const past = sel.date===todayStr() && (Number(t.slice(0,2))*60+Number(t.slice(3))) <= (now.getHours()*60+now.getMinutes());
        const taken = takenSlots.has(t);
        return '<button type="button" class="slot'+(sel.time===t?' sel':'')+'" data-action="pick-time" data-id="'+t+'" '+((taken||past)?'disabled title="غير متاح"':'')+'>'+fmtTime(t)+(taken?' ✕':'')+'</button>';
      }).join('')+'</div><p class="hint">المواعيد المشطوبة محجوزة أو مرّ وقتها.</p>';
  const successHTML = lastBooking ? '<div class="success">✅ تم حفظ حجزك بنجاح يا '+esc(lastBooking.patientName)+'!<br>'+esc(lastBooking.serviceName)+' مع '+esc(lastBooking.doctorName)+'<br>'+fmtDate(lastBooking.date)+' — '+fmtTime(lastBooking.time)+'<br><a class="btn wa sm" style="margin-top:10px" target="_blank" rel="noopener" href="'+esc(lastBooking.wa)+'">💬 إرسال تأكيد الحجز للعيادة واتساب</a></div>' : '';
  $('#app').innerHTML = headerHTML()
  + '<section class="hero" style="padding:0"><img class="hero-bg" src="'+esc(settings.cover||IMG.cover)+'" alt=""><div class="wrap"><div class="hero-in">'
  + '<span class="eyebrow">🦷 STOPER Dental — حجز أونلاين</span><h1>'+esc(settings.clinicName)+'</h1><p>'+esc(settings.tagline||'')+'</p>'
  + '<div class="hero-cta"><a class="btn" href="#book">📅 احجز موعدك الآن</a><a class="btn wa" target="_blank" rel="noopener" href="'+waLink(settings.whatsapp,'مرحباً، أريد الاستفسار عن موعد في '+settings.clinicName)+'">💬 واتساب العيادة</a></div>'
  + '<div class="badges"><span>⏰ '+fmtTime(settings.openTime)+' – '+fmtTime(settings.closeTime)+'</span><span>📍 '+esc(settings.address||'')+'</span><span>✔ بدون تسجيل حساب</span></div>'
  + '</div></div></section>'   + '<div class="wrap trust"><div class="trust-in">'   + '<div class="trust-item"><span class="ic">🛡️</span><div><b>تعقيم كامل</b><span>أدوات معقمة لكل مريض</span></div></div>'   + '<div class="trust-item"><span class="ic">💎</span><div><b>أسعار واضحة</b><span>السعر ظاهر قبل الحجز</span></div></div>'   + '<div class="trust-item"><span class="ic">📅</span><div><b>حجز فوري</b><span>بدون إنشاء حساب</span></div></div>'   + '<div class="trust-item"><span class="ic">💬</span><div><b>تذكير واتساب</b><span>لن يفوتك موعدك</span></div></div>'   + '</div></div>'
  + '<main class="wrap">'
  + (usingSample()?'<div class="notice">⚠️ هذه بيانات تجريبية للعرض. سجّل دخول الإدارة واضغط «إضافة البيانات التجريبية» لتفعيل الحجز الحقيقي، ثم عدّلها من لوحة التحكم.</div>':'')
  + '<section id="services"><div class="sec-head"><div class="sec-eyebrow">خدمات العيادة</div><h2>خدماتنا</h2><p>اختر الخدمة المناسبة لتبدأ الحجز</p></div><div class="grid">'
  + svcs.map(s=>'<button type="button" class="card pick'+(sel.serviceId===s.id?' sel':'')+'" data-action="pick-service" data-id="'+esc(s.id)+'"><img src="'+esc(s.image||IMG.clinic)+'" alt="'+esc(s.name)+'" loading="lazy"><div class="pad"><h3>'+esc(s.name)+'</h3><p>'+esc(s.desc||'')+'</p><div class="meta"><span class="chip price">'+money(s.price)+'</span><span class="chip">⏱ '+Number(s.duration||30).toLocaleString('ar-EG')+' دقيقة</span>'+(sel.serviceId===s.id?'<span class="chip">✔ مختارة</span>':'')+'</div></div></button>').join('')
  + '</div></section>'
  + '<section id="doctors"><div class="sec-head"><div class="sec-eyebrow">فريق العيادة</div><h2>أطباؤنا</h2><p>اختر الطبيب الذي تفضّله</p></div><div class="grid">'
  + docs.map(d=>'<button type="button" class="card pick doc-card'+(sel.doctorId===d.id?' sel':'')+'" data-action="pick-doctor" data-id="'+esc(d.id)+'"><img src="'+esc(d.image||IMG.docM)+'" alt="'+esc(d.name)+'" loading="lazy"><h3>'+esc(d.name)+'</h3><p>'+esc(d.title||'')+'</p><div class="meta" style="justify-content:center"><span class="chip">'+esc(d.specialty||'طب أسنان')+'</span>'+(sel.doctorId===d.id?'<span class="chip">✔ مختار</span>':'')+'</div></button>').join('')
  + '</div></section></main>'
  + '<section class="booking" id="book"><div class="wrap"><div class="sec-head"><h2>احجز موعدك 📅</h2><p>اختر اليوم والوقت المتاح، وسيُحفظ حجزك فوراً ويُفتح واتساب لتأكيده مع العيادة.</p></div>'
  + '<div class="steps"><span class="step"><i>١</i> اختر الخدمة</span><span class="step"><i>٢</i> الطبيب والوقت</span><span class="step"><i>٣</i> بياناتك وتأكيد واتساب</span></div>'  + '<div class="book-grid"><form class="panel" id="bookForm"><h3>بيانات الحجز</h3>'
  + '<label>الخدمة</label><select id="bkService">'+svcs.map(s=>'<option value="'+esc(s.id)+'"'+(sel.serviceId===s.id?' selected':'')+'>'+esc(s.name)+' — '+money(s.price)+'</option>').join('')+'</select>'
  + '<label>الطبيب</label><select id="bkDoctor">'+docs.map(d=>'<option value="'+esc(d.id)+'"'+(sel.doctorId===d.id?' selected':'')+'>'+esc(d.name)+' — '+esc(d.specialty||'')+'</option>').join('')+'</select>'
  + '<label>اليوم</label><input type="date" id="bkDate" min="'+todayStr()+'" value="'+esc(sel.date)+'">'
  + '<label>الوقت المتاح</label>'+slotsHTML
  + '<label>الاسم بالكامل *</label><input id="bkName" placeholder="مثال: محمد أحمد" value="'+esc(form.name)+'" autocomplete="name">'
  + '<label>رقم الموبايل (واتساب) *</label><input id="bkPhone" placeholder="01xxxxxxxxx" inputmode="tel" value="'+esc(form.phone)+'" autocomplete="tel">'
  + '<label>ملاحظات (اختياري)</label><textarea id="bkNotes" placeholder="ألم في ضرس، حساسية من دواء…">'+esc(form.notes)+'</textarea>'
  + (bookError?'<div class="error-box">'+esc(bookError)+'</div>':'')+successHTML
  + '<button class="btn block" id="bkSubmit" type="submit" style="margin-top:16px">✔ تأكيد الحجز وإرساله واتساب</button>'
  + '<p class="hint">بالضغط على تأكيد الحجز أنت توافق على <a href="#/privacy">سياسة الخصوصية</a>. لا تحتاج إنشاء حساب.</p></form>'
  + '<aside class="panel"><h3>ملخص موعدك</h3>'
  + '<div class="summary-line"><span>الخدمة</span><b>'+esc(svc?svc.name:'—')+'</b></div>'
  + '<div class="summary-line"><span>السعر</span><b>'+(svc?money(svc.price):'—')+'</b></div>'
  + '<div class="summary-line"><span>المدة التقريبية</span><b>'+(svc?Number(svc.duration||30).toLocaleString('ar-EG')+' دقيقة':'—')+'</b></div>'
  + '<div class="summary-line"><span>الطبيب</span><b>'+esc(docSel?docSel.name:'—')+'</b></div>'
  + '<div class="summary-line"><span>اليوم</span><b>'+fmtDate(sel.date)+'</b></div>'
  + '<div class="summary-line"><span>الوقت</span><b>'+(sel.time?fmtTime(sel.time):'اختر وقتاً')+'</b></div>'
  + '<div class="notice">💡 بعد الحجز سيفتح واتساب برسالة جاهزة للعيادة — اضغط إرسال هناك لتأكيد الموعد.</div>'
  + '<a class="btn wa block" target="_blank" rel="noopener" href="'+waLink(settings.whatsapp,'مرحباً '+settings.clinicName+'، أريد حجز موعد.')+'">💬 أو احجز مباشرة عبر واتساب</a></aside>'
  + '</div></div></section>' + footerHTML();
}

async function submitBooking(e){
  e.preventDefault(); bookError='';
  const svcs=effServices(), docs=effDoctors();
  const svc=svcs.find(s=>s.id===sel.serviceId), docSel=docs.find(d=>d.id===sel.doctorId);
  const name=form.name.trim(), phone=normDigits(form.phone);
  if(!configured){ bookError='النظام غير مربوط بقاعدة البيانات بعد.'; render(); return; }
  if(usingSample()){ bookError='الحجز غير مفعّل بعد: يجب على الإدارة إضافة البيانات التجريبية أولاً من لوحة التحكم.'; render(); return; }
  if(!svc||!docSel){ bookError='اختر الخدمة والطبيب.'; render(); return; }
  if(!sel.date||!sel.time){ bookError='اختر اليوم والوقت المتاح.'; render(); return; }
  if((settings.daysOff||[]).includes(new Date(sel.date+'T12:00:00').getDay())){ bookError='العيادة إجازة في هذا اليوم، اختر يوماً آخر.'; render(); return; }
  if(name.length<2){ bookError='اكتب الاسم بالكامل.'; render(); return; }
  if(phone.length<10||phone.length>15){ bookError='اكتب رقم موبايل صحيح (١٠ أرقام على الأقل).'; render(); return; }
  const btn=$('#bkSubmit'); if(btn){ btn.disabled=true; btn.textContent='جاري حفظ الحجز…'; }
  const slotKey=sel.doctorId+'_'+sel.date+'_'+sel.time.replace(':','');
  try{
    const bookingRef=doc(collection(db,'bookings'));
    const slotRef=doc(db,'slots',slotKey);
    await runTransaction(db, async tx=>{
      const slotSnap=await tx.get(slotRef);
      if(slotSnap.exists()) throw new Error('TAKEN');
      tx.set(slotRef,{doctorId:sel.doctorId,date:sel.date,time:sel.time,bookingId:bookingRef.id,createdAt:serverTimestamp()});
      tx.set(bookingRef,{serviceId:svc.id,serviceName:svc.name,doctorId:docSel.id,doctorName:docSel.name,date:sel.date,time:sel.time,slotKey:slotKey,patientName:name,phone:phone,notes:form.notes.trim().slice(0,500),status:'pending',price:Number(svc.price)||0,createdAt:serverTimestamp()});
    });
    const msg='حجز موعد جديد 🦷\nالعيادة: '+settings.clinicName+'\nالاسم: '+name+'\nالموبايل: '+phone+'\nالخدمة: '+svc.name+' ('+money(svc.price)+')\nالطبيب: '+docSel.name+'\nاليوم: '+fmtDate(sel.date)+'\nالوقت: '+fmtTime(sel.time)+(form.notes.trim()?'\nملاحظات: '+form.notes.trim():'')+'\nبرجاء تأكيد الموعد، شكراً لكم.';
    lastBooking={patientName:name,serviceName:svc.name,doctorName:docSel.name,date:sel.date,time:sel.time,wa:waLink(settings.whatsapp,msg)};
    sel.time=''; form={name:'',phone:'',notes:''};
    render(); toast('✅ تم حفظ حجزك بنجاح');
    window.open(lastBooking.wa,'_blank');
  }catch(err){
    if(String(err.message).includes('TAKEN')) bookError='هذا الموعد حُجز للتو من شخص آخر 😔 اختر وقتاً آخر.';
    else bookError='حدث خطأ أثناء الحفظ، حاول مرة أخرى. ('+(err.code||err.message)+')';
    render();
  }
}

function renderPrivacy(){
  $('#app').innerHTML = headerHTML() + '<main class="privacy"><h1>سياسة الخصوصية</h1>'
  + '<p>آخر تحديث: '+new Date().toLocaleDateString('ar-EG')+' — '+esc(settings.clinicName)+' (نظام STOPER Dental).</p>'
  + '<h2>ما البيانات التي نجمعها؟</h2><p>عند حجز موعد نجمع: الاسم، رقم الموبايل، الخدمة والطبيب واليوم والوقت، وأي ملاحظات تكتبها بنفسك. لا نطلب إنشاء حساب ولا كلمة مرور من المرضى.</p>'
  + '<h2>أين تُحفظ ومن يراها؟</h2><p>تُحفظ الحجوزات وملفات المرضى في قاعدة بيانات Google Firebase (Firestore) الخاصة بالعيادة. بيانات المرضى والحجوزات والملاحظات الطبية والحساسية والمدفوعات لا يراها إلا حساب إدارة العيادة المصرّح له بعد تسجيل الدخول بجوجل. الجمهور يرى فقط: اسم العيادة وخدماتها وأطباؤها وأوقات العمل، وأي الأوقات محجوزة (بدون أي اسم أو رقم هاتف).</p>'
  + '<h2>واتساب والتذكير</h2><p>بعد الحجز تُفتح رسالة واتساب جاهزة من هاتفك أنت إلى رقم العيادة، ولا تُرسل إلا بضغطك زر الإرسال. تذكير الموعد يرسله فريق العيادة يدوياً عبر واتساب إلى الرقم الذي أدخلته، ولا توجد رسائل تلقائية.</p>'
  + '<h2>استخدام البيانات</h2><p>نستخدم بياناتك فقط لإدارة موعدك وملفك العلاجي داخل العيادة. لا نبيع بياناتك ولا نشاركها لأغراض تسويقية.</p>'
  + '<h2>حقوقك</h2><p>يمكنك طلب تعديل أو حذف بياناتك وحجزك في أي وقت عبر واتساب العيادة: '+esc(settings.whatsapp||'')+'.</p>'
  + '<p><a class="btn" href="#/">عودة للحجز</a></p></main>' + footerHTML();
}

// ================= Admin =================
function startAdminListeners(){
  stopAdminListeners();
  adminUnsubs.push(onSnapshot(collection(db,'bookings'), s=>{ bookings=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time)); if(route()==='admin') render(); }));
  adminUnsubs.push(onSnapshot(collection(db,'patients'), s=>{ patients=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>String(a.name).localeCompare(String(b.name),'ar')); if(route()==='admin') render(); }));
}
function stopAdminListeners(){ adminUnsubs.forEach(u=>u()); adminUnsubs=[]; bookings=[]; patients=[]; }

function reminderMsg(b){ return 'مرحباً '+b.patientName+' 👋\nتذكير بموعدك في '+settings.clinicName+' 🦷\nالخدمة: '+b.serviceName+'\nالطبيب: '+b.doctorName+'\nاليوم: '+fmtDate(b.date)+'\nالوقت: '+fmtTime(b.time)+'\nبرجاء الحضور قبل الموعد بـ ١٠ دقائق. لو احتجت تغيير الموعد رد على هذه الرسالة.'; }
function bookingItemHTML(b){
  return '<div class="item"><div class="grow"><h3>'+esc(b.patientName)+' <span class="status '+esc(b.status)+'">'+(STATUS[b.status]||b.status)+'</span></h3>'
  + '<p>🦷 '+esc(b.serviceName)+' — '+esc(b.doctorName)+' · '+money(b.price)+'</p><p>📅 '+fmtDate(b.date)+' — ⏰ '+fmtTime(b.time)+'</p>'
  + '<p>📱 '+esc(b.phone)+(b.notes?' · 📝 '+esc(b.notes):'')+'</p></div>'
  + '<div class="actions">'
  + '<a class="btn sm ghost" href="tel:'+esc(b.phone)+'">📞 اتصال</a>'
  + '<a class="btn sm wa" target="_blank" rel="noopener" href="'+waLink(b.phone,reminderMsg(b))+'">💬 تذكير واتساب</a>'
  + (b.status==='pending'?'<button class="btn sm" data-action="bk-status" data-id="'+b.id+'" data-v="confirmed">✔ تأكيد</button>':'')
  + (b.status!=='completed'&&b.status!=='cancelled'?'<button class="btn sm ghost" data-action="bk-status" data-id="'+b.id+'" data-v="completed">إتمام</button>':'')
  + (b.status!=='cancelled'?'<button class="btn sm amber" data-action="bk-cancel" data-id="'+b.id+'">إلغاء الحجز</button>':'')
  + '<button class="btn sm ghost" data-action="bk-patient" data-id="'+b.id+'">🗂 ملف مريض</button>'
  + '<button class="btn sm danger" data-action="bk-delete" data-id="'+b.id+'">حذف</button>'
  + '</div></div>';
}
function patientBalance(p){ const t=(p.treatments||[]).reduce((s,x)=>s+Number(x.cost||0),0); const pay=(p.payments||[]).reduce((s,x)=>s+Number(x.amount||0),0); return t-pay; }
function patientListHTML(){
  const q=patientSearch.trim();
  const list=patients.filter(p=>!q||String(p.name).includes(q)||String(p.phone).includes(normDigits(q)||q));
  if(!list.length) return '<div class="empty">لا يوجد مرضى مطابقون. أضف أول مريض من الزر بالأعلى.</div>';
  return list.map(p=>'<div class="item"><div class="grow"><h3>'+esc(p.name)+'</h3><p>📱 '+esc(p.phone)+(p.allergies?' · ⚠️ حساسية: '+esc(p.allergies):'')+'</p>'
  + '<p>علاجات: '+((p.treatments||[]).length)+' · مدفوعات: '+((p.payments||[]).length)+' · الرصيد المتبقي: <b>'+money(patientBalance(p))+'</b></p></div>'
  + '<div class="actions"><button class="btn sm" data-action="patient-open" data-id="'+p.id+'">فتح الملف</button>'
  + '<a class="btn sm ghost" href="tel:'+esc(p.phone)+'">📞</a><a class="btn sm wa" target="_blank" rel="noopener" href="'+waLink(p.phone,'مرحباً '+p.name+'، معك '+settings.clinicName+' 🦷')+'">💬 واتساب</a></div></div>').join('');
}

function renderAdmin(){
  if(!configured){ $('#app').innerHTML=headerHTML()+'<main class="wrap"><div class="panel login-box"><div class="big">⚙️</div><h2>النظام غير مربوط بـ Firebase بعد</h2><p class="hint">أكمل إعداد Firebase في ملف app.js.</p></div></main>'+footerHTML(); return; }
  if(!authReady){ $('#app').innerHTML=headerHTML()+'<main class="wrap"><div class="loading"><div class="spinner"></div>جاري التحقق من تسجيل الدخول…</div></main>'+footerHTML(); return; }  if(!user){
    $('#app').innerHTML=headerHTML()+'<main class="wrap"><div class="panel login-box"><div class="big">🦷</div><h2>لوحة تحكم العيادة</h2><p class="hint">سجّل الدخول بحساب جوجل الخاص بإدارة العيادة فقط.</p><button class="btn block" data-action="login">🔐 تسجيل الدخول بجوجل</button><p class="hint">📱 من الموبايل: افتح الرابط في متصفح Chrome أو Safari مباشرة (ليس داخل واتساب أو فيسبوك) حتى يعمل تسجيل دخول جوجل.</p><p class="hint">الحساب المصرّح: '+ADMIN_EMAIL+'</p></div></main>'+footerHTML(); return;
  }
  if(!isAdmin){
    $('#app').innerHTML=headerHTML()+'<main class="wrap"><div class="panel login-box"><div class="big">🚫</div><h2>هذا الحساب غير مصرّح</h2><p class="hint">أنت مسجل بـ '+esc(user.email)+'، والإدارة مقصورة على '+ADMIN_EMAIL+'.</p><button class="btn ghost" data-action="logout">تسجيل الخروج</button></div></main>'+footerHTML(); return;
  }
  const tabs=[['dashboard','📊 الرئيسية'],['appointments','📅 المواعيد'],['patients','🗂 المرضى'],['services','🦷 الخدمات'],['doctors','👨‍⚕️ الأطباء'],['settings','⚙️ الإعدادات']];
  let body='';
  if(adminTab==='dashboard'){
    const today=todayStr();
    const revenue=patients.reduce((s,p)=>s+(p.payments||[]).reduce((x,y)=>x+Number(y.amount||0),0),0);
    body=(usingSample()?'<div class="notice">⚠️ لا توجد بيانات حقيقية بعد. اضغط الزر لإضافة بيانات تجريبية (خدمات وأطباء وإعدادات) ثم عدّلها، وفعّل الحجز العام.<br><button class="btn sm" style="margin-top:8px" data-action="seed">➕ إضافة البيانات التجريبية</button></div>':'')
    + '<div class="stats">'
    + '<div class="stat"><div class="num">'+bookings.filter(b=>b.date===today&&b.status!=='cancelled').length+'</div><div class="lbl">مواعيد اليوم</div></div>'
    + '<div class="stat"><div class="num">'+bookings.filter(b=>b.status==='pending').length+'</div><div class="lbl">بانتظار التأكيد</div></div>'
    + '<div class="stat"><div class="num">'+bookings.filter(b=>b.date>=today&&b.status!=='cancelled'&&b.status!=='completed').length+'</div><div class="lbl">مواعيد قادمة</div></div>'
    + '<div class="stat"><div class="num">'+patients.length+'</div><div class="lbl">ملفات مرضى</div></div>'
    + '<div class="stat"><div class="num">'+money(revenue)+'</div><div class="lbl">إجمالي المدفوعات المسجلة</div></div></div>'
    + '<h3>أحدث الحجوزات</h3><div class="list">'+(bookings.slice(0,5).map(bookingItemHTML).join('')||'<div class="empty">لا توجد حجوزات بعد.</div>')+'</div>';
  } else if(adminTab==='appointments'){
    const list=bookings.filter(b=>(!filt.date||b.date===filt.date)&&(!filt.doctorId||b.doctorId===filt.doctorId)&&(!filt.status||b.status===filt.status));
    body='<div class="filters"><div><label>اليوم</label><input type="date" id="fDate" value="'+esc(filt.date)+'"></div>'
    + '<div><label>الطبيب</label><select id="fDoctor"><option value="">كل الأطباء</option>'+effDoctors().map(d=>'<option value="'+esc(d.id)+'"'+(filt.doctorId===d.id?' selected':'')+'>'+esc(d.name)+'</option>').join('')+'</select></div>'
    + '<div><label>الحالة</label><select id="fStatus"><option value="">كل الحالات</option>'+Object.keys(STATUS).map(k=>'<option value="'+k+'"'+(filt.status===k?' selected':'')+'>'+STATUS[k]+'</option>').join('')+'</select></div>'
    + '<div><label>&nbsp;</label><button class="btn ghost block" data-action="filt-clear">مسح الفلاتر</button></div></div>'
    + '<p class="hint">التذكير عبر واتساب يدوي: اضغط «تذكير واتساب» بجوار أي موعد لفتح رسالة جاهزة وإرسالها بنفسك (لا يوجد إرسال تلقائي).</p>'
    + '<div class="list">'+(list.map(bookingItemHTML).join('')||'<div class="empty">لا توجد مواعيد مطابقة.</div>')+'</div>';
  } else if(adminTab==='patients'){
    body='<div class="filters"><div><label>بحث بالاسم أو رقم الموبايل</label><input id="pSearch" placeholder="ابحث عن مريض…" value="'+esc(patientSearch)+'"></div>'
    + '<div><label>&nbsp;</label><button class="btn block" data-action="patient-new">➕ إضافة مريض</button></div></div>'
    + '<div class="list" id="patientList">'+patientListHTML()+'</div>';
  } else if(adminTab==='services'){
    body='<p><button class="btn" data-action="service-new">➕ إضافة خدمة</button></p><div class="list">'
    + (services.length?services.slice().sort((a,b)=>(a.order||0)-(b.order||0)).map(s=>'<div class="item"><img class="thumb" src="'+esc(s.image||IMG.clinic)+'" alt=""><div class="grow"><h3>'+esc(s.name)+(s.active===false?' <span class="status cancelled">مخفية</span>':'')+'</h3><p>'+esc(s.desc||'')+'</p><p>'+money(s.price)+' · '+Number(s.duration||30)+' دقيقة</p></div><div class="actions"><button class="btn sm ghost" data-action="service-edit" data-id="'+s.id+'">✏️ تعديل</button><button class="btn sm danger" data-action="service-delete" data-id="'+s.id+'">حذف</button></div></div>').join(''):'<div class="empty">لا توجد خدمات حقيقية بعد — أضف خدمة أو البيانات التجريبية من الرئيسية.</div>')
    + '</div>';
  } else if(adminTab==='doctors'){
    body='<p><button class="btn" data-action="doctor-new">➕ إضافة طبيب</button></p><div class="list">'
    + (doctors.length?doctors.slice().sort((a,b)=>(a.order||0)-(b.order||0)).map(d=>'<div class="item"><img class="thumb" src="'+esc(d.image||IMG.docM)+'" alt=""><div class="grow"><h3>'+esc(d.name)+(d.active===false?' <span class="status cancelled">مخفي</span>':'')+'</h3><p>'+esc(d.title||'')+'</p><p>'+esc(d.specialty||'')+'</p></div><div class="actions"><button class="btn sm ghost" data-action="doctor-edit" data-id="'+d.id+'">✏️ تعديل</button><button class="btn sm danger" data-action="doctor-delete" data-id="'+d.id+'">حذف</button></div></div>').join(''):'<div class="empty">لا يوجد أطباء حقيقيون بعد — أضف طبيباً أو البيانات التجريبية من الرئيسية.</div>')
    + '</div>';
  } else if(adminTab==='settings'){
    if(!settingsDraft) settingsDraft={...settings,daysOff:[...(settings.daysOff||[])]};
    const s=settingsDraft;
    body='<form class="panel" id="settingsForm" style="margin-bottom:50px"><h3>إعدادات العيادة</h3>'
    + '<label>اسم العيادة</label><input id="setName" value="'+esc(s.clinicName)+'">'
    + '<label>وصف قصير يظهر في الصفحة العامة</label><textarea id="setTagline">'+esc(s.tagline||'')+'</textarea>'
    + '<div class="row2"><div><label>رقم واتساب العيادة *</label><input id="setWhatsapp" value="'+esc(s.whatsapp||'')+'" placeholder="01xxxxxxxxx"></div>'
    + '<div><label>العنوان</label><input id="setAddress" value="'+esc(s.address||'')+'"></div></div>'
    + '<div class="row2"><div><label>بداية العمل</label><input type="time" id="setOpen" value="'+esc(s.openTime||'12:00')+'"></div>'
    + '<div><label>نهاية العمل</label><input type="time" id="setClose" value="'+esc(s.closeTime||'22:00')+'"></div></div>'
    + '<label>مدة الموعد الواحد (بالدقائق)</label><select id="setSlot">'+[15,20,30,45,60].map(n=>'<option value="'+n+'"'+(Number(s.slotMinutes)===n?' selected':'')+'>'+n+' دقيقة</option>').join('')+'</select>'
    + '<label>أيام الإجازة الأسبوعية (اضغط لتحديدها بالأحمر)</label><div class="days">'+DAYS.map((d,i)=>'<button type="button" class="day'+((s.daysOff||[]).includes(i)?' sel':'')+'" data-action="day-off" data-id="'+i+'">'+d+'</button>').join('')+'</div>'
    + imageFieldHTML('setCover','صورة الغلاف',s.cover)+imageFieldHTML('setLogo','الشعار (اختياري)',s.logo)
    + '<button class="btn block" type="submit" style="margin-top:18px">💾 حفظ الإعدادات</button>'
    + '<p class="hint">تظهر التعديلات فوراً في الصفحة العامة بدون أي كود.</p></form>';
  }
  $('#app').innerHTML = headerHTML()
  + '<div class="admin-head"><div class="wrap"><h1>لوحة تحكم '+esc(settings.clinicName)+'</h1><p>مسجل كـ '+esc(user.email)+' · <a href="#/" style="color:#fff;text-decoration:underline">عرض صفحة الحجز العامة</a></p></div></div>'
  + '<main class="wrap"><div class="tabs">'+tabs.map(t=>'<button class="tab'+(adminTab===t[0]?' sel':'')+'" data-action="tab" data-id="'+t[0]+'">'+t[1]+'</button>').join('')
  + '<button class="tab" data-action="logout">🚪 خروج</button></div>'+body+'</main>' + footerHTML();
}

function imageFieldHTML(id,label,value){
  return '<label>'+label+'</label><input id="'+id+'" placeholder="رابط صورة (أو رابط Google Drive) — أو ارفع صورة من جهازك بالأسفل" value="'+esc(value||'')+'">'
  + '<input type="file" accept="image/*" data-img-for="'+id+'" data-preview="'+id+'Prev" style="margin-top:8px">'
  + '<img class="img-preview" id="'+id+'Prev" src="'+esc(value||IMG.clinic)+'" alt="معاينة الصورة">'
  + '<p class="hint">الصور المرفوعة تُضغط تلقائياً قبل الحفظ.</p>';
}
function openModal(html){ $('#modalRoot').innerHTML='<div class="overlay" data-action="overlay"><div class="modal"><button class="close" data-action="close-modal">✕</button>'+html+'</div></div>'; }
function closeModal(){ $('#modalRoot').innerHTML=''; render(); }

function serviceModal(s){
  s=s||{name:'',desc:'',price:'',duration:30,image:'',active:true};
  openModal('<h3>'+(s.id?'تعديل خدمة':'إضافة خدمة')+'</h3><form id="serviceForm" data-id="'+esc(s.id||'')+'">'
  + '<label>اسم الخدمة *</label><input id="svName" required value="'+esc(s.name)+'">'
  + '<label>الوصف</label><textarea id="svDesc">'+esc(s.desc||'')+'</textarea>'
  + '<div class="row2"><div><label>السعر (جنيه) *</label><input id="svPrice" type="number" min="0" required value="'+esc(s.price)+'"></div>'
  + '<div><label>المدة (دقيقة)</label><input id="svDuration" type="number" min="5" value="'+esc(s.duration||30)+'"></div></div>'
  + imageFieldHTML('svImage','صورة الخدمة',s.image)
  + '<label><input type="checkbox" id="svActive" style="width:auto" '+(s.active!==false?'checked':'')+'> ظاهرة في صفحة الحجز</label>'
  + '<button class="btn block" type="submit" style="margin-top:14px">💾 حفظ الخدمة</button></form>');
}
function doctorModal(d){
  d=d||{name:'',title:'',specialty:'',image:'',active:true};
  openModal('<h3>'+(d.id?'تعديل طبيب':'إضافة طبيب')+'</h3><form id="doctorForm" data-id="'+esc(d.id||'')+'">'
  + '<label>اسم الطبيب *</label><input id="drName" required value="'+esc(d.name)+'" placeholder="د. …">'
  + '<label>المسمى / الدرجة</label><input id="drTitle" value="'+esc(d.title||'')+'" placeholder="استشاري طب الأسنان">'
  + '<label>التخصص</label><input id="drSpec" value="'+esc(d.specialty||'')+'" placeholder="تقويم، زراعة، علاج جذور…">'
  + imageFieldHTML('drImage','صورة الطبيب',d.image)
  + '<label><input type="checkbox" id="drActive" style="width:auto" '+(d.active!==false?'checked':'')+'> ظاهر في صفحة الحجز</label>'
  + '<button class="btn block" type="submit" style="margin-top:14px">💾 حفظ الطبيب</button></form>');
}
function patientModal(p){
  p=p||{name:'',phone:'',allergies:'',medicalNotes:''};
  openModal('<h3>'+(p.id?'تعديل بيانات مريض':'إضافة مريض')+'</h3><form id="patientForm" data-id="'+esc(p.id||'')+'">'
  + '<label>اسم المريض *</label><input id="ptName" required value="'+esc(p.name)+'">'
  + '<label>رقم الموبايل *</label><input id="ptPhone" required inputmode="tel" value="'+esc(p.phone)+'">'
  + '<label>⚠️ الحساسية (أدوية / بنج…)</label><input id="ptAllergies" value="'+esc(p.allergies||'')+'" placeholder="لا يوجد / حساسية من البنسلين…">'
  + '<label>ملاحظات طبية</label><textarea id="ptNotes" placeholder="سكر، ضغط، أدوية حالية…">'+esc(p.medicalNotes||'')+'</textarea>'
  + '<button class="btn block" type="submit" style="margin-top:14px">💾 حفظ المريض</button></form>');
}
function patientDetail(p){
  const treats=p.treatments||[], pays=p.payments||[];
  openModal('<h3>🗂 '+esc(p.name)+'</h3><p class="hint">📱 '+esc(p.phone)+'</p>'
  + (p.allergies?'<div class="error-box">⚠️ حساسية: '+esc(p.allergies)+'</div>':'')
  + (p.medicalNotes?'<div class="notice">🩺 ملاحظات طبية: '+esc(p.medicalNotes)+'</div>':'')
  + '<p>الرصيد المتبقي على المريض: <span class="balance">'+money(patientBalance(p))+'</span></p>'
  + '<div class="actions"><a class="btn sm ghost" href="tel:'+esc(p.phone)+'">📞 اتصال</a><a class="btn sm wa" target="_blank" rel="noopener" href="'+waLink(p.phone,'مرحباً '+p.name+'، معك '+settings.clinicName+' 🦷')+'">💬 واتساب</a>'
  + '<button class="btn sm ghost" data-action="patient-edit" data-id="'+p.id+'">✏️ تعديل البيانات</button><button class="btn sm danger" data-action="patient-delete" data-id="'+p.id+'">حذف الملف</button></div>'
  + '<h3 style="margin-top:22px">سجل العلاجات</h3>'
  + (treats.length?treats.map((t,i)=>'<div class="entry"><b>'+esc(t.title)+'</b> — '+money(t.cost)+'<br><span class="hint">'+fmtDate(t.date)+(t.notes?' · '+esc(t.notes):'')+'</span> <button class="btn sm danger" data-action="del-treatment" data-id="'+p.id+'" data-i="'+i+'">حذف</button></div>').join(''):'<p class="hint">لا توجد علاجات مسجلة.</p>')
  + '<form id="treatmentForm" data-id="'+p.id+'"><label>إضافة علاج</label><input id="trTitle" required placeholder="مثال: حشو ضرس ٤٦">'
  + '<div class="row2"><div><label>التكلفة (جنيه)</label><input id="trCost" type="number" min="0" required></div><div><label>التاريخ</label><input id="trDate" type="date" value="'+todayStr()+'"></div></div>'
  + '<label>ملاحظات العلاج</label><input id="trNotes" placeholder="اختياري"><button class="btn block" type="submit" style="margin-top:10px">➕ إضافة العلاج</button></form>'
  + '<h3 style="margin-top:22px">المدفوعات</h3>'
  + (pays.length?pays.map((x,i)=>'<div class="entry"><b>'+money(x.amount)+'</b><br><span class="hint">'+fmtDate(x.date)+(x.note?' · '+esc(x.note):'')+'</span> <button class="btn sm danger" data-action="del-payment" data-id="'+p.id+'" data-i="'+i+'">حذف</button></div>').join(''):'<p class="hint">لا توجد مدفوعات مسجلة.</p>')
  + '<form id="paymentForm" data-id="'+p.id+'"><div class="row2"><div><label>مبلغ الدفع (جنيه)</label><input id="pyAmount" type="number" min="1" required></div><div><label>التاريخ</label><input id="pyDate" type="date" value="'+todayStr()+'"></div></div>'
  + '<label>ملاحظة</label><input id="pyNote" placeholder="كاش / فيزا / دفعة أولى…"><button class="btn wa block" type="submit" style="margin-top:10px">💰 تسجيل دفعة</button></form>');
}

async function seedData(){
  if(!confirm('إضافة البيانات التجريبية (إعدادات + ٦ خدمات + ٣ أطباء)؟ يمكنك تعديلها أو حذفها بعد ذلك.')) return;
  try{
    await setDoc(doc(db,'settings','clinic'), defaultSettings, {merge:true});
    for(const s of sampleServices){ const {id,...rest}=s; await addDoc(collection(db,'services'), rest); }
    for(const d of sampleDoctors){ const {id,...rest}=d; await addDoc(collection(db,'doctors'), rest); }
    toast('✅ تمت إضافة البيانات التجريبية وتفعيل الحجز');
  }catch(e){ toast('خطأ: '+(e.code||e.message)); }
}

// ================= Events =================
document.addEventListener('click', async e=>{
  const el=e.target.closest('[data-action]'); if(!el) return;
  const a=el.dataset.action, id=el.dataset.id;
  try{
    if(a==='overlay' && e.target===el) closeModal();
    else if(a==='close-modal') closeModal();
    else if(a==='pick-service'){ sel.serviceId=id; lastBooking=null; render(); document.getElementById('book')?.scrollIntoView({behavior:'smooth'}); }
    else if(a==='pick-doctor'){ sel.doctorId=id; sel.time=''; subscribeSlots(); render(); document.getElementById('book')?.scrollIntoView({behavior:'smooth'}); }
    else if(a==='pick-time'){ sel.time=id; render(); }
    else if(a==='login'){ const provider=new GoogleAuthProvider(); provider.setCustomParameters({prompt:'select_account'}); try{ await signInWithPopup(auth,provider); }catch(err){ if(err.code==='auth/popup-blocked'||err.code==='auth/cancelled-popup-request'||err.code==='auth/operation-not-supported-in-this-environment'){ toast('جاري تحويلك لتسجيل الدخول بجوجل…'); await signInWithRedirect(auth,provider); } else throw err; } }
    else if(a==='logout'){ await signOut(auth); }
    else if(a==='tab'){ adminTab=id; if(id!=='settings') settingsDraft=null; render(); }
    else if(a==='seed') await seedData();
    else if(a==='filt-clear'){ filt={date:'',doctorId:'',status:''}; render(); }
    else if(a==='bk-status'){ await updateDoc(doc(db,'bookings',id),{status:el.dataset.v}); toast('تم تحديث حالة الموعد'); }
    else if(a==='bk-cancel'){ if(confirm('إلغاء هذا الحجز وتحرير الموعد للحجز من جديد؟')){ const b=bookings.find(x=>x.id===id); const batch=writeBatch(db); batch.update(doc(db,'bookings',id),{status:'cancelled'}); if(b&&b.slotKey) batch.delete(doc(db,'slots',b.slotKey)); await batch.commit(); toast('تم إلغاء الحجز وتحرير الموعد'); } }
    else if(a==='bk-delete'){ if(confirm('حذف هذا الحجز نهائياً؟')){ const b=bookings.find(x=>x.id===id); const batch=writeBatch(db); batch.delete(doc(db,'bookings',id)); if(b&&b.slotKey&&b.status!=='cancelled') batch.delete(doc(db,'slots',b.slotKey)); await batch.commit(); toast('تم حذف الحجز'); } }
    else if(a==='bk-patient'){ const b=bookings.find(x=>x.id===id); if(!b) return; const ex=patients.find(p=>normDigits(p.phone)===normDigits(b.phone)); if(ex){ patientDetail(ex); } else { const ref=await addDoc(collection(db,'patients'),{name:b.patientName,phone:b.phone,allergies:'',medicalNotes:b.notes||'',treatments:[],payments:[],createdAt:serverTimestamp()}); toast('✅ تم إنشاء ملف مريض'); setTimeout(()=>{ const p=patients.find(x=>x.id===ref.id); if(p) patientDetail(p); },600); } }
    else if(a==='patient-new') patientModal(null);
    else if(a==='patient-open'){ const p=patients.find(x=>x.id===id); if(p) patientDetail(p); }
    else if(a==='patient-edit'){ const p=patients.find(x=>x.id===id); if(p) patientModal(p); }
    else if(a==='patient-delete'){ if(confirm('حذف ملف هذا المريض نهائياً بكل علاجه ومدفوعاته؟')){ await deleteDoc(doc(db,'patients',id)); closeModal(); toast('تم حذف ملف المريض'); } }
    else if(a==='del-treatment'||a==='del-payment'){ const p=patients.find(x=>x.id===id); if(!p||!confirm('حذف هذا السجل؟')) return; const key=a==='del-treatment'?'treatments':'payments'; const arr=[...(p[key]||[])]; arr.splice(Number(el.dataset.i),1); await updateDoc(doc(db,'patients',id),{[key]:arr}); p[key]=arr; patientDetail(p); toast('تم الحذف'); }
    else if(a==='service-new') serviceModal(null);
    else if(a==='service-edit') serviceModal(services.find(s=>s.id===id));
    else if(a==='service-delete'){ if(confirm('حذف هذه الخدمة نهائياً؟')){ await deleteDoc(doc(db,'services',id)); toast('تم حذف الخدمة'); } }
    else if(a==='doctor-new') doctorModal(null);
    else if(a==='doctor-edit') doctorModal(doctors.find(d=>d.id===id));
    else if(a==='doctor-delete'){ if(confirm('حذف هذا الطبيب نهائياً؟')){ await deleteDoc(doc(db,'doctors',id)); toast('تم حذف الطبيب'); } }
    else if(a==='day-off'){ captureSettingsDraft(); const i=Number(id); const arr=settingsDraft.daysOff||[]; settingsDraft.daysOff=arr.includes(i)?arr.filter(x=>x!==i):[...arr,i]; render(); }
  }catch(err){ if(err.code!=='auth/popup-closed-by-user') toast('خطأ: '+(err.code||err.message)); }
});
function captureSettingsDraft(){
  if(!$('#setName')) return;
  settingsDraft={...(settingsDraft||settings),clinicName:$('#setName').value,tagline:$('#setTagline').value,whatsapp:$('#setWhatsapp').value,address:$('#setAddress').value,openTime:$('#setOpen').value,closeTime:$('#setClose').value,slotMinutes:Number($('#setSlot').value),cover:$('#setCover').value,logo:$('#setLogo').value};
}
document.addEventListener('input', e=>{
  const id=e.target.id;
  if(id==='bkName') form.name=e.target.value;
  else if(id==='bkPhone') form.phone=e.target.value;
  else if(id==='bkNotes') form.notes=e.target.value;
  else if(id==='pSearch'){ patientSearch=e.target.value; const l=$('#patientList'); if(l) l.innerHTML=patientListHTML(); }
});
document.addEventListener('change', async e=>{
  const id=e.target.id;
  if(id==='bkService'){ sel.serviceId=e.target.value; render(); }
  else if(id==='bkDoctor'){ sel.doctorId=e.target.value; sel.time=''; subscribeSlots(); render(); }
  else if(id==='bkDate'){ sel.date=e.target.value||todayStr(); sel.time=''; subscribeSlots(); render(); }
  else if(id==='fDate'){ filt.date=e.target.value; render(); }
  else if(id==='fDoctor'){ filt.doctorId=e.target.value; render(); }
  else if(id==='fStatus'){ filt.status=e.target.value; render(); }
  else if(e.target.dataset && e.target.dataset.imgFor){
    const file=e.target.files[0]; if(!file) return;
    try{ const dataUrl=await compressImage(file); const input=document.getElementById(e.target.dataset.imgFor); if(input) input.value=dataUrl; const prev=document.getElementById(e.target.dataset.preview); if(prev) prev.src=dataUrl; toast('✅ تم ضغط الصورة، اضغط حفظ'); }
    catch(err){ toast('تعذر قراءة الصورة'); }
  }
});
function compressImage(file){
  return new Promise((resolve,reject)=>{
    const img=new Image(); const url=URL.createObjectURL(file);
    img.onload=()=>{ const max=900; const scale=Math.min(1,max/Math.max(img.width,img.height)); const c=document.createElement('canvas'); c.width=Math.round(img.width*scale); c.height=Math.round(img.height*scale); c.getContext('2d').drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(url); let out=c.toDataURL('image/jpeg',0.72); if(out.length>650000) out=c.toDataURL('image/jpeg',0.5); resolve(out); };
    img.onerror=reject; img.src=url;
  });
}
document.addEventListener('submit', async e=>{
  const f=e.target;
  if(f.id==='bookForm'){ submitBooking(e); return; }
  e.preventDefault();
  try{
    if(f.id==='serviceForm'){
      const data={name:$('#svName').value.trim(),desc:$('#svDesc').value.trim(),price:Number($('#svPrice').value)||0,duration:Number($('#svDuration').value)||30,image:$('#svImage').value.trim(),active:$('#svActive').checked};
      if(f.dataset.id) await updateDoc(doc(db,'services',f.dataset.id),data); else await addDoc(collection(db,'services'),{...data,order:Date.now()});
      closeModal(); toast('✅ تم حفظ الخدمة وتظهر الآن في الصفحة العامة');
    } else if(f.id==='doctorForm'){
      const data={name:$('#drName').value.trim(),title:$('#drTitle').value.trim(),specialty:$('#drSpec').value.trim(),image:$('#drImage').value.trim(),active:$('#drActive').checked};
      if(f.dataset.id) await updateDoc(doc(db,'doctors',f.dataset.id),data); else await addDoc(collection(db,'doctors'),{...data,order:Date.now()});
      closeModal(); toast('✅ تم حفظ الطبيب ويظهر الآن في الصفحة العامة');
    } else if(f.id==='patientForm'){
      const data={name:$('#ptName').value.trim(),phone:normDigits($('#ptPhone').value),allergies:$('#ptAllergies').value.trim(),medicalNotes:$('#ptNotes').value.trim()};
      if(f.dataset.id){ await updateDoc(doc(db,'patients',f.dataset.id),data); const p=patients.find(x=>x.id===f.dataset.id); if(p){ Object.assign(p,data); patientDetail(p); } else closeModal(); }
      else { await addDoc(collection(db,'patients'),{...data,treatments:[],payments:[],createdAt:serverTimestamp()}); closeModal(); }
      toast('✅ تم حفظ المريض');
    } else if(f.id==='treatmentForm'){
      const p=patients.find(x=>x.id===f.dataset.id); if(!p) return;
      const arr=[...(p.treatments||[]),{title:$('#trTitle').value.trim(),cost:Number($('#trCost').value)||0,date:$('#trDate').value||todayStr(),notes:$('#trNotes').value.trim()}];
      await updateDoc(doc(db,'patients',p.id),{treatments:arr}); p.treatments=arr; patientDetail(p); toast('✅ تمت إضافة العلاج');
    } else if(f.id==='paymentForm'){
      const p=patients.find(x=>x.id===f.dataset.id); if(!p) return;
      const arr=[...(p.payments||[]),{amount:Number($('#pyAmount').value)||0,date:$('#pyDate').value||todayStr(),note:$('#pyNote').value.trim()}];
      await updateDoc(doc(db,'patients',p.id),{payments:arr}); p.payments=arr; patientDetail(p); toast('✅ تم تسجيل الدفعة');
    } else if(f.id==='settingsForm'){
      captureSettingsDraft();
      const data={...settingsDraft,whatsapp:normDigits(settingsDraft.whatsapp)};
      await setDoc(doc(db,'settings','clinic'),data,{merge:true});
      settingsDraft=null; toast('✅ تم حفظ الإعدادات وتحديث الصفحة العامة');
    }
  }catch(err){ toast('خطأ: '+(err.code||err.message)); }
});

window.addEventListener('hashchange', ()=>{ render(); window.scrollTo(0,0); });

if(configured){
  onSnapshot(doc(db,'settings','clinic'), s=>{ if(s.exists()) settings={...defaultSettings,...s.data()}; render(); }, ()=>render());
  onSnapshot(collection(db,'services'), s=>{ services=s.docs.map(d=>({id:d.id,...d.data()})); loaded.services=true; render(); }, ()=>{ loaded.services=true; render(); });
  onSnapshot(collection(db,'doctors'), s=>{ doctors=s.docs.map(d=>({id:d.id,...d.data()})); loaded.doctors=true; if(!sel.doctorId&&effDoctors()[0]){ sel.doctorId=effDoctors()[0].id; subscribeSlots(); } render(); }, ()=>render());
  onAuthStateChanged(auth, u=>{ user=u; authReady=true; isAdmin=!!u && u.email===ADMIN_EMAIL && u.emailVerified; if(isAdmin) startAdminListeners(); else stopAdminListeners(); render(); });
}
render();
