// Shared translations for Header, Footer and Navigation
const sharedTranslations = {
    mn: {
        "nav-home": "Нүүр", "nav-trade": "Арилжаа", "nav-news": "Мэдээ", "nav-more": "ЦЭС",
        "nav-alpha": "Alpha Сигналууд", "nav-projects": "Шинэ төслүүд", "nav-knowledge": "Мэдлэг", "nav-programs": "Програм",
        "drop-alt": "Зах зээлийн хэрэгслүүд",
        "sig-title": "Сигналууд",
        "drop-major": "Гол хослолууд", "btn-login": "Нэвтрэх", "btn-reg": "Бүртгүүлэх",
        "btn-logout": "Гарах"
    },
    en: {
        "nav-home": "Home", "nav-trade": "Trade", "nav-news": "News", "nav-more": "MENU",
        "nav-alpha": "Alpha Signals", "nav-projects": "Projects", "nav-knowledge": "Knowledge", "nav-programs": "Programs",
        "drop-alt": "Market Tools",
        "sig-title": "Signals",
        "drop-major": "Major Pairs", "btn-login": "Login", "btn-reg": "Register",
        "btn-logout": "Logout"
    }
};

// Initialize window.translations if it doesn't exist yet
if (typeof window.translations === 'undefined') {
    window.translations = { mn: {}, en: {} };
}

// Merge shared translations into the global translations object
Object.keys(sharedTranslations).forEach(lang => {
    window.translations[lang] = { 
        ...sharedTranslations[lang], 
        ...window.translations[lang] 
    };
});

const headerHTML = `
<header id="site-header" class="site-header">
    <nav class="site-nav" aria-label="Үндсэн цэс">
        <a class="site-brand" href="/index.html" aria-label="MGL Signal нүүр">MGL<span>Signal</span></a>
        <div class="site-nav-links">
            <a href="/index.html" data-i18n="nav-home">Нүүр</a>
            <div class="site-dropdown dropdown">
                <button type="button"><span data-i18n="nav-trade">Арилжаа</span><span aria-hidden="true">⌄</span></button>
                <div class="site-dropdown-menu dropdown-menu">
                    <a href="/main_altcoin_tools.html" data-i18n="drop-alt">Зах зээлийн хэрэгслүүд</a>
                    <a href="/main_signals.html" data-i18n="sig-title">Сигналууд</a>
                    <a href="/main_alpha_signals.html" data-i18n="nav-alpha">Alpha Сигналууд</a>
                </div>
            </div>
            <a href="/main_news.html" data-i18n="nav-news">Мэдээ</a>
            <div class="site-dropdown dropdown">
                <button type="button" class="site-more-link"><span data-i18n="nav-more">Цэс</span><span aria-hidden="true">⌄</span></button>
                <div class="site-dropdown-menu dropdown-menu">
                    <a href="/main_about.html" data-i18n="foot-about">Бидний тухай</a>
                    <a href="/main_contact.html" data-i18n="foot-contact">Холбоо барих</a>
                    <a href="/main_New_projects.html" data-i18n="nav-projects">Шинэ төслүүд</a>
                    <a href="/main_programs.html" data-i18n="nav-programs">Програм</a>
                    <a href="/main_knowledge.html" data-i18n="nav-knowledge">Мэдлэг</a>
                </div>
            </div>
        </div>
        <div class="site-nav-actions">
            <button class="site-header-control site-accent-button" id="site-accent-toggle" type="button" aria-label="Өнгө солих" title="Өнгө солих">
                <span class="accent-dot" aria-hidden="true"></span>
            </button>
            <button class="site-header-control" id="site-theme-toggle" type="button" aria-label="Гэрэлтэй theme рүү солих" title="Гэрэлтэй theme рүү солих">
                <svg class="theme-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path></svg>
                <svg class="theme-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 15.4A8.6 8.6 0 0 1 8.6 3.8 8.8 8.8 0 1 0 20.2 15.4Z"></path></svg>
            </button>
            <button class="site-header-control site-language-button" id="site-language-toggle" type="button" aria-label="Switch to English">MN</button>
            <div class="site-auth-area">
                <div id="desktop-guest" class="site-desktop-auth">
                    <a class="site-login" href="/main_login.html"><span data-i18n="btn-login">Нэвтрэх</span></a>
                    <a class="site-register" href="/main_register.html" data-i18n="btn-reg">Бүртгүүлэх</a>
                </div>
                <div id="desktop-user" class="site-desktop-auth hidden">
                    <span id="user-display-name" class="site-user-name">User</span>
                    <button type="button" onclick="handleLogout()" data-i18n="btn-logout">Гарах</button>
                </div>
            </div>
            <button class="site-menu-button mobile-menu-button" type="button" aria-label="Цэс нээх" aria-expanded="false" aria-controls="site-mobile-menu">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"></path></svg>
            </button>
        </div>
        <div id="site-mobile-menu" class="site-mobile-menu mobile-menu hidden">
            <a href="/index.html" data-i18n="nav-home">Нүүр</a>
            <div class="site-mobile-trade-group">
                <button class="site-mobile-trade-toggle" type="button" aria-expanded="false" aria-controls="site-mobile-trade-menu">
                    <span data-i18n="nav-trade">Арилжаа</span><span aria-hidden="true">⌄</span>
                </button>
                <div id="site-mobile-trade-menu" class="site-mobile-trade-menu" hidden>
                    <a href="/main_altcoin_tools.html" data-i18n="drop-alt">Зах зээлийн хэрэгслүүд</a>
                    <a href="/main_signals.html" data-i18n="sig-title">Сигналууд</a>
                    <a href="/main_alpha_signals.html" data-i18n="nav-alpha">Alpha Сигналууд</a>
                </div>
            </div>
            <a href="/main_news.html" data-i18n="nav-news">Мэдээ</a>
            <a href="/main_New_projects.html" data-i18n="nav-projects">Шинэ төслүүд</a>
            <a href="/main_programs.html" data-i18n="nav-programs">Програм</a>
            <a href="/main_knowledge.html" data-i18n="nav-knowledge">Мэдлэг</a>
            <a href="/main_about.html" data-i18n="foot-about">Бидний тухай</a>
            <a href="/main_contact.html" data-i18n="foot-contact">Холбоо барих</a>
            <div id="mobile-guest" class="site-mobile-auth">
                <a href="/main_login.html" data-i18n="btn-login">Нэвтрэх</a>
                <a href="/main_register.html" data-i18n="btn-reg">Бүртгүүлэх</a>
            </div>
            <div id="mobile-user" class="site-mobile-user hidden">
                <span id="mobile-user-name">User</span>
                <button type="button" onclick="handleLogout()" data-i18n="btn-logout">Гарах</button>
            </div>
        </div>
    </nav>
</header>
`;

