// Footer specific translations
const footerTranslations = {
    mn: {
        "assistant-title": "AI зөвлөх",
        "assistant-greeting": "Сайн байна уу! MGL Signal-ийн үйлчилгээ, хэрэгслүүдийн талаар асуугаарай.",
        "assistant-disclaimer": "AI-ийн хариулт алдаатай байж болно. Арилжааны зөвлөгөө биш. Нууц мэдээлэл бүү оруул. Хөгжүүлэгчтэй шууд холбогдох: <a href=\"https://m.me/mglsignal\" target=\"_blank\" rel=\"noopener noreferrer\" class=\"text-brand-gold hover:underline\">Messenger</a>",
        "assistant-question-about": "MGL Signal гэж юу вэ?",
        "assistant-question-services": "Ямар үйлчилгээ, хэрэгслүүд байдаг вэ?",
        "assistant-question-plans": "Багц болон үнийн мэдээллийг хаанаас харах вэ?",
        "assistant-placeholder": "Асуултаа бичнэ үү...",
        "assistant-send": "Илгээх",
        "assistant-loading": "Хариулт бэлдэж байна...",
        "assistant-error": "Одоогоор хариулах боломжгүй байна. Түр хүлээгээд дахин оролдоно уу.",
        "assistant-rate-limit": "Түр хязгаарт хүрлээ. Нэг минутын дараа дахин оролдоно уу.",
        "assistant-setup-error": "AI туслах одоогоор тохируулагдаагүй байна.",
        "foot-links-title": "Хурдан холбоос",
        "foot-about-title": "Бидний тухай",
        "foot-social-title": "Сошиал сувгууд",
        "foot-about": "Танилцуулга",
        "foot-contact": "Холбоо барих",
        "foot-tagline": "Дэлхийн зах зээлийн хөдөлгөөнийг <br> дата шинжилгээгээр түрүүлж мэдэр.",
        "privacy-page-title": "Нууцлалын бодлого",
        "terms-page-title": "Үйлчилгээний нөхцөл",
        "risk-page-title": "Эрсдэлийн анхааруулга",
        "nav-home": "Нүүр", "nav-forex": "Форекс", "nav-crypto": "Крипто", "nav-news": "Мэдээ"
    },
    en: {
        "assistant-title": "AI Assistant",
        "assistant-greeting": "Hi! Ask me about MGL Signal's services and tools.",
        "assistant-disclaimer": "AI can make mistakes. This is not trading advice. Do not share sensitive information. Contact the developer directly: <a href=\"https://m.me/mglsignal\" target=\"_blank\" rel=\"noopener noreferrer\" class=\"text-brand-gold hover:underline\">Messenger</a>",
        "assistant-question-about": "What is MGL Signal?",
        "assistant-question-services": "What services and tools are available?",
        "assistant-question-plans": "Where can I see plans and pricing?",
        "assistant-placeholder": "Type your question...",
        "assistant-send": "Send",
        "assistant-loading": "Preparing an answer...",
        "assistant-error": "I can't answer right now. Please wait a moment and try again.",
        "assistant-rate-limit": "You've reached the temporary limit. Please try again in one minute.",
        "assistant-setup-error": "The AI assistant is not configured yet.",
        "foot-links-title": "Fast Links",
        "foot-about-title": "About Us",
        "foot-social-title": "Social Links",
        "foot-about": "About",
        "foot-contact": "Contact",
        "foot-tagline": "Experience global market movements <br> with data intelligence.",
        "privacy-page-title": "Privacy Policy",
        "terms-page-title": "Terms of Service",
        "risk-page-title": "Risk Warning",
        "nav-home": "Home", "nav-forex": "Forex", "nav-crypto": "Crypto", "nav-news": "News"
    }
};

// Initialize window.translations if it doesn't exist yet
if (typeof window.translations === 'undefined') window.translations = { mn: {}, en: {} };

// Merge footer translations into the global object
Object.keys(footerTranslations).forEach(lang => {
    window.translations[lang] = { 
        ...footerTranslations[lang], 
        ...window.translations[lang] 
    };
});

