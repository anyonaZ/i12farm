// Privacy notice, terms and conditions, and data protection policy, in both
// languages. DRAFTS written in December 2026 for the pilot, grounded in Kenya's
// Data Protection Act 2019 and its 2021 regulations, the ODPC guidance notes,
// the Consumer Protection Act 2012 and the Computer Misuse and Cybercrimes Act
// 2018. A Kenyan advocate must review them before launch.
//
// To finish them:
//   1. Fill in ORG below (every "[…]" is shown highlighted on the pages).
//   2. Set DRAFT to false once the advocate has signed off.
//   3. Change UPDATED, and bump CONSENT_VERSION in src/domains/identity/actions.ts,
//      whenever the meaning of a document changes.
export const UPDATED = '2026-12-12';
export const DRAFT = true;
export const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? '';

/** Everything a lawyer or the business still has to fill in. */
export const ORG = {
  name: '[COMPANY LEGAL NAME]',
  regNo: '[COMPANY REGISTRATION NUMBER]',
  address: '[PHYSICAL ADDRESS, TOWN]',
  postal: '[P.O. BOX, POSTAL CODE]',
  email: CONTACT || '[CONTACT EMAIL]',
  phone: '[CONTACT PHONE]',
  dpoName: '[DATA PROTECTION OFFICER NAME]',
  dpoEmail: '[DPO EMAIL]',
  dpoPhone: '[DPO PHONE]',
  odpcNo: '[ODPC REGISTRATION NUMBER]',
  dbRegion: '[NEON DATABASE REGION]',
  mailProvider: '[EMAIL PROVIDER]',
};

/** Matches the "[…]" placeholders so the page can highlight them. */
export const PLACEHOLDER = /(\[[A-Z][A-Z0-9 ,./&-]*\])/;

export interface LegalSection {
  heading: string;
  /** Paragraphs; "- " at the start makes a bullet (consecutive bullets form one list). */
  body: string[];
}

export type LegalDoc = { title: string; intro: string; sections: LegalSection[] };
export type LegalDocs = Record<'en' | 'sw', LegalDoc>;

const who = `${ORG.name} (company number ${ORG.regNo}), trading as i12farm, ${ORG.address}, ${ORG.postal}`;
const whoSw = `${ORG.name} (nambari ya kampuni ${ORG.regNo}), inayofanya biashara kama i12farm, ${ORG.address}, ${ORG.postal}`;
const dpo = `${ORG.dpoName}, ${ORG.dpoEmail}, ${ORG.dpoPhone}`;

// ---------------------------------------------------------------------------
// Privacy notice (what users read: s.29 Data Protection Act 2019)
// ---------------------------------------------------------------------------

