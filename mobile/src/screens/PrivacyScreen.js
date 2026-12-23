import React from 'react';
import { Text, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Page } from '../theme';
import { Touchable, Reveal } from '../components/motion';
import { useLanguage } from '../context/LanguageContext';
import { FONTS } from '../fonts';

// ⚠️ Fill in before publishing: the address users write to about their data.
// The stores require a reachable contact in the privacy policy.
export const PRIVACY_CONTACT = '';
const LAST_UPDATED = '2026-12-24';

// Plain description of what the app actually does with data. Keep it in sync
// with the code when features change (new permissions, new third parties).
const POLICY = {
  en: {
    title: 'Privacy policy',
    intro: 'Rahla is an app for reading, listening to and learning the Quran. This page explains which data it uses, why, and how to delete it.',
    sections: [
      ['Your account', 'Email address, name and password (stored only as a secure hash). Used to sign you in and to send you a code to confirm your address or reset your password, through our email provider (Mailtrap). If you sign in with Google, Google gives us your name, your email address and an account identifier, nothing else. For each device you sign in on, we keep its name (for example "Pixel 7 · Android") and when it was last used, so you can see your signed-in devices and sign one out (Settings → Signed-in devices).'],
      ['Your practice', 'Reading progress, bookmarks, your notes on verses, favourites, dhikr counts, streaks, goals, habits, and your Quran recitation results (score per word and the text recognised), and the days you open the app. Used to show your progress, schedule reviews and power the Path (XP, streak, quests, leagues), the Garden and Circles, and to know how many people come back to the app. What you do while our server can\'t be reached stays on your phone until it can be sent; to never count it twice, the server keeps an identifier of each such request for 14 days.'],
      ['Microphone', 'Only while you press the microphone in a learning exercise. Your recitation is turned into text by our own speech-recognition server (a Quran model we host ourselves) or, when it is unavailable, by your phone\'s speech service (Google or Apple), which may process audio under its own privacy policy. On our server the recording is transcribed in memory and discarded at once: it is never stored or listened to. Only the recognised text and its score are saved.'],
      ['Location', 'Your location is used on the device only: prayer times and the Qibla direction are calculated on your phone, and your coordinates are never sent to our server. The city and country shown in your profile are saved to your account. The "Ummah Pulse" shares your country anonymously.'],
      ['Camera', 'Used only for the AR Qibla view, on the device. No image is recorded or sent.'],
      ['Circles', 'If you join a circle, its members can see your name, your activity in the circle, your reflections and the juz you take in a shared khatm. Members can report a reflection: we keep who reported it, when and why, so our team can review it and delete content that breaks the community rules. If you block someone, we keep that list to hide their reflections and activity from you.'],
      ['Notifications', 'Prayer, suhoor/iftar and review reminders are scheduled locally on your phone. To show our announcements (for example the start of Ramadan), the app asks our server from time to time for new messages, sending only your country and language: no identifier, no device token, no third-party push service.'],
      ['On your phone only', 'The figures you enter in the zakat calculators, the prayers you tick, your fasting log (including the reason for a missed fast, such as illness or menstruation), your Ramadan checklist, your reminder and playback settings (speed, sleep timer) stay on your phone and are never sent to our server.'],
      ['Error reports', 'When the app hits an error, it sends our own server the error message, where it happened in the code, the app version and your phone\'s system version — linked to your account if you are signed in — so we can fix it. No screenshots, no personal content.'],
      ['What we don\'t do', 'No advertising, no selling or sharing of data with advertisers, no third-party tracking.'],
      ['Children (kids mode)', 'Children have no account. A parent can create up to six child profiles on their own account: a first name, an animal avatar and the child\'s Qaida lessons and stars. Nothing else is asked of the child, the kids area has no social feature, and leaving it requires the parent gate. The profiles are deleted with the parent\'s account, or one by one from the Kids space.'],
      ['A copy of your data', 'Settings → Export my data gives you a file (JSON) with everything the server stores about you and your children\'s profiles, which you can keep or take elsewhere.'],
      ['Deleting your data', 'Settings → Delete my account permanently deletes your account and all associated data. Circles you own are passed to another member, or deleted if you are alone.'],
    ],
    contact: 'Contact',
    updated: 'Last updated',
  },
  fr: {
    title: 'Politique de confidentialité',
    intro: 'Rahla est une application pour lire, écouter et apprendre le Coran. Cette page explique quelles données elle utilise, pourquoi, et comment les supprimer.',
    sections: [
      ['Votre compte', 'Adresse e-mail, nom et mot de passe (conservé uniquement sous forme de hachage sécurisé). Utilisés pour vous connecter et pour vous envoyer un code de confirmation de votre adresse ou de réinitialisation du mot de passe, via notre prestataire d\'e-mail (Mailtrap). Si vous vous connectez avec Google, Google nous transmet votre nom, votre adresse e-mail et un identifiant de compte, rien d\'autre. Pour chaque appareil connecté, nous gardons son nom (par exemple « Pixel 7 · Android ») et sa date de dernière utilisation, pour que vous puissiez voir vos appareils connectés et en déconnecter un (Réglages → Appareils connectés).'],
      ['Votre pratique', 'Progression de lecture, signets, vos notes sur les versets, favoris, compteurs de dhikr, séries, objectifs, habitudes, résultats de vos récitations du Coran (score par mot et texte reconnu), et les jours où vous ouvrez l\'application. Utilisés pour afficher votre progression, planifier les révisions, faire fonctionner le Chemin (XP, série, quêtes, ligues), le Jardin et les Cercles, et savoir combien de personnes reviennent dans l\'application. Ce que vous faites pendant que notre serveur est injoignable reste sur votre téléphone jusqu\'à ce qu\'il puisse être envoyé ; pour ne jamais le compter deux fois, le serveur garde 14 jours un identifiant de chacune de ces requêtes.'],
      ['Micro', 'Uniquement quand vous appuyez sur le micro dans un exercice. Votre récitation est transformée en texte par notre propre serveur de reconnaissance vocale (un modèle coranique que nous hébergeons nous-mêmes) ou, s\'il est indisponible, par le service vocal de votre téléphone (Google ou Apple), qui peut traiter l\'audio selon sa propre politique de confidentialité. Sur notre serveur, l\'enregistrement est transcrit en mémoire puis effacé aussitôt : il n\'est jamais conservé ni écouté. Seuls le texte reconnu et son score sont conservés.'],
      ['Localisation', 'Votre position est utilisée uniquement sur le téléphone : les horaires de prière et la direction de la Qibla y sont calculés, et vos coordonnées ne sont jamais envoyées à notre serveur. La ville et le pays de votre profil sont enregistrés dans votre compte. Le « Pouls de l\'Oumma » partage votre pays de façon anonyme.'],
      ['Caméra', 'Utilisée uniquement pour la Qibla en réalité augmentée, sur le téléphone. Aucune image n\'est enregistrée ni envoyée.'],
      ['Cercles', 'Si vous rejoignez un cercle, ses membres voient votre nom, votre activité dans le cercle, vos réflexions et les juz que vous prenez dans un khatm collectif. Les membres peuvent signaler une réflexion : nous conservons qui l\'a signalée, quand et pourquoi, afin que notre équipe l\'examine et supprime les contenus contraires aux règles de la communauté. Si vous bloquez quelqu\'un, nous conservons cette liste pour vous masquer ses réflexions et son activité.'],
      ['Notifications', 'Les rappels de prière, de suhoor/iftar et de révision sont programmés localement sur votre téléphone. Pour afficher nos annonces (par exemple le début du Ramadan), l\'application demande de temps en temps à notre serveur s\'il y a de nouveaux messages, en envoyant seulement votre pays et votre langue : aucun identifiant, aucun jeton d\'appareil, aucun service de notification tiers.'],
      ['Seulement sur votre téléphone', 'Les montants saisis dans les calculs de la zakat, les prières que vous cochez, votre suivi du jeûne (y compris le motif d\'un jeûne manqué, comme la maladie ou les règles), votre liste du Ramadan, vos réglages de rappels et de lecture (vitesse, minuterie) restent sur votre téléphone et ne sont jamais envoyés à notre serveur.'],
      ['Rapports d\'erreur', 'Quand l\'application rencontre une erreur, elle envoie à notre propre serveur le message d\'erreur, l\'endroit du code concerné, la version de l\'app et celle du système du téléphone — liés à votre compte si vous êtes connecté — pour que nous puissions la corriger. Aucune capture d\'écran, aucun contenu personnel.'],
      ['Ce que nous ne faisons pas', 'Pas de publicité, pas de vente ni de partage de données avec des annonceurs, pas de pistage par des tiers.'],
      ['Enfants (mode enfant)', 'Les enfants n\'ont pas de compte. Un parent peut créer jusqu\'à six profils sur son propre compte : un prénom, un avatar animal, et les leçons et étoiles de la Qaida de l\'enfant. Rien d\'autre n\'est demandé à l\'enfant, l\'espace enfants n\'a aucune fonction sociale et on n\'en sort qu\'avec la question des parents. Les profils sont supprimés avec le compte du parent, ou un par un depuis l\'Espace enfants.'],
      ['Une copie de vos données', 'Réglages → Exporter mes données vous donne un fichier (JSON) avec tout ce que le serveur conserve sur vous et les profils de vos enfants, que vous pouvez garder ou emporter ailleurs.'],
      ['Supprimer vos données', 'Réglages → Supprimer mon compte efface définitivement votre compte et toutes les données associées. Les cercles dont vous êtes propriétaire sont transmis à un autre membre, ou supprimés si vous êtes seul.'],
    ],
    contact: 'Contact',
    updated: 'Dernière mise à jour',
  },
  ar: {
    title: 'سياسة الخصوصية',
    intro: 'رحلة تطبيق لقراءة القرآن والاستماع إليه وتعلّمه. توضّح هذه الصفحة البيانات التي يستخدمها، ولماذا، وكيف تحذفها.',
    sections: [
      ['حسابك', 'البريد الإلكتروني والاسم وكلمة المرور (تُحفظ فقط بصيغة مُعمّاة آمنة). تُستخدم لتسجيل دخولك ولإرسال رمز لتأكيد بريدك أو لإعادة تعيين كلمة المرور عبر مزوّد البريد لدينا (Mailtrap). إذا سجّلت الدخول عبر Google، يرسل إلينا Google اسمك وبريدك الإلكتروني ومعرّف حسابك فقط. لكل جهاز تسجّل الدخول منه نحتفظ باسمه (مثل «Pixel 7 · Android») وتاريخ آخر استخدام له، لتتمكن من رؤية أجهزتك المتصلة وفصل أيٍّ منها (الإعدادات ← الأجهزة المتصلة).'],
      ['ممارستك', 'تقدّم القراءة، والعلامات، وملاحظاتك على الآيات، والمفضلة، وعدّادات الذكر، والسلاسل، والأهداف، والعادات، ونتائج تلاواتك (درجة كل كلمة والنص المتعرَّف عليه)، والأيام التي تفتح فيها التطبيق. تُستخدم لعرض تقدّمك، وجدولة المراجعات، وتشغيل الطريق (النقاط، السلسلة، المهام، الدوريات) والحديقة والحلقات، ولمعرفة عدد من يعودون إلى التطبيق. ما تقوم به أثناء تعذّر الوصول إلى خادمنا يبقى على هاتفك حتى يمكن إرساله؛ ولكي لا يُحتسب مرتين يحتفظ الخادم بمعرّف لكل طلب من هذه الطلبات مدة 14 يومًا.'],
      ['الميكروفون', 'فقط عندما تضغط على الميكروفون في تمرين. تُحوَّل تلاوتك إلى نص عبر خادم التعرّف على الكلام الخاص بنا (نموذج قرآني نستضيفه بأنفسنا)، أو عند تعذّره عبر خدمة الكلام في هاتفك (Google أو Apple) التي قد تعالج الصوت وفق سياسة الخصوصية الخاصة بها. على خادمنا يُحوَّل التسجيل إلى نص في الذاكرة ثم يُحذف فورًا: لا يُخزَّن ولا يُستمع إليه أبدًا. لا يُحفظ إلا النص المتعرَّف عليه ودرجته.'],
      ['الموقع', 'يُستخدم موقعك على الهاتف فقط: تُحسب مواقيت الصلاة واتجاه القبلة على جهازك، ولا تُرسل إحداثياتك إلى خادمنا أبدًا. تُحفظ المدينة والبلد الظاهران في ملفك الشخصي في حسابك. ويشارك «نبض الأمة» بلدك دون الكشف عن هويتك.'],
      ['الكاميرا', 'تُستخدم فقط لعرض القبلة بالواقع المعزّز، على الجهاز. لا تُسجَّل أي صورة ولا تُرسل.'],
      ['الحلقات', 'إذا انضممت إلى حلقة، يرى أعضاؤها اسمك ونشاطك فيها وتأملاتك والأجزاء التي تأخذها في الختمة الجماعية. يمكن للأعضاء الإبلاغ عن تأمّل: نحتفظ بمن أبلغ ومتى ولماذا، ليراجعه فريقنا ويحذف ما يخالف قواعد المجتمع. وإذا حظرت أحدًا نحتفظ بهذه القائمة لنخفي عنك تأمّلاته ونشاطه.'],
      ['الإشعارات', 'تُجدوَل تذكيرات الصلاة والسحور والإفطار والمراجعة محليًا على هاتفك. ولعرض إعلاناتنا (مثل بداية رمضان) يسأل التطبيق خادمنا من حين لآخر عن رسائل جديدة، ولا يرسل إلا بلدك ولغتك: لا معرّف، ولا رمز جهاز، ولا خدمة إشعارات خارجية.'],
      ['على هاتفك فقط', 'المبالغ التي تُدخلها في حاسبات الزكاة، والصلوات التي تسجّلها، وسجلّ صيامك (بما في ذلك سبب الفطر كالمرض أو الحيض)، وقائمة رمضان، وإعدادات التذكير والتشغيل (السرعة، مؤقّت الإيقاف) تبقى على هاتفك ولا تُرسل إلى خادمنا أبدًا.'],
      ['تقارير الأخطاء', 'عند حدوث خطأ، يرسل التطبيق إلى خادمنا رسالة الخطأ، ومكان حدوثه في الشيفرة، وإصدار التطبيق، وإصدار نظام الهاتف — مرتبطةً بحسابك إن كنت مسجّل الدخول — لكي نصلحه. لا لقطات شاشة ولا محتوى شخصي.'],
      ['ما لا نفعله', 'لا إعلانات، ولا بيع أو مشاركة للبيانات مع المعلنين، ولا تتبّع من أطراف ثالثة.'],
      ['الأطفال (وضع الأطفال)', 'ليس للأطفال حسابات. يمكن للوالد إنشاء ما يصل إلى ستة ملفات أطفال في حسابه: اسم أول، وصورة حيوان، ودروس القاعدة ونجوم الطفل. لا يُطلب من الطفل شيء آخر، ولا توجد في مساحة الأطفال أي ميزة اجتماعية، ولا يُخرج منها إلا بسؤال الوالدين. تُحذف الملفات مع حساب الوالد، أو واحدًا تلو الآخر من مساحة الأطفال.'],
      ['نسخة من بياناتك', 'الإعدادات ← تصدير بياناتي يمنحك ملفًا (JSON) فيه كل ما يحفظه الخادم عنك وعن ملفات أطفالك، يمكنك الاحتفاظ به أو نقله.'],
      ['حذف بياناتك', 'الإعدادات ← حذف حسابي يحذف حسابك وكل البيانات المرتبطة به نهائيًا. تنتقل الحلقات التي تملكها إلى عضو آخر، أو تُحذف إن كنت وحدك فيها.'],
    ],
    contact: 'التواصل',
    updated: 'آخر تحديث',
  },
};

