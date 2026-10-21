// Stories of the prophets, part 1 (Adam → Lut). Every chapter retells only
// what its own Quran passage says (surah:from-to), shown with it in the app.
export default [
  {
    slug: 'adam',
    name: { ar: 'آدم', en: 'Adam', fr: 'Adam' },
    epithet: { ar: 'أبو البشر', en: 'Father of mankind', fr: "Père de l'humanité" },
    summary: {
      ar: 'أول إنسان خلقه الله، وجعله خليفة في الأرض، وعلّمه الأسماء كلها. أسكنه الجنة هو وزوجه، ثم أهبطهما إلى الأرض بعد أن تاب عليه.',
      en: 'The first human being. Allah made him a successor on earth and taught him the names of all things. He lived in the Garden with his wife, then came down to earth after Allah accepted his repentance.',
      fr: "Le premier être humain. Allah fit de lui un successeur sur terre et lui enseigna les noms de toute chose. Il habita le Paradis avec son épouse, puis descendit sur terre après qu'Allah eut accepté son repentir.",
    },
    lessons: {
      ar: ['العلم تشريف من الله للإنسان', 'الكِبر أول معصية عُصي الله بها', 'باب التوبة مفتوح لمن اعترف بذنبه'],
      en: ['Knowledge is an honour Allah gave to mankind', 'Arrogance was the first sin', 'The door of repentance is open to whoever admits his mistake'],
      fr: ["Le savoir est un honneur qu'Allah a accordé à l'homme", "L'orgueil fut le premier péché", 'La porte du repentir est ouverte à qui reconnaît sa faute'],
    },
    chapters: [
      {
        surah: 2, from: 30, to: 33,
        title: { ar: 'الخليفة في الأرض', en: 'A successor on earth', fr: 'Un successeur sur terre' },
        body: {
          ar: 'أخبر الله الملائكة أنه جاعل في الأرض خليفة، فسألوا: أتجعل فيها من يفسد فيها ويسفك الدماء؟ فقال: إني أعلم ما لا تعلمون. ثم علّم آدمَ الأسماء كلها، وعرضها على الملائكة فلم يعرفوها، فأنبأهم آدم بها، فظهر فضل العلم الذي أكرمه الله به.',
          en: 'Allah told the angels that He would place a successor on earth. They asked whether He would place there one who would spread corruption and shed blood. He answered: "I know what you do not know." Then He taught Adam the names of all things and showed them to the angels, who could not name them. Adam named them, and the honour of the knowledge Allah had given him became clear.',
          fr: "Allah annonça aux anges qu'Il allait établir sur terre un successeur. Ils demandèrent s'Il y placerait quelqu'un qui y sèmerait la corruption et verserait le sang. Il répondit : « Je sais ce que vous ne savez pas. » Puis Il apprit à Adam les noms de toute chose et les présenta aux anges, qui ne purent les nommer. Adam les nomma, et l'honneur du savoir qu'Allah lui avait donné apparut.",
        },
      },
      {
        surah: 7, from: 11, to: 18,
        title: { ar: 'كِبر إبليس', en: 'The pride of Iblis', fr: "L'orgueil d'Iblis" },
        body: {
          ar: 'أمر الله الملائكة أن يسجدوا لآدم فسجدوا إلا إبليس، قال: أنا خير منه، خلقتني من نار وخلقته من طين. فطرده الله من الجنة، فطلب أن يُمهَل إلى يوم البعث، وتوعّد أن يقعد لبني آدم على الصراط المستقيم يأتيهم من كل جهة.',
          en: 'Allah commanded the angels to prostrate to Adam, and they all did except Iblis. "I am better than him," he said. "You created me from fire and him from clay." Allah expelled him from Paradise. Iblis asked to be given respite until the Day of Resurrection, and vowed to lie in wait for Adam\'s children on the straight path, coming at them from every side.',
          fr: "Allah ordonna aux anges de se prosterner devant Adam, et tous le firent sauf Iblis. « Je suis meilleur que lui, dit-il. Tu m'as créé de feu et Tu l'as créé d'argile. » Allah le chassa du Paradis. Iblis demanda un répit jusqu'au Jour de la Résurrection et jura de guetter les enfants d'Adam sur le droit chemin, les assaillant de tous côtés.",
        },
      },
      {
        surah: 7, from: 19, to: 25,
        title: { ar: 'الشجرة والتوبة', en: 'The tree and the repentance', fr: "L'arbre et le repentir" },
        body: {
          ar: 'أسكن الله آدم وزوجه الجنة يأكلان منها حيث شاءا، ونهاهما عن شجرة واحدة. فوسوس لهما الشيطان وحلف لهما إنه لهما ناصح، فأكلا منها. فلما عرفا خطأهما لم يتكبّرا كما تكبّر إبليس، بل قالا: ربنا ظلمنا أنفسنا وإن لم تغفر لنا وترحمنا لنكونن من الخاسرين.',
          en: 'Allah let Adam and his wife live in the Garden, eating from wherever they wished, and forbade them a single tree. Satan whispered to them and swore that he was their sincere adviser, and they ate from it. When they saw their mistake they did not grow proud as Iblis had. They said: "Our Lord, we have wronged ourselves. If You do not forgive us and have mercy on us, we will surely be among the losers."',
          fr: "Allah installa Adam et son épouse au Paradis, où ils mangeaient où ils voulaient, et leur interdit un seul arbre. Satan leur murmura des tentations et leur jura qu'il était leur conseiller sincère, et ils en mangèrent. Voyant leur faute, ils ne s'enorgueillirent pas comme Iblis. Ils dirent : « Seigneur, nous nous sommes fait du tort. Si Tu ne nous pardonnes pas et ne nous fais pas miséricorde, nous serons certes parmi les perdants. »",
        },
      },
      {
        surah: 5, from: 27, to: 31,
        title: { ar: 'ابنا آدم', en: "The two sons of Adam", fr: "Les deux fils d'Adam" },
        body: {
          ar: 'قرّب ابنا آدم قربانًا، فتُقبِّل من أحدهما ولم يُتقبَّل من الآخر، فحسده وهدّده بالقتل. فقال له أخوه: إنما يتقبل الله من المتقين، ولئن بسطتَ إليّ يدك لتقتلني ما أنا بباسط يدي إليك. فقتله فأصبح من الخاسرين، ثم بعث الله غرابًا يبحث في الأرض ليريه كيف يواري جسد أخيه، فندم.',
          en: 'The two sons of Adam each made an offering. One was accepted and the other was not, and the one refused grew jealous and threatened to kill his brother. His brother replied: "Allah only accepts from the God-fearing. Even if you raise your hand to kill me, I will not raise mine to kill you." He killed him and became one of the losers. Then Allah sent a crow scratching the ground to show him how to bury his brother, and he was filled with regret.',
          fr: "Les deux fils d'Adam présentèrent chacun une offrande. Celle de l'un fut acceptée, celle de l'autre non, et ce dernier, jaloux, menaça de tuer son frère. Son frère répondit : « Allah n'accepte que de ceux qui Le craignent. Même si tu lèves la main pour me tuer, je ne lèverai pas la mienne pour te tuer. » Il le tua et fut parmi les perdants. Puis Allah envoya un corbeau gratter la terre pour lui montrer comment ensevelir son frère, et il fut rongé de regret.",
        },
      },
    ],
  },
  {
    slug: 'idris',
    name: { ar: 'إدريس', en: 'Idris', fr: 'Idris' },
    epithet: { ar: 'الصدّيق النبي', en: 'A man of truth and a prophet', fr: 'Un homme de vérité et un prophète' },
    summary: {
      ar: 'نبي ذكره الله في القرآن بالصدق والصبر، ورفعه مكانًا عليًّا، وأدخله في رحمته مع الصالحين.',
      en: 'A prophet the Quran praises for his truthfulness and patience. Allah raised him to a high station and admitted him into His mercy among the righteous.',
      fr: "Un prophète que le Coran loue pour sa sincérité et sa patience. Allah l'éleva à un haut rang et le fit entrer dans Sa miséricorde parmi les vertueux.",
    },
    lessons: {
      ar: ['الصدق يرفع صاحبه عند الله', 'الصبر من صفات الأنبياء'],
      en: ['Truthfulness raises a person in the sight of Allah', 'Patience is a quality of the prophets'],
      fr: ["La sincérité élève l'homme auprès d'Allah", 'La patience est une qualité des prophètes'],
    },
    chapters: [
      {
        surah: 19, from: 56, to: 57,
        title: { ar: 'مكانًا عليًّا', en: 'A high station', fr: 'Un haut rang' },
        body: {
          ar: 'يذكر الله إدريس في كتابه بأنه كان صدّيقًا نبيًّا، أي كثير الصدق في قوله وفعله، ويخبر أنه رفعه مكانًا عليًّا تكريمًا له.',
          en: 'Allah mentions Idris in His Book as a man of truth and a prophet, truthful in what he said and did, and tells us that He raised him to a high station in His honour.',
          fr: "Allah mentionne Idris dans Son Livre comme un homme de vérité et un prophète, sincère dans ses paroles et ses actes, et nous apprend qu'Il l'éleva à un haut rang pour l'honorer.",
        },
      },
      {
        surah: 21, from: 85, to: 86,
        title: { ar: 'من الصابرين', en: 'Among the patient', fr: 'Parmi les patients' },
        body: {
          ar: 'يذكر الله إدريس مع إسماعيل وذي الكفل، ويصفهم جميعًا بأنهم من الصابرين، وأنه أدخلهم في رحمته لأنهم كانوا من الصالحين.',
          en: 'Allah mentions Idris together with Ismail and Dhul-Kifl. He describes all three as patient, and says He admitted them into His mercy because they were righteous.',
          fr: "Allah cite Idris avec Ismaël et Dhoul-Kifl. Il les décrit tous trois comme patients et dit qu'Il les fit entrer dans Sa miséricorde parce qu'ils étaient vertueux.",
        },
      },
    ],
  },
  {
    slug: 'nuh',
    name: { ar: 'نوح', en: 'Nuh (Noah)', fr: 'Nouh (Noé)' },
    epithet: { ar: 'العبد الشكور', en: 'The grateful servant', fr: 'Le serviteur reconnaissant' },
    summary: {
      ar: 'أرسله الله إلى قومه فدعاهم إلى التوحيد ليلًا ونهارًا، سرًّا وجهارًا، فلم يؤمن معه إلا قليل. أمره الله ببناء السفينة، فنجّاه ومن آمن معه من الطوفان.',
      en: 'Allah sent him to his people. He called them to worship Allah alone, night and day, in private and in public, yet only a few believed. Allah told him to build the ark and saved him and the believers from the flood.',
      fr: "Allah l'envoya à son peuple. Il les appela à adorer Allah seul, nuit et jour, en privé et en public, mais seuls quelques-uns crurent. Allah lui ordonna de construire l'arche et le sauva du déluge avec les croyants.",
    },
    lessons: {
      ar: ['الداعية لا يملّ ولا ييأس', 'الاستغفار سبب للرزق والمطر', 'النسب لا ينفع بلا إيمان'],
      en: ['Whoever calls to Allah never tires or despairs', 'Seeking forgiveness brings rain and provision', 'Family ties do not save without faith'],
      fr: ["Celui qui appelle à Allah ne se lasse ni ne désespère", 'Demander pardon attire la pluie et la subsistance', 'Les liens du sang ne sauvent pas sans la foi'],
    },
    chapters: [
      {
        surah: 71, from: 1, to: 12,
        title: { ar: 'دعوة الليل والنهار', en: 'Calling night and day', fr: 'Appeler nuit et jour' },
        body: {
          ar: 'أرسل الله نوحًا ينذر قومه قبل أن يأتيهم عذاب أليم، فدعاهم إلى عبادة الله وتقواه. دعاهم ليلًا ونهارًا فما زادهم دعاؤه إلا فرارًا، كانوا يجعلون أصابعهم في آذانهم ويستغشون ثيابهم. فدعاهم جهارًا وأسرّ لهم إسرارًا، وقال: استغفروا ربكم إنه كان غفارًا، يرسل السماء عليكم مدرارًا، ويمددكم بأموال وبنين.',
          en: 'Allah sent Nuh to warn his people before a painful punishment came to them, calling them to worship and fear Allah. He called them night and day, but it only made them flee further: they put their fingers in their ears and covered themselves with their garments. He called them openly and spoke to them in private, saying: "Ask your Lord for forgiveness, He is ever forgiving. He will send you abundant rain and give you wealth and children."',
          fr: "Allah envoya Nouh avertir son peuple avant qu'un châtiment douloureux ne l'atteigne, en l'appelant à adorer et craindre Allah. Il les appela nuit et jour, mais cela ne fit qu'accroître leur fuite : ils se bouchaient les oreilles et se couvraient de leurs vêtements. Il les appela ouvertement et leur parla en secret : « Implorez le pardon de votre Seigneur, Il est très pardonneur. Il vous enverra une pluie abondante et vous accordera richesses et enfants. »",
        },
      },
      {
        surah: 11, from: 36, to: 41,
        title: { ar: 'بناء السفينة', en: 'Building the ark', fr: "La construction de l'arche" },
        body: {
          ar: 'أوحى الله إلى نوح أنه لن يؤمن من قومه إلا من قد آمن، وأمره أن يصنع الفلك بأعين الله ووحيه. فكان كلما مرّ عليه ملأ من قومه سخروا منه، فيقول: إن تسخروا منا فإنا نسخر منكم كما تسخرون. حتى إذا جاء أمر الله وفار التنور، أُمر أن يحمل فيها من كلٍّ زوجين اثنين وأهله ومن آمن، وقال: اركبوا فيها بسم الله مجراها ومرساها.',
          en: 'Allah revealed to Nuh that no more of his people would believe, and told him to build the ark under His eyes and His guidance. Each time the chiefs of his people passed by, they mocked him, and he answered: "If you mock us, we will mock you just as you mock." When Allah\'s command came and the oven gushed water, he was told to take on board a pair of every kind, his family and the believers. He said: "Embark. In the name of Allah it sails and comes to rest."',
          fr: "Allah révéla à Nouh qu'aucun autre de son peuple ne croirait, et lui ordonna de construire l'arche sous Ses yeux et selon Sa révélation. Chaque fois que les notables de son peuple passaient, ils se moquaient de lui, et il répondait : « Si vous vous moquez de nous, nous nous moquerons de vous comme vous vous moquez. » Quand vint l'ordre d'Allah et que le four se mit à bouillonner, il reçut l'ordre d'embarquer un couple de chaque espèce, sa famille et les croyants. Il dit : « Montez. Au nom d'Allah elle vogue et jette l'ancre. »",
        },
      },
      {
        surah: 11, from: 42, to: 48,
        title: { ar: 'الطوفان والابن', en: 'The flood and the son', fr: 'Le déluge et le fils' },
        body: {
          ar: 'جرت السفينة في موج كالجبال، ونادى نوح ابنه: يا بني اركب معنا. فقال: سآوي إلى جبل يعصمني من الماء. قال: لا عاصم اليوم من أمر الله إلا من رحم، وحال بينهما الموج فكان من المغرقين. ثم قيل: يا أرض ابلعي ماءك ويا سماء أقلعي، واستوت السفينة على الجودي. ودعا نوح ربه في ابنه، فعلّمه الله أن الإيمان لا النسب هو ما يجمع أهله، فاستغفر نوح ربه.',
          en: 'The ark sailed on waves like mountains. Nuh called to his son: "My son, come aboard with us." He replied: "I will take refuge on a mountain that will protect me from the water." Nuh said: "Today there is no protection from Allah\'s command except for those He has mercy on." A wave came between them and he was drowned. Then it was said: "Earth, swallow your water. Sky, hold back." The ark came to rest on al-Judi. Nuh prayed for his son, and Allah taught him that faith, not blood, makes someone his family. Nuh asked his Lord for forgiveness.',
          fr: "L'arche voguait sur des vagues hautes comme des montagnes. Nouh appela son fils : « Mon fils, monte avec nous. » Il répondit : « Je me réfugierai sur une montagne qui me protégera de l'eau. » Nouh dit : « Nul ne sera protégé aujourd'hui de l'ordre d'Allah, sauf celui à qui Il fait miséricorde. » Une vague les sépara et il fut noyé. Puis il fut dit : « Terre, absorbe ton eau. Ciel, cesse. » L'arche s'immobilisa sur le Djoudi. Nouh pria pour son fils, et Allah lui apprit que c'est la foi, non le sang, qui fait d'un homme sa famille. Nouh implora le pardon de son Seigneur.",
        },
      },
    ],
  },
  {
    slug: 'hud',
    name: { ar: 'هود', en: 'Hud', fr: 'Houd' },
    epithet: { ar: 'نبي قوم عاد', en: "Prophet to the people of 'Ad", fr: "Prophète du peuple de 'Âd" },
    summary: {
      ar: 'أرسله الله إلى قوم عاد في الأحقاف، وكانوا أهل قوة وبناء عظيم. دعاهم إلى عبادة الله وحده وذكّرهم بنعمه، فكذّبوه، فأهلكهم الله بريح عاتية ونجّى هودًا والذين آمنوا معه.',
      en: "Allah sent him to the people of 'Ad in al-Ahqaf, a mighty people of great buildings. He called them to worship Allah alone and reminded them of His blessings. They denied him, and Allah destroyed them with a furious wind, saving Hud and those who believed.",
      fr: "Allah l'envoya au peuple de 'Âd, à al-Ahqâf, un peuple puissant aux grandes constructions. Il les appela à adorer Allah seul et leur rappela Ses bienfaits. Ils le démentirent, et Allah les anéantit par un vent furieux, sauvant Houd et les croyants.",
    },
    lessons: {
      ar: ['القوة والعمران لا يغنيان عن الإيمان', 'الداعية لا يطلب أجرًا إلا من الله'],
      en: ['Power and great buildings are worth nothing without faith', 'A messenger asks no reward except from Allah'],
      fr: ['La puissance et les grandes constructions ne valent rien sans la foi', "Un messager ne demande de récompense qu'à Allah"],
    },
    chapters: [
      {
        surah: 26, from: 123, to: 140,
        title: { ar: 'القصور والمصانع', en: 'Palaces and fortresses', fr: 'Palais et forteresses' },
        body: {
          ar: 'قال هود لقومه: ألا تتقون؟ إني لكم رسول أمين، وما أسألكم عليه من أجر. أتبنون بكل مكان مرتفع علامةً تعبثون بها، وتتخذون القصور كأنكم تخلدون، وإذا بطشتم بطشتم جبارين؟ واتقوا الذي أمدّكم بالأنعام والبنين والجنات والعيون. فقالوا: سواء علينا أوعظت أم لم تكن من الواعظين، فكذّبوه فأهلكهم الله.',
          en: 'Hud said to his people: "Will you not fear Allah? I am a trustworthy messenger to you, and I ask you no reward. Do you build a monument on every height for vanity, and take palaces as if you would live forever, and strike like tyrants when you strike? Fear the One who gave you cattle, children, gardens and springs." They answered: "It is all the same to us whether you preach or not." They denied him, and Allah destroyed them.',
          fr: "Houd dit à son peuple : « Ne craindrez-vous pas Allah ? Je suis pour vous un messager digne de confiance et je ne vous demande aucun salaire. Bâtissez-vous sur chaque hauteur un monument par vanité, et des palais comme si vous deviez vivre éternellement, et frappez-vous en tyrans quand vous frappez ? Craignez Celui qui vous a donné bétail, enfants, jardins et sources. » Ils répondirent : « Que tu prêches ou non, cela nous est égal. » Ils le démentirent, et Allah les anéantit.",
        },
      },
      {
        surah: 46, from: 21, to: 26,
        title: { ar: 'السحابة', en: 'The cloud', fr: 'Le nuage' },
        body: {
          ar: 'أنذر هود قومه بالأحقاف، فقالوا: أجئتنا لتصرفنا عن آلهتنا؟ فأتنا بما تعدنا إن كنت صادقًا. فلما رأوا سحابًا مقبلًا نحو أوديتهم فرحوا وقالوا: هذا عارض ممطرنا. بل هو ما استعجلوا به: ريح فيها عذاب أليم، تدمّر كل شيء بأمر ربها، فأصبحوا لا يُرى إلا مساكنهم.',
          en: 'Hud warned his people in al-Ahqaf. They said: "Have you come to turn us away from our gods? Then bring what you threaten us with, if you are truthful." When they saw a cloud coming towards their valleys, they rejoiced: "This cloud will bring us rain!" But it was what they had asked to hasten: a wind carrying a painful punishment, destroying everything by its Lord\'s command. Afterwards nothing could be seen but their empty dwellings.',
          fr: "Houd avertit son peuple à al-Ahqâf. Ils dirent : « Es-tu venu nous détourner de nos dieux ? Apporte donc ce dont tu nous menaces, si tu es véridique. » Voyant un nuage avancer vers leurs vallées, ils se réjouirent : « Voici un nuage qui nous apporte la pluie ! » C'était au contraire ce qu'ils avaient voulu hâter : un vent porteur d'un châtiment douloureux, qui détruisit tout sur l'ordre de son Seigneur. Il ne resta plus à voir que leurs demeures vides.",
        },
      },
    ],
  },
  {
    slug: 'salih',
    name: { ar: 'صالح', en: 'Salih', fr: 'Salih' },
    epithet: { ar: 'نبي ثمود', en: 'Prophet to Thamud', fr: 'Prophète des Thamoud' },
    summary: {
      ar: 'أرسله الله إلى ثمود، وكانوا ينحتون من الجبال بيوتًا. آتاه الله الناقة آيةً، وأمرهم ألا يمسّوها بسوء، فعقروها، فأخذتهم الصيحة ونجّى الله صالحًا والمؤمنين.',
      en: 'Allah sent him to Thamud, a people who carved their homes out of the mountains. Allah gave him the she-camel as a sign and told them not to harm her. They killed her, the Blast seized them, and Allah saved Salih and the believers.',
      fr: "Allah l'envoya aux Thamoud, un peuple qui taillait ses maisons dans les montagnes. Allah lui donna la chamelle comme signe et leur ordonna de ne pas lui faire de mal. Ils la tuèrent, le Cri les saisit, et Allah sauva Salih et les croyants.",
    },
    lessons: {
      ar: ['آيات الله تُحترم ولا يُستهزأ بها', 'الرخاء قد يكون فتنة تُنسي صاحبها ربه'],
      en: ["Allah's signs are to be respected, never mocked", 'Ease and comfort can become a test that makes people forget their Lord'],
      fr: ["Les signes d'Allah se respectent et ne se moquent pas", "L'aisance peut devenir une épreuve qui fait oublier le Seigneur"],
    },
    chapters: [
      {
        surah: 26, from: 141, to: 158,
        title: { ar: 'بيوت في الجبال', en: 'Homes in the mountains', fr: 'Des maisons dans les montagnes' },
        body: {
          ar: 'قال صالح لثمود: أتُتركون فيما هاهنا آمنين، في جنات وعيون وزروع ونخل، وتنحتون من الجبال بيوتًا فارهين؟ فاتقوا الله ولا تطيعوا المسرفين. فقالوا: ما أنت إلا بشر مثلنا فأت بآية. فقال: هذه ناقة لها شرب ولكم شرب يوم معلوم، ولا تمسّوها بسوء. فعقروها فأصبحوا نادمين، وأخذهم العذاب.',
          en: 'Salih said to Thamud: "Will you be left secure in what you have here, among gardens, springs, crops and palm trees, carving homes out of the mountains with skill? Fear Allah and do not obey the extravagant." They said: "You are only a man like us. Bring a sign." He said: "Here is a she-camel. She has her day to drink and you have yours. Do not harm her." They hamstrung her and woke up full of regret, and the punishment seized them.',
          fr: "Salih dit aux Thamoud : « Serez-vous laissés en sécurité dans ce que vous avez ici, parmi jardins, sources, cultures et palmiers, taillant habilement des maisons dans les montagnes ? Craignez Allah et n'obéissez pas aux outranciers. » Ils dirent : « Tu n'es qu'un homme comme nous. Apporte un signe. » Il dit : « Voici une chamelle. Elle a son jour pour boire et vous avez le vôtre. Ne lui faites aucun mal. » Ils lui tranchèrent les jarrets et se réveillèrent pleins de regrets, et le châtiment les saisit.",
        },
      },
      {
        surah: 11, from: 64, to: 68,
        title: { ar: 'ثلاثة أيام', en: 'Three days', fr: 'Trois jours' },
        body: {
          ar: 'قال صالح: هذه ناقة الله لكم آية، فذروها تأكل في أرض الله. فعقروها، فقال: تمتعوا في داركم ثلاثة أيام، ذلك وعد غير مكذوب. فلما جاء أمر الله نجّى صالحًا والذين آمنوا معه برحمة منه، وأخذت الذين ظلموا الصيحة فأصبحوا في ديارهم جاثمين، كأن لم يغنوا فيها.',
          en: 'Salih said: "This is the she-camel of Allah, a sign for you. Let her graze on Allah\'s earth." They killed her, and he said: "Enjoy yourselves in your homes for three days. That is a promise that will not prove false." When Allah\'s command came, He saved Salih and the believers by His mercy, and the Blast seized the wrongdoers. They lay lifeless in their homes, as though they had never lived there.',
          fr: "Salih dit : « Voici la chamelle d'Allah, un signe pour vous. Laissez-la paître sur la terre d'Allah. » Ils la tuèrent, et il dit : « Jouissez de vos demeures pendant trois jours. C'est une promesse qui ne sera pas démentie. » Quand vint l'ordre d'Allah, Il sauva Salih et les croyants par Sa miséricorde, et le Cri saisit les injustes. Ils gisaient sans vie dans leurs demeures, comme s'ils n'y avaient jamais vécu.",
        },
      },
    ],
  },
  {
    slug: 'ibrahim',
    name: { ar: 'إبراهيم', en: 'Ibrahim (Abraham)', fr: 'Ibrahim (Abraham)' },
    epithet: { ar: 'خليل الله', en: 'The intimate friend of Allah', fr: "L'ami intime d'Allah" },
    summary: {
      ar: 'إمام الموحّدين وأبو الأنبياء. تفكّر في ملكوت السماوات والأرض، وحطّم الأصنام فأُلقي في النار فجعلها الله بردًا وسلامًا، وابتُلي بذبح ابنه فصدّق الرؤيا، ورفع قواعد البيت مع إسماعيل.',
      en: 'The leader of those who worship Allah alone and the father of prophets. He reflected on the heavens and the earth, broke the idols and was thrown into a fire that Allah made cool and safe. He was tested with the sacrifice of his son and fulfilled the vision, and raised the foundations of the House with Ismail.',
      fr: "Le guide de ceux qui adorent Allah seul et le père des prophètes. Il médita sur les cieux et la terre, brisa les idoles et fut jeté dans un feu qu'Allah rendit frais et paisible. Éprouvé par le sacrifice de son fils, il accomplit la vision, puis éleva les fondations de la Maison avec Ismaël.",
    },
    lessons: {
      ar: ['العقل يقود إلى التوحيد', 'من توكّل على الله كفاه', 'التسليم لأمر الله ولو شقّ على النفس'],
      en: ['Reflection leads to belief in the One God', 'Allah is enough for whoever relies on Him', "Submitting to Allah's command, even when it is hard"],
      fr: ["La réflexion conduit à l'unicité de Dieu", "Allah suffit à celui qui place sa confiance en Lui", "Se soumettre à l'ordre d'Allah, même quand il coûte"],
    },
    chapters: [
      {
        surah: 6, from: 74, to: 79,
        title: { ar: 'الكوكب والقمر والشمس', en: 'The star, the moon and the sun', fr: "L'étoile, la lune et le soleil" },
        body: {
          ar: 'قال إبراهيم لأبيه آزر: أتتخذ أصنامًا آلهة؟ إني أراك وقومك في ضلال مبين. وأراه الله ملكوت السماوات والأرض. فلما جنّ عليه الليل رأى كوكبًا فقال: هذا ربي، فلما أفل قال: لا أحب الآفلين. ثم رأى القمر ثم الشمس، فلما أفلا قال: يا قوم إني بريء مما تشركون، إني وجّهت وجهي للذي فطر السماوات والأرض.',
          en: 'Ibrahim said to his father Azar: "Do you take idols as gods? I see you and your people in clear error." Allah showed him the realm of the heavens and the earth. When night fell he saw a star and said: "This is my lord." When it set he said: "I do not love things that set." Then he saw the moon, and then the sun, and both set too. He said: "My people, I am free of what you associate with Allah. I have turned my face to the One who created the heavens and the earth."',
          fr: "Ibrahim dit à son père Azar : « Prends-tu des idoles pour divinités ? Je te vois, toi et ton peuple, dans un égarement évident. » Allah lui montra le royaume des cieux et de la terre. La nuit venue, il vit une étoile et dit : « Voici mon seigneur. » Quand elle disparut, il dit : « Je n'aime pas ce qui disparaît. » Puis il vit la lune, puis le soleil, qui disparurent aussi. Il dit : « Ô mon peuple, je désavoue ce que vous associez à Allah. Je tourne mon visage vers Celui qui a créé les cieux et la terre. »",
        },
      },
      {
        surah: 21, from: 51, to: 70,
        title: { ar: 'الأصنام والنار', en: 'The idols and the fire', fr: 'Les idoles et le feu' },
        body: {
          ar: 'سأل إبراهيم قومه: ما هذه التماثيل التي أنتم لها عاكفون؟ قالوا: وجدنا آباءنا لها عابدين. فلما ذهبوا جعلها جُذاذًا إلا كبيرًا لهم. فلما سألوه: أأنت فعلت هذا بآلهتنا؟ قال: بل فعله كبيرهم هذا فاسألوهم إن كانوا ينطقون. فعلموا أنها لا تنطق، ثم قالوا: حرّقوه. فقال الله: يا نار كوني بردًا وسلامًا على إبراهيم.',
          en: 'Ibrahim asked his people: "What are these statues you devote yourselves to?" They said: "We found our fathers worshipping them." When they were away, he broke them into pieces, all except the biggest. When they asked him: "Did you do this to our gods?", he answered: "Rather, this biggest one did it. Ask them, if they can speak." They knew the idols could not speak. Then they said: "Burn him!" And Allah said: "Fire, be cool and safe for Ibrahim."',
          fr: "Ibrahim demanda à son peuple : « Que sont ces statues auxquelles vous vous vouez ? » Ils dirent : « Nous avons trouvé nos pères en train de les adorer. » En leur absence, il les mit en pièces, sauf la plus grande. Quand ils lui demandèrent : « Est-ce toi qui as fait cela à nos dieux ? », il répondit : « C'est plutôt la plus grande que voici. Interrogez-les, si elles parlent. » Ils savaient qu'elles ne parlaient pas. Puis ils dirent : « Brûlez-le ! » Et Allah dit : « Feu, sois fraîcheur et paix pour Ibrahim. »",
        },
      },
      {
        surah: 2, from: 258, to: 258,
        title: { ar: 'الملك الذي حاجّه', en: 'The king who argued with him', fr: 'Le roi qui le défia' },
        body: {
          ar: 'جادل ملكٌ إبراهيمَ في ربه، وقد آتاه الله الملك. قال إبراهيم: ربي الذي يحيي ويميت، فقال الملك: أنا أحيي وأميت. فقال إبراهيم: فإن الله يأتي بالشمس من المشرق فأت بها من المغرب، فبُهت الذي كفر.',
          en: 'A king to whom Allah had given power argued with Ibrahim about his Lord. Ibrahim said: "My Lord is the One who gives life and causes death." The king said: "I give life and cause death." Ibrahim said: "Allah brings the sun up from the east. Bring it up from the west." The disbeliever was left speechless.',
          fr: "Un roi à qui Allah avait donné le pouvoir disputa avec Ibrahim au sujet de son Seigneur. Ibrahim dit : « Mon Seigneur est Celui qui donne la vie et la mort. » Le roi dit : « Moi aussi je donne la vie et la mort. » Ibrahim dit : « Allah fait venir le soleil du levant. Fais-le donc venir du couchant. » Le mécréant resta confondu.",
        },
      },
      {
        surah: 37, from: 99, to: 111,
        title: { ar: 'الرؤيا والفداء', en: 'The vision and the ransom', fr: 'La vision et la rançon' },
        body: {
          ar: 'دعا إبراهيم ربه أن يهب له ولدًا من الصالحين، فبشّره بغلام حليم. فلما بلغ معه السعي قال: يا بنيّ إني أرى في المنام أني أذبحك فانظر ماذا ترى. قال: يا أبت افعل ما تؤمر ستجدني إن شاء الله من الصابرين. فلما أسلما وتلّه للجبين ناداه الله: قد صدّقت الرؤيا، وفداه بذبح عظيم. والغلام في قول أكثر العلماء إسماعيل.',
          en: 'Ibrahim prayed for a righteous child, and Allah gave him the good news of a gentle boy. When the boy was old enough to work with him, Ibrahim said: "My son, I have seen in a dream that I am sacrificing you. What do you think?" He answered: "Father, do as you are commanded. You will find me patient, if Allah wills." When both had submitted and Ibrahim laid him down on his forehead, Allah called to him: "You have fulfilled the vision," and ransomed the boy with a great sacrifice. Most scholars say the boy was Ismail.',
          fr: "Ibrahim pria pour avoir un enfant vertueux, et Allah lui annonça un garçon doux. Quand l'enfant fut en âge de l'accompagner, Ibrahim dit : « Mon fils, je me vois en songe en train de t'immoler. Qu'en penses-tu ? » Il répondit : « Père, fais ce qui t'est ordonné. Tu me trouveras patient, si Allah le veut. » Quand tous deux se furent soumis et qu'Ibrahim l'eut couché sur le front, Allah l'appela : « Tu as accompli la vision », et racheta l'enfant par un sacrifice immense. Selon la plupart des savants, l'enfant était Ismaël.",
        },
      },
      {
        surah: 2, from: 124, to: 129,
        title: { ar: 'بناء البيت', en: 'Building the House', fr: 'La construction de la Maison' },
        body: {
          ar: 'ابتلى الله إبراهيم بكلمات فأتمّهن، فجعله للناس إمامًا. وجعل البيت مثابة للناس وأمنًا، ودعا إبراهيم أن يجعل مكة بلدًا آمنًا ويرزق أهله من الثمرات. ورفع إبراهيم القواعد من البيت وإسماعيل يقولان: ربنا تقبّل منا، ربنا واجعلنا مسلمَين لك، وابعث فيهم رسولًا منهم يتلو عليهم آياتك.',
          en: 'Allah tested Ibrahim with commands and he fulfilled them, so Allah made him a leader for people. Allah made the House a place of return and safety for people. Ibrahim prayed that Makkah be a safe city whose people would be given fruits. Ibrahim and Ismail raised the foundations of the House, praying: "Our Lord, accept this from us. Make us submit to You, and send among them a messenger from among them who will recite Your verses to them."',
          fr: "Allah éprouva Ibrahim par des commandements qu'il accomplit, et fit de lui un guide pour les gens. Il fit de la Maison un lieu de retour et de sécurité pour les gens. Ibrahim pria pour que La Mecque soit une cité sûre et que ses habitants reçoivent des fruits. Ibrahim et Ismaël élevèrent les fondations de la Maison en priant : « Seigneur, accepte cela de nous. Fais de nous des soumis à Toi, et envoie parmi eux un messager issu d'eux qui leur récitera Tes versets. »",
        },
      },
    ],
  },
  {
    slug: 'lut',
    name: { ar: 'لوط', en: 'Lut (Lot)', fr: 'Lout (Loth)' },
    epithet: { ar: 'المهاجر إلى ربه', en: 'He who emigrated to his Lord', fr: 'Celui qui émigra vers son Seigneur' },
    summary: {
      ar: 'آمن بإبراهيم وهاجر معه، وأرسله الله إلى قوم أتوا فاحشة لم يسبقهم بها أحد. نهاهم فأرادوا إخراجه، فنجّاه الله وأهله إلا امرأته، وجعل عالي قريتهم سافلها.',
      en: 'He believed in Ibrahim and emigrated with him. Allah sent him to a people who committed an indecency no one had committed before them. He forbade it and they wanted to drive him out. Allah saved him and his family, except his wife, and turned their town upside down.',
      fr: "Il crut en Ibrahim et émigra avec lui. Allah l'envoya à un peuple qui commettait une turpitude que nul n'avait commise avant lui. Il la leur interdit et ils voulurent le chasser. Allah le sauva avec sa famille, sauf sa femme, et renversa leur cité de fond en comble.",
    },
    lessons: {
      ar: ['الثبات على الحق ولو كان صاحبه وحيدًا', 'السكوت عن المنكر ليس حيادًا'],
      en: ['Stand firm on the truth, even alone', 'Keeping silent about evil is not neutrality'],
      fr: ['Rester ferme dans la vérité, même seul', "Se taire devant le mal n'est pas de la neutralité"],
    },
    chapters: [
      {
        surah: 7, from: 80, to: 84,
        title: { ar: 'نهيه لقومه', en: 'His warning to his people', fr: 'Son avertissement à son peuple' },
        body: {
          ar: 'قال لوط لقومه: أتأتون الفاحشة ما سبقكم بها من أحد من العالمين؟ إنكم قوم مسرفون. فما كان جوابهم إلا أن قالوا: أخرجوهم من قريتكم إنهم أناس يتطهرون. فأنجاه الله وأهله إلا امرأته كانت من الغابرين، وأمطر عليهم مطرًا، فانظر كيف كان عاقبة المجرمين.',
          en: 'Lut said to his people: "Do you commit an indecency that no one in the world has committed before you? You are a people who transgress all bounds." Their only answer was: "Drive them out of your town, they are people who want to stay pure." Allah saved him and his family, except his wife, who stayed behind, and rained stones upon them. See how the criminals ended.',
          fr: "Lout dit à son peuple : « Commettez-vous une turpitude que nul au monde n'a commise avant vous ? Vous êtes un peuple qui dépasse les limites. » Leur seule réponse fut : « Chassez-les de votre cité, ce sont des gens qui veulent rester purs. » Allah le sauva avec sa famille, sauf sa femme, qui resta en arrière, et fit pleuvoir sur eux une pluie de pierres. Vois quelle fut la fin des criminels.",
        },
      },
      {
        surah: 11, from: 77, to: 83,
        title: { ar: 'الضيوف والنجاة', en: 'The guests and the rescue', fr: 'Les hôtes et le salut' },
        body: {
          ar: 'جاءت الملائكة لوطًا في صورة ضيوف فضاق بهم ذرعًا وقال: هذا يوم عصيب، وجاءه قومه يهرعون إليه. فقال: لو أن لي بكم قوة أو آوي إلى ركن شديد. فقالت الملائكة: يا لوط إنا رسل ربك لن يصلوا إليك، فأسرِ بأهلك بقطع من الليل. فلما جاء أمر الله جعل عاليها سافلها وأمطر عليها حجارة من سجيل.',
          en: 'The angels came to Lut as guests, and he was distressed for them: "This is a hard day." His people came rushing towards him. He said: "If only I had the strength to stop you, or a strong support to turn to." The angels said: "Lut, we are messengers of your Lord. They will not reach you. Leave with your family in the last part of the night." When Allah\'s command came, He turned the town upside down and rained on it stones of baked clay.',
          fr: "Les anges vinrent chez Lout sous l'apparence d'hôtes, et il fut angoissé pour eux : « Voici un jour pénible. » Son peuple accourut vers lui. Il dit : « Si seulement j'avais la force de vous arrêter, ou un appui solide où me réfugier. » Les anges dirent : « Lout, nous sommes les messagers de ton Seigneur. Ils ne t'atteindront pas. Pars avec ta famille à la fin de la nuit. » Quand vint l'ordre d'Allah, Il renversa la cité et fit pleuvoir sur elle des pierres d'argile cuite.",
        },
      },
    ],
  },
];