const SB_URL = "https://bsdkbxyjwjljximdxdst.supabase.co"; 
const SB_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJzZGtieHlqd2psanhpbWR4ZHN0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUzODg1MTQsImV4cCI6MjA5MDk2NDUxNH0.Qwfpd0cEaAKwlv5B-Uh0MlTLR-WH8qt19HHlTxUnUYs";
window.SUPABASE_API_KEY = SB_KEY;
window.supabaseClient = (typeof supabase !== 'undefined')
    ? supabase.createClient(SB_URL, SB_KEY)
    : null;

window.ensureSupabaseClient = async function() {
    if (window.supabaseClient) return window.supabaseClient;
    if (!window.__mglSupabasePromise) {
        window.__mglSupabasePromise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
            script.crossOrigin = 'anonymous';
            script.onload = () => {
                if (typeof supabase === 'undefined') {
                    reject(new Error('Supabase SDK could not be loaded'));
                    return;
                }
                window.supabaseClient = supabase.createClient(SB_URL, SB_KEY);
                resolve(window.supabaseClient);
            };
            script.onerror = () => reject(new Error('Supabase SDK could not be loaded'));
            document.head.appendChild(script);
        }).catch((error) => {
            window.__mglSupabasePromise = null;
            throw error;
        });
    }
    return window.__mglSupabasePromise;
};

window.getSupabaseSessionToken = async function() {
    await window.ensureSupabaseClient().catch(() => null);
    if (!window.supabaseClient) return null;
    const { data, error } = await window.supabaseClient.auth.getSession();
    if (error) return null;
    return data?.session?.access_token || null;
};


window.getSiteAccentColor = function() {
    return getComputedStyle(document.body).getPropertyValue('--site-accent').trim() || '#c5a059';
};

window.getSiteAccentRgba = function(opacity) {
    const rgb = getComputedStyle(document.body).getPropertyValue('--site-accent-rgb').trim() || '197, 160, 89';
    const alpha = Math.min(1, Math.max(0, Number(opacity)));
    return `rgba(${rgb}, ${alpha})`;
};

window.getSiteAccentButtonTextColor = function() {
    return getComputedStyle(document.body).getPropertyValue('--site-accent-on-btn').trim() || '#141106';
};

if (document.currentScript) {
    document.currentScript.insertAdjacentHTML('beforebegin', headerHTML);
}

