import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import logo from "../logo.png";
import heroPoster from "./assets/logo-final.png";
import {
  HERO_METRICS,
  HOME_PILLARS,
  NAV_ITEMS,
  PROFILES,
  QUESTIONS,
  SEED_IDEAS,
  TRACKS,
} from "./content";
import {
  createIdeaPost,
  fetchIdeaFeed,
  getSiteIdentity,
  startSiteSession,
  submitQuizAttempt,
  toggleIdeaApplause,
  trackSiteEvent,
} from "./lib/sitePersistence";
import { hasSupabaseConfig } from "./lib/supabase";

const DEFAULT_VIEW = "home";
const AUTHOR_STORAGE_KEY = "axium-author";
const TRACK_MAP = new Map(TRACKS.map((track) => [track.id, track]));
const TRACK_INDEX = new Map(TRACKS.map((track, index) => [track.id, index]));
const EMPTY_SCORES = Object.freeze({
  arch: 0,
  eco: 0,
  tech: 0,
  inno: 0,
});

function rankTracks(scores) {
  return TRACKS.map((track) => ({
    ...track,
    score: scores[track.id],
  })).sort(
    (left, right) =>
      right.score - left.score || TRACK_INDEX.get(left.id) - TRACK_INDEX.get(right.id),
  );
}

function getInitialView() {
  if (typeof window === "undefined") {
    return DEFAULT_VIEW;
  }

  const hash = window.location.hash.replace("#", "");
  return NAV_ITEMS.some((item) => item.id === hash) ? hash : DEFAULT_VIEW;
}

function readStoredAuthor() {
  if (typeof window === "undefined") {
    return "";
  }

  return window.localStorage.getItem(AUTHOR_STORAGE_KEY) ?? "";
}

function createId() {
  if (typeof window !== "undefined" && window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }

  return `idea-${Date.now()}`;
}

