const hd=document.getElementById('hd');
addEventListener('scroll',()=>hd.classList.toggle('on',scrollY>60),{passive:true});
document.querySelector('.burger').onclick=()=>document.body.classList.toggle('open');
document.querySelectorAll('nav a').forEach(a=>a.onclick=()=>document.body.classList.remove('open'));
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12});
document.querySelectorAll('.rv,.band-txt').forEach(el=>io.observe(el));
document.getElementById('f').onsubmit=async e=>{e.preventDefault();const f=e.target,b=f.querySelector('button'),ok=f.querySelector('.ok');b.disabled=true;b.textContent='送出中…';const d=Object.fromEntries(new FormData(f));d._subject='V-TOWN 網站表單：'+(d.need||'洽詢');d._template='table';d._captcha='false';d._cc='bsuv523akari@gmail.com';try{const r=await fetch('https://formsubmit.co/ajax/info@bs-ic.com.tw',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(d)});if(!r.ok)throw 0;ok.textContent='感謝您的留言，我們將盡快與您聯繫。';f.reset()}catch(_){ok.textContent='送出失敗，請改寄 info@bs-ic.com.tw'}ok.hidden=false;b.disabled=false;b.textContent='送出'};