(function initializeSiteTheme() {
    const themeKey = 'mgl-theme';
    const accentKey = 'mgl-accent';
    const themeButton = document.getElementById('site-theme-toggle');
    const accentButton = document.getElementById('site-accent-toggle');
    const accents = [
        { id: 'emerald', label: 'Emerald' },
        { id: 'blue', label: 'Blue' },
        { id: 'violet', label: 'Violet' },
        { id: 'cyan', label: 'Cyan' },
        { id: 'gold', label: 'Gold' }
    ];

    function applyAccent(accent, persist) {
        const selected = accents.find(option => option.id === accent) || accents[0];
        document.body.dataset.accent = selected.id;
        if (persist) localStorage.setItem(accentKey, selected.id);

        if (accentButton) {
            const language = localStorage.getItem('lang') === 'en' ? 'en' : 'mn';
            const label = language === 'en' ? 'Change accent color' : 'Өнгө солих';
            accentButton.title = `${label}: ${selected.label}`;
            accentButton.setAttribute('aria-label', `${label} (${selected.label})`);
        }

        window.dispatchEvent(new Event('mglaccentchange'));
    }

    function applyTheme(theme, persist) {
        const nextTheme = theme === 'light' ? 'light' : 'dark';
        document.body.dataset.theme = nextTheme;
        if (persist) localStorage.setItem(themeKey, nextTheme);

        let themeColor = document.querySelector('meta[name="theme-color"]');
        if (!themeColor) {
            themeColor = document.createElement('meta');
            themeColor.name = 'theme-color';
            document.head.appendChild(themeColor);
        }
        themeColor.content = nextTheme === 'light' ? '#F1F5F9' : '#05070a';

        if (themeButton) {
            const label = nextTheme === 'dark'
                ? (localStorage.getItem('lang') === 'en' ? 'Switch to light theme' : 'Гэрэлтэй theme рүү солих')
                : (localStorage.getItem('lang') === 'en' ? 'Switch to dark theme' : 'Харанхуй theme рүү солих');
            themeButton.setAttribute('aria-label', label);
            themeButton.title = label;
        }
    }

    applyTheme(localStorage.getItem(themeKey), false);
    applyAccent(localStorage.getItem(accentKey) || 'emerald', false);

    if (themeButton) {
        themeButton.addEventListener('click', () => {
            applyTheme(document.body.dataset.theme === 'dark' ? 'light' : 'dark', true);
        });
    }

    if (accentButton) {
        accentButton.addEventListener('click', () => {
            const currentIndex = accents.findIndex(option => option.id === document.body.dataset.accent);
            const next = accents[(currentIndex + 1) % accents.length];
            applyAccent(next.id, true);
        });
    }

    const languageButton = document.getElementById('site-language-toggle');
    if (languageButton) {
        languageButton.addEventListener('click', () => {
            const language = localStorage.getItem('lang') === 'en' ? 'mn' : 'en';
            if (typeof window.changeLang === 'function') window.changeLang(language);
            languageButton.textContent = language === 'en' ? 'EN' : 'MN';
            languageButton.setAttribute('aria-label', language === 'en' ? 'Монгол хэл рүү солих' : 'Англи хэл рүү солих');
            const menuButton = document.querySelector('.site-menu-button');
            if (menuButton) {
                const isOpen = menuButton.getAttribute('aria-expanded') === 'true';
                menuButton.setAttribute('aria-label', language === 'en'
                    ? (isOpen ? 'Close menu' : 'Open menu')
                    : (isOpen ? 'Цэс хаах' : 'Цэс нээх'));
            }
            if (themeButton) {
                const nextTheme = document.body.dataset.theme === 'dark'
                    ? (language === 'en' ? 'Switch to light theme' : 'Гэрэлтэй theme рүү солих')
                    : (language === 'en' ? 'Switch to dark theme' : 'Харанхуй theme рүү солих');
                themeButton.setAttribute('aria-label', nextTheme);
                themeButton.title = nextTheme;
            }
            if (accentButton) applyAccent(document.body.dataset.accent, false);
        });
    }
})();