export const PRIVACY: LegalDocs = {
  en: {
    title: 'Privacy notice',
    intro:
      'i12farm helps buyers find farms, and helps farms sell, get paid, advertise and reach vets. This notice explains, in plain words, what we keep about you, why, who sees it, where it is stored, how long we keep it, and how you can see, change or delete it. It follows Kenya’s Data Protection Act 2019.',
    sections: [
      {
        heading: '1. Who we are',
        body: [
          `i12farm is run by ${who}. We decide how your personal data is used, so the law calls us the “data controller”.`,
          `- Registered with the Office of the Data Protection Commissioner (ODPC): ${ORG.odpcNo}`,
          `- Data protection officer: ${dpo}`,
          `- General contact: ${ORG.email}, ${ORG.phone}`,
        ],
      },
      {
        heading: '2. What we collect',
        body: [
          '- Your account: name, phone number, email address, password (stored only as a scrambled hash we cannot read), language, county, and sub-county and ward if you give them. Partners also give their organisation. If you sign in with Google we receive your Google account id, name and email.',
          '- Your farm: farm name, farmer’s name, description, activities, products, prices, stock, photos, public phone and WhatsApp numbers, and the exact point you pin on the map.',
          '- Orders: what was ordered, amounts, the buyer’s name, phone and delivery note, the M-Pesa number that paid, M-Pesa receipts, and each change of status.',
          '- Payouts (farms): the M-Pesa number, bank account, paybill or till you choose for payouts, and the record of every payout and fee.',
          '- Ebooks: which books you bought, what you paid and the M-Pesa receipt. Your name and phone number are printed on every page of your copy. Where you stopped reading is kept on your phone only.',
          '- Ads (farms): the ads you create, the county, dates, payment, and how many times each ad was seen and tapped (counted, not linked to who saw it).',
          '- Messages between buyers and farms, reviews, vet requests (your name, phone and a description of the problem), and reports you make about a farm.',
          '- Searches: the words typed into search and the county being looked at, without your name, account or phone. Deleted after 180 days.',
          '- How the app is used: pages opened, buttons tapped, calls and WhatsApp taps on a farm, device type, language and app version, linked to a random id stored on your phone (and to your account when signed in).',
          '- Security records: the IP address and browser of each sign-in, failed sign-in attempts, a scrambled form of the network address used to sign up (to stop mass fake accounts), and a log of every staff action on accounts.',
          '- Notifications: if you allow them, the address your browser gives us to send notifications.',
          '- Your location: only when you tap “near me”, to sort results by distance. It is used for that search and not saved to your account.',
          'We do not ask for national ID numbers, and we do not collect sensitive personal data such as health, religion or ethnicity. Please do not put such details in messages or vet requests (a vet request is about your animals, not about you).',
          'If you do not give the details marked as required (name, phone, email), we cannot open an account for you. Without payout details a farm cannot be paid.',
        ],
      },
      {
        heading: '3. Why we use it, and on what legal basis',
        body: [
          '- To run your account, list your farm, take orders, hold and release payments, pay farms, sell ebooks and run ads: because it is needed for our contract with you.',
          '- To keep payment, tax and accounting records and to answer lawful requests from authorities: because the law requires it.',
          '- To keep the app safe, stop fraud and fake accounts, rank farms fairly, fix problems, improve the app, and produce anonymous county figures (for example, what buyers search for): our legitimate interests, which we have weighed against your rights.',
          '- To send you notifications, to use your location for “near me”, and to send you news or offers: only with your consent, which you can take back at any time in Account settings or your phone settings.',
          'We keep data for future analysis of farming and markets only in a form that no longer identifies you (counts, averages, anonymised records). We never sell your personal data, and we do not use it for anyone else’s marketing without your express consent.',
        ],
      },
      {
        heading: '4. Who sees what',
        body: [
          '- Everyone: published farm details, products, prices, photos, reviews (with the reviewer’s first name), and the farm’s public phone and WhatsApp. The map pin is about 1 km from the farm unless the farm chooses to show the exact place or to hide it.',
          '- A farm you order from: your name, phone and delivery note for that order.',
          '- A vet who accepts your request: your name and phone. Vets see neither before accepting.',
          '- Advertisers: only how many times their ad was seen and tapped, never who.',
          '- Partners (county offices, cooperatives, NGOs): only county totals, and only for groups of at least 3 people, such as how many farms there are, the middle price, or what buyers searched for. Never names or phone numbers.',
          '- i12farm staff and field agents: only what they need to run payments, payouts, ad review, support and farm verification. Staff actions on accounts are logged.',
          '- Authorities: when the law requires it, for example a court order or a request from KRA or the police that we are bound to answer.',
        ],
      },
      {
        heading: '5. Service providers we use',
        body: [
          'These companies process data for us, only on our instructions and only for their task:',
          '- Hostinger: the web server and photo storage (data centre in France).',
          `- Neon: the database (${ORG.dbRegion}).`,
          '- Pesi Pay by Switchlink and Safaricom M-Pesa: taking payments, refunds and payouts (Kenya).',
          '- Google: the map, and sign-in if you choose “Continue with Google”. Google sees which part of the map you look at.',
          '- OpenFreeMap and OpenStreetMap: map tiles when Google Maps is not used.',
          `- ${ORG.mailProvider}: sending sign-in links and account emails.`,
          '- Your browser’s notification service (Google, Apple or Mozilla), which carries notifications it cannot read.',
          '- GitHub: stores our encrypted nightly database backups for 30 days.',
        ],
      },
      {
        heading: '6. Data stored outside Kenya',
        body: [
          'Our web server is in France, and some providers (Neon, Google, GitHub) may store data in Europe or the United States. Sending data there counts as a transfer out of Kenya. We do it because there is no suitable host in Kenya for our needs, and we protect it by: choosing providers bound by strong data protection law (for example the EU’s GDPR) or by contract terms that give protection at least as strong as Kenyan law, encrypting data in transit and backups at rest, limiting who can reach it, and keeping a record of each transfer. You can ask our data protection officer for details of the safeguards.',
        ],
      },
      {
        heading: '7. How long we keep it',
        body: [
          '- Account, farm and messages: until you delete your account. Then your name, phone, email, farm contact details, exact location and message text are removed within 14 days.',
          '- Orders, payments, payouts, ebook sales and ad payments: 7 years, because tax and payment laws require such records (at least 5 years under the Tax Procedures Act). After you delete your account they are kept without your name or contact.',
          '- Searches: 180 days, then deleted.',
          '- App-usage records: after 2 years they lose any link to you or your phone and remain only as anonymous counts.',
          '- Sign-in records with IP addresses: 1 year. Sign-up network records: 30 days.',
          '- Vet requests and farm reports: 2 years after they close, then without names.',
          '- Backups: 30 days.',
        ],
      },
      {
        heading: '8. How we protect it',
        body: [
          'Passwords are stored only as scrambled hashes. All traffic is encrypted (HTTPS). Database rules let each person see only their own private data. Staff access is limited and logged. Backups are encrypted before they leave the server. Ebook copies carry the buyer’s name to discourage sharing. No system is perfectly safe: if a breach puts you at real risk, we will tell the ODPC within 72 hours and tell you as soon as we can, with steps you can take.',
        ],
      },
      {
        heading: '9. Your rights',
        body: [
          'Under the Data Protection Act 2019 you have the right to:',
          '- be told how your data is used (this notice);',
          '- get a copy of your data (Account → Download my data), which we answer within 7 days if you ask us instead;',
          '- have wrong or incomplete data corrected (within 14 days);',
          '- have your data deleted (Account → Delete my account), except records the law makes us keep;',
          '- object to, or ask us to restrict, a use of your data, and refuse direct marketing at any time;',
          '- receive your data in a common, machine-readable format and have it sent to another service (within 30 days);',
          '- not be subject to a decision made only by a computer that seriously affects you (we do not make such decisions; farm ranking only orders search results);',
          '- take back any consent you gave.',
          'To use a right, use the app or write to our data protection officer. We may ask you to prove who you are first. It is free.',
        ],
      },
      {
        heading: '10. Children',
        body: [
          'You must be 18 or older to open an account. A younger person may only use i12farm through a parent or guardian’s account. If we learn that we hold a child’s data without a parent’s consent, we will delete it.',
        ],
      },
      {
        heading: '11. Cookies and storage on your phone',
        body: [
          'We use only what the app needs: a sign-in cookie, your language and theme choice, a short-lived cookie during Google sign-in, and storage on your phone for your cart, a farm you are still adding, a random device id for usage counts, where you stopped in an ebook, and pages and books saved for offline use. We use no advertising or tracking cookies from other companies. Signing out clears the offline copies.',
        ],
      },
      {
        heading: '12. Complaints',
        body: [
          'Tell our data protection officer first; we aim to answer within 14 days. You also have the right to complain to the Office of the Data Protection Commissioner (ODPC), www.odpc.go.ke.',
        ],
      },
      {
        heading: '13. Changes to this notice',
        body: [
          'We will update this notice when our services or the law change, and show the date at the top. If a change matters to you, we will tell you in the app or by email before it takes effect, and ask for your consent again where the law requires it.',
        ],
      },
    ],
  },
  sw: {
    title: 'Ilani ya faragha',
    intro:
      'i12farm inawasaidia wanunuzi kupata mashamba, na mashamba kuuza, kulipwa, kutangaza na kupata madaktari wa mifugo. Ilani hii inaeleza kwa maneno rahisi tunachohifadhi kukuhusu, kwa nini, nani anakiona, kinahifadhiwa wapi, kwa muda gani, na jinsi unavyoweza kukiona, kukibadilisha au kukifuta. Inafuata Sheria ya Kulinda Data ya Kenya ya 2019.',
    sections: [
      {
        heading: '1. Sisi ni nani',
        body: [
          `i12farm inaendeshwa na ${whoSw}. Sisi ndio tunaoamua jinsi data yako inavyotumika, kwa hivyo sheria inatuita “mdhibiti wa data”.`,
          `- Tumesajiliwa na Ofisi ya Kamishna wa Kulinda Data (ODPC): ${ORG.odpcNo}`,
          `- Afisa wa kulinda data: ${dpo}`,
          `- Mawasiliano ya jumla: ${ORG.email}, ${ORG.phone}`,
        ],
      },
      {
        heading: '2. Tunachokusanya',
        body: [
          '- Akaunti yako: jina, nambari ya simu, barua pepe, nenosiri (huhifadhiwa kwa njia iliyofichwa ambayo hatuwezi kusoma), lugha, kaunti, na kaunti ndogo na wadi ukizitoa. Washirika pia hutoa jina la shirika lao. Ukiingia kwa Google tunapokea kitambulisho chako cha Google, jina na barua pepe.',
          '- Shamba lako: jina la shamba, jina la mkulima, maelezo, shughuli, bidhaa, bei, idadi, picha, nambari za simu na WhatsApp za umma, na mahali halisi ulipoweka alama kwenye ramani.',
          '- Oda: kilichoagizwa, kiasi, jina la mnunuzi, simu na maelezo ya kupeleka, nambari ya M-Pesa iliyolipa, risiti za M-Pesa, na kila mabadiliko ya hali.',
          '- Malipo kwa mashamba: nambari ya M-Pesa, akaunti ya benki, paybill au till unayochagua kulipwa, na rekodi ya kila malipo na ada.',
          '- Vitabu: vitabu ulivyonunua, ulicholipa na risiti ya M-Pesa. Jina lako na nambari ya simu huchapishwa kwenye kila ukurasa wa nakala yako. Mahali ulipofikia kusoma huhifadhiwa kwenye simu yako tu.',
          '- Matangazo (mashamba): matangazo unayoweka, kaunti, tarehe, malipo, na mara ngapi kila tangazo lilionekana na kubonyezwa (huhesabiwa, bila kujua ni nani).',
          '- Ujumbe kati ya wanunuzi na mashamba, maoni, maombi ya daktari (jina lako, simu na maelezo ya tatizo), na ripoti unazotoa kuhusu shamba.',
          '- Utafutaji: maneno yanayoandikwa kwenye utafutaji na kaunti inayotazamwa, bila jina lako, akaunti wala simu. Hufutwa baada ya siku 180.',
          '- Jinsi app inavyotumika: kurasa zilizofunguliwa, vitufe vilivyobonyezwa, simu na WhatsApp kwa shamba, aina ya kifaa, lugha na toleo la app, vikiunganishwa na kitambulisho cha nasibu kilicho kwenye simu yako (na akaunti yako ukiwa umeingia).',
          '- Rekodi za usalama: anwani ya IP na kivinjari cha kila kuingia, majaribio ya kuingia yaliyoshindikana, anwani ya mtandao iliyofichwa iliyotumika kujisajili (kuzuia akaunti nyingi za uongo), na kumbukumbu ya kila hatua ya wafanyakazi kwenye akaunti.',
          '- Arifa: ukiruhusu, anwani ambayo kivinjari chako kinatupa ili kukutumia arifa.',
          '- Mahali ulipo: unapobonyeza “karibu nami” tu, ili kupanga matokeo kwa umbali. Hutumika kwa utafutaji huo tu na haihifadhiwi kwenye akaunti yako.',
          'Hatuombi nambari ya kitambulisho cha taifa, na hatukusanyi data nyeti kama afya, dini au kabila. Tafadhali usiweke taarifa kama hizo kwenye ujumbe au maombi ya daktari (ombi la daktari linahusu mifugo yako, si wewe).',
          'Usipotoa taarifa zinazohitajika (jina, simu, barua pepe), hatuwezi kukufungulia akaunti. Bila maelezo ya malipo, shamba haliwezi kulipwa.',
        ],
      },
      {
        heading: '3. Kwa nini tunaitumia, na kwa msingi gani wa kisheria',
        body: [
          '- Kuendesha akaunti yako, kuonyesha shamba lako, kupokea oda, kushikilia na kuachilia malipo, kulipa mashamba, kuuza vitabu na kuendesha matangazo: kwa sababu inahitajika kwa mkataba wetu nawe.',
          '- Kuhifadhi rekodi za malipo, kodi na hesabu na kujibu maombi halali ya mamlaka: kwa sababu sheria inataka hivyo.',
          '- Kuweka app salama, kuzuia ulaghai na akaunti za uongo, kupanga mashamba kwa haki, kurekebisha matatizo, kuboresha app, na kutoa takwimu za kaunti zisizotaja mtu (kwa mfano, kile wanunuzi wanatafuta): maslahi yetu halali, ambayo tumeyapima dhidi ya haki zako.',
          '- Kukutumia arifa, kutumia mahali ulipo kwa “karibu nami”, na kukutumia habari au ofa: kwa idhini yako tu, ambayo unaweza kuiondoa wakati wowote kwenye mipangilio ya Akaunti au ya simu yako.',
          'Tunahifadhi data kwa uchambuzi wa baadaye wa kilimo na masoko tu kwa namna ambayo haikutambulishi tena (idadi, wastani, rekodi zisizo na majina). Kamwe hatuuzi data yako binafsi, na hatuitumii kwa matangazo ya mtu mwingine bila idhini yako ya wazi.',
        ],
      },
      {
        heading: '4. Nani anaona nini',
        body: [
          '- Kila mtu: maelezo ya shamba lililochapishwa, bidhaa, bei, picha, maoni (na jina la kwanza la aliyetoa maoni), na simu na WhatsApp za umma za shamba. Alama ya ramani iko karibu kilomita 1 kutoka shamba isipokuwa shamba likichagua kuonyesha mahali halisi au kuficha.',
          '- Shamba unaloagiza kutoka kwake: jina lako, simu na maelezo ya kupeleka kwa oda hiyo.',
          '- Daktari anayekubali ombi lako: jina lako na simu. Madaktari hawazioni kabla ya kukubali.',
          '- Watangazaji: idadi ya mara tangazo lao lilionekana na kubonyezwa tu, kamwe si nani.',
          '- Washirika (ofisi za kaunti, vyama vya ushirika, mashirika): jumla za kaunti tu, na kwa makundi ya watu 3 au zaidi tu, kama idadi ya mashamba, bei ya kati, au kile wanunuzi walitafuta. Kamwe si majina wala nambari za simu.',
          '- Wafanyakazi na mawakala wa i12farm: kinachohitajika tu kuendesha malipo, kukagua matangazo, usaidizi na kuthibitisha mashamba. Hatua zao kwenye akaunti hurekodiwa.',
          '- Mamlaka: sheria ikitaka, kwa mfano amri ya mahakama au ombi la KRA au polisi tunalolazimika kujibu.',
        ],
      },
      {
        heading: '5. Watoa huduma tunaowatumia',
        body: [
          'Kampuni hizi hushughulikia data kwa niaba yetu, kwa maagizo yetu tu na kwa kazi yao tu:',
          '- Hostinger: seva ya tovuti na kuhifadhi picha (kituo cha data nchini Ufaransa).',
          `- Neon: hifadhidata (${ORG.dbRegion}).`,
          '- Pesi Pay ya Switchlink na Safaricom M-Pesa: kupokea malipo, kurudisha pesa na kulipa mashamba (Kenya).',
          '- Google: ramani, na kuingia ukichagua “Endelea na Google”. Google huona sehemu ya ramani unayotazama.',
          '- OpenFreeMap na OpenStreetMap: picha za ramani wakati Google Maps haitumiki.',
          `- ${ORG.mailProvider}: kutuma viungo vya kuingia na barua pepe za akaunti.`,
          '- Huduma ya arifa ya kivinjari chako (Google, Apple au Mozilla), inayobeba arifa ambazo haiwezi kusoma.',
          '- GitHub: huhifadhi nakala zetu za akiba za kila usiku, zilizofichwa, kwa siku 30.',
        ],
      },
      {
        heading: '6. Data inayohifadhiwa nje ya Kenya',
        body: [
          'Seva yetu iko Ufaransa, na baadhi ya watoa huduma (Neon, Google, GitHub) wanaweza kuhifadhi data Ulaya au Marekani. Kutuma data huko ni kuihamisha nje ya Kenya. Tunafanya hivyo kwa sababu hakuna seva inayofaa mahitaji yetu nchini Kenya, na tunailinda kwa: kuchagua watoa huduma wanaofungwa na sheria imara za kulinda data (kwa mfano GDPR ya Umoja wa Ulaya) au na mikataba inayotoa ulinzi usiopungua ule wa sheria ya Kenya, kuficha data ikisafirishwa na nakala za akiba, kuzuia wanaoweza kuifikia, na kuweka rekodi ya kila uhamisho. Unaweza kumwomba afisa wetu wa kulinda data maelezo ya kinga hizi.',
        ],
      },
      {
        heading: '7. Tunahifadhi kwa muda gani',
        body: [
          '- Akaunti, shamba na ujumbe: hadi ufute akaunti yako. Kisha jina, simu, barua pepe, mawasiliano ya shamba, mahali halisi na maandishi ya ujumbe huondolewa ndani ya siku 14.',
          '- Oda, malipo, malipo kwa mashamba, mauzo ya vitabu na malipo ya matangazo: miaka 7, kwa sababu sheria za kodi na malipo zinataka rekodi hizi (angalau miaka 5 chini ya Sheria ya Taratibu za Kodi). Ukifuta akaunti huhifadhiwa bila jina lako wala mawasiliano.',
          '- Utafutaji: siku 180, kisha hufutwa.',
          '- Rekodi za matumizi ya app: baada ya miaka 2 hupoteza uhusiano wowote nawe au simu yako na hubaki kama idadi tu.',
          '- Rekodi za kuingia zenye anwani za IP: mwaka 1. Rekodi za mtandao wa kujisajili: siku 30.',
          '- Maombi ya daktari na ripoti za mashamba: miaka 2 baada ya kufungwa, kisha bila majina.',
          '- Nakala za akiba: siku 30.',
        ],
      },
      {
        heading: '8. Tunavyoilinda',
        body: [
          'Manenosiri huhifadhiwa kwa njia iliyofichwa tu. Mawasiliano yote yamefichwa (HTTPS). Sheria za hifadhidata humruhusu kila mtu kuona data yake binafsi tu. Ufikiaji wa wafanyakazi umewekewa mipaka na hurekodiwa. Nakala za akiba hufichwa kabla ya kutoka kwenye seva. Nakala za vitabu hubeba jina la mnunuzi ili kuzuia kushirikishwa. Hakuna mfumo ulio salama kabisa: uvunjaji ukikuweka hatarini, tutaiarifu ODPC ndani ya saa 72 na kukuarifu haraka iwezekanavyo, pamoja na hatua unazoweza kuchukua.',
        ],
      },
      {
        heading: '9. Haki zako',
        body: [
          'Chini ya Sheria ya Kulinda Data ya 2019 una haki ya:',
          '- kuambiwa jinsi data yako inavyotumika (ilani hii);',
          '- kupata nakala ya data yako (Akaunti → Pakua data yangu), ambayo tunajibu ndani ya siku 7 ukituomba sisi;',
          '- kurekebishiwa data isiyo sahihi au pungufu (ndani ya siku 14);',
          '- kufutiwa data yako (Akaunti → Futa akaunti yangu), isipokuwa rekodi ambazo sheria inatulazimu kuhifadhi;',
          '- kupinga, au kutuomba tuzuie, matumizi fulani ya data yako, na kukataa matangazo ya moja kwa moja wakati wowote;',
          '- kupokea data yako kwa muundo wa kawaida unaosomeka na kompyuta na kuituma kwa huduma nyingine (ndani ya siku 30);',
          '- kutoamuliwa jambo zito kukuhusu na kompyuta pekee (hatufanyi maamuzi kama hayo; upangaji wa mashamba hupanga matokeo ya utafutaji tu);',
          '- kuondoa idhini yoyote uliyotoa.',
          'Kutumia haki, tumia app au mwandikie afisa wetu wa kulinda data. Tunaweza kukuomba uthibitishe wewe ni nani kwanza. Ni bure.',
        ],
      },
      {
        heading: '10. Watoto',
        body: [
          'Lazima uwe na umri wa miaka 18 au zaidi kufungua akaunti. Mtu mdogo zaidi anaweza kutumia i12farm kupitia akaunti ya mzazi au mlezi tu. Tukigundua tuna data ya mtoto bila idhini ya mzazi, tutaifuta.',
        ],
      },
      {
        heading: '11. Vidakuzi na hifadhi kwenye simu yako',
        body: [
          'Tunatumia tu kile app inachohitaji: kidakuzi cha kuingia, lugha na mandhari uliyochagua, kidakuzi cha muda mfupi wakati wa kuingia kwa Google, na hifadhi kwenye simu yako ya kikapu chako, shamba unaloendelea kuongeza, kitambulisho cha nasibu cha kifaa kwa takwimu za matumizi, mahali ulipofikia kwenye kitabu, na kurasa na vitabu vilivyohifadhiwa kwa matumizi bila mtandao. Hatutumii vidakuzi vya matangazo wala vya kufuatilia vya kampuni nyingine. Ukitoka kwenye akaunti, nakala za bila mtandao hufutwa.',
        ],
      },
      {
        heading: '12. Malalamiko',
        body: [
          'Mwambie afisa wetu wa kulinda data kwanza; tunalenga kujibu ndani ya siku 14. Pia una haki ya kulalamika kwa Ofisi ya Kamishna wa Kulinda Data (ODPC), www.odpc.go.ke.',
        ],
      },
      {
        heading: '13. Mabadiliko ya ilani hii',
        body: [
          'Tutasasisha ilani hii huduma zetu au sheria zikibadilika, na kuonyesha tarehe juu. Mabadiliko yakikuhusu, tutakuambia kwenye app au kwa barua pepe kabla hayajaanza kutumika, na kuomba idhini yako tena sheria ikitaka.',
        ],
      },
    ],
  },
};