const footerHTML = `
<footer class="bg-brand-dark-blue border-t border-brand-border">
    <div class="max-w-7xl mx-auto px-4 sm:px-6">
        <div class="grid grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-3 py-3 md:py-3.5">
            <div class="col-span-2 md:col-span-1">
                <div class="flex items-center justify-between md:block">
                    <span class="text-lg font-black tracking-tighter text-white md:mb-2">MGL<span class="text-brand-gold font-normal">Signal</span></span>
                    <div class="flex items-center gap-3 text-gray-400">
                        <a href="https://www.facebook.com/share/1Dg7fcoaMu/" target="_blank" rel="noopener noreferrer" aria-label="Facebook" class="hover:text-brand-gold transition text-sm"><i class="fab fa-facebook-f"></i></a>
                        <a href="https://t.me/Crypto_sharing_world" target="_blank" rel="noopener noreferrer" aria-label="Telegram" class="hover:text-brand-gold transition text-sm"><i class="fab fa-telegram-plane"></i></a>
                        <a href="https://www.youtube.com/@mglsignal" target="_blank" rel="noopener noreferrer" aria-label="YouTube" class="hover:text-brand-gold transition text-sm"><i class="fab fa-youtube"></i></a>
                    </div>
                </div>
                <p data-i18n="foot-tagline" class="text-gray-500 text-[11px] leading-relaxed mt-0.5">
                    Дэлхийн зах зээлийн хөдөлгөөнийг <br> дата шинжилгээгээр түрүүлж мэдэр.
                </p>
            </div>

            <div>
                <h3 data-i18n="foot-links-title" class="text-brand-gold text-[10px] font-bold uppercase tracking-[0.16em] mb-1.5">Хурдан холбоос</h3>
                <ul class="grid grid-cols-2 gap-x-3 gap-y-1 text-xs font-medium md:grid-cols-1 md:gap-y-0 md:space-y-1">
                    <li><a href="/index.html" data-i18n="nav-home" class="mgl-spotlight-text text-gray-400 hover:text-white transition">Нүүр</a></li>
                    <li><a href="#" data-i18n="nav-forex" class="mgl-spotlight-text text-gray-400 hover:text-white transition">Forex</a></li>
                    <li><a href="#" data-i18n="nav-crypto" class="mgl-spotlight-text text-gray-400 hover:text-white transition">Crypto</a></li>
                    <li><a href="/main_news.html" data-i18n="nav-news" class="mgl-spotlight-text text-gray-400 hover:text-white transition">Мэдээ</a></li>
                </ul>
            </div>

            <div>
                <h3 data-i18n="foot-about-title" class="text-brand-gold text-[10px] font-bold uppercase tracking-[0.16em] mb-1.5">Бидний тухай</h3>
                <ul class="space-y-1 text-xs font-medium">
                    <li><a href="/main_about.html" data-i18n="foot-about" class="mgl-spotlight-text text-gray-400 hover:text-white transition">Танилцуулга</a></li>
                    <li><a href="/main_contact.html" data-i18n="foot-contact" class="mgl-spotlight-text text-gray-400 hover:text-white transition">Холбоо барих</a></li>
                </ul>
            </div>
        </div>

        <div class="border-t border-brand-border/70 py-2 flex flex-col sm:flex-row justify-between items-center gap-2">
            <p class="mgl-spotlight-text text-[9px] text-gray-500 font-medium tracking-wider uppercase" data-text="&copy; 2026 MGLSIGNAL.COM. ALL RIGHTS RESERVED.">
                &copy; 2026 MGLSIGNAL.COM. ALL RIGHTS RESERVED.
            </p>
            
            <div class="flex flex-wrap justify-center gap-x-4 gap-y-1 text-[9px] font-bold uppercase tracking-wider">
                <a href="main_privacy.html" data-i18n="privacy-page-title" class="mgl-spotlight-text text-gray-600 hover:text-brand-gold transition">Privacy Policy</a>
                <a href="main_terms.html" data-i18n="terms-page-title" class="mgl-spotlight-text text-gray-600 hover:text-brand-gold transition">Terms of Service</a>
                <a href="main_risk.html" data-i18n="risk-page-title" class="mgl-spotlight-text text-gray-600 hover:text-brand-gold transition">Risk Warning</a>
            </div>
            <div id="site-assistant-container" class="relative z-50 shrink-0">
                <button id="site-assistant-toggle" type="button" data-i18n="assistant-title" aria-expanded="false" aria-controls="site-assistant-card" class="rounded-full bg-brand-gold px-3 py-1.5 text-[10px] font-black text-black shadow-lg transition-transform hover:scale-105">
                    AI зөвлөх
                </button>
                <div id="site-assistant-card" class="hidden absolute bottom-10 right-0 bg-brand-dark-blue border border-brand-border rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-300 flex flex-col" style="width:min(85vw,24rem);max-height:min(80vh,620px)">
                    <div class="bg-brand-gold/10 p-4 border-b border-brand-border flex justify-between items-center shrink-0">
                        <h3 data-i18n="assistant-title" class="text-[10px] font-black uppercase tracking-widest text-brand-gold">AI Assistant</h3>
                        <button id="site-assistant-close" type="button" aria-label="Close" class="text-gray-500 hover:text-white transition">
                            <i class="fas fa-times text-xs" aria-hidden="true"></i>
                        </button>
                    </div>
                    <section id="site-assistant-content" class="p-3 overflow-y-auto" aria-label="MGL Signal AI assistant">
                        <div id="assistant-messages" role="log" aria-live="polite" aria-relevant="additions" class="space-y-3 overflow-y-auto max-h-56 mb-3">
                            <p data-i18n="assistant-greeting" class="text-xs text-gray-200 leading-relaxed whitespace-pre-wrap"></p>
                        </div>
                        <div id="assistant-suggestions" class="flex flex-wrap gap-2 mb-3">
                            <button type="button" data-question-mn="MGL Signal гэж юу вэ?" data-question-en="What is MGL Signal?" class="rounded-full border border-brand-border px-2.5 py-1 text-[10px] text-gray-300 hover:border-brand-gold hover:text-brand-gold" data-i18n="assistant-question-about">What is MGL Signal?</button>
                            <button type="button" data-question-mn="Ямар үйлчилгээ, хэрэгслүүд байдаг вэ?" data-question-en="What services and tools are available?" class="rounded-full border border-brand-border px-2.5 py-1 text-[10px] text-gray-300 hover:border-brand-gold hover:text-brand-gold" data-i18n="assistant-question-services">What services and tools are available?</button>
                            <button type="button" data-question-mn="Багц болон үнийн мэдээллийг хаанаас харах вэ?" data-question-en="Where can I see plans and pricing?" class="rounded-full border border-brand-border px-2.5 py-1 text-[10px] text-gray-300 hover:border-brand-gold hover:text-brand-gold" data-i18n="assistant-question-plans">Where can I see plans and pricing?</button>
                        </div>
                        <form id="site-assistant-form" class="flex gap-2">
                            <label class="sr-only" for="site-assistant-input" data-i18n="assistant-placeholder">Type your question...</label>
                            <textarea id="site-assistant-input" data-i18n-placeholder="assistant-placeholder" maxlength="1000" rows="2" required class="min-w-0 flex-1 resize-none rounded-lg border border-brand-border bg-brand-dark px-3 py-2 text-xs text-white placeholder-gray-500 focus:border-brand-gold focus:outline-none" placeholder="Type your question..."></textarea>
                            <button id="site-assistant-send" type="submit" data-i18n="assistant-send" class="self-end rounded-lg bg-brand-gold px-3 py-2 text-[10px] font-black text-black hover:bg-white disabled:cursor-not-allowed disabled:opacity-50">Send</button>
                        </form>
                        <p id="site-assistant-status" role="status" aria-live="polite" class="mt-2 min-h-4 text-[10px] text-gray-400"></p>
                        <p data-i18n="assistant-disclaimer" class="mt-1 text-[9px] leading-relaxed text-gray-500"></p>
                    </section>
                </div>
            </div>
        </div>
    </div>
</footer>
`;