window.handleLogout = async function() {
    try {
        if (window.supabaseClient) await window.supabaseClient.auth.signOut();
    } catch (err) {
        console.error("Supabase logout failed", err);
    } finally {
        try {
            const response = await fetch('/api/alpha-access', {
                method: 'DELETE',
                credentials: 'same-origin'
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
        } catch (err) {
            console.error("Alpha access cookie could not be cleared", err);
        }
        const clearSupabaseSession = (storage) => {
            const keysToRemove = [];
            for (let i = 0; i < storage.length; i++) {
                const key = storage.key(i);
                if (
                    key === 'user' ||
                    key === 'supabase.auth.token' ||
                    (key && key.toLowerCase().includes('clerk')) ||
                    (key && key.startsWith('__clerk')) ||
                    (key && key.startsWith('sb-') && key.includes('-auth-token'))
                ) {
                    keysToRemove.push(key);
                }
            }
            keysToRemove.forEach(key => storage.removeItem(key));
        };
        clearSupabaseSession(localStorage);
        clearSupabaseSession(sessionStorage);
        window.location.reload();
    }
};

window.changeLang = function(lang) {
    localStorage.setItem('lang', lang);
    
    if (typeof window.translations !== 'undefined') {
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            if (window.translations[lang] && window.translations[lang][key]) {
                el.innerHTML = window.translations[lang][key];
            }
        });
        document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
            const key = el.getAttribute('data-i18n-placeholder');
            if (window.translations[lang] && window.translations[lang][key]) {
                el.placeholder = window.translations[lang][key];
            }
        });
    }

    const languageButton = document.getElementById('site-language-toggle');
    if (languageButton) {
        languageButton.textContent = lang === 'en' ? 'EN' : 'MN';
        languageButton.setAttribute('aria-label', lang === 'en' ? 'Монгол хэл рүү солих' : 'Англи хэл рүү солих');
    }
    const menuButton = document.querySelector('.site-menu-button');
    if (menuButton) {
        const isOpen = menuButton.getAttribute('aria-expanded') === 'true';
        menuButton.setAttribute('aria-label', lang === 'en'
            ? (isOpen ? 'Close menu' : 'Open menu')
            : (isOpen ? 'Цэс хаах' : 'Цэс нээх'));
    }

    const themeButton = document.getElementById('site-theme-toggle');
    if (themeButton) {
        const nextTheme = document.body.dataset.theme === 'dark'
            ? (lang === 'en' ? 'Switch to light theme' : 'Гэрэлтэй theme рүү солих')
            : (lang === 'en' ? 'Switch to dark theme' : 'Харанхуй theme рүү солих');
        themeButton.setAttribute('aria-label', nextTheme);
        themeButton.title = nextTheme;
    }

    // Хэл солигдоход толгой хэсгийн spotlight маскийг давхар шинэчлэх
    if (typeof syncHeaderSpotlightText === 'function') syncHeaderSpotlightText();
}

async function checkUserLogin() {
    let userStr = null;
    try {
        const token = await window.getSupabaseSessionToken();
        if (!token) throw new Error("No Supabase session");

        const response = await fetch(`/api/session-profile?t=${Date.now()}`, {
            headers: { Authorization: `Bearer ${token}` },
            cache: 'no-store'
        });
        if (!response.ok) throw new Error("Supabase profile unavailable");
        const user = await response.json();
        localStorage.setItem('user', JSON.stringify(user));
        userStr = JSON.stringify(user);

        const lockOverlay = document.getElementById('lock-overlay');
        if (lockOverlay) {
            lockOverlay.remove();
            document.body.style.overflow = '';
        }
    } catch (err) {
        localStorage.removeItem('user');
        userStr = null;
    }

    const dGuest = document.getElementById('desktop-guest');
    const dUser = document.getElementById('desktop-user');
    const dName = document.getElementById('user-display-name');
    const mGuest = document.getElementById('mobile-guest');
    const mUser = document.getElementById('mobile-user');
    const mName = document.getElementById('mobile-user-name');

    if (userStr && userStr !== "undefined") {
        try {
            const user = JSON.parse(userStr);
            if (user.id === "21f19ae0-b35e-4984-b8dc-dc8e463b0155") {
            }
            const getStatusHTML = (username, type, expiresAt) => {
                const mType = (type || '').toLowerCase().trim();
                if (mType === 'alpha' && expiresAt) {
                    const now = new Date();
                    const expires = new Date(expiresAt);
                    if (expires > now) {
                        const diffDays = Math.ceil((expires - now) / (1000 * 60 * 60 * 24));
                        return `<span class="text-brand-gold flex items-center"><i class="fas fa-crown mr-1.5"></i> ALPHA: ${username} <span class="ml-1.5 opacity-70 text-[9px]">(${diffDays}d left)</span></span>`;
                    }
                }
                if (mType !== 'free') {
                    if (expiresAt) {
                        const expires = new Date(expiresAt);
                        if (!Number.isNaN(expires.getTime()) && expires <= new Date()) {
                            return `<span class="text-gray-400 flex items-center"><i class="fas fa-user-circle mr-1.5"></i> FREE: ${username}</span>`;
                        }
                    }
                    return `<span class="text-brand-gold flex items-center"><i class="fas fa-user-circle mr-1.5"></i> ${mType.toUpperCase()}: ${username}</span>`;
                }
                return `<span class="text-gray-400 flex items-center"><i class="fas fa-user-circle mr-1.5"></i> FREE: ${username}</span>`;
            };

            if(dGuest && dUser && dName) {
                dGuest.classList.add('hidden');
                dGuest.classList.remove('flex');
                dUser.classList.remove('hidden');
                dName.innerHTML = getStatusHTML(user.username, user.membership_type, user.membership_expires_at);
            }
            if(mGuest && mUser && mName) {
                mGuest.classList.add('hidden');
                mGuest.classList.remove('grid');
                mUser.classList.remove('hidden');
                mName.innerHTML = getStatusHTML(user.username, user.membership_type, user.membership_expires_at);
            }
        } catch (e) {
            console.error("Error parsing user data", e);
            localStorage.removeItem('user');
            userStr = null;
        }
    } 
    
    if (!userStr || userStr === "undefined") {
        if(dGuest && dUser) {
            dGuest.removex ? dGuest.classList.remove('hidden') : dGuest.classList.add('flex');
            dGuest.classList.remove('hidden');
            dGuest.classList.add('flex');
            dUser.classList.add('hidden');
        }
        if(mGuest && mUser) {
            mGuest.classList.remove('hidden');
            mGuest.classList.add('grid');
            mUser.classList.add('hidden');
        }
    }
    // Профайл солигдсоны дараа маскийг синхрончлох
    if (typeof syncHeaderSpotlightText === 'function') syncHeaderSpotlightText();
}

