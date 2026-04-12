export const NAV_ITEMS = [
  { id: "home", label: "Vision" },
  { id: "quiz", label: "Découvrir sa section" },
  { id: "ideas", label: "Mur des idées" },
];

export const HERO_METRICS = [
  { value: "4", label: "pôles qui se complètent" },
  { value: "1", label: "collectif ancré à l'EPAU" },
  { value: "∞", label: "projets à imaginer ensemble" },
];

export const TRACKS = [
  {
    id: "arch",
    index: "01",
    label: "Architecture",
    eyebrow: "Forme, usage, atmosphère",
    blurb:
      "Vous traduisez une intention en espace clair, habitable et mémorable.",
    color: "#d5a15b",
    soft: "rgba(213, 161, 91, 0.16)",
    outline: "rgba(213, 161, 91, 0.34)",
  },
  {
    id: "eco",
    index: "02",
    label: "Écosystèmes",
    eyebrow: "Systèmes vivants, impact, équilibre",
    blurb:
      "Vous lisez les interactions entre humain, matière, climat et territoire.",
    color: "#83c3a6",
    soft: "rgba(131, 195, 166, 0.16)",
    outline: "rgba(131, 195, 166, 0.34)",
  },
  {
    id: "tech",
    index: "03",
    label: "Technologie",
    eyebrow: "Code, outils, intelligence",
    blurb:
      "Vous aimez bâtir des systèmes fiables, utiles et capables d'évoluer.",
    color: "#80aef8",
    soft: "rgba(128, 174, 248, 0.16)",
    outline: "rgba(128, 174, 248, 0.34)",
  },
  {
    id: "inno",
    index: "04",
    label: "Innovation",
    eyebrow: "Vision, expérimentation, lancement",
    blurb:
      "Vous voyez l'opportunité avant les autres et donnez une forme neuve aux idées.",
    color: "#f2b56b",
    soft: "rgba(242, 181, 107, 0.18)",
    outline: "rgba(242, 181, 107, 0.36)",
  },
];

export const HOME_PILLARS = [
  {
    title: "Observer avec précision",
    text: "Nous partons toujours du réel: un site, un usage, un besoin, une tension à résoudre.",
  },
  {
    title: "Prototyper sans lourdeur",
    text: "Croquis, maquette, scénario, interface ou preuve de concept: l'idée prend vite une forme testable.",
  },
  {
    title: "Construire en collectif",
    text: "AXIUM gagne en force quand les disciplines se croisent plutôt que de travailler côte à côte.",
  },
];

export const QUESTIONS = [
  {
    prompt: "Quand un espace vous semble mal pensé, quel est votre premier réflexe ?",
    answers: [
      {
        section: "arch",
        title: "Je redessine les flux",
        detail: "Je recompose les volumes, les parcours et la lumière pour rendre le lieu lisible.",
      },
      {
        section: "eco",
        title: "J'observe les impacts",
        detail: "Je regarde les effets sur le climat, la biodiversité, l'énergie et le confort.",
      },
      {
        section: "tech",
        title: "Je cherche un système",
        detail: "Je pense outil, automatisation, données ou interface capable d'améliorer l'usage.",
      },
      {
        section: "inno",
        title: "Je reformule le problème",
        detail: "Je préfère repartir du besoin pour imaginer une réponse plus inattendue.",
      },
    ],
  },
  {
    prompt: "Quel projet vous donne envie d'y consacrer vos soirées ?",
    answers: [
      {
        section: "arch",
        title: "Un pavillon expérimental",
        detail: "Un lieu qui raconte une idée forte à travers sa matière et son implantation.",
      },
      {
        section: "eco",
        title: "Un dispositif régénératif",
        detail: "Quelque chose qui restaure un équilibre écologique plutôt que de limiter les dégâts.",
      },
      {
        section: "tech",
        title: "Une plateforme utile",
        detail: "Un produit numérique clair, robuste et vraiment utilisé.",
      },
      {
        section: "inno",
        title: "Un concept à lancer",
        detail: "Je suis attiré par les formats hybrides et les projets encore sans catégorie.",
      },
    ],
  },
  {
    prompt: "Face à un défi complexe, vous commencez le plus souvent par...",
    answers: [
      {
        section: "arch",
        title: "Cartographier les relations",
        detail: "Je pose un plan, des usages, des contraintes et une logique de composition.",
      },
      {
        section: "eco",
        title: "Lire le système global",
        detail: "Je relie les causes et les conséquences avant d'avancer sur la solution.",
      },
      {
        section: "tech",
        title: "Découper le problème",
        detail: "Je transforme la complexité en étapes, règles et modules actionnables.",
      },
      {
        section: "inno",
        title: "Tester une hypothèse",
        detail: "Je préfère vite mettre une intuition en mouvement pour voir ce qu'elle révèle.",
      },
    ],
  },
  {
    prompt: "Dans une équipe, quel rôle vous ressemble le plus ?",
    answers: [
      {
        section: "arch",
        title: "Le metteur en cohérence",
        detail: "J'aide à donner une direction formelle et une présence claire au projet.",
      },
      {
        section: "eco",
        title: "Le gardien des équilibres",
        detail: "Je rappelle les impacts réels et j'évite les décisions déconnectées du contexte.",
      },
      {
        section: "tech",
        title: "Le bâtisseur opérationnel",
        detail: "Je structure, j'assemble et je rends l'idée fonctionnelle.",
      },
      {
        section: "inno",
        title: "Le déclencheur",
        detail: "Je pousse l'équipe à aller plus loin, plus vite et plus audacieusement.",
      },
    ],
  },
  {
    prompt: "Quel futur vous attire le plus ?",
    answers: [
      {
        section: "arch",
        title: "Des lieux plus justes",
        detail: "Des espaces où l'on ressent immédiatement la qualité d'usage et de vie.",
      },
      {
        section: "eco",
        title: "Des territoires résilients",
        detail: "Des projets qui réparent et anticipent au lieu de simplement compenser.",
      },
      {
        section: "tech",
        title: "Des outils intelligents",
        detail: "Des systèmes numériques capables de simplifier la décision et l'action.",
      },
      {
        section: "inno",
        title: "Des modèles inédits",
        detail: "Des idées qui déplacent les standards et ouvrent de nouvelles pratiques.",
      },
    ],
  },
];

