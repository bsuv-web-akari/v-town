const hd=document.getElementById('hd');
addEventListener('scroll',()=>hd.classList.toggle('on',scrollY>60),{passive:true});
document.querySelector('.burger').onclick=()=>document.body.classList.toggle('open');
document.querySelectorAll('nav a').forEach(a=>a.onclick=()=>document.body.classList.remove('open'));
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12});
document.querySelectorAll('.rv,.band-txt').forEach(el=>io.observe(el));

const contactForm = document.getElementById('f');
const phoneField = contactForm.elements.namedItem('phone');
const emailField = contactForm.elements.namedItem('email');
const captchaField = document.getElementById('capIn');
const capC = document.getElementById('capC');
const submitButton = contactForm.querySelector('button[type="submit"], button:not([type])');
const statusMessage = contactForm.querySelector('.ok');

if (!contactForm.elements.namedItem('_honey')) {
    const honeypotField = document.createElement('input');
    honeypotField.type = 'text';
    honeypotField.name = '_honey';
    honeypotField.autocomplete = 'off';
    honeypotField.tabIndex = -1;
    honeypotField.style.display = 'none';
    contactForm.append(honeypotField);
}

phoneField.addEventListener('invalid', () => {
    if (phoneField.validity.valueMissing) {
        phoneField.setCustomValidity('請輸入聯絡電話。');
    }
});
emailField.addEventListener('invalid', () => {
    if (emailField.validity.typeMismatch) {
        emailField.setCustomValidity('請輸入正確的 Email 格式，例如 name@example.com。');
    }
});
for (const field of [phoneField, emailField]) {
    field.addEventListener('input', () => field.setCustomValidity(''));
}
contactForm.addEventListener('reset', () => {
    phoneField.setCustomValidity('');
    emailField.setCustomValidity('');
});

function isValidPhoneNumber(value) {
    const number = value.normalize('NFKC').trim()
        .replace(/\s*(?:分機|ext\.?|x|#)\s*[0-9]{1,6}$/i, '')
        .replace(/[\s()-]/g, '')
        .replace(/^\+8860?/, '0');
    return /^(?:09[0-9]{8}|0[2-8][0-9]{7,8}|\+[1-9][0-9]{6,14})$/.test(number);
}

const CAPTCHA_TTL_MS = 3 * 60 * 1000;
let capV = '';
let capExpiresAt = 0;

function drawCap() {
    const context = capC.getContext('2d');
    capV = String(Math.floor(1000 + Math.random() * 9000));
    capExpiresAt = Date.now() + CAPTCHA_TTL_MS;
    captchaField.value = '';
    context.fillStyle = '#f3ede2';
    context.fillRect(0, 0, 120, 48);
    for (let index = 0; index < 5; index++) {
        context.strokeStyle = 'rgba(168,138,82,.5)';
        context.beginPath();
        context.moveTo(Math.random() * 120, Math.random() * 48);
        context.lineTo(Math.random() * 120, Math.random() * 48);
        context.stroke();
    }
    [...capV].forEach((digit, index) => {
        context.save();
        context.translate(18 + index * 26, 34);
        context.rotate((Math.random() - .5) * .5);
        context.font = 'bold 26px serif';
        context.fillStyle = '#6b5530';
        context.fillText(digit, 0, 0);
        context.restore();
    });
}

if (capC) {
    drawCap();
    capC.onclick = drawCap;
}

contactForm.onsubmit = async event => {
    event.preventDefault();
    if (submitButton.disabled) return;

    if (!isValidPhoneNumber(phoneField.value)) {
        phoneField.setCustomValidity('請輸入正確的電話格式，例如 0912345678 或 02-22773277');
        phoneField.reportValidity();
        return;
    }

    const expired = Date.now() >= capExpiresAt;
    if (expired || captchaField.value.trim() !== capV) {
        alert(expired
            ? '驗證碼已過期，請輸入新的一組。'
            : '驗證碼輸入錯誤，請重新輸入。');
        drawCap();
        captchaField.focus();
        return;
    }

    const submitLabel = submitButton.textContent;
    submitButton.disabled = true;
    submitButton.textContent = '送出中…';
    statusMessage.hidden = true;

    const labels = {
        name: '預約姓名',
        company: '公司名稱',
        phone: '聯絡電話',
        email: 'Email',
        need: '租賃／購買',
        industry: '產業類別',
        size: '需求坪數',
        car: '汽車停車格',
        moto: '機車停車格',
        msg: '其他特殊需求'
    };
    const values = {};
    for (const [name, value] of new FormData(contactForm)) {
        if (name === '_cap') continue;
        values[name] = values[name] ? `${values[name]}、${value}` : value;
    }
    const payload = { _honey: values._honey || '' };
    for (const [name, label] of Object.entries(labels)) {
        payload[label] = values[name] || '（未填）';
    }
    if (values.email) payload._replyto = values.email;
    payload._subject = `V-TOWN 預約賞廠：${values.company || values.name || ''}`;
    payload._template = 'table';
    payload._captcha = 'false';
    payload._cc = 'bsuv523akari@gmail.com';

    try {
        const response = await fetch('https://formsubmit.co/ajax/info@bs-ic.com.tw', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(payload)
        });
        if (!response.ok) throw new Error('Form submission failed');
        statusMessage.textContent = '感謝您的留言，我們將盡快與您聯繫。';
        contactForm.reset();
        drawCap();
    } catch {
        statusMessage.textContent = '送出失敗，請改寄 info@bs-ic.com.tw';
    } finally {
        statusMessage.hidden = false;
        submitButton.disabled = false;
        submitButton.textContent = submitLabel;
    }
};
