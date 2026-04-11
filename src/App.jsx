import { useEffect, useMemo, useState } from "react";
import logo from "../logo.png";
import {
  HERO_METRICS,
  HOME_PILLARS,
  NAV_ITEMS,
  PROFILES,
  QUESTIONS,
  SEED_IDEAS,
  TRACKS,
} from "./content";

const DEFAULT_VIEW = "home";
const IDEAS_STORAGE_KEY = "axium-ideas";
const AUTHOR_STORAGE_KEY = "axium-author";
const TRACK_MAP = new Map(TRACKS.map((track) => [track.id, track]));
const TRACK_INDEX = new Map(TRACKS.map((track, index) => [track.id, index]));
const EMPTY_SCORES = Object.freeze({
  arch: 0,
  eco: 0,
  tech: 0,
  inno: 0,
});

function getInitialView() {
  if (typeof window === "undefined") {
    return DEFAULT_VIEW;
  }

  const hash = window.location.hash.replace("#", "");
  return NAV_ITEMS.some((item) => item.id === hash) ? hash : DEFAULT_VIEW;
}

function readStoredIdeas() {
  if (typeof window === "undefined") {
    return SEED_IDEAS;
  }

  try {
    const rawIdeas = window.localStorage.getItem(IDEAS_STORAGE_KEY);
    if (!rawIdeas) {
      return SEED_IDEAS;
    }

    const parsedIdeas = JSON.parse(rawIdeas);
    return Array.isArray(parsedIdeas) && parsedIdeas.length ? parsedIdeas : SEED_IDEAS;
  } catch {
    return SEED_IDEAS;
  }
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
  const [scores, setScores] = useState({ ...EMPTY_SCORES });
  const [ideas, setIdeas] = useState(readStoredIdeas);
  const [authorName, setAuthorName] = useState(readStoredAuthor);
  const [ideaText, setIdeaText] = useState("");
  const [ideaSection, setIdeaSection] = useState("arch");
  const [ideaFilter, setIdeaFilter] = useState("all");
  const [sortMode, setSortMode] = useState("recent");
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const handleHashChange = () => {
      const nextView = getInitialView();
      setActiveView(nextView);
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  useEffect(() => {
    window.localStorage.setItem(IDEAS_STORAGE_KEY, JSON.stringify(ideas));
  }, [ideas]);

  useEffect(() => {
    window.localStorage.setItem(AUTHOR_STORAGE_KEY, authorName);
  }, [authorName]);

  useEffect(() => {
    window.history.replaceState(null, "", `#${activeView}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [activeView]);

  const quizComplete = quizStep >= QUESTIONS.length;
  const progress = quizComplete ? 100 : (quizStep / QUESTIONS.length) * 100;
  const activeQuestion = QUESTIONS[quizStep];

  const rankedTracks = useMemo(
    () =>
      TRACKS.map((track) => ({
        ...track,
        score: scores[track.id],
      })).sort(
        (left, right) =>
          right.score - left.score || TRACK_INDEX.get(left.id) - TRACK_INDEX.get(right.id),
      ),
    [scores],
  );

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

  function navigateTo(view) {
    setActiveView(view);
  }

  function handleAnswer(section) {
    setScores((currentScores) => ({
      ...currentScores,
      [section]: currentScores[section] + 1,
    }));
    setQuizStep((currentStep) => currentStep + 1);
  }

  function restartQuiz() {
    setQuizStep(0);
    setScores({ ...EMPTY_SCORES });
  }

  function handleSubmitIdea(event) {
    event.preventDefault();
    const trimmedIdea = ideaText.trim();
    const trimmedAuthor = authorName.trim();

    if (!trimmedIdea) {
      setFeedback({
        type: "error",
        message: "Écrivez une idée claire avant de la publier.",
      });
      return;
    }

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
    setIdeaText("");
    setSortMode("recent");
    setIdeaFilter("all");
    setFeedback({
      type: "success",
      message: "Votre idée a été ajoutée au mur.",
    });
  }

  function handleToggleLike(ideaId) {
    setIdeas((currentIdeas) =>
      currentIdeas.map((idea) => {
        if (idea.id !== ideaId) {
          return idea;
        }

        const liked = !idea.liked;
        return {
          ...idea,
          liked,
          likes: idea.likes + (liked ? 1 : -1),
        };
      }),
    );
  }

  function handleIdeaTextChange(value) {
    setIdeaText(value);
    if (feedback?.type === "error") {
      setFeedback(null);
    }
  }

  return (
    <div className="app-shell">
      <AmbientBackdrop />

      <Navigation activeView={activeView} onNavigate={navigateTo} />

      <main className="page-shell">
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
            onAuthorNameChange={setAuthorName}
            onFilterChange={setIdeaFilter}
            onIdeaSectionChange={setIdeaSection}
            onIdeaTextChange={handleIdeaTextChange}
            onSortModeChange={setSortMode}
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
        <button type="button" className="text-button" onClick={() => navigateTo("quiz")}>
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

function Navigation({ activeView, onNavigate }) {
  return (
    <header className="site-header">
      <button type="button" className="brand-lockup" onClick={() => onNavigate("home")}>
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
            onClick={() => onNavigate(item.id)}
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
            ensemble. Le club ne sépare pas les disciplines: il les met en tension
            créative pour faire émerger de vrais projets.
          </p>
          <div className="hero-actions">
            <button type="button" className="primary-button" onClick={() => onNavigate("quiz")}>
              Découvrir ma section
            </button>
            <button type="button" className="secondary-button" onClick={() => onNavigate("ideas")}>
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
            <img src={logo} alt="" className="stage-logo" aria-hidden="true" />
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
              Le site devient un vrai point d'entrée pour le club: orienter, révéler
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
          <button type="button" className="primary-button" onClick={() => onNavigate("quiz")}>
            Lancer le diagnostic
          </button>
          <button type="button" className="secondary-button" onClick={() => onNavigate("ideas")}>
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
}) {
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
          <div className="progress-head">
            <div className="progress-meta">
              <span>Progression</span>
              <strong>{quizComplete ? "Complété" : `${quizStep} / ${QUESTIONS.length}`}</strong>
            </div>
            <button type="button" className="text-button" onClick={restartQuiz}>
              Recommencer
            </button>
          </div>

          <div className="progress-bar" aria-hidden="true">
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>

          {!quizComplete ? (
            <>
              <p className="question-count">
                Question {quizStep + 1} sur {QUESTIONS.length}
              </p>
              <h2 className="question-title">{activeQuestion.prompt}</h2>

              <div className="answer-list">
                {activeQuestion.answers.map((answer) => (
                  <button
                    key={`${activeQuestion.prompt}-${answer.section}`}
                    type="button"
                    className="answer-card"
                    onClick={() => onAnswer(answer.section)}
                  >
                    <SectionBadge track={TRACK_MAP.get(answer.section)} />
                    <strong>{answer.title}</strong>
                    <p>{answer.detail}</p>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="result-panel">
              <SectionBadge track={leadTrack} />
              <h2 className="result-title">{leadProfile.title}</h2>
              <p className="result-summary">{leadProfile.summary}</p>

              <div className="strength-list">
                {leadProfile.strengths.map((strength) => (
                  <span key={strength}>{strength}</span>
                ))}
              </div>

              <p className="result-note">{leadProfile.recommendation}</p>

              <div className="result-actions">
                <button type="button" className="primary-button" onClick={restartQuiz}>
                  Refaire le diagnostic
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => onNavigate("ideas")}
                >
                  Partager une idée
                </button>
              </div>
            </div>
          )}
        </div>

        <aside className="aside-panel">
          <p className="eyebrow">Lecture en direct</p>
          <h2>Polarité actuelle</h2>
          <div className="score-list">
            {rankedTracks.map((track) => (
              <div key={track.id} className="score-row">
                <div className="score-row-top">
                  <SectionBadge track={track} />
                  <span>{track.score}</span>
                </div>
                <div className="score-track" aria-hidden="true">
                  <div
                    className="score-fill"
                    style={{
                      width: `${(track.score / QUESTIONS.length) * 100}%`,
                      background: track.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <p className="aside-note">
            Les résultats vous orientent vers un point d'entrée. Rien n'empêche ensuite
            de collaborer avec les autres pôles.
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
  onAuthorNameChange,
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
              placeholder="Exemple: un dispositif, un atelier, une installation, une app, une étude à lancer..."
            />
          </label>
        </div>

        {feedback ? <p className={`form-feedback ${feedback.type}`}>{feedback.message}</p> : null}

        <div className="composer-footer">
          <p>
            Gardez l'idée concrète: une intention, un terrain, une valeur claire pour le club.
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
        {ideas.length ? (
          ideas.map((idea) => (
            <IdeaCard key={idea.id} idea={idea} onToggleLike={onToggleLike} />
          ))
        ) : (
          <div className="empty-state">
            <p className="eyebrow">Mur vide</p>
            <h2>La première idée peut lancer le tempo.</h2>
            <p>Déposez une intuition simple: le reste pourra se construire à plusieurs.</p>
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
