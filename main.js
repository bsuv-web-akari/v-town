const hd=document.getElementById('hd');
addEventListener('scroll',()=>hd.classList.toggle('on',scrollY>60),{passive:true});
document.querySelector('.burger').onclick=()=>document.body.classList.toggle('open');
document.querySelectorAll('nav a').forEach(a=>a.onclick=()=>document.body.classList.remove('open'));
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12});
document.querySelectorAll('.rv,.band-txt').forEach(el=>io.observe(el));

const contactForm = document.getElementById('f');
const nameField = contactForm.elements.namedItem('name');
const phoneField = contactForm.elements.namedItem('phone');
const landlineField = contactForm.elements.namedItem('landline');
const extensionField = contactForm.elements.namedItem('extension');
const emailField = contactForm.elements.namedItem('email');
const captchaField = document.getElementById('capIn');
const consentField = contactForm.querySelector('.chk input[required]');
const capC = document.getElementById('capC');
const submitButton = contactForm.querySelector('button[type="submit"]');
const statusMessage = contactForm.querySelector('.ok');
const industryField = contactForm.elements.namedItem('industry');
const industryFeedback = document.getElementById('vt-feedback-industry');
const industryDetailField = contactForm.elements.namedItem('industry_detail');
const industryDetailFeedback = document.getElementById('vt-feedback-industry-detail');
const sizeFields = Array.from(contactForm.querySelectorAll('input[name="size"]'));
const sizeField = sizeFields[0];
const sizeFeedback = document.getElementById('vt-feedback-size');

const CAPTCHA_TTL_MS = 3 * 60 * 1000;
const CAPTCHA_EXPIRED = '驗證碼已過期，請輸入新的一組';
const CAPTCHA_INCORRECT = '驗證碼有誤，請輸入新的一組';
const FIELD_CHECK_DELAY_MS = 650;
let capV = '';
let capExpiresAt = 0;
let captchaExpiryTimer;

const fieldRules = new Map([
    [nameField, { check: () => nameField.value.trim() ? '' : '請輸入預約姓名' }],
    [phoneField, {
        success: '手機格式正確',
        format: normalizePhone,
        check(submitting) {
            const mobile = phoneField.value.trim();
            if (!mobile) {
                return submitting && !landlineField.value.trim() ? '請填寫手機或市話' : '';
            }
            return /^(?:09[0-9]{8}|\+[1-9][0-9]{6,14})$/.test(normalizePhone(mobile))
                ? '' : '手機格式有誤，例如 0912345678';
        }
    }],
    [landlineField, {
        success: '市話格式正確',
        format: normalizePhone,
        check() {
            const landline = landlineField.value.trim();
            return !landline || /^(?:0[2-8][0-9]{7,8}|\+[1-9][0-9]{6,14})$/.test(normalizePhone(landline))
                ? '' : '請輸入含區碼的完整市話，例如 0222773277';
        }
    }],
    [extensionField, {
        success: '分機格式正確',
        check() {
            const extension = extensionField.value.normalize('NFKC').trim();
            if (!extension) return '';
            if (!landlineField.value.trim()) return '請先填寫市話';
            return /^[0-9]{1,6}$/.test(extension) ? '' : '分機請填 1–6 位數字';
        }
    }],
    [emailField, {
        success: 'Email 格式正確',
        check: () => emailField.validity.typeMismatch ? 'Email 格式有誤，例如 name@example.com' : ''
    }],
    ...(industryField && industryFeedback ? [[industryField, {
        check: () => industryField.value ? '' : '請選擇產業類別'
    }]] : []),
    ...(industryDetailField && industryDetailFeedback ? [[industryDetailField, {
        check: () => industryField.value === '其他' && !industryDetailField.value.trim()
            ? '請輸入其他產業類別' : ''
    }]] : []),
    ...(sizeField && sizeFeedback ? [[sizeField, {
        check: () => sizeFields.some(option => option.checked) ? '' : '請選擇需求坪數'
    }]] : []),
    [captchaField, { success: '驗證碼正確', check: checkCaptcha }],
    [consentField, { check: () => consentField.checked ? '' : '請勾選同意個人資料使用' }]
]);

const fieldFeedback = new Map([
    [nameField, document.getElementById('vt-feedback-name')],
    [phoneField, document.getElementById('vt-feedback-phone')],
    [landlineField, document.getElementById('vt-feedback-landline')],
    [extensionField, document.getElementById('vt-feedback-extension')],
    [emailField, document.getElementById('vt-feedback-email')],
    ...(industryField && industryFeedback ? [[industryField, industryFeedback]] : []),
    ...(sizeField && sizeFeedback ? [[sizeField, sizeFeedback]] : []),
    [captchaField, document.getElementById('vt-feedback-captcha')],
    [consentField, document.getElementById('vt-feedback-consent')]
]);

if (industryDetailField) {
    if (industryDetailFeedback) fieldFeedback.set(industryDetailField, industryDetailFeedback);
    const detailGroup = document.getElementById('vt-industry-detail-group');
    const updateIndustryDetail = () => {
        const showDetail = industryField.value === '其他';
        detailGroup.hidden = !showDetail;
        industryDetailField.disabled = !showDetail;
        industryDetailField.required = showDetail;
        if (!showDetail && industryDetailFeedback) showFieldFeedback(industryDetailField, '');
    };
    industryField.addEventListener('change', updateIndustryDetail);
    contactForm.addEventListener('reset', () => setTimeout(updateIndustryDetail, 0));
    updateIndustryDetail();
}