// Insert the HTML right before the <script> tag for footer.js
if (document.currentScript) {
    document.currentScript.insertAdjacentHTML('beforebegin', footerHTML);
}

const assistantToggle = document.getElementById('site-assistant-toggle');
const assistantCard = document.getElementById('site-assistant-card');
const assistantClose = document.getElementById('site-assistant-close');
const assistantForm = document.getElementById('site-assistant-form');
const assistantInput = document.getElementById('site-assistant-input');
const assistantSend = document.getElementById('site-assistant-send');
const assistantMessagesEl = document.getElementById('assistant-messages');
const assistantStatus = document.getElementById('site-assistant-status');
const assistantConversation = [];
const MAX_ASSISTANT_MESSAGES = 8;
let assistantStatusKey = '';

assistantToggle.addEventListener('click', () => {
    const isOpening = assistantCard.classList.contains('hidden');
    assistantCard.classList.toggle('hidden');
    assistantToggle.setAttribute('aria-expanded', String(isOpening));
    if (isOpening) assistantInput.focus();
});

assistantClose.addEventListener('click', () => {
    assistantCard.classList.add('hidden');
    assistantToggle.setAttribute('aria-expanded', 'false');
    assistantToggle.focus();
});

function currentAssistantLanguage() {
    return localStorage.getItem('lang') === 'en' ? 'en' : 'mn';
}