export const PROFILES = {
  arch: {
    title: "Architecte d'expérience",
    summary:
      "Vous pensez d'abord en forme, en circulation et en présence. Votre force est de rendre une intention tangible, lisible et désirable.",
    strengths: [
      "Lecture spatiale",
      "Composition sensible",
      "Vision d'ensemble",
    ],
    recommendation:
      "La section Architecture vous donnera un terrain naturel pour organiser des idées fortes dans l'espace.",
  },
  eco: {
    title: "Stratège des écosystèmes",
    summary:
      "Vous raisonnez en relations et en équilibres. Vous voyez les effets d'un choix avant même qu'ils n'apparaissent.",
    strengths: [
      "Pensée systémique",
      "Lecture environnementale",
      "Impact durable",
    ],
    recommendation:
      "La section Écosystèmes vous correspond si vous voulez faire dialoguer projet, vivant et territoire.",
  },
  tech: {
    title: "Bâtisseur numérique",
    summary:
      "Vous aimez transformer une idée en mécanisme fiable. Vous avancez par structure, logique et précision opérationnelle.",
    strengths: [
      "Esprit analytique",
      "Architecture de solutions",
      "Prototype fonctionnel",
    ],
    recommendation:
      "La section Technologie est votre terrain si vous aimez faire passer le projet du concept à l'outil réel.",
  },
  inno: {
    title: "Catalyseur d'innovation",
    summary:
      "Vous ouvrez les possibles avant qu'ils ne deviennent évidents. Votre valeur tient dans la vitesse de lecture et l'audace des pistes proposées.",
    strengths: [
      "Vision",
      "Expérimentation",
      "Énergie de lancement",
    ],
    recommendation:
      "La section Innovation vous conviendra si vous aimez initier, tester et porter des idées encore en friche.",
  },
};

export const SEED_IDEAS = [
  {
    id: "seed-1",
    author: "Samia",
    text: "Créer une cartographie vivante des bâtiments de l'EPAU avec données climatiques, histoires d'usage et pistes de réemploi.",
    section: "tech",
    likes: 8,
    liked: false,
    createdAt: 1712844000000,
  },
  {
    id: "seed-2",
    author: "Karim",
    text: "Concevoir un micro-jardin expérimental sur campus pour tester ombrage, récupération d'eau et pédagogie environnementale.",
    section: "eco",
    likes: 6,
    liked: false,
    createdAt: 1712847600000,
  },
  {
    id: "seed-3",
    author: "Rym",
    text: "Imaginer une installation légère inspirée du patrimoine algérien pour raconter l'identité du club dès l'entrée des événements.",
    section: "arch",
    likes: 11,
    liked: false,
    createdAt: 1712851200000,
  },
];

