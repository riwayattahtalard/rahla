// Renders the legal pages (privacy.html, delete-account.html) in FR / EN / AR.
// The privacy text comes from legal-data.js, generated from the app's own
// PrivacyScreen.js (see tools/sync-privacy.mjs), so both always match.
(() => {
  const LANGS = ['fr', 'en', 'ar'];
  const { contact, updated, policy } = window.RAHLA_LEGAL;
  const page = document.body.dataset.page;

  const UI = {
    fr: {
      back: '← Retour au site', updated: 'Dernière mise à jour', contact: 'Contact',
      del_title: 'Supprimer votre compte Rahla',
      del_intro: 'Vous pouvez supprimer votre compte et toutes les données associées à tout moment. La suppression est définitive.',
      del_app_h: 'Depuis l’application',
      del_app: ['Ouvrez Rahla et connectez-vous.', 'Allez dans Réglages.', 'Touchez « Supprimer mon compte » tout en bas, puis confirmez.'],
      del_mail_h: 'Sans l’application',
      del_mail: 'Écrivez-nous depuis l’adresse e-mail de votre compte en demandant la suppression. Nous la traitons sous 30 jours et vous confirmons par e-mail.',
      del_what_h: 'Ce qui est supprimé',
      del_what: 'Votre compte (e-mail, nom, mot de passe), toute votre pratique (progression, séries, XP, ligues, récitations, signets, dhikr, habitudes), les profils de vos enfants et leurs étoiles, vos réflexions et votre participation aux cercles. Les cercles dont vous êtes propriétaire sont transmis à un autre membre, ou supprimés si vous êtes seul.',
      del_keep_h: 'Ce qui est conservé',
      del_keep: 'Rien de personnel. Les sauvegardes quotidiennes du serveur sont effacées automatiquement après 14 jours au plus.',
      mail_subject: 'Suppression de mon compte Rahla',
      no_contact: 'Adresse de contact bientôt disponible.',
    },
    en: {
      back: '← Back to the site', updated: 'Last updated', contact: 'Contact',
      del_title: 'Delete your Rahla account',
      del_intro: 'You can delete your account and all associated data at any time. Deletion is permanent.',
      del_app_h: 'From the app',
      del_app: ['Open Rahla and sign in.', 'Go to Settings.', 'Tap “Delete my account” at the very bottom, then confirm.'],
      del_mail_h: 'Without the app',
      del_mail: 'Email us from your account’s email address asking for deletion. We handle it within 30 days and confirm by email.',
      del_what_h: 'What is deleted',
      del_what: 'Your account (email, name, password), all your practice (progress, streaks, XP, leagues, recitations, bookmarks, dhikr, habits), your children’s profiles and stars, your reflections and your circle memberships. Circles you own are passed to another member, or deleted if you are alone.',
      del_keep_h: 'What is kept',
      del_keep: 'Nothing personal. Daily server backups are erased automatically after 14 days at most.',
      mail_subject: 'Delete my Rahla account',
      no_contact: 'Contact address coming soon.',
    },
    ar: {
      back: '→ العودة إلى الموقع', updated: 'آخر تحديث', contact: 'التواصل',
      del_title: 'حذف حسابك في رحلة',
      del_intro: 'يمكنك حذف حسابك وكل البيانات المرتبطة به في أي وقت. الحذف نهائي.',
      del_app_h: 'من التطبيق',
      del_app: ['افتح رحلة وسجّل الدخول.', 'اذهب إلى الإعدادات.', 'اضغط «حذف حسابي» في الأسفل، ثم أكّد.'],
      del_mail_h: 'دون التطبيق',
      del_mail: 'راسلنا من البريد الإلكتروني المرتبط بحسابك وأطلب الحذف. نعالج الطلب خلال ٣٠ يومًا ونؤكّده لك بالبريد.',
      del_what_h: 'ما يُحذف',
      del_what: 'حسابك (البريد والاسم وكلمة المرور)، وكل ممارستك (التقدّم، السلاسل، النقاط، الدوريات، التلاوات، العلامات، الذكر، العادات)، وملفات أطفالك ونجومهم، وتأملاتك وعضويتك في الحلقات. تنتقل الحلقات التي تملكها إلى عضو آخر، أو تُحذف إن كنت وحدك فيها.',
      del_keep_h: 'ما يُحتفظ به',
      del_keep: 'لا شيء شخصي. تُمحى النسخ الاحتياطية اليومية على الخادم تلقائيًا بعد ١٤ يومًا على الأكثر.',
      mail_subject: 'حذف حسابي في رحلة',
      no_contact: 'عنوان التواصل متاح قريبًا.',
    },
  };

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const store = {
    get: () => { try { return localStorage.getItem('rahla-lang'); } catch (_e) { return null; } },
    set: (v) => { try { localStorage.setItem('rahla-lang', v); } catch (_e) { /* private mode */ } },
  };
  let lang = [new URLSearchParams(location.search).get('lang'), store.get()].find((l) => LANGS.includes(l)) || 'fr';

  const mail = (u) => (contact
    ? `<a href="mailto:${esc(contact)}?subject=${encodeURIComponent(u.mail_subject)}">${esc(contact)}</a>`
    : `<em>${esc(u.no_contact)}</em>`);

  function render() {
    const u = UI[lang];
    const p = policy[lang] || policy.en;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('.lang button').forEach((b) => b.classList.toggle('on', b.dataset.lang === lang));
    document.querySelector('.back').textContent = u.back;
    let html;
    if (page === 'privacy') {
      document.title = `${p.title} — Rahla`;
      html = `<h1>${esc(p.title)}</h1><p class="intro">${esc(p.intro)}</p>`
        + p.sections.map(([h, t]) => `<section><h2>${esc(h)}</h2><p>${esc(t)}</p></section>`).join('')
        + `<p class="meta">${esc(p.contact || u.contact)} : ${mail(u)}</p>`;
    } else {
      document.title = `${u.del_title} — Rahla`;
      html = `<h1>${esc(u.del_title)}</h1><p class="intro">${esc(u.del_intro)}</p>`
        + `<section><h2>${esc(u.del_app_h)}</h2><ol>${u.del_app.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></section>`
        + `<section><h2>${esc(u.del_mail_h)}</h2><p>${esc(u.del_mail)}</p><p class="mail">${mail(u)}</p></section>`
        + `<section><h2>${esc(u.del_what_h)}</h2><p>${esc(u.del_what)}</p></section>`
        + `<section><h2>${esc(u.del_keep_h)}</h2><p>${esc(u.del_keep)}</p></section>`;
    }
    html += `<p class="meta">${esc(u.updated)} : ${esc(updated)}</p>`;
    document.querySelector('main').innerHTML = html;
  }

  document.querySelectorAll('.lang button').forEach((b) => b.addEventListener('click', () => {
    lang = b.dataset.lang; store.set(lang); render();
  }));
  render();
})();
