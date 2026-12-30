// Footer specific translations
const footerTranslations = {
    mn: {
        "assistant-title": "AI зөвлөх",
        "assistant-greeting": "Сайн байна уу! MGL Signal-ийн үйлчилгээ, хэрэгслүүдийн талаар асуугаарай.",
        "assistant-disclaimer": "AI-ийн хариулт алдаатай байж болно. Арилжааны зөвлөгөө биш. Нууц мэдээлэл бүү оруул. Хөгжүүлэгчтэй шууд холбогдох: <a href=\"https://m.me/mglsignal\" target=\"_blank\" rel=\"noopener noreferrer\" class=\"text-brand-gold hover:underline\">Messenger</a>",
        "assistant-question-about": "MGL Signal гэж юу вэ?",
        "assistant-question-services": "Ямар үйлчилгээ, хэрэгслүүд байдаг вэ?",
        "assistant-question-plans": "Багц болон үнийн мэдээллийг хаанаас харах вэ?",
        "assistant-question-vanguard": "Vanguard сигналын тухай?",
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
        "assistant-question-vanguard": "How do I sign up for and use the Vanguard signal?",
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
<footer class="site-footer">
    <div class="footer-inner">
        <div class="footer-main">
            <section class="footer-brand-block" aria-label="MGL Signal">
                <div class="brand-row">
                    <a class="site-brand footer-brand" href="/index.html" aria-label="MGL Signal">MGL<span>Signal</span></a>
                    <nav class="social-links" aria-label="Social links">
                        <a href="https://www.facebook.com/share/1Dg7fcoaMu/" target="_blank" rel="noopener noreferrer" aria-label="Facebook" title="Facebook">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.7 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5H17V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3V10H7.5v3h2.8v8h3.4Z"></path></svg>
                        </a>
                        <a href="https://t.me/Crypto_sharing_world" target="_blank" rel="noopener noreferrer" aria-label="Telegram" title="Telegram">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21.5 4.3-3.2 15c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.3-8.4c.4-.3-.1-.5-.6-.2L5.7 12.9.8 11.4c-1.1-.3-1.1-1 .2-1.5L20.1 2.5c.9-.3 1.7.2 1.4 1.8Z"></path></svg>
                        </a>
                        <a href="https://www.youtube.com/@mglsignal" target="_blank" rel="noopener noreferrer" aria-label="YouTube" title="YouTube">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z"></path></svg>
                        </a>
                    </nav>
                </div>
                <p class="tagline" data-i18n="foot-tagline">Дэлхийн зах зээлийн хөдөлгөөнийг дата шинжилгээгээр түрүүлж мэдэр.</p>
            </section>

            <section>
                <h2 class="footer-heading" data-i18n="foot-links-title">Хурдан холбоос</h2>
                <ul class="footer-links">
                    <li><a href="/index.html" data-i18n="nav-home">Нүүр</a></li>
                    <li><a href="/maintool_gold.html" data-i18n="nav-forex">Форекс</a></li>
                    <li><a href="/main_signals.html" data-i18n="nav-crypto">Крипто</a></li>
                    <li><a href="/main_news.html" data-i18n="nav-news">Мэдээ</a></li>
                </ul>
            </section>

            <section>
                <h2 class="footer-heading" data-i18n="foot-about-title">Бидний тухай</h2>
                <ul class="footer-links single-column">
                    <li><a href="/main_about.html" data-i18n="foot-about">Танилцуулга</a></li>
                    <li><a href="/main_contact.html" data-i18n="foot-contact">Холбоо барих</a></li>
                </ul>
            </section>
        </div>

        <div class="footer-bottom">
            <p class="copyright" data-text="&copy; 2026 MGLSIGNAL.COM. ALL RIGHTS RESERVED.">&copy; 2026 MGLSIGNAL.COM. ALL RIGHTS RESERVED.</p>
            <nav class="legal-links" aria-label="Legal links">
                <a href="/main_privacy.html" data-i18n="privacy-page-title">Нууцлалын бодлого</a>
                <a href="/main_terms.html" data-i18n="terms-page-title">Үйлчилгээний нөхцөл</a>
                <a href="/main_risk.html" data-i18n="risk-page-title">Эрсдэлийн анхааруулга</a>
            </nav>
            <div id="site-assistant-container" class="site-assistant-container">
                <button id="site-assistant-toggle" class="assistant-toggle" type="button" data-i18n="assistant-title" aria-expanded="false" aria-controls="site-assistant-card">AI зөвлөх</button>
                <div id="site-assistant-card" class="assistant-card hidden">
                    <div class="assistant-card-head">
                        <h3 data-i18n="assistant-title">AI зөвлөх</h3>
                        <button id="site-assistant-close" type="button" aria-label="Close">×</button>
                    </div>
                    <section id="site-assistant-content" class="assistant-content" aria-label="MGL Signal AI assistant">
                        <div id="assistant-messages" class="assistant-messages" role="log" aria-live="polite" aria-relevant="additions">
                            <p data-i18n="assistant-greeting" class="assistant-greeting"></p>
                        </div>
                        <div id="assistant-suggestions" class="site-suggestions">
                            <button type="button" data-question-mn="MGL Signal гэж юу вэ?" data-question-en="What is MGL Signal?" data-i18n="assistant-question-about">MGL Signal гэж юу вэ?</button>
                            <button type="button" data-question-mn="Ямар үйлчилгээ, хэрэгслүүд байдаг вэ?" data-question-en="What services and tools are available?" data-i18n="assistant-question-services">Ямар үйлчилгээ, хэрэгслүүд байдаг вэ?</button>
                            <button type="button" data-question-mn="Багц болон үнийн мэдээллийг хаанаас харах вэ?" data-question-en="Where can I see plans and pricing?" data-i18n="assistant-question-plans">Багц болон үнийн мэдээллийг хаанаас харах вэ?</button>
                            <button type="button" data-question-mn="Vanguard сигналын тухай?" data-question-en="How do I sign up for and use the Vanguard signal?" data-i18n="assistant-question-vanguard">Vanguard сигналын тухай?</button>
                        </div>
                        <form id="site-assistant-form" class="assistant-form">
                            <label class="sr-only" for="site-assistant-input" data-i18n="assistant-placeholder">Асуултаа бичнэ үү...</label>
                            <textarea id="site-assistant-input" data-i18n-placeholder="assistant-placeholder" maxlength="1000" rows="2" required placeholder="Асуултаа бичнэ үү..."></textarea>
                            <button id="site-assistant-send" class="assistant-send" type="submit" data-i18n="assistant-send">Илгээх</button>
                        </form>
                        <p id="site-assistant-status" class="assistant-status" role="status" aria-live="polite"></p>
                        <p class="assistant-disclaimer" data-i18n="assistant-disclaimer"></p>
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