const pendingFieldChecks = new Map();
for (const [field, rule] of fieldRules) {
    if (rule.success) {
        field.addEventListener('input', event => {
            if (event.isComposing) cancelFieldCheck(field);
            else scheduleFieldCheck(field);
        });
        field.addEventListener('compositionend', () => scheduleFieldCheck(field));
        field.addEventListener('blur', () => {
            cancelFieldCheck(field);
            if (field.value.trim()) validateField(field);
        });
    } else {
        const eventName = field === consentField || field === industryField || field === sizeField ? 'change' : 'input';
        for (const input of field === sizeField ? sizeFields : [field]) {
            input.addEventListener(eventName, () => showFieldFeedback(field, ''));
        }
    }
}
landlineField.addEventListener('input', () => {
    if (landlineField.value.trim() && !phoneField.value.trim()) showFieldFeedback(phoneField, '');
    if (extensionField.value.trim()) scheduleFieldCheck(extensionField);
});
contactForm.addEventListener('reset', () => {
    cancelPendingFieldChecks();
    for (const field of fieldRules.keys()) showFieldFeedback(field, '');
});
contactForm.noValidate = true;

function showFieldFeedback(field, error, success = '') {
    const feedback = fieldFeedback.get(field);
    const message = error || success;
    if (feedback.textContent !== message) feedback.textContent = message;
    feedback.classList.toggle('vt-valid', Boolean(success && !error));
    if (field === consentField) feedback.hidden = !message;
    else feedback.parentElement.classList.toggle('vt-invalid', Boolean(error));
    if (error) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
}

function cancelFieldCheck(field) {
    clearTimeout(pendingFieldChecks.get(field));
    pendingFieldChecks.delete(field);
}

function cancelPendingFieldChecks() {
    for (const timer of pendingFieldChecks.values()) clearTimeout(timer);
    pendingFieldChecks.clear();
}

function scheduleFieldCheck(field) {
    cancelFieldCheck(field);
    if (!field.value.trim()) {
        showFieldFeedback(field, '');
        return;
    }
    const rule = fieldRules.get(field);
    const error = rule.check(false);
    if (!error) {
        showFieldFeedback(field, '', rule.success);
        return;
    }
    if (field === captchaField && (error === CAPTCHA_EXPIRED || error === CAPTCHA_INCORRECT)) {
        validateField(field);
        return;
    }
    showFieldFeedback(field, '');
    pendingFieldChecks.set(field, setTimeout(() => {
        pendingFieldChecks.delete(field);
        if (field.value.trim()) validateField(field);
    }, FIELD_CHECK_DELAY_MS));
}

function validateField(field, submitting = false) {
    const rule = fieldRules.get(field);
    const error = rule.check(submitting);
    if (!error && rule.format) field.value = rule.format(field.value);
    if (field === captchaField && ((error === CAPTCHA_EXPIRED && Date.now() >= capExpiresAt) ||
        (error === CAPTCHA_INCORRECT && captchaField.value.trim()))) {
        drawCap();
    }
    showFieldFeedback(field, error, !error && field.value.trim() ? rule.success : '');
    return error;
}

function normalizePhone(value) {
    return value.normalize('NFKC').replace(/[\s()-]/g, '').replace(/^\+8860?/, '0');
}

function checkCaptcha() {
    if (Date.now() >= capExpiresAt) return CAPTCHA_EXPIRED;
    const entered = captchaField.value.normalize('NFKC').trim();
    if (!entered) {
        const feedback = fieldFeedback.get(captchaField).textContent;
        return feedback === CAPTCHA_EXPIRED || feedback === CAPTCHA_INCORRECT
            ? feedback : '請輸入圖中的驗證碼';
    }
    if (!/^[0-9]{4}$/.test(entered)) return '請輸入圖中的四位數字';
    return entered === capV ? '' : CAPTCHA_INCORRECT;
}

function drawCap() {
    cancelFieldCheck(captchaField);
    clearTimeout(captchaExpiryTimer);
    const context = capC.getContext('2d');
    capV = String(Math.floor(1000 + Math.random() * 9000));
    capExpiresAt = Date.now() + CAPTCHA_TTL_MS;
    captchaField.value = '';
    captchaExpiryTimer = setTimeout(() => {
        if (captchaField.value.trim() && Date.now() >= capExpiresAt) validateField(captchaField);
    }, CAPTCHA_TTL_MS);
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
    capC.onclick = () => {
        drawCap();
        showFieldFeedback(captchaField, '');
    };
}

contactForm.onsubmit = async event => {
    event.preventDefault();
    if (submitButton.disabled) return;

    cancelPendingFieldChecks();
    let firstInvalid;
    for (const field of fieldRules.keys()) {
        const error = validateField(field, true);
        if (error && !firstInvalid) firstInvalid = field;
    }
    if (firstInvalid) {
        firstInvalid.focus();
        return;
    }

    const mobile = phoneField.value.trim();
    const landline = landlineField.value.trim();
    const extension = extensionField.value.normalize('NFKC').trim();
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
    const industryDetail = values.industry_detail?.trim();
    if (values.industry === '其他' && industryDetail) values.industry = industryDetail;
    const landlineWithExtension = extension ? landline + ' #' + extension : landline;
    values.phone = [mobile, landlineWithExtension].filter(Boolean).join('、');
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
