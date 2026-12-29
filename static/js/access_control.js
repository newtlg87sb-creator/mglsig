/**
 * Access Control Script - MGL Signal
 * Paid chart access is checked against the current Supabase session and profile.
 */
(async function() {
    const currentPage = window.location.pathname.split('/').pop();
    const requiredMemberships = {
        'data.html': ['alpha'],
        'main_chart.html': ['alpha'],
        'signal_paidsignal1.html': ['alpha', 'beta'],
        'signal_paidsignal2.html': ['alpha', 'gamma'],
        'signal_vanguard.html': ['alpha', 'delta', 'epsilon']
    };
    const allowedMemberships = requiredMemberships[currentPage];
    if (!allowedMemberships) return;

    const overlay = document.createElement('div');
    overlay.id = 'lock-overlay';
    overlay.style.cssText = [
        'position:fixed',
        'inset:0',
        'z-index:99999',
        'display:flex',
        'align-items:center',
        'justify-content:center',
        'padding:24px',
        'background:rgba(5,7,10,.97)',
        'color:#fff',
        'font:600 16px sans-serif',
        'text-align:center'
    ].join(';');
    overlay.textContent = 'Гишүүний эрхийг шалгаж байна...';
    document.body.appendChild(overlay);

    function denyAccess(destination, message) {
        overlay.textContent = message;
        window.setTimeout(() => window.location.replace(destination), 900);
    }

    try {
        const accessToken = await window.getSupabaseSessionToken();
        if (!accessToken) {
            denyAccess('/main_login.html', 'Энэ хуудсыг үзэхийн тулд нэвтэрнэ үү.');
            return;
        }

        const profileResponse = await fetch(`/api/session-profile?t=${Date.now()}`, {
            headers: { Authorization: `Bearer ${accessToken}` },
            cache: 'no-store'
        });
        if (profileResponse.status === 401) {
            denyAccess('/main_login.html', 'Энэ хуудсыг үзэхийн тулд нэвтэрнэ үү.');
            return;
        }
        if (!profileResponse.ok) throw new Error('Unable to load membership profile');
        const profile = await profileResponse.json();

        const membershipTypes = Array.isArray(profile?.membership_types)
            ? profile.membership_types.map((plan) => String(plan).toLowerCase())
            : [];
        const currentType = String(profile?.membership_type || '').toLowerCase();
        if (currentType !== 'free' && !membershipTypes.includes(currentType)) {
            membershipTypes.push(currentType);
        }
        const planExpirations = profile?.plan_expires_at && typeof profile.plan_expires_at === 'object'
            ? profile.plan_expires_at
            : {};
        const fallbackExpiration = profile?.membership_expires_at
            ? Date.parse(profile.membership_expires_at)
            : null;
        const now = Date.now();
        const alphaExpiration = planExpirations.alpha
            ? Date.parse(planExpirations.alpha)
            : fallbackExpiration;
        const alphaActive = membershipTypes.includes('alpha') &&
            (alphaExpiration === null || (Number.isFinite(alphaExpiration) && alphaExpiration > now));
        if (alphaActive) {
            for (const plan of ['beta', 'gamma', 'delta', 'epsilon']) {
                if (!membershipTypes.includes(plan)) membershipTypes.push(plan);
            }
        }
        const activeMemberships = allowedMemberships.filter((plan) => {
            if (!membershipTypes.includes(plan)) return false;
            const planExpiration = planExpirations[plan]
                ? Date.parse(planExpirations[plan])
                : fallbackExpiration;
            return planExpiration === null || (Number.isFinite(planExpiration) && planExpiration > now);
        });

        if (activeMemberships.length === 0) {
            denyAccess(
                '/main_pricing.html',
                'Энэ хуудсыг үзэхэд тохирох төлбөртэй багц шаардлагатай.'
            );
            return;
        }

        overlay.remove();
    } catch (error) {
        console.error('[ACCESS CONTROL ERROR] Unable to verify paid page access:', error);
        denyAccess('/main_login.html', 'Гишүүний эрхийг шалгаж чадсангүй. Дахин нэвтэрнэ үү.');
    }
})();

document.addEventListener('DOMContentLoaded', function() {
    // Disable right-click context menu
    document.addEventListener('contextmenu', function(e) {
        e.preventDefault();
    });

    // Disable text selection
    document.body.style.userSelect = 'none';
    document.body.style.webkitUserSelect = 'none'; // For Safari
    document.body.style.mozUserSelect = 'none';    // For Firefox
    document.body.style.msUserSelect = 'none';     // For Internet Explorer/Edge

    // Disable common copy/cut/paste keyboard shortcuts
    document.addEventListener('keydown', function(e) {
        // Disable F12 (developer tools)
        if (e.key === 'F12' || e.keyCode === 123) {
            e.preventDefault();
        }

        // Disable Ctrl+C (copy), Ctrl+X (cut), Ctrl+U (view source)
        if (e.ctrlKey && (e.key === 'c' || e.key === 'u' || e.key === 'x')) {
            e.preventDefault();
        }
        
        // Disable Ctrl+Shift+I (developer tools)
        if (e.ctrlKey && e.shiftKey && e.key === 'I') {
            e.preventDefault();
        }
    });
});