export default function PrivacyScreen({ T, navigation }) {
  const { lang } = useLanguage();
  const p = POLICY[lang] || POLICY.en;
  const rtl = lang === 'ar' ? { textAlign: 'right', writingDirection: 'rtl' } : null;

  return (
    <Page T={T} pad={false} scroll={false}>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Touchable onPress={() => navigation.goBack()} style={[styles.iconBtn, { borderColor: T.hairlineStrong }]}>
          <Ionicons name="arrow-back" size={20} color={T.ink} />
        </Touchable>
        <Reveal index={0}>
          <Ionicons name="shield-checkmark" size={34} color={T.accent} style={{ marginTop: 18 }} />
          <Text style={[styles.title, { color: T.ink }, rtl && { fontFamily: FONTS.arabic }, rtl]}>{p.title}</Text>
          <Text style={[styles.intro, { color: T.muted }, rtl]}>{p.intro}</Text>
        </Reveal>
        {p.sections.map(([heading, text], i) => (
          <Reveal key={heading} index={i + 1} delay={40} style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <Text style={[styles.heading, { color: T.ink }, rtl]}>{heading}</Text>
            <Text style={[styles.text, { color: T.muted }, rtl]}>{text}</Text>
          </Reveal>
        ))}
        {!!PRIVACY_CONTACT && (
          <Text style={[styles.meta, { color: T.muted }]}>{p.contact}: {PRIVACY_CONTACT}</Text>
        )}
        <Text style={[styles.meta, { color: T.subtle }]}>{p.updated}: {LAST_UPDATED}</Text>
      </ScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { padding: 22, paddingBottom: 60 },
  iconBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 30, fontFamily: FONTS.serifItalic, marginTop: 8 },
  intro: { fontSize: 15, lineHeight: 22, marginTop: 10, marginBottom: 8 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, marginTop: 12 },
  heading: { fontSize: 15, fontWeight: '700', marginBottom: 6 },
  text: { fontSize: 14, lineHeight: 21 },
  meta: { fontSize: 12, marginTop: 18 },
});