// ── БРО-ГИЙН ХЭЛНИЙ АВТОМАТ МАСК СИНХРОНЧЛОЛ (HEADER VERSION) ──
window.syncHeaderSpotlightText = function() {
    setTimeout(() => {
        document.querySelectorAll('nav .mgl-spotlight-text').forEach(el => {
            const visibleText = el.textContent.trim();
            if (visibleText) {
                el.setAttribute('data-text', visibleText);
            }
        });
    }, 60);
};

document.addEventListener('DOMContentLoaded', () => {
    const mobileMenuButton = document.querySelector('.mobile-menu-button');
    const mobileMenu = document.querySelector('.mobile-menu');
    const tradeMenuButton = document.querySelector('.site-mobile-trade-toggle');
    const tradeMenu = document.getElementById('site-mobile-trade-menu');
    const closeTradeMenu = () => {
        if (!tradeMenuButton || !tradeMenu) return;
        tradeMenu.hidden = true;
        tradeMenuButton.setAttribute('aria-expanded', 'false');
    };

    if (tradeMenuButton && tradeMenu) {
        tradeMenuButton.addEventListener('click', () => {
            const isOpening = tradeMenu.hidden;
            tradeMenu.hidden = !isOpening;
            tradeMenuButton.setAttribute('aria-expanded', String(isOpening));
        });
    }

    if (mobileMenuButton && mobileMenu) {
        mobileMenuButton.addEventListener('click', event => {
            event.stopImmediatePropagation();
            const isOpening = mobileMenu.classList.contains('hidden');
            mobileMenu.classList.toggle('hidden', !isOpening);
            mobileMenuButton.setAttribute('aria-expanded', String(isOpening));
            if (!isOpening) closeTradeMenu();
            const isEnglish = localStorage.getItem('lang') === 'en';
            mobileMenuButton.setAttribute('aria-label', isEnglish
                ? (isOpening ? 'Close menu' : 'Open menu')
                : (isOpening ? 'Цэс хаах' : 'Цэс нээх'));
        });
        mobileMenu.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                mobileMenu.classList.add('hidden');
                mobileMenuButton.setAttribute('aria-expanded', 'false');
                closeTradeMenu();
            });
        });
    }

    const savedLang = localStorage.getItem('lang') || 'mn';
    changeLang(savedLang);

    window.ensureSupabaseClient()
        .then((supabaseClient) => {
            supabaseClient.auth.onAuthStateChange(() => checkUserLogin());
            return checkUserLogin();
        })
        .catch(() => checkUserLogin());

    window.addEventListener('load', () => {
        checkUserLogin();
    }, { once: true });
    
    // Анх ачаалагдахад маскийг гүйлгэх
    window.syncHeaderSpotlightText();
});