// ---------------------------------------------------------------------------
// Terms and conditions
// ---------------------------------------------------------------------------

export const TERMS: LegalDocs = {
  en: {
    title: 'Terms and conditions',
    intro: `These terms are the agreement between you and ${ORG.name} (“i12farm”, “we”) for using the i12farm app and website. By creating an account, ordering, listing a farm, buying an ebook or placing an ad, you agree to them. Please read them; they affect your rights.`,
    sections: [
      {
        heading: '1. Who we are and these terms',
        body: [
          `i12farm is run by ${who}. Contact: ${ORG.email}, ${ORG.phone}.`,
          'These terms come in English and Kiswahili. If the two differ, the English text applies. Our Privacy notice and Data protection policy explain how we handle personal data and form part of these terms.',
        ],
      },
      {
        heading: '2. Your account',
        body: [
          '- You must be 18 or older and able to enter a binding contract.',
          '- Give true details (name, phone, email) and keep them up to date. One person, one account.',
          '- Keep your password and sign-in links to yourself. You are responsible for what is done with your account until you tell us it has been misused.',
          '- Field agents may set up a farm on a farmer’s behalf, with the farmer’s permission. The farmer can take over the farm with the claim code the agent gives them.',
        ],
      },
      {
        heading: '3. What i12farm is',
        body: [
          'i12farm is an online marketplace. It shows farms, products, vets and market prices, and lets buyers order and pay farms through M-Pesa.',
          '- For farm products, the contract of sale is between the buyer and the farm. i12farm is not the seller, does not own or inspect the goods, and is not a party to that sale.',
          '- i12farm collects the buyer’s payment on the farm’s behalf and holds it until the order is complete. Once a buyer has paid i12farm for an order, the buyer has paid the farm.',
          '- i12farm itself sells ebooks and ad space; for those, i12farm is the seller.',
          '- Payment protection, refunds and support in these terms apply only to orders placed and paid through the app. Deals made outside the app (for example by phone or WhatsApp) are between the buyer and the farm alone.',
        ],
      },
      {
        heading: '4. Listing a farm',
        body: [
          'If you list a farm or products, you promise that:',
          '- the farm and products are real, described honestly, with correct prices, units and stock, and photos of your own farm and goods;',
          '- you have every licence, permit and certificate the law requires for what you sell, and you follow food safety, animal health and movement rules (for example the Veterinary Services and Kenya Bureau of Standards rules) and county by-laws;',
          '- you do not list anything illegal or restricted, such as wildlife or wildlife products, stolen animals, banned pesticides or uncertified seed sold as certified;',
          '- your map pin is where your farm really is;',
          '- you own, or have permission to use, the photos and text you upload. You give i12farm a free, non-exclusive licence to show, resize and promote them on i12farm while they are listed.',
          'A “Verified” badge means an i12farm agent visited the farm and checked that it exists. It is not a guarantee of every product.',
        ],
      },
      {
        heading: '5. How results are ranked, and Sponsored spots',
        body: [
          'Farms and products are ordered by how well they match the search, distance, recent activity, how reliably the farm answers orders, reviews and how fresh the listing is. Paying i12farm never raises a farm’s place in these normal results.',
          'Paid ads appear only in separate spots marked “Sponsored”, with a limited number per page.',
        ],
      },
      {
        heading: '6. Ordering and paying',
        body: [
          '- Before you pay you see the farm, the goods, the price of each item, the total, and how delivery or collection works. You can check and correct the order before you confirm it.',
          '- You pay through M-Pesa (via our payment provider Pesi Pay by Switchlink). An order not paid within 48 hours is cancelled.',
          '- After payment, the farm has 36 hours to accept. If it declines or does not answer, the order is declined and you get a full refund.',
          '- When the farm marks the order ready, confirm in the app once you have received the goods. If you do not confirm or report a problem within 3 days, the order completes and the farm is paid. Report problems before you confirm.',
          '- Prices are set by farms, in Kenya shillings, and include any taxes the farm must charge.',
          '- We send a record of each order in the app (Inbox → Orders), which you can keep.',
        ],
      },
      {
        heading: '7. Cancellations, refunds and problems with an order',
        body: [
          '- You can cancel an order in the app before you pay. After paying, if you change your mind before the farm accepts, message the farm and ask it to decline; you then get a full refund.',
          '- If goods do not arrive, are not what was described, or arrive spoiled, message the farm in the app first. If you cannot agree within 2 days, report it to i12farm before confirming receipt. We will hold the payment while we look at the messages, photos and order history, and then decide whether the money goes to the farm or back to you (in full or in part).',
          '- Refunds go back to the M-Pesa number that paid, in batches approved by i12farm, within 15 days of the refund being agreed.',
          '- These steps do not take away any right you have under the Consumer Protection Act 2012 or other Kenyan law.',
        ],
      },
      {
        heading: '8. Delivery and collection',
        body: [
          'The buyer and the farm agree delivery or collection between themselves in the app. The goods are the farm’s responsibility until they are handed to the buyer or the buyer’s transporter. For live animals, the farm must provide any movement permit and health papers the law requires.',
        ],
      },
      {
        heading: '9. Fees and payouts for farms',
        body: [
          '- Listing a farm is free. On each paid order, i12farm keeps a commission, shown on the order and in My Farm before you accept it.',
          '- Pesi Pay’s charges for collecting the payment and for sending your payout are taken from your share. The current rates are shown in My Farm → Payouts.',
          '- Payouts go out in batches approved by i12farm, to the M-Pesa number, bank account, paybill or till you chose. Make sure the details are right; we are not responsible for money sent to details you gave wrongly.',
          '- We may hold a payout while a problem with the order, a suspected fraud or a legal requirement is looked into.',
          '- You are responsible for your own taxes on your sales.',
          '- We will give at least 30 days’ notice in the app before raising the commission.',
        ],
      },
      {
        heading: '10. Vets',
        body: [
          'Vets on i12farm are independent professionals, not i12farm staff. A vet request connects you with vets near you; the vet and the farmer agree the visit, treatment and fee between themselves. Vets must be registered with the Kenya Veterinary Board and keep their registration current. i12farm does not give veterinary advice and is not responsible for a vet’s work. In an emergency, call a vet directly.',
        ],
      },
      {
        heading: '11. Ads',
        body: [
          '- Farms can buy ads for a county and a number of weeks at the prices shown in the app.',
          '- An i12farm admin reviews each ad before you pay. We may refuse an ad that is false, misleading, offensive, illegal or about something not sold on the farm. An approved ad must be paid within 3 days or it lapses.',
          '- Ads are always marked “Sponsored”. The views and taps we show are counted in good faith and are estimates.',
          '- If we cannot run a paid ad, or stop it through no fault of yours, we refund the unused weeks. If we remove an ad because it breaks these terms, no refund is due.',
        ],
      },
      {
        heading: '12. Ebooks',
        body: [
          '- Buying an ebook gives you a personal, non-transferable right to read it in the app and on your own devices, including offline. You do not own the copyright.',
          '- Every page of your copy carries your name and phone number. Do not share, copy, print for others, resell or remove that mark; doing so breaks these terms and may break the Copyright Act.',
          '- Because you get the book at once, a purchase cannot be cancelled once you have opened the full book, unless the file is faulty or not as described. Then we will fix it or refund you.',
          '- The content of our ebooks is general information, not professional advice for your farm.',
        ],
      },
      {
        heading: '13. Market prices and county figures',
        body: [
          'Market prices, trends and county figures in the app come from listings, orders and other sources. They are for information only; we do our best to keep them accurate but do not guarantee them. Check before making big decisions.',
        ],
      },
      {
        heading: '14. Messages, reviews and reports',
        body: [
          'Reviews must be honest and about a real order or visit. Do not post fake reviews, pay for reviews or review your own farm. You can report a farm that seems fake or unsafe; when several people report one, it may be hidden until we check it.',
        ],
      },
      {
        heading: '15. What you must not do',
        body: [
          '- give false details, pretend to be someone else, or open accounts to get around a suspension;',
          '- defraud, threaten, harass or spam anyone, or ask buyers to pay outside the app for an order placed in the app;',
          '- post content that is false, hateful, obscene, or infringes someone else’s rights;',
          '- try to get into accounts, systems or data you are not allowed to reach, interfere with the app, spread malware, or collect other users’ details with bots or scraping. Such acts may also be offences under the Computer Misuse and Cybercrimes Act 2018, and we will report them to the authorities;',
          '- use the app for anything illegal.',
        ],
      },
      {
        heading: '16. Suspending or closing accounts',
        body: [
          'We may hide listings, pause payouts or suspend or close an account that breaks these terms or the law, or that puts other users at risk. We will tell you why, unless the law or an investigation prevents it, and you can ask us to look again. You can close your account at any time in Account settings; orders still open must be finished first, and money owed to you will still be paid.',
        ],
      },
      {
        heading: '17. Our content',
        body: [
          'The i12farm name, logo, design, software and our own content belong to us or our licensors. You may not copy or reuse them without permission, except to share links to farms and products.',
        ],
      },
      {
        heading: '18. Our responsibility to you',
        body: [
          '- We provide the app with reasonable care and skill, but cannot promise it will always be available or free of errors, especially where mobile networks are poor.',
          '- We are not responsible for the goods sold by farms, the work of vets, or what users say or do outside the app.',
          '- As far as the law allows, we are not liable for indirect losses such as lost profit, and our total liability to you for any claim is limited to the larger of the fees you paid i12farm in the 12 months before the claim or the amount of the order concerned.',
          '- Nothing in these terms limits liability for death or injury caused by our negligence, for fraud, or any right you have as a consumer that the law does not allow to be limited.',
        ],
      },
      {
        heading: '19. Changes to these terms',
        body: [
          'We may change these terms when our services or the law change. We will show the new date at the top and, for important changes, tell you in the app or by email at least 14 days before they apply. If you keep using i12farm after that, the new terms apply; if you do not agree, you can close your account.',
        ],
      },
      {
        heading: '20. Law and disputes',
        body: [
          'These terms are governed by the laws of Kenya. If you have a complaint, contact us first and we will try to resolve it within 14 days. If we cannot, either of us may propose mediation in Kenya. Otherwise the courts of Kenya (including the Small Claims Court) decide. Consumers can also contact the Competition Authority of Kenya about consumer protection matters.',
        ],
      },
    ],
  },
  sw: {
    title: 'Sheria na masharti',
    intro: `Masharti haya ni makubaliano kati yako na ${ORG.name} (“i12farm”, “sisi”) kuhusu matumizi ya app na tovuti ya i12farm. Kwa kufungua akaunti, kuagiza, kuweka shamba, kununua kitabu au kuweka tangazo, unakubali masharti haya. Tafadhali yasome; yanagusa haki zako.`,
    sections: [
      {
        heading: '1. Sisi ni nani na masharti haya',
        body: [
          `i12farm inaendeshwa na ${whoSw}. Mawasiliano: ${ORG.email}, ${ORG.phone}.`,
          'Masharti haya yako kwa Kiingereza na Kiswahili. Yakitofautiana, maandishi ya Kiingereza ndiyo yanayotumika. Ilani yetu ya faragha na Sera ya kulinda data zinaeleza jinsi tunavyoshughulikia data binafsi na ni sehemu ya masharti haya.',
        ],
      },
      {
        heading: '2. Akaunti yako',
        body: [
          '- Lazima uwe na umri wa miaka 18 au zaidi na uweze kuingia mkataba.',
          '- Toa taarifa za kweli (jina, simu, barua pepe) na uzisasishe. Mtu mmoja, akaunti moja.',
          '- Usimpe mtu nenosiri lako wala viungo vya kuingia. Unawajibika kwa kinachofanywa kwa akaunti yako hadi utuarifu imetumiwa vibaya.',
          '- Mawakala wanaweza kuweka shamba kwa niaba ya mkulima, kwa ruhusa ya mkulima. Mkulima anaweza kuchukua shamba kwa msimbo anaopewa na wakala.',
        ],
      },
      {
        heading: '3. i12farm ni nini',
        body: [
          'i12farm ni soko la mtandaoni. Inaonyesha mashamba, bidhaa, madaktari wa mifugo na bei za soko, na kuwawezesha wanunuzi kuagiza na kulipa mashamba kwa M-Pesa.',
          '- Kwa bidhaa za shamba, mkataba wa mauzo ni kati ya mnunuzi na shamba. i12farm si muuzaji, haimiliki wala kukagua bidhaa, na si sehemu ya mauzo hayo.',
          '- i12farm hupokea malipo ya mnunuzi kwa niaba ya shamba na kuyashikilia hadi oda ikamilike. Mnunuzi akishalipa i12farm kwa oda, amelilipa shamba.',
          '- i12farm yenyewe huuza vitabu na nafasi za matangazo; kwa hivyo, i12farm ndiye muuzaji.',
          '- Ulinzi wa malipo, kurudishiwa pesa na usaidizi katika masharti haya ni kwa oda zilizowekwa na kulipwa kupitia app tu. Makubaliano yaliyofanywa nje ya app (kwa mfano kwa simu au WhatsApp) ni kati ya mnunuzi na shamba peke yao.',
        ],
      },
      {
        heading: '4. Kuweka shamba',
        body: [
          'Ukiweka shamba au bidhaa, unaahidi kwamba:',
          '- shamba na bidhaa ni za kweli, zimeelezwa kwa ukweli, zina bei, vipimo na idadi sahihi, na picha ni za shamba na bidhaa zako;',
          '- una kila leseni, kibali na cheti sheria inachotaka kwa unachouza, na unafuata sheria za usalama wa chakula, afya na usafirishaji wa mifugo (kwa mfano za Huduma za Mifugo na Shirika la Viwango la Kenya) na sheria ndogo za kaunti;',
          '- huweki kitu chochote haramu au kilichozuiwa, kama wanyamapori au bidhaa zao, mifugo iliyoibwa, viuatilifu vilivyopigwa marufuku au mbegu zisizothibitishwa zinazouzwa kama zilizothibitishwa;',
          '- alama yako ya ramani iko mahali shamba lako lilipo kweli;',
          '- unamiliki, au una ruhusa kutumia, picha na maandishi unayopakia. Unaipa i12farm leseni ya bure, isiyo ya kipekee, kuzionyesha, kuzibadilisha ukubwa na kuzitangaza kwenye i12farm zikiwa zimeorodheshwa.',
          'Alama ya “Limethibitishwa” ina maana wakala wa i12farm alitembelea shamba na kuthibitisha lipo. Si hakikisho la kila bidhaa.',
        ],
      },
      {
        heading: '5. Jinsi matokeo yanavyopangwa, na nafasi za Kudhaminiwa',
        body: [
          'Mashamba na bidhaa hupangwa kwa jinsi yanavyolingana na utafutaji, umbali, shughuli za karibuni, jinsi shamba linavyojibu oda, maoni na jinsi tangazo lilivyo jipya. Kulipa i12farm kamwe hakupandishi nafasi ya shamba katika matokeo haya ya kawaida.',
          'Matangazo yanayolipiwa huonekana katika nafasi tofauti zilizoandikwa “Kudhaminiwa” tu, na idadi ndogo kwa kila ukurasa.',
        ],
      },
      {
        heading: '6. Kuagiza na kulipa',
        body: [
          '- Kabla ya kulipa unaona shamba, bidhaa, bei ya kila kitu, jumla, na jinsi ya kupeleka au kuchukua. Unaweza kukagua na kurekebisha oda kabla ya kuithibitisha.',
          '- Unalipa kwa M-Pesa (kupitia mtoa huduma wetu wa malipo Pesi Pay ya Switchlink). Oda isiyolipwa ndani ya saa 48 hufutwa.',
          '- Baada ya kulipa, shamba lina saa 36 kukubali. Likikataa au lisipojibu, oda hukataliwa na unarudishiwa pesa zote.',
          '- Shamba likiweka oda kuwa tayari, thibitisha kwenye app ukishapokea bidhaa. Usipothibitisha wala kuripoti tatizo ndani ya siku 3, oda hukamilika na shamba hulipwa. Ripoti matatizo kabla ya kuthibitisha.',
          '- Bei huwekwa na mashamba, kwa shilingi za Kenya, na zinajumuisha kodi yoyote shamba linalopaswa kutoza.',
          '- Rekodi ya kila oda iko kwenye app (Ujumbe → Oda), na unaweza kuihifadhi.',
        ],
      },
      {
        heading: '7. Kufuta oda, kurudishiwa pesa na matatizo ya oda',
        body: [
          '- Unaweza kufuta oda kwenye app kabla ya kulipa. Baada ya kulipa, ukibadili nia kabla shamba halijakubali, tuma ujumbe kwa shamba uliombe liikatae; hapo unarudishiwa pesa zote.',
          '- Bidhaa zisipofika, zikiwa si kama zilivyoelezwa, au zikifika zimeharibika, tuma ujumbe kwa shamba kwenye app kwanza. Msipokubaliana ndani ya siku 2, ripoti kwa i12farm kabla ya kuthibitisha kupokea. Tutashikilia malipo tukiangalia ujumbe, picha na historia ya oda, kisha tuamue kama pesa ziende kwa shamba au zirudi kwako (zote au sehemu).',
          '- Pesa hurudishwa kwa nambari ya M-Pesa iliyolipa, kwa makundi yanayoidhinishwa na i12farm, ndani ya siku 15 baada ya kukubaliana kurudisha.',
          '- Hatua hizi haziondoi haki yoyote uliyo nayo chini ya Sheria ya Kulinda Watumiaji ya 2012 au sheria nyingine za Kenya.',
        ],
      },
      {
        heading: '8. Kupeleka na kuchukua',
        body: [
          'Mnunuzi na shamba hukubaliana kuhusu kupeleka au kuchukua wenyewe kwenye app. Bidhaa ni jukumu la shamba hadi zikabidhiwe kwa mnunuzi au msafirishaji wake. Kwa mifugo hai, shamba lazima litoe kibali cha kusafirisha na karatasi za afya sheria zinazotaka.',
        ],
      },
      {
        heading: '9. Ada na malipo kwa mashamba',
        body: [
          '- Kuweka shamba ni bure. Kwa kila oda iliyolipwa, i12farm huchukua kamisheni, inayoonyeshwa kwenye oda na kwenye Shamba Langu kabla ya kuikubali.',
          '- Ada za Pesi Pay za kupokea malipo na kutuma malipo yako hukatwa kutoka sehemu yako. Viwango vya sasa vinaonyeshwa kwenye Shamba Langu → Malipo.',
          '- Malipo hutumwa kwa makundi yanayoidhinishwa na i12farm, kwa nambari ya M-Pesa, akaunti ya benki, paybill au till uliyochagua. Hakikisha maelezo ni sahihi; hatuwajibiki kwa pesa zilizotumwa kwa maelezo uliyotoa vibaya.',
          '- Tunaweza kushikilia malipo tukichunguza tatizo la oda, shaka ya ulaghai au takwa la kisheria.',
          '- Unawajibika kwa kodi zako mwenyewe za mauzo yako.',
          '- Tutatoa notisi ya angalau siku 30 kwenye app kabla ya kupandisha kamisheni.',
        ],
      },
      {
        heading: '10. Madaktari wa mifugo',
        body: [
          'Madaktari kwenye i12farm ni wataalamu huru, si wafanyakazi wa i12farm. Ombi la daktari linakuunganisha na madaktari walio karibu; daktari na mkulima hukubaliana kuhusu ziara, matibabu na malipo wenyewe. Madaktari lazima wasajiliwe na Bodi ya Madaktari wa Mifugo ya Kenya na kusasisha usajili wao. i12farm haitoi ushauri wa kitabibu wa mifugo na haiwajibiki kwa kazi ya daktari. Wakati wa dharura, mpigie daktari moja kwa moja.',
        ],
      },
      {
        heading: '11. Matangazo',
        body: [
          '- Mashamba yanaweza kununua matangazo kwa kaunti na idadi ya wiki kwa bei zinazoonyeshwa kwenye app.',
          '- Msimamizi wa i12farm hukagua kila tangazo kabla ya kulipa. Tunaweza kukataa tangazo la uongo, linalopotosha, la matusi, haramu au kuhusu kitu kisichouzwa na shamba. Tangazo lililoidhinishwa lazima lilipwe ndani ya siku 3 la sivyo litaisha.',
          '- Matangazo huandikwa “Kudhaminiwa” kila wakati. Idadi ya kuonekana na kubonyezwa tunayoonyesha huhesabiwa kwa nia njema na ni makadirio.',
          '- Tusipoweza kuendesha tangazo lililolipiwa, au tukilisimamisha bila kosa lako, tunarudisha pesa za wiki zisizotumika. Tukiondoa tangazo kwa sababu linavunja masharti haya, hakuna kurudishiwa pesa.',
        ],
      },
      {
        heading: '12. Vitabu',
        body: [
          '- Kununua kitabu kunakupa haki binafsi, isiyohamishika, ya kukisoma kwenye app na kwenye vifaa vyako, hata bila mtandao. Humiliki hakimiliki.',
          '- Kila ukurasa wa nakala yako una jina lako na nambari ya simu. Usishiriki, kunakili, kuchapisha kwa wengine, kuuza tena wala kuondoa alama hiyo; kufanya hivyo ni kuvunja masharti haya na huenda Sheria ya Hakimiliki.',
          '- Kwa kuwa unapata kitabu mara moja, ununuzi hauwezi kufutwa ukishafungua kitabu kizima, isipokuwa faili ina hitilafu au si kama ilivyoelezwa. Hapo tutairekebisha au kukurudishia pesa.',
          '- Yaliyomo kwenye vitabu vyetu ni taarifa za jumla, si ushauri wa kitaalamu kwa shamba lako.',
        ],
      },
      {
        heading: '13. Bei za soko na takwimu za kaunti',
        body: [
          'Bei za soko, mwenendo na takwimu za kaunti kwenye app hutoka kwenye bidhaa zilizoorodheshwa, oda na vyanzo vingine. Ni kwa taarifa tu; tunajitahidi ziwe sahihi lakini hatuzihakikishi. Hakiki kabla ya kufanya maamuzi makubwa.',
        ],
      },
      {
        heading: '14. Ujumbe, maoni na ripoti',
        body: [
          'Maoni lazima yawe ya kweli na kuhusu oda au ziara halisi. Usiweke maoni ya uongo, usilipe kwa maoni wala usitoe maoni kuhusu shamba lako. Unaweza kuripoti shamba linaloonekana la uongo au si salama; watu kadhaa wakiripoti shamba moja, linaweza kufichwa hadi tulikague.',
        ],
      },
      {
        heading: '15. Usichopaswa kufanya',
        body: [
          '- kutoa taarifa za uongo, kujifanya mtu mwingine, au kufungua akaunti kukwepa kusimamishwa;',
          '- kumlaghai, kumtishia, kumnyanyasa au kumtumia mtu barua taka, au kuwaomba wanunuzi walipe nje ya app kwa oda iliyowekwa kwenye app;',
          '- kuweka maudhui ya uongo, ya chuki, machafu, au yanayokiuka haki za mtu mwingine;',
          '- kujaribu kuingia kwenye akaunti, mifumo au data usiyoruhusiwa, kuingilia app, kusambaza programu hasidi, au kukusanya taarifa za watumiaji wengine kwa roboti. Vitendo hivi vinaweza pia kuwa makosa chini ya Sheria ya Matumizi Mabaya ya Kompyuta na Uhalifu wa Mtandaoni ya 2018, na tutaviripoti kwa mamlaka;',
          '- kutumia app kwa jambo lolote haramu.',
        ],
      },
      {
        heading: '16. Kusimamisha au kufunga akaunti',
        body: [
          'Tunaweza kuficha bidhaa, kusimamisha malipo au kusimamisha au kufunga akaunti inayovunja masharti haya au sheria, au inayowaweka watumiaji wengine hatarini. Tutakuambia sababu, isipokuwa sheria au uchunguzi uzuie, na unaweza kutuomba tuangalie tena. Unaweza kufunga akaunti yako wakati wowote kwenye mipangilio ya Akaunti; oda zilizo wazi lazima zikamilike kwanza, na pesa unazodai bado zitalipwa.',
        ],
      },
      {
        heading: '17. Maudhui yetu',
        body: [
          'Jina la i12farm, nembo, muundo, programu na maudhui yetu ni mali yetu au ya waliotupa leseni. Huwezi kuyanakili wala kuyatumia tena bila ruhusa, isipokuwa kushiriki viungo vya mashamba na bidhaa.',
        ],
      },
      {
        heading: '18. Wajibu wetu kwako',
        body: [
          '- Tunatoa app kwa uangalifu na ustadi unaofaa, lakini hatuwezi kuahidi itapatikana kila wakati au bila hitilafu, hasa mahali mtandao wa simu ni dhaifu.',
          '- Hatuwajibiki kwa bidhaa zinazouzwa na mashamba, kazi ya madaktari, au wanachosema au kufanya watumiaji nje ya app.',
          '- Kwa kadiri sheria inavyoruhusu, hatuwajibiki kwa hasara zisizo za moja kwa moja kama faida iliyopotea, na jumla ya wajibu wetu kwako kwa dai lolote ni kiasi kikubwa kati ya ada ulizolipa i12farm katika miezi 12 kabla ya dai au kiasi cha oda husika.',
          '- Hakuna katika masharti haya kinachopunguza wajibu kwa kifo au jeraha lililosababishwa na uzembe wetu, kwa ulaghai, au haki yoyote uliyo nayo kama mtumiaji ambayo sheria hairuhusu ipunguzwe.',
        ],
      },
      {
        heading: '19. Mabadiliko ya masharti haya',
        body: [
          'Tunaweza kubadilisha masharti haya huduma zetu au sheria zikibadilika. Tutaonyesha tarehe mpya juu na, kwa mabadiliko muhimu, kukuambia kwenye app au kwa barua pepe angalau siku 14 kabla hayajaanza kutumika. Ukiendelea kutumia i12farm baada ya hapo, masharti mapya yanatumika; usipokubali, unaweza kufunga akaunti yako.',
        ],
      },
      {
        heading: '20. Sheria na migogoro',
        body: [
          'Masharti haya yanaongozwa na sheria za Kenya. Ukiwa na malalamiko, wasiliana nasi kwanza na tutajaribu kuyatatua ndani ya siku 14. Tusipoweza, yeyote kati yetu anaweza kupendekeza upatanishi nchini Kenya. La sivyo, mahakama za Kenya (pamoja na Mahakama ya Madai Madogo) zitaamua. Watumiaji wanaweza pia kuwasiliana na Mamlaka ya Ushindani ya Kenya kuhusu masuala ya kulinda watumiaji.',
        ],
      },
    ],
  },
};

