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
const LAST_UPDATED = '2026-09-27';

// Plain description of what the app actually does with data. Keep it in sync
// with the code when features change (new permissions, new third parties).
const POLICY = {
  en: {
    title: 'Privacy policy',
    intro: 'Quran is an app for reading, listening to and learning the Quran. This page explains which data it uses, why, and how to delete it.',
    sections: [
      ['Your account', 'Email address, name and password (stored only as a secure hash). Used to sign you in and to send password-reset emails through our email provider (Mailtrap).'],
      ['Your practice', 'Reading progress, bookmarks, favourites, dhikr counts, streaks, goals, habits, and your Quran recitation results (score per word and the text recognised). Used to show your progress, schedule reviews and power the Journey, Garden and Circles features.'],
      ['Microphone', 'Only while you press the microphone in a learning exercise. Speech is turned into text by your phone\'s speech recognition service (Apple or Google), which may process audio on their servers under their own privacy policies. The app does not record or upload your audio; only the recognised text and its score are saved.'],
      ['Location', 'Your location is used on the device only: prayer times and the Qibla direction are calculated on your phone, and your coordinates are never sent to our server. The city and country shown in your profile are saved to your account. The "Ummah Pulse" shares your country anonymously.'],
      ['Camera', 'Used only for the AR Qibla view, on the device. No image is recorded or sent.'],
      ['Circles', 'If you join a circle, its members can see your name, your activity in the circle and your reflections.'],
      ['Notifications', 'Prayer and review reminders are scheduled locally on your phone.'],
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
    intro: 'Quran est une application pour lire, écouter et apprendre le Coran. Cette page explique quelles données elle utilise, pourquoi, et comment les supprimer.',
    sections: [
      ['Votre compte', 'Adresse e-mail, nom et mot de passe (conservé uniquement sous forme de hachage sécurisé). Utilisés pour vous connecter et pour envoyer les e-mails de réinitialisation du mot de passe via notre prestataire d\'e-mail (Mailtrap).'],
      ['Votre pratique', 'Progression de lecture, signets, favoris, compteurs de dhikr, séries, objectifs, habitudes, et résultats de vos récitations du Coran (score par mot et texte reconnu). Utilisés pour afficher votre progression, planifier les révisions et faire fonctionner le Parcours, le Jardin et les Cercles.'],
      ['Micro', 'Uniquement quand vous appuyez sur le micro dans un exercice. La parole est transformée en texte par le service de reconnaissance vocale de votre téléphone (Apple ou Google), qui peut traiter l\'audio sur ses serveurs selon sa propre politique de confidentialité. L\'application n\'enregistre ni n\'envoie votre voix : seuls le texte reconnu et son score sont conservés.'],
      ['Localisation', 'Votre position est utilisée uniquement sur le téléphone : les horaires de prière et la direction de la Qibla y sont calculés, et vos coordonnées ne sont jamais envoyées à notre serveur. La ville et le pays de votre profil sont enregistrés dans votre compte. Le « Pouls de l\'Oumma » partage votre pays de façon anonyme.'],
      ['Caméra', 'Utilisée uniquement pour la Qibla en réalité augmentée, sur le téléphone. Aucune image n\'est enregistrée ni envoyée.'],
      ['Cercles', 'Si vous rejoignez un cercle, ses membres voient votre nom, votre activité dans le cercle et vos réflexions.'],
      ['Notifications', 'Les rappels de prière et de révision sont programmés localement sur votre téléphone.'],
      ['Rapports d\'erreur', 'Quand l\'application rencontre une erreur, elle envoie à notre propre serveur le message d\'erreur, l\'endroit du code concerné, la version de l\'app et celle du système du téléphone — liés à votre compte si vous êtes connecté — pour que nous puissions la corriger. Aucune capture d\'écran, aucun contenu personnel.'],
      ['Ce que nous ne faisons pas', 'Pas de publicité, pas de vente ni de partage de données avec des annonceurs, pas de pistage par des tiers.'],
      ['Enfants (mode enfant)', 'Les enfants n\'ont pas de compte. Un parent peut créer jusqu\'à six profils sur son propre compte : un prénom, un avatar animal, et les leçons et étoiles de la Qaida de l\'enfant. Rien d\'autre n\'est demandé à l\'enfant, l\'espace enfants n\'a aucune fonction sociale et on n\'en sort qu\'avec la question des parents. Les profils sont supprimés avec le compte du parent, ou un par un depuis l\'Espace enfants.'],
      ['Une copie de vos données', 'Réglages → Exporter mes données vous donne un fichier (JSON) avec tout ce que le serveur conserve sur vous et les profils de vos enfants, que vous pouvez garder ou emporter ailleurs.'],
      ['Supprimer vos données', 'Réglages → Supprimer mon compte efface définitivement votre compte et toutes les données associées. Les cercles dont vous êtes propriétaire sont transmis à un autre membre, ou supprimés si vous êtes seul.'],
    ],
    contact: 'Contact',
    updated: 'Dernière mise à jour',
  },
};

export default function PrivacyScreen({ T, navigation }) {
  const { lang } = useLanguage();
  const p = POLICY[lang] || POLICY.en;

  return (
    <Page T={T} pad={false} scroll={false}>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Touchable onPress={() => navigation.goBack()} style={[styles.iconBtn, { borderColor: T.hairlineStrong }]}>
          <Ionicons name="arrow-back" size={20} color={T.ink} />
        </Touchable>
        <Reveal index={0}>
          <Ionicons name="shield-checkmark" size={34} color={T.accent} style={{ marginTop: 18 }} />
          <Text style={[styles.title, { color: T.ink }]}>{p.title}</Text>
          {lang === 'ar' && (
            <Text style={[styles.note, { color: T.muted }]}>النص العربي قيد الترجمة — English version below.</Text>
          )}
          <Text style={[styles.intro, { color: T.muted }]}>{p.intro}</Text>
        </Reveal>
        {p.sections.map(([heading, text], i) => (
          <Reveal key={heading} index={i + 1} delay={40} style={[styles.card, { backgroundColor: T.surface, borderColor: T.hairline }]}>
            <Text style={[styles.heading, { color: T.ink }]}>{heading}</Text>
            <Text style={[styles.text, { color: T.muted }]}>{text}</Text>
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
  note: { fontSize: 13, marginTop: 6 },
  intro: { fontSize: 15, lineHeight: 22, marginTop: 10, marginBottom: 8 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, marginTop: 12 },
  heading: { fontSize: 15, fontWeight: '700', marginBottom: 6 },
  text: { fontSize: 14, lineHeight: 21 },
  meta: { fontSize: 12, marginTop: 18 },
});