function App() {
  const [activeView, setActiveView] = useState(getInitialView);
  const [quizStep, setQuizStep] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState([]);
  const [scores, setScores] = useState({ ...EMPTY_SCORES });
  const [ideas, setIdeas] = useState(() => (hasSupabaseConfig ? [] : SEED_IDEAS));
  const [authorName, setAuthorName] = useState(readStoredAuthor);
  const [ideaText, setIdeaText] = useState("");
  const [ideaSection, setIdeaSection] = useState("arch");
  const [ideaFilter, setIdeaFilter] = useState("all");
  const [sortMode, setSortMode] = useState("recent");
  const [feedback, setFeedback] = useState(null);
  const [ideasLoading, setIdeasLoading] = useState(hasSupabaseConfig);
  const [persistenceState, setPersistenceState] = useState(
    hasSupabaseConfig ? "connecting" : "local",
  );
  const [persistenceMessage, setPersistenceMessage] = useState(
    hasSupabaseConfig
      ? "Connexion à Supabase en cours pour synchroniser les idées, réponses et interactions."
      : "Mode local: ajoutez vos variables Supabase pour enregistrer toutes les interactions côté serveur.",
  );
  const [siteIdentity] = useState(getSiteIdentity);
  const initialViewRef = useRef(activeView);
  const hasTrackedInitialPageView = useRef(false);

  useEffect(() => {
    const handleHashChange = () => {
      const nextView = getInitialView();
      setActiveView(nextView);
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  useEffect(() => {
    window.localStorage.setItem(AUTHOR_STORAGE_KEY, authorName);
  }, [authorName]);

  useEffect(() => {
    window.history.replaceState(null, "", `#${activeView}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [activeView]);

  useEffect(() => {
    let isActive = true;

    async function bootstrapSupabase() {
      if (!hasSupabaseConfig) {
        setIdeasLoading(false);
        return;
      }

      const { error: sessionError } = await startSiteSession({
        visitorId: siteIdentity.visitorId,
        sessionId: siteIdentity.sessionId,
        initialView: initialViewRef.current,
      });

      if (!isActive) {
        return;
      }

      if (sessionError) {
        console.error("Failed to start Supabase session", sessionError);
        setPersistenceState("degraded");
        setPersistenceMessage(
          "Supabase est configuré, mais la session n'a pas pu être ouverte. Vérifiez les variables d'environnement et le schéma SQL.",
        );
        setIdeas(SEED_IDEAS);
        setIdeasLoading(false);
        return;
      }

      const { data, error: feedError } = await fetchIdeaFeed({
        visitorId: siteIdentity.visitorId,
      });

      if (!isActive) {
        return;
      }

      if (feedError) {
        console.error("Failed to fetch idea feed", feedError);
        setPersistenceState("degraded");
        setPersistenceMessage(
          "La connexion à Supabase existe, mais le mur des idées n'a pas pu être chargé. Vérifiez vos fonctions RPC et politiques SQL.",
        );
        setIdeas(SEED_IDEAS);
      } else {
        setIdeas(data);
        setPersistenceState("connected");
        setPersistenceMessage(
          "Supabase connecté : les réponses au quiz, les idées et les interactions suivies sont désormais synchronisées.",
        );
      }

      setIdeasLoading(false);
    }

    void bootstrapSupabase();

    return () => {
      isActive = false;
    };
  }, [siteIdentity.sessionId, siteIdentity.visitorId]);

  const trackInteraction = useCallback(
    async (eventName, payload = {}, viewName = activeView) => {
      if (!hasSupabaseConfig) {
        return;
      }

      const { error } = await trackSiteEvent({
        visitorId: siteIdentity.visitorId,
        sessionId: siteIdentity.sessionId,
        eventName,
        viewName,
        payload,
      });

      if (error) {
        console.error(`Failed to track site event: ${eventName}`, error);
        setPersistenceState((currentState) =>
          currentState === "connected" ? "degraded" : currentState,
        );
        setPersistenceMessage(
          "Certaines interactions n'ont pas pu être enregistrées dans Supabase. Vérifiez les fonctions RPC et les droits d'exécution.",
        );
      }
    },
    [activeView, siteIdentity.sessionId, siteIdentity.visitorId],
  );

  useEffect(() => {
    if (!hasSupabaseConfig) {
      return;
    }

    const source = hasTrackedInitialPageView.current ? "view_change" : "initial_load";
    hasTrackedInitialPageView.current = true;

    void trackInteraction(
      "page_view",
      {
        route: activeView,
        source,
      },
      activeView,
    );
  }, [activeView, trackInteraction]);

  const quizComplete = quizStep >= QUESTIONS.length;
  const progress = quizComplete ? 100 : (quizStep / QUESTIONS.length) * 100;
  const activeQuestion = QUESTIONS[quizStep];
  const rankedTracks = useMemo(() => rankTracks(scores), [scores]);
  const leadTrack = rankedTracks[0];
  const leadProfile = leadTrack ? PROFILES[leadTrack.id] : null;
  const totalLikes = useMemo(
    () => ideas.reduce((sum, idea) => sum + idea.likes, 0),
    [ideas],
  );

  const visibleIdeas = useMemo(() => {
    const filteredIdeas =
      ideaFilter === "all"
        ? ideas
        : ideas.filter((idea) => idea.section === ideaFilter);

    return [...filteredIdeas].sort((left, right) => {
      if (sortMode === "popular") {
        return right.likes - left.likes || right.createdAt - left.createdAt;
      }

      return right.createdAt - left.createdAt;
    });
  }, [ideaFilter, ideas, sortMode]);

  function navigateTo(view, source = "app_navigation") {
    if (view !== activeView) {
      void trackInteraction(
        "navigation_clicked",
        {
          from: activeView,
          to: view,
          source,
        },
        activeView,
      );

      setActiveView(view);
      return;
    }

    void trackInteraction(
      "navigation_reselected",
      {
        view,
        source,
      },
      activeView,
    );
  }

  async function persistQuizAttempt(nextScores, nextAnswers) {
    if (!hasSupabaseConfig) {
      return;
    }

    const resultSection = rankTracks(nextScores)[0]?.id;
    const { error } = await submitQuizAttempt({
      visitorId: siteIdentity.visitorId,
      sessionId: siteIdentity.sessionId,
      resultSection,
      scores: nextScores,
      answers: nextAnswers,
    });

    if (error) {
      console.error("Failed to submit quiz attempt", error);
      setPersistenceState("degraded");
      setPersistenceMessage(
        "Le quiz a bien fonctionné dans l'interface, mais l'enregistrement de la tentative dans Supabase a échoué.",
      );
    }
  }

  function handleAnswer(answer) {
    const currentQuestion = QUESTIONS[quizStep];
    const nextScores = {
      ...scores,
      [answer.section]: scores[answer.section] + 1,
    };
    const nextAnswers = [
      ...quizAnswers,
      {
        questionIndex: quizStep,
        questionPrompt: currentQuestion.prompt,
        answerTitle: answer.title,
        answerDetail: answer.detail,
        selectedSection: answer.section,
      },
    ];
    const nextStep = quizStep + 1;

    if (quizStep === 0) {
      void trackInteraction(
        "quiz_started",
        {
          totalQuestions: QUESTIONS.length,
        },
        "quiz",
      );
    }

    void trackInteraction(
      "quiz_answered",
      {
        questionIndex: quizStep,
        selectedSection: answer.section,
        answerTitle: answer.title,
      },
      "quiz",
    );

    if (nextStep >= QUESTIONS.length) {
      const resultSection = rankTracks(nextScores)[0]?.id;
      void persistQuizAttempt(nextScores, nextAnswers);
      void trackInteraction(
        "quiz_completed",
        {
          resultSection,
          totalQuestions: nextAnswers.length,
          scores: nextScores,
        },
        "quiz",
      );
    }

    setScores(nextScores);
    setQuizAnswers(nextAnswers);
    setQuizStep(nextStep);
  }

  function restartQuiz() {
    if (quizStep > 0 || quizAnswers.length > 0) {
      void trackInteraction(
        "quiz_restarted",
        {
          answeredQuestions: quizAnswers.length,
          wasComplete: quizComplete,
        },
        "quiz",
      );
    }

    setQuizStep(0);
    setQuizAnswers([]);
    setScores({ ...EMPTY_SCORES });
  }

  function handleAuthorNameChange(value) {
    setAuthorName(value);
  }

  function handleAuthorNameCommit() {
    const trimmedAuthor = authorName.trim();
    if (!trimmedAuthor) {
      return;
    }

    void trackInteraction(
      "idea_author_committed",
      {
        nameLength: trimmedAuthor.length,
      },
      "ideas",
    );
  }

  function handleIdeaSectionChange(section) {
    setIdeaSection(section);
    void trackInteraction(
      "idea_section_selected",
      {
        section,
      },
      "ideas",
    );
  }

  function handleIdeaFilterChange(filter) {
    setIdeaFilter(filter);
    void trackInteraction(
      "idea_filter_changed",
      {
        filter,
      },
      "ideas",
    );
  }

  function handleSortModeChange(mode) {
    setSortMode(mode);
    void trackInteraction(
      "idea_sort_changed",
      {
        mode,
      },
      "ideas",
    );
  }

  function handleIdeaTextChange(value) {
    setIdeaText(value);
    if (feedback?.type === "error") {
      setFeedback(null);
    }
  }

  async function handleSubmitIdea(event) {
    event.preventDefault();
    const trimmedIdea = ideaText.trim();
    const trimmedAuthor = authorName.trim();

    if (!trimmedIdea) {
      setFeedback({
        type: "error",
        message: "Écrivez une idée claire avant de la publier.",
      });
      void trackInteraction(
        "idea_submission_blocked",
        {
          reason: "empty_text",
        },
        "ideas",
      );
      return;
    }

    void trackInteraction(
      "idea_submission_attempted",
      {
        section: ideaSection,
        hasAuthor: Boolean(trimmedAuthor),
        textLength: trimmedIdea.length,
      },
      "ideas",
    );

    if (hasSupabaseConfig) {
      const { data, error } = await createIdeaPost({
        visitorId: siteIdentity.visitorId,
        sessionId: siteIdentity.sessionId,
        authorName: trimmedAuthor,
        sectionKey: ideaSection,
        ideaText: trimmedIdea,
      });

      if (error || !data) {
        console.error("Failed to create idea post", error);
        setFeedback({
          type: "error",
          message:
            "L'idée n'a pas pu être enregistrée dans Supabase. Vérifiez le schéma SQL et les variables d'environnement.",
        });
        setPersistenceState("degraded");
        setPersistenceMessage(
          "Une tentative d'enregistrement a échoué côté Supabase. Contrôlez les fonctions RPC et les droits d'exécution.",
        );
        return;
      }

      setIdeas((currentIdeas) => [data, ...currentIdeas.filter((idea) => idea.id !== data.id)]);
      void trackInteraction(
        "idea_submitted",
        {
          postId: data.id,
          section: data.section,
          hasAuthor: Boolean(trimmedAuthor),
        },
        "ideas",
      );
    } else {
      const nextIdea = {
        id: createId(),
        author: trimmedAuthor || "Membre AXIUM",
        text: trimmedIdea,
        section: ideaSection,
        likes: 0,
        liked: false,
        createdAt: Date.now(),
      };

      setIdeas((currentIdeas) => [nextIdea, ...currentIdeas]);
    }

    setIdeaText("");
    setSortMode("recent");
    setIdeaFilter("all");
    setFeedback({
      type: "success",
      message: "Votre idée a été ajoutée au mur.",
    });
  }

  async function handleToggleLike(ideaId) {
    const currentIdea = ideas.find((idea) => idea.id === ideaId);
    if (!currentIdea) {
      return;
    }

    const nextLiked = !currentIdea.liked;

    if (hasSupabaseConfig) {
      const { data, error } = await toggleIdeaApplause({
        visitorId: siteIdentity.visitorId,
        sessionId: siteIdentity.sessionId,
        postId: ideaId,
        liked: nextLiked,
      });

      if (error || !data) {
        console.error("Failed to toggle applause", error);
        setFeedback({
          type: "error",
          message: "L'applaudissement n'a pas pu être synchronisé avec Supabase.",
        });
        setPersistenceState("degraded");
        setPersistenceMessage(
          "Une interaction n'a pas pu être écrite dans Supabase. Vérifiez la fonction toggle_idea_applause.",
        );
        return;
      }

      setIdeas((currentIdeas) =>
        currentIdeas.map((idea) =>
          idea.id === ideaId
            ? {
                ...idea,
                liked: data.liked,
                likes: data.likes,
              }
            : idea,
        ),
      );
    } else {
      setIdeas((currentIdeas) =>
        currentIdeas.map((idea) => {
          if (idea.id !== ideaId) {
            return idea;
          }

          return {
            ...idea,
            liked: nextLiked,
            likes: idea.likes + (nextLiked ? 1 : -1),
          };
        }),
      );
    }

    void trackInteraction(
      "idea_applause_toggled",
      {
        postId: ideaId,
        nextLiked,
        section: currentIdea.section,
      },
      "ideas",
    );
  }

  return (
    <div className="app-shell">
      <AmbientBackdrop />

      <Navigation activeView={activeView} onNavigate={navigateTo} />

      <main className="page-shell">
        <PersistenceBanner message={persistenceMessage} state={persistenceState} />

        {activeView === "home" ? <HomeView onNavigate={navigateTo} /> : null}

        {activeView === "quiz" ? (
          <QuizView
            activeQuestion={activeQuestion}
            leadProfile={leadProfile}
            leadTrack={leadTrack}
            onAnswer={handleAnswer}
            onNavigate={navigateTo}
            progress={progress}
            quizComplete={quizComplete}
            quizStep={quizStep}
            rankedTracks={rankedTracks}
            restartQuiz={restartQuiz}
            scores={scores}
          />
        ) : null}

        {activeView === "ideas" ? (
          <IdeasView
            authorName={authorName}
            feedback={feedback}
            ideaFilter={ideaFilter}
            ideaSection={ideaSection}
            ideaText={ideaText}
            ideas={visibleIdeas}
            isLoading={ideasLoading}
            onAuthorNameChange={handleAuthorNameChange}
            onAuthorNameCommit={handleAuthorNameCommit}
            onFilterChange={handleIdeaFilterChange}
            onIdeaSectionChange={handleIdeaSectionChange}
            onIdeaTextChange={handleIdeaTextChange}
            onSortModeChange={handleSortModeChange}
            onSubmitIdea={handleSubmitIdea}
            onToggleLike={handleToggleLike}
            sortMode={sortMode}
            totalIdeas={ideas.length}
            totalLikes={totalLikes}
          />
        ) : null}
      </main>

      <footer className="site-footer">
        <div className="footer-brand">
          <img src={logo} alt="" className="footer-logo" aria-hidden="true" />
          <div>
            <div className="footer-title">AXIUM</div>
            <p>Club scientifique de l'EPAU pour bâtir des projets transversaux.</p>
          </div>
        </div>
        <button
          type="button"
          className="text-button"
          onClick={() => navigateTo("quiz", "footer_cta")}
        >
          Trouver sa section
        </button>
      </footer>
    </div>
  );
}

function AmbientBackdrop() {
  return (
    <div className="ambient-backdrop" aria-hidden="true">
      <div className="ambient-glow ambient-glow-one" />
      <div className="ambient-glow ambient-glow-two" />
      <div className="ambient-grid" />
    </div>
  );
}

function PersistenceBanner({ message, state }) {
  return (
    <div className={`persistence-banner ${state}`}>
      <span className="persistence-dot" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}

function Navigation({ activeView, onNavigate }) {
  return (
    <header className="site-header">
      <button
        type="button"
        className="brand-lockup"
        onClick={() => onNavigate("home", "brand_lockup")}
      >
        <img src={logo} alt="AXIUM" className="brand-logo" />
        <span className="brand-copy">
          <strong>AXIUM</strong>
          <span>Club scientifique · EPAU</span>
        </span>
      </button>

      <nav className="site-nav" aria-label="Navigation principale">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-pill ${item.id === activeView ? "active" : ""}`}
            onClick={() => onNavigate(item.id, `nav_${item.id}`)}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </header>
  );
}

function HomeView({ onNavigate }) {
  return (
    <div className="view-stack">
      <section className="hero-section">
        <div className="hero-copy">
          <p className="eyebrow">Architecture, écosystèmes, technologie, innovation</p>
          <p className="hero-brand">AXIUM</p>
          <h1 className="hero-title">
            Imaginer la ville, coder la matière, lancer demain.
          </h1>
          <p className="hero-summary">
            AXIUM réunit des profils qui aiment concevoir, expérimenter et produire
            ensemble. Le club ne sépare pas les disciplines : il les met en tension
            créative pour faire émerger de vrais projets.
          </p>
          <div className="hero-actions">
            <button
              type="button"
              className="primary-button"
              onClick={() => onNavigate("quiz", "hero_primary_cta")}
            >
              Découvrir ma section
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => onNavigate("ideas", "hero_secondary_cta")}
            >
              Voir le mur des idées
            </button>
          </div>

          <div className="metrics-row">
            {HERO_METRICS.map((metric) => (
              <div key={metric.label} className="metric-item">
                <span>{metric.value}</span>
                <p>{metric.label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="hero-stage">
          <div className="stage-ring stage-ring-large" />
          <div className="stage-ring stage-ring-small" />
          <div className="stage-beam" />
          <div className="stage-logo-frame">
            <img src={heroPoster} alt="AXIUM visual reference" className="stage-logo" aria-hidden="true" />
          </div>
          <div className="stage-card">
            <p className="stage-card-label">Manifeste</p>
            <p>
              Un lieu où une intuition architecturale peut devenir prototype,
              expérimentation écologique ou produit numérique.
            </p>
          </div>
        </div>
      </section>

      <section className="signal-strip" aria-label="Domaines AXIUM">
        <div className="signal-track">
          {[...TRACKS, ...TRACKS].map((track, index) => (
            <span key={`${track.id}-${index}`}>{track.label}</span>
          ))}
        </div>
      </section>

      <section className="content-section">
        <div className="section-heading">
          <p className="eyebrow">Pôles du club</p>
          <div>
            <h2>Quatre terrains d'expression, une seule énergie.</h2>
            <p>
              Chaque pôle possède sa logique propre, mais les projets les plus forts
              naissent quand ils se rencontrent.
            </p>
          </div>
        </div>

        <div className="track-grid">
          {TRACKS.map((track) => (
            <article
              key={track.id}
              className="track-panel"
              style={{
                "--track-color": track.color,
                "--track-soft": track.soft,
                "--track-outline": track.outline,
              }}
            >
              <div className="track-top">
                <span className="track-index">{track.index}</span>
                <SectionBadge track={track} />
              </div>
              <h3>{track.label}</h3>
              <p className="track-eyebrow">{track.eyebrow}</p>
              <p className="track-blurb">{track.blurb}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="content-section split-section">
        <div className="section-heading compact">
          <p className="eyebrow">Méthode</p>
          <div>
            <h2>Une expérience plus claire, plus mature, plus utile.</h2>
            <p>
              Le site devient un vrai point d'entrée pour le club : orienter, révéler
              les affinités et faire remonter des projets concrets.
            </p>
          </div>
        </div>

        <div className="pillar-list">
          {HOME_PILLARS.map((pillar) => (
            <article key={pillar.title} className="pillar-item">
              <h3>{pillar.title}</h3>
              <p>{pillar.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="cta-band">
        <p className="eyebrow">Prochaine étape</p>
        <h2>Trouvez votre place, puis déposez ce que vous voulez faire exister.</h2>
        <div className="hero-actions">
          <button
            type="button"
            className="primary-button"
            onClick={() => onNavigate("quiz", "home_cta_diagnostic")}
          >
            Lancer le diagnostic
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => onNavigate("ideas", "home_cta_publish")}
          >
            Publier une idée
          </button>
        </div>
      </section>
    </div>
  );
}

function QuizView({
  activeQuestion,
  leadProfile,
  leadTrack,
  onAnswer,
  onNavigate,
  progress,
  quizComplete,
  quizStep,
  rankedTracks,
  restartQuiz,
  scores,
}) {
  const [previewAnswer, setPreviewAnswer] = useState(null);
  const [lockedAnswerId, setLockedAnswerId] = useState(null);
  const answerTimerRef = useRef(null);
  const isResolvingRef = useRef(false);
  const totalQuestions = QUESTIONS.length;
  const hotkeys = ["1", "2", "3", "4"];
  const remainingQuestions = Math.max(totalQuestions - quizStep, 0);

  useEffect(() => {
    setPreviewAnswer(null);
    setLockedAnswerId(null);
    isResolvingRef.current = false;
  }, [quizStep, quizComplete]);

  useEffect(() => {
    return () => {
      if (answerTimerRef.current) {
        clearTimeout(answerTimerRef.current);
      }
    };
  }, []);

  const previewTracks = useMemo(() => {
    if (!previewAnswer || quizComplete) {
      return rankedTracks;
    }

    const nextScores = {
      ...scores,
      [previewAnswer.section]: scores[previewAnswer.section] + 1,
    };

    return rankTracks(nextScores);
  }, [previewAnswer, quizComplete, rankedTracks, scores]);

  const activeSignalTrack = previewTracks[0];
  const activeSignalProfile = activeSignalTrack ? PROFILES[activeSignalTrack.id] : leadProfile;
  const missionLabel = quizComplete ? "Signal decode" : `Phase 0${quizStep + 1}`;
  const missionTitle = quizComplete ? "Profil final" : "Scanner vos reflexes";
  const missionNote = quizComplete
    ? "Le tableau s'est stabilise. Vous pouvez revoir le scan ou passer au mur des idees."
    : "Survolez une reponse pour voir la trajectoire evoluer avant de verrouiller votre choix.";

  const queueAnswer = useCallback(
    (answer, answerIndex) => {
      if (quizComplete || isResolvingRef.current) {
        return;
      }

      isResolvingRef.current = true;
      setPreviewAnswer(answer);
      setLockedAnswerId(`${quizStep}-${answerIndex}`);

      if (answerTimerRef.current) {
        clearTimeout(answerTimerRef.current);
      }

      answerTimerRef.current = setTimeout(() => {
        onAnswer(answer);
      }, 210);
    },
    [onAnswer, quizComplete, quizStep],
  );

  useEffect(() => {
    if (quizComplete) {
      return;
    }

    function handleKeyDown(event) {
      const answerIndex = Number(event.key) - 1;

      if (Number.isNaN(answerIndex) || answerIndex < 0 || answerIndex >= activeQuestion.answers.length) {
        return;
      }

      event.preventDefault();
      queueAnswer(activeQuestion.answers[answerIndex], answerIndex);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeQuestion, queueAnswer, quizComplete]);

  return (
    <section className="view-stack quiz-view">
      <div className="section-heading">
        <p className="eyebrow">Diagnostic de section</p>
        <div>
          <h1>Une lecture rapide de vos affinités.</h1>
          <p>
            Répondez spontanément. Le but n'est pas de vous enfermer, mais de repérer
            le terrain sur lequel vous créez naturellement le plus de valeur.
          </p>
        </div>
      </div>

      <div className="quiz-layout">
        <div className="quiz-panel">
          <div className="quiz-command-bar">
            <div className="quiz-command-copy">
              <span className="quiz-mission-badge">{missionLabel}</span>
              <div>
                <strong>{missionTitle}</strong>
                <p>{missionNote}</p>
              </div>
            </div>
            <div className="quiz-hotkey-chip">
              <span>Raccourcis</span>
              <strong>1 2 3 4</strong>
            </div>
          </div>

          <div className="progress-head">
            <div className="progress-meta">
              <span>Progression</span>
              <strong>
                {quizComplete
                  ? `${totalQuestions} / ${totalQuestions}`
                  : `${quizStep + 1} / ${totalQuestions}`}
              </strong>
            </div>
            <button type="button" className="text-button" onClick={restartQuiz}>
              Recommencer
            </button>
          </div>

          <div className="progress-bar" aria-hidden="true">
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>

          <div className="progress-steps" aria-hidden="true">
            {QUESTIONS.map((_, index) => (
              <span
                key={`step-${index}`}
                className={`progress-step-node ${
                  index < quizStep ? "done" : ""
                } ${index === quizStep && !quizComplete ? "current" : ""} ${
                  quizComplete ? "done" : ""
                }`}
              />
            ))}
          </div>

          {!quizComplete ? (
            <>
              <div className="question-stage">
                <div className="question-orbit">
                  <span>Question</span>
                  <strong>{String(quizStep + 1).padStart(2, "0")}</strong>
                </div>
                <div>
                  <p className="question-count">
                    Question {quizStep + 1} sur {totalQuestions}
                  </p>
                  <h2 className="question-title">{activeQuestion.prompt}</h2>
                  <p className="question-helper">
                    Choisissez rapidement. Le tableau tactique a droite predit deja votre section.
                  </p>
                </div>
              </div>

              <div className="answer-list">
                {activeQuestion.answers.map((answer, answerIndex) => {
                  const answerId = `${quizStep}-${answerIndex}`;
                  const isPreviewed =
                    !quizComplete &&
                    previewAnswer?.section === answer.section &&
                    previewAnswer?.title === answer.title;
                  const isLocked = lockedAnswerId === answerId;

                  return (
                  <button
                    key={`${activeQuestion.prompt}-${answer.section}`}
                    type="button"
                    className={`answer-card ${isPreviewed ? "previewed" : ""} ${
                      isLocked ? "locked" : ""
                    }`}
                    onBlur={() => {
                      if (!isResolvingRef.current) {
                        setPreviewAnswer(null);
                      }
                    }}
                    onClick={() => queueAnswer(answer, answerIndex)}
                    onFocus={() => setPreviewAnswer(answer)}
                    onMouseEnter={() => setPreviewAnswer(answer)}
                    onMouseLeave={() => {
                      if (!isResolvingRef.current) {
                        setPreviewAnswer(null);
                      }
                    }}
                  >
                    <div className="answer-card-top">
                      <span className="answer-slot">
                        {String(answerIndex + 1).padStart(2, "0")}
                      </span>
                      <SectionBadge track={TRACK_MAP.get(answer.section)} />
                      <span className="answer-key">Touche {hotkeys[answerIndex]}</span>
                    </div>
                    <strong>{answer.title}</strong>
                    <p>{answer.detail}</p>
                    <div className="answer-card-foot">
                      <span>{isPreviewed ? "Trajectoire mise a jour" : "Projection instantanee"}</span>
                      <span className="answer-arrow">{isLocked ? "..." : "->"}</span>
                    </div>
                  </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="result-panel">
              <div className="result-header">
                <span className="quiz-mission-badge">Revelation finale</span>
                <SectionBadge track={leadTrack} />
              </div>
              <h2 className="result-title">{leadProfile.title}</h2>
              <p className="result-summary">{leadProfile.summary}</p>

              <div className="strength-list">
                {leadProfile.strengths.map((strength) => (
                  <span key={strength}>{strength}</span>
                ))}
              </div>

              <p className="result-note">{leadProfile.recommendation}</p>

              <div className="result-scoreboard">
                {rankedTracks.map((track) => (
                  <div key={`result-${track.id}`} className="result-score-row">
                    <div className="result-score-meta">
                      <SectionBadge track={track} />
                      <span>{track.score} point(s)</span>
                    </div>
                    <div className="score-track" aria-hidden="true">
                      <div
                        className="score-fill"
                        style={{
                          width: `${(track.score / totalQuestions) * 100}%`,
                          background: track.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="result-actions">
                <button type="button" className="primary-button" onClick={restartQuiz}>
                  Refaire le diagnostic
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => onNavigate("ideas", "quiz_result_share")}
                >
                  Partager une idée
                </button>
              </div>
            </div>
          )}
        </div>

        <aside className="aside-panel">
          <p className="eyebrow">{quizComplete ? "Lecture finale" : "Tableau tactique"}</p>
          <h2>{quizComplete ? "Signal stabilise" : "Projection en direct"}</h2>

          <div className="quiz-aside-card">
            <p className="aside-card-label">
              {quizComplete ? "Section dominante" : "Si vous validez ce choix"}
            </p>
            <strong
              className="aside-card-track"
              style={{ color: activeSignalTrack?.color ?? "var(--text)" }}
            >
              {activeSignalTrack?.label}
            </strong>
            <p>
              {activeSignalProfile?.summary ??
                "Le systeme attend votre prochaine decision pour dessiner une orientation."}
            </p>
          </div>

          <div className="score-list">
            {previewTracks.map((track) => (
              <div key={track.id} className="score-row">
                <div className="score-row-top">
                  <SectionBadge track={track} />
                  <span>{track.score}</span>
                </div>
                <div className="score-track" aria-hidden="true">
                  <div
                    className="score-fill"
                    style={{
                      width: `${(track.score / totalQuestions) * 100}%`,
                      background: track.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="quiz-control-grid">
            <div className="quiz-control-stat">
              <span>Questions restantes</span>
              <strong>{quizComplete ? "00" : String(remainingQuestions).padStart(2, "0")}</strong>
            </div>
            <div className="quiz-control-stat">
              <span>Mode</span>
              <strong>{quizComplete ? "Reveal" : previewAnswer ? "Preview" : "Live"}</strong>
            </div>
            <div className="quiz-control-stat">
              <span>Leader actuel</span>
              <strong>{activeSignalTrack?.index ?? "--"}</strong>
            </div>
          </div>

          <p className="aside-note">
            Ce mini-jeu ne vous enferme pas. Il vous donne surtout un point d'entree fort
            avant de croiser les autres poles du club.
          </p>
        </aside>
      </div>
    </section>
  );
}

function IdeasView({
  authorName,
  feedback,
  ideaFilter,
  ideaSection,
  ideaText,
  ideas,
  isLoading,
  onAuthorNameChange,
  onAuthorNameCommit,
  onFilterChange,
  onIdeaSectionChange,
  onIdeaTextChange,
  onSortModeChange,
  onSubmitIdea,
  onToggleLike,
  sortMode,
  totalIdeas,
  totalLikes,
}) {
  return (
    <section className="view-stack ideas-view">
      <div className="section-heading">
        <p className="eyebrow">Mur des idées</p>
        <div>
          <h1>Une matière commune pour les prochains projets.</h1>
          <p>
            Ce mur sert à capter des intuitions simples, crédibles et partageables.
            Une idée bien formulée vaut déjà un début de mouvement.
          </p>
        </div>
      </div>

      <div className="ideas-stats">
        <MetricCard value={totalIdeas} label="idées déposées" />
        <MetricCard value={totalLikes} label="applaudissements" />
        <MetricCard value={TRACKS.length} label="sections mobilisées" />
      </div>

      <form className="composer-panel" onSubmit={onSubmitIdea}>
        <div className="composer-head">
          <div>
            <p className="eyebrow">Déposer une idée</p>
            <h2>Publier en quelques lignes.</h2>
          </div>
          <span className="composer-counter">{ideaText.length} / 180</span>
        </div>

        <div className="composer-grid">
          <label className="field">
            <span>Nom</span>
            <input
              type="text"
              value={authorName}
              onBlur={onAuthorNameCommit}
              onChange={(event) => onAuthorNameChange(event.target.value)}
              placeholder="Votre nom ou un pseudonyme"
            />
          </label>

          <div className="field">
            <span>Section à laquelle l'idée se rattache le plus</span>
            <div className="chip-row">
              {TRACKS.map((track) => (
                <button
                  key={track.id}
                  type="button"
                  className={`filter-chip ${ideaSection === track.id ? "active" : ""}`}
                  onClick={() => onIdeaSectionChange(track.id)}
                >
                  {track.label}
                </button>
              ))}
            </div>
          </div>

          <label className="field field-wide">
            <span>Idée</span>
            <textarea
              rows="4"
              maxLength="180"
              value={ideaText}
              onChange={(event) => onIdeaTextChange(event.target.value)}
              placeholder="Exemple : un dispositif, un atelier, une installation, une app, une étude à lancer..."
            />
          </label>
        </div>

        {feedback ? <p className={`form-feedback ${feedback.type}`}>{feedback.message}</p> : null}

        <div className="composer-footer">
          <p>
            Gardez l'idée concrète : une intention, un terrain, une valeur claire pour le club.
          </p>
          <button type="submit" className="primary-button">
            Publier sur le mur
          </button>
        </div>
      </form>

      <div className="idea-toolbar">
        <div className="chip-row">
          <button
            type="button"
            className={`filter-chip ${ideaFilter === "all" ? "active" : ""}`}
            onClick={() => onFilterChange("all")}
          >
            Tout voir
          </button>
          {TRACKS.map((track) => (
            <button
              key={track.id}
              type="button"
              className={`filter-chip ${ideaFilter === track.id ? "active" : ""}`}
              onClick={() => onFilterChange(track.id)}
            >
              {track.label}
            </button>
          ))}
        </div>

        <div className="chip-row">
          <button
            type="button"
            className={`filter-chip ${sortMode === "recent" ? "active" : ""}`}
            onClick={() => onSortModeChange("recent")}
          >
            Plus récentes
          </button>
          <button
            type="button"
            className={`filter-chip ${sortMode === "popular" ? "active" : ""}`}
            onClick={() => onSortModeChange("popular")}
          >
            Plus applaudies
          </button>
        </div>
      </div>

      <div className="idea-grid">
        {isLoading ? (
          <div className="empty-state">
            <p className="eyebrow">Chargement</p>
            <h2>Récupération des idées depuis Supabase.</h2>
            <p>Le mur se synchronise avec la base avant d'afficher les publications.</p>
          </div>
        ) : ideas.length ? (
          ideas.map((idea) => <IdeaCard key={idea.id} idea={idea} onToggleLike={onToggleLike} />)
        ) : (
          <div className="empty-state">
            <p className="eyebrow">Mur vide</p>
            <h2>La première idée peut lancer le tempo.</h2>
            <p>Déposez une intuition simple : le reste pourra se construire à plusieurs.</p>
          </div>
        )}
      </div>
    </section>
  );
}

function SectionBadge({ track }) {
  return (
    <span
      className="section-badge"
      style={{
        "--badge-color": track.color,
        "--badge-soft": track.soft,
        "--badge-outline": track.outline,
      }}
    >
      {track.label}
    </span>
  );
}

function MetricCard({ value, label }) {
  return (
    <div className="metric-card">
      <strong>{value}</strong>
      <p>{label}</p>
    </div>
  );
}

function IdeaCard({ idea, onToggleLike }) {
  const track = TRACK_MAP.get(idea.section);

  return (
    <article
      className="idea-card"
      style={{
        "--track-color": track.color,
        "--track-soft": track.soft,
        "--track-outline": track.outline,
      }}
    >
      <div className="idea-card-top">
        <SectionBadge track={track} />
        <button
          type="button"
          className={`applause-button ${idea.liked ? "liked" : ""}`}
          onClick={() => onToggleLike(idea.id)}
        >
          {idea.likes} applaudissements
        </button>
      </div>

      <p className="idea-copy">{idea.text}</p>

      <footer className="idea-card-footer">
        <span>{idea.author}</span>
        <span>{track.eyebrow}</span>
      </footer>
    </article>
  );
}

export default App;