function assistantTranslation(key) {
    const lang = currentAssistantLanguage();
    return window.translations?.[lang]?.[key] || window.translations?.en?.[key] || key;
}

function setAssistantStatus(key) {
    assistantStatusKey = key;
    assistantStatus.textContent = key ? assistantTranslation(key) : '';
}

function getSafeAssistantUrl(candidate) {
    try {
        const url = new URL(candidate);
        if (
            url.protocol !== 'https:' ||
            !['mglsignal.com', 'www.mglsignal.com'].includes(url.hostname.toLowerCase()) ||
            url.username ||
            url.password
        ) {
            return null;
        }
        return url.href;
    } catch {
        return null;
    }
}

function appendAssistantAnswer(bubble, text) {
    const linkPattern = /\[([^\]]*)\]\((https:\/\/[^)\s]+)\)|(https:\/\/(?:www\.)?mglsignal\.com(?![A-Za-z0-9.-])(?:\/[^\s<]*)?)/gi;
    let cursor = 0;
    let match;

    while ((match = linkPattern.exec(text)) !== null) {
        bubble.appendChild(document.createTextNode(text.slice(cursor, match.index)));

        const isMarkdownLink = match[2] !== undefined;
        const label = isMarkdownLink ? match[1].trim() : '';
        let candidate = isMarkdownLink ? match[2] : match[3];
        let trailingPunctuation = '';
        if (!isMarkdownLink) {
            const trailingMatch = candidate.match(/[.,!?;:)\]}]+$/);
            if (trailingMatch) {
                trailingPunctuation = trailingMatch[0];
                candidate = candidate.slice(0, -trailingPunctuation.length);
            }
        }

        const href = getSafeAssistantUrl(candidate);
        if (!href) {
            bubble.appendChild(document.createTextNode(match[0]));
        } else {
            const link = document.createElement('a');
            link.href = href;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.className = 'text-brand-gold underline underline-offset-2 break-all hover:text-white';
            link.textContent = label || candidate;
            bubble.appendChild(link);
            if (trailingPunctuation) {
                bubble.appendChild(document.createTextNode(trailingPunctuation));
            }
        }

        cursor = match.index + match[0].length;
    }

    bubble.appendChild(document.createTextNode(text.slice(cursor)));
}