// ---------------------------------------------------------------------------
// Data protection policy (how i12farm governs personal data; ODPC guidance
// note on data protection policies, 2026)
// ---------------------------------------------------------------------------

export const DATA_PROTECTION: LegalDocs = {
  en: {
    title: 'Data protection policy',
    intro: `This policy sets out how ${ORG.name} (i12farm) meets Kenya’s Data Protection Act 2019 and its regulations across the business. It applies to all personal data i12farm handles, in the app, on paper and in the field, and to everyone who handles it for us: directors, staff, field agents, contractors and service providers. Users can read how this affects them in our Privacy notice.`,
    sections: [
      {
        heading: '1. Our role and registration',
        body: [
          `i12farm is the data controller for its users’ personal data, and is registered with the Office of the Data Protection Commissioner (certificate ${ORG.odpcNo}), renewed every two years. Our data protection officer is ${dpo}. The officer reports to the directors, advises on every new use of personal data, handles requests and complaints, and is the contact point for the ODPC.`,
        ],
      },
      {
        heading: '2. Principles we follow',
        body: [
          'In line with section 25 of the Act, personal data at i12farm is:',
          '- used lawfully, fairly and openly, and in a way that respects privacy;',
          '- collected for clear purposes and not used for unrelated ones;',
          '- limited to what is needed (for example: no ID numbers, approximate map pins by default, partners see only totals of 3 or more);',
          '- kept accurate, with users able to correct it themselves;',
          '- kept no longer than needed (section 9);',
          '- kept secure (section 6);',
          '- not moved out of Kenya without proof of safeguards (section 8).',
          'The directors are accountable for this policy and must be able to show we follow it.',
        ],
      },
      {
        heading: '3. What we process and why',
        body: [
          'We keep a record of processing activities, as regulation 46 requires, listing for each activity its purpose, data, people concerned, recipients, transfers, retention and security. In summary:',
          '- Accounts, farm listings, orders, payments, payouts, ebook sales and ads: performance of contract.',
          '- Payment, tax and accounting records; responses to lawful orders: legal obligation.',
          '- Security records, fraud and spam prevention, farm ranking, usage analytics, anonymous county insights: legitimate interests, each backed by a written legitimate interest assessment.',
          '- Notifications, location for “near me”, marketing messages: consent, recorded with its date and the version of the notice agreed to, and as easy to withdraw as to give.',
          'We do not process sensitive personal data. Any new purpose is checked by the data protection officer before it starts.',
        ],
      },
      {
        heading: '4. Data subject requests',
        body: [
          'Users can download or delete their data in the app. Other requests go to the data protection officer, who verifies the requester’s identity and logs each request. We answer within these times from the regulations:',
          '- access: 7 days;',
          '- correction, deletion and restriction: 14 days;',
          '- objection: 7 days for direct marketing (always honoured), otherwise 14 days;',
          '- data portability: 30 days;',
          '- review of any automated decision: within a reasonable time, by a person.',
          'Requests are free unless clearly unfounded or repeated. If we refuse, we give the reason in writing and tell the person they can complain to the ODPC.',
        ],
      },
      {
        heading: '5. Privacy built into the app',
        body: [
          '- Farm locations: exact points are visible only to the farm’s managers; the public pin is about 1 km away unless the farm chooses otherwise.',
          '- Vets see a requester’s name and phone only after accepting the request; farms see a buyer’s details only for that buyer’s order.',
          '- Search words are stored without any user, phone or location and deleted after 180 days; partner pages hide groups smaller than 3.',
          '- Ebook copies are stamped with the buyer’s name and phone to deter sharing; offline copies are cleared at sign-out.',
          '- Ad statistics are counts only; advertisers never see who viewed or tapped an ad.',
          '- Account deletion removes names, contacts, exact locations and message text, and keeps financial records without identity.',
        ],
      },
      {
        heading: '6. Security',
        body: [
          'We protect personal data with: passwords stored as strong hashes; encryption in transit (HTTPS) and for backups; database row-level rules so each person reaches only their own private data; least-privilege staff roles with every staff action on accounts logged; session limits and sign-in attempt limits; limits on mass sign-ups; encrypted nightly backups kept 30 days; secrets kept out of code; and regular review of access and security updates.',
        ],
      },
      {
        heading: '7. Service providers and data sharing',
        body: [
          'Every provider that handles personal data for us (hosting, database, payments, email, maps, backups) does so under a written agreement that limits it to our instructions, requires confidentiality and security, requires our approval for sub-processors, and requires it to tell us of a breach within 48 hours. We keep a register of these providers and review it every year.',
          'We share personal data with another controller only where the law requires it or under a data sharing agreement. Partners receive aggregated, non-identifying figures only.',
        ],
      },
      {
        heading: '8. Transfers outside Kenya',
        body: [
          'Our web server is in France and some providers store data in Europe or the United States. Before any transfer we document the safeguards (law in the destination country such as the GDPR, or contract terms at least as protective as Kenyan law), why the transfer is necessary, and the security in place, and we can show this to the ODPC on request. We record transfers as regulation 41 requires. Sensitive personal data is never transferred.',
        ],
      },
      {
        heading: '9. Retention and disposal',
        body: [
          '- Account, profile, farm listing, messages: while the account is open; personal fields removed within 14 days of deletion.',
          '- Orders, payments, payouts, ledger, ebook and ad sales: 7 years, without identity after account deletion.',
          '- Search log: 180 days, then deleted automatically.',
          '- App-usage and contact-tap records: identity removed automatically after 2 years.',
          '- Sign-in sessions and attempts (IP addresses): deleted automatically after 1 year; sign-up network hashes after 30 days.',
          '- Vet requests and farm reports: anonymised 2 years after closing.',
          '- Staff action log: 5 years.',
          '- Backups: 30 days.',
          'When a period ends, data is deleted or made anonymous so it can no longer identify anyone. Retention periods are reviewed with this policy.',
        ],
      },
      {
        heading: '10. Analysis and research',
        body: [
          'We keep information to study farming and markets over time, but only in anonymised or aggregated form once it is no longer needed for its original purpose. We do not use personal data for commercial purposes beyond our own services, or sell it, without the person’s express consent (section 37).',
        ],
      },
      {
        heading: '11. Data protection impact assessments',
        body: [
          'Before starting processing likely to carry high risk, such as new uses of location, payments, profiling, large-scale analytics, artificial intelligence or a new cloud provider abroad, the data protection officer leads a data protection impact assessment and, where the law requires, consults the ODPC.',
        ],
      },
      {
        heading: '12. Personal data breaches',
        body: [
          '- Anyone who suspects a breach tells the data protection officer at once.',
          '- We contain it, assess the risk to people, and record it in the breach register.',
          '- Where there is a real risk of harm, we notify the ODPC within 72 hours of becoming aware (giving reasons for any delay), and tell affected users without undue delay, in plain language, with steps they can take. Information may be given in stages.',
          '- Our providers must tell us within 48 hours of becoming aware of a breach.',
          '- Each breach is reviewed afterwards to prevent it happening again.',
        ],
      },
      {
        heading: '13. Children and vulnerable people',
        body: [
          'Accounts are for adults (18+). We do not knowingly collect children’s data; if we find it without a parent’s or guardian’s consent, we delete it. Field agents who help farmers who cannot read or use a phone explain in their language what is collected and why, and act only with the farmer’s permission.',
        ],
      },
      {
        heading: '14. Training and responsibilities',
        body: [
          'Everyone who handles personal data for i12farm is trained when they join and every year after, signs a confidentiality undertaking, and may face disciplinary action for breaking this policy. Field agents are trained on consent, claim codes and keeping farmers’ details private.',
        ],
      },
      {
        heading: '15. Complaints',
        body: [
          'Complaints go to the data protection officer, are logged, and are answered within 14 days. Anyone may also complain to the Office of the Data Protection Commissioner (www.odpc.go.ke).',
        ],
      },
      {
        heading: '16. Review',
        body: [
          'The directors approve this policy. It is reviewed at least once a year, and also after a breach, a significant change in how we process data, or a change in the law. The data protection officer reports to the directors at least once a year on compliance, requests, breaches and training.',
        ],
      },
    ],
  },
  sw: {
    title: 'Sera ya kulinda data',
    intro: `Sera hii inaeleza jinsi ${ORG.name} (i12farm) inavyotimiza Sheria ya Kulinda Data ya Kenya ya 2019 na kanuni zake katika biashara yote. Inahusu data binafsi yote i12farm inayoshughulikia, kwenye app, kwenye karatasi na nyanjani, na kila anayeishughulikia kwa niaba yetu: wakurugenzi, wafanyakazi, mawakala, wakandarasi na watoa huduma. Watumiaji wanaweza kusoma jinsi hii inavyowahusu katika Ilani yetu ya faragha.`,
    sections: [
      {
        heading: '1. Jukumu letu na usajili',
        body: [
          `i12farm ni mdhibiti wa data binafsi ya watumiaji wake, na imesajiliwa na Ofisi ya Kamishna wa Kulinda Data (cheti ${ORG.odpcNo}), kinachofanywa upya kila miaka miwili. Afisa wetu wa kulinda data ni ${dpo}. Afisa huripoti kwa wakurugenzi, hushauri kuhusu kila matumizi mapya ya data binafsi, hushughulikia maombi na malalamiko, na ndiye mawasiliano kwa ODPC.`,
        ],
      },
      {
        heading: '2. Kanuni tunazofuata',
        body: [
          'Kulingana na kifungu cha 25 cha Sheria, data binafsi katika i12farm:',
          '- hutumika kihalali, kwa haki na kwa uwazi, kwa namna inayoheshimu faragha;',
          '- hukusanywa kwa madhumuni yaliyo wazi na haitumiki kwa yasiyohusiana;',
          '- huwekewa mipaka kwa kinachohitajika (kwa mfano: hakuna nambari za kitambulisho, alama za ramani za kukadiria kwa kawaida, washirika huona jumla za watu 3 au zaidi tu);',
          '- huwekwa sahihi, na watumiaji wanaweza kuirekebisha wenyewe;',
          '- haihifadhiwi zaidi ya inavyohitajika (sehemu ya 9);',
          '- huwekwa salama (sehemu ya 6);',
          '- haihamishwi nje ya Kenya bila ushahidi wa kinga (sehemu ya 8).',
          'Wakurugenzi wanawajibika kwa sera hii na lazima waweze kuonyesha tunaifuata.',
        ],
      },
      {
        heading: '3. Tunachoshughulikia na kwa nini',
        body: [
          'Tunaweka rekodi ya shughuli za kushughulikia data, kama kanuni ya 46 inavyotaka, ikionyesha kwa kila shughuli madhumuni, data, watu wanaohusika, wapokeaji, uhamisho, muda wa kuhifadhi na usalama. Kwa ufupi:',
          '- Akaunti, mashamba, oda, malipo, malipo kwa mashamba, mauzo ya vitabu na matangazo: kutekeleza mkataba.',
          '- Rekodi za malipo, kodi na hesabu; kujibu amri halali: wajibu wa kisheria.',
          '- Rekodi za usalama, kuzuia ulaghai na barua taka, kupanga mashamba, takwimu za matumizi, takwimu za kaunti zisizotaja mtu: maslahi halali, kila moja likiwa na tathmini ya maslahi halali iliyoandikwa.',
          '- Arifa, mahali kwa “karibu nami”, ujumbe wa matangazo: idhini, inayorekodiwa na tarehe na toleo la ilani lililokubaliwa, na ni rahisi kuiondoa kama kuitoa.',
          'Hatushughulikii data nyeti. Madhumuni yoyote mapya hukaguliwa na afisa wa kulinda data kabla ya kuanza.',
        ],
      },
      {
        heading: '4. Maombi ya wenye data',
        body: [
          'Watumiaji wanaweza kupakua au kufuta data yao kwenye app. Maombi mengine huenda kwa afisa wa kulinda data, anayethibitisha utambulisho wa muombaji na kurekodi kila ombi. Tunajibu ndani ya muda huu wa kanuni:',
          '- kupata data: siku 7;',
          '- kurekebisha, kufuta na kuzuia: siku 14;',
          '- kupinga: siku 7 kwa matangazo ya moja kwa moja (hukubaliwa kila wakati), vinginevyo siku 14;',
          '- kuhamisha data: siku 30;',
          '- kukagua uamuzi wowote wa kompyuta: ndani ya muda unaofaa, na mtu.',
          'Maombi ni bure isipokuwa yakiwa wazi hayana msingi au yanarudiwa. Tukikataa, tunatoa sababu kwa maandishi na kumwambia mtu anaweza kulalamika kwa ODPC.',
        ],
      },
      {
        heading: '5. Faragha iliyojengwa ndani ya app',
        body: [
          '- Mahali pa mashamba: mahali halisi huonekana na wasimamizi wa shamba tu; alama ya umma iko karibu kilomita 1 isipokuwa shamba lichague vinginevyo.',
          '- Madaktari huona jina na simu ya muombaji baada ya kukubali ombi tu; mashamba huona taarifa za mnunuzi kwa oda ya mnunuzi huyo tu.',
          '- Maneno ya utafutaji huhifadhiwa bila mtumiaji, simu wala mahali na hufutwa baada ya siku 180; kurasa za washirika huficha makundi madogo kuliko 3.',
          '- Nakala za vitabu hugongwa jina na simu ya mnunuzi kuzuia kushirikishwa; nakala za bila mtandao hufutwa mtu akitoka.',
          '- Takwimu za matangazo ni idadi tu; watangazaji kamwe hawaoni nani aliona au kubonyeza tangazo.',
          '- Kufuta akaunti huondoa majina, mawasiliano, mahali halisi na maandishi ya ujumbe, na huhifadhi rekodi za fedha bila utambulisho.',
        ],
      },
      {
        heading: '6. Usalama',
        body: [
          'Tunalinda data binafsi kwa: manenosiri yaliyofichwa kwa njia imara; kuficha data ikisafirishwa (HTTPS) na nakala za akiba; sheria za hifadhidata ili kila mtu afikie data yake binafsi tu; nafasi za wafanyakazi zenye ufikiaji mdogo unaohitajika na kila hatua yao kwenye akaunti kurekodiwa; mipaka ya vipindi na majaribio ya kuingia; mipaka ya kujisajili kwa wingi; nakala za akiba za kila usiku zilizofichwa na kuhifadhiwa siku 30; siri kuwekwa nje ya msimbo; na ukaguzi wa mara kwa mara wa ufikiaji na masasisho ya usalama.',
        ],
      },
      {
        heading: '7. Watoa huduma na kushiriki data',
        body: [
          'Kila mtoa huduma anayeshughulikia data binafsi kwa niaba yetu (seva, hifadhidata, malipo, barua pepe, ramani, nakala za akiba) hufanya hivyo chini ya makubaliano ya maandishi yanayomzuia kwa maagizo yetu, yanayotaka usiri na usalama, idhini yetu kwa watoa huduma wake wadogo, na atuarifu kuhusu uvunjaji ndani ya saa 48. Tunaweka orodha ya watoa huduma hawa na kuikagua kila mwaka.',
          'Tunashiriki data binafsi na mdhibiti mwingine pale sheria inapotaka au chini ya makubaliano ya kushiriki data tu. Washirika hupokea takwimu za jumla zisizotambulisha mtu tu.',
        ],
      },
      {
        heading: '8. Uhamisho nje ya Kenya',
        body: [
          'Seva yetu iko Ufaransa na baadhi ya watoa huduma huhifadhi data Ulaya au Marekani. Kabla ya uhamisho wowote tunaandika kinga zilizopo (sheria ya nchi inayopokea kama GDPR, au masharti ya mkataba yanayolinda angalau kama sheria ya Kenya), kwa nini uhamisho ni muhimu, na usalama uliopo, na tunaweza kuonyesha haya kwa ODPC ikiombwa. Tunarekodi uhamisho kama kanuni ya 41 inavyotaka. Data nyeti haihamishwi kamwe.',
        ],
      },
      {
        heading: '9. Muda wa kuhifadhi na kuondoa data',
        body: [
          '- Akaunti, wasifu, shamba, ujumbe: akaunti ikiwa wazi; taarifa binafsi huondolewa ndani ya siku 14 baada ya kufuta.',
          '- Oda, malipo, malipo kwa mashamba, daftari la pesa, mauzo ya vitabu na matangazo: miaka 7, bila utambulisho baada ya kufuta akaunti.',
          '- Kumbukumbu za utafutaji: siku 180, kisha hufutwa moja kwa moja.',
          '- Rekodi za matumizi ya app na za kubonyeza simu/WhatsApp: utambulisho huondolewa moja kwa moja baada ya miaka 2.',
          '- Vipindi na majaribio ya kuingia (anwani za IP): hufutwa moja kwa moja baada ya mwaka 1; alama za mtandao wa kujisajili baada ya siku 30.',
          '- Maombi ya daktari na ripoti za mashamba: huondolewa majina miaka 2 baada ya kufungwa.',
          '- Kumbukumbu ya hatua za wafanyakazi: miaka 5.',
          '- Nakala za akiba: siku 30.',
          'Muda ukiisha, data hufutwa au kufanywa isitambulishe mtu yeyote tena. Muda wa kuhifadhi hukaguliwa pamoja na sera hii.',
        ],
      },
      {
        heading: '10. Uchambuzi na utafiti',
        body: [
          'Tunahifadhi taarifa ili kuchunguza kilimo na masoko kwa muda, lakini kwa namna isiyotaja majina au ya jumla tu, baada ya kutohitajika tena kwa madhumuni yake ya awali. Hatutumii data binafsi kwa biashara nje ya huduma zetu, wala kuiuza, bila idhini ya wazi ya mhusika (kifungu cha 37).',
        ],
      },
      {
        heading: '11. Tathmini ya athari kwa ulinzi wa data',
        body: [
          'Kabla ya kuanza kushughulikia data kwa namna yenye hatari kubwa, kama matumizi mapya ya mahali, malipo, kuchambua tabia za watu, takwimu kwa wingi, akili bandia au mtoa huduma mpya wa nje ya nchi, afisa wa kulinda data huongoza tathmini ya athari na, sheria ikitaka, hushauriana na ODPC.',
        ],
      },
      {
        heading: '12. Uvunjaji wa usalama wa data',
        body: [
          '- Yeyote anayeshuku uvunjaji humwarifu afisa wa kulinda data mara moja.',
          '- Tunaudhibiti, tunapima hatari kwa watu, na kuurekodi kwenye daftari la uvunjaji.',
          '- Pakiwa na hatari ya kweli ya madhara, tunaiarifu ODPC ndani ya saa 72 tangu kujua (tukitoa sababu za kuchelewa kokote), na kuwaarifu watumiaji walioathirika bila kuchelewa, kwa lugha rahisi, pamoja na hatua wanazoweza kuchukua. Taarifa inaweza kutolewa kwa awamu.',
          '- Watoa huduma wetu lazima watuarifu ndani ya saa 48 tangu kujua kuhusu uvunjaji.',
          '- Kila uvunjaji hukaguliwa baadaye ili usijirudie.',
        ],
      },
      {
        heading: '13. Watoto na watu walio hatarini',
        body: [
          'Akaunti ni za watu wazima (miaka 18+). Hatukusanyi data ya watoto kwa kujua; tukiipata bila idhini ya mzazi au mlezi, tunaifuta. Mawakala wanaowasaidia wakulima wasioweza kusoma au kutumia simu huwaeleza kwa lugha yao kinachokusanywa na kwa nini, na hufanya kazi kwa ruhusa ya mkulima tu.',
        ],
      },
      {
        heading: '14. Mafunzo na majukumu',
        body: [
          'Kila anayeshughulikia data binafsi kwa i12farm hupewa mafunzo anapojiunga na kila mwaka baadaye, husaini ahadi ya usiri, na anaweza kuchukuliwa hatua za kinidhamu akivunja sera hii. Mawakala hufundishwa kuhusu idhini, misimbo ya kudai shamba na kuweka taarifa za wakulima siri.',
        ],
      },
      {
        heading: '15. Malalamiko',
        body: [
          'Malalamiko huenda kwa afisa wa kulinda data, hurekodiwa, na hujibiwa ndani ya siku 14. Yeyote anaweza pia kulalamika kwa Ofisi ya Kamishna wa Kulinda Data (www.odpc.go.ke).',
        ],
      },
      {
        heading: '16. Ukaguzi',
        body: [
          'Wakurugenzi huidhinisha sera hii. Hukaguliwa angalau mara moja kwa mwaka, na pia baada ya uvunjaji, mabadiliko makubwa ya jinsi tunavyoshughulikia data, au mabadiliko ya sheria. Afisa wa kulinda data huripoti kwa wakurugenzi angalau mara moja kwa mwaka kuhusu utiifu, maombi, uvunjaji na mafunzo.',
        ],
      },
    ],
  },
};