function addAssistantMessage(role, text) {
    const bubble = document.createElement('p');
    bubble.className = role === 'user'
        ? 'ml-auto max-w-[90%] rounded-lg bg-brand-gold/15 px-3 py-2 text-xs text-white whitespace-pre-wrap'
        : 'max-w-[90%] rounded-lg border border-brand-border bg-brand-dark px-3 py-2 text-xs text-gray-200 whitespace-pre-wrap';
    if (role === 'model') {
        appendAssistantAnswer(bubble, text);
    } else {
        bubble.textContent = text;
    }
    assistantMessagesEl.appendChild(bubble);
    assistantMessagesEl.scrollTop = assistantMessagesEl.scrollHeight;
}

document.querySelectorAll('#assistant-suggestions button').forEach(button => {
    button.addEventListener('click', () => {
        assistantInput.value = currentAssistantLanguage() === 'en'
            ? button.dataset.questionEn
            : button.dataset.questionMn;
        assistantForm.requestSubmit();
    });
});

assistantForm.addEventListener('submit', async event => {
    event.preventDefault();
    const message = assistantInput.value.trim();
    if (!message || assistantSend.disabled) return;

    assistantConversation.push({ role: 'user', text: message });
    while (assistantConversation.length > MAX_ASSISTANT_MESSAGES) assistantConversation.splice(0, 2);
    addAssistantMessage('user', message);
    document.getElementById('assistant-suggestions').classList.add('hidden');
    assistantInput.value = '';
    assistantSend.disabled = true;
    assistantInput.disabled = true;
    setAssistantStatus('assistant-loading');

    try {
        const response = await fetch('/api/site-assistant', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ messages: assistantConversation.slice(-8) })
        });
        const result = await response.json();
        if (!response.ok) {
            const errorKey = response.status === 429
                ? 'assistant-rate-limit'
                : result.error === 'not_configured' ? 'assistant-setup-error' : 'assistant-error';
            assistantConversation.pop();
            setAssistantStatus(errorKey);
            return;
        }

        if (typeof result.answer !== 'string' || !result.answer.trim()) {
            assistantConversation.pop();
            setAssistantStatus('assistant-error');
            return;
        }

        assistantConversation.push({ role: 'model', text: result.answer });
        while (assistantConversation.length > MAX_ASSISTANT_MESSAGES) assistantConversation.splice(0, 2);
        addAssistantMessage('model', result.answer);
        setAssistantStatus('');
    } catch (error) {
        console.error('Site assistant request failed:', error);
        assistantConversation.pop();
        setAssistantStatus('assistant-error');
    } finally {
        assistantSend.disabled = false;
        assistantInput.disabled = false;
        if (!assistantCard.classList.contains('hidden')) assistantInput.focus();
    }
});

// ── БРО-ГИЙН ОЛОН ХЭЛНИЙ АВТОМАТ МАСК ЗАЛЬ (DYNAMICS SPOTLIGHT) ──
// Орчуулга хийгдэж үг солигдсоны дараа CSS-ийн data-text атрибутыг шинэ үгээр нь автомат сольдог функц
function syncSpotlightDataText() {
    setTimeout(() => {
        document.querySelectorAll('.mgl-spotlight-text[data-i18n]').forEach(el => {
            const currentVisibleText = el.textContent.trim();
            if (currentVisibleText) {
                el.setAttribute('data-text', currentVisibleText);
            }
        });
    }, 50); // Орчуулга бүрэн хийгдэж дуусахыг 50ms хүлээх хугацаа
}

// Хуудас анх ачаалагдахад ажиллуулах
document.addEventListener('DOMContentLoaded', syncSpotlightDataText);

// Хэрэв глобал хэл солих функц дуудагдвал давхар ажиллуулж маскийг шинэчилнэ
const originalFooterChangeLang = window.changeLang;
window.changeLang = function(lang) {
    if (originalFooterChangeLang) originalFooterChangeLang(lang);
    syncSpotlightDataText();
    if (assistantStatusKey) assistantStatus.textContent = assistantTranslation(assistantStatusKey);
};