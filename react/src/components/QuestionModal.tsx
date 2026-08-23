/**
 * QuestionsModal Component
 * -----------------------------------------------------
 * Displays a modal quiz for a given episode and category.
 * Handles question navigation, answer selection, result feedback, and quiz completion.
 * Updates user progress on the server when the quiz is finished.
 */

import { useState, useEffect } from "react";
import { episodesProfessional } from "../data/miktzohiEpisodes";
import { episodesMikrahot } from "../data/mikrahotEpisodes";
import "../styles/QuestionsModal.css";

function QuestionsModal({
  questions,
  onClose,
  episodeId,
  category,
}: {
  questions: any[];
  onClose: () => void;
  episodeId: number | string;
  category: string;
}) {
  // Locks body scroll while modal is open
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  // State for current question index
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  // State for selected option index
  const [selectedOptionIndex, setSelectedOptionIndex] = useState<number | null>(null);
  // State for showing result feedback
  const [showResult, setShowResult] = useState(false);
  // State for user answers for all questions
  const [userAnswers, setUserAnswers] = useState<(number | null)[]>(Array(questions.length).fill(null));
  // State for quiz completion
  const [quizFinished, setQuizFinished] = useState(false);

  /**
   * Advances to the next question after showing result feedback.
   * Updates user answers and resets selection state.
   */
  useEffect(() => {
    if (showResult && currentQuestionIndex < questions.length - 1) {
      const timeout = setTimeout(() => {
        setUserAnswers(prevAnswers => {
          const updatedAnswers = [...prevAnswers];
          updatedAnswers[currentQuestionIndex] = selectedOptionIndex;
          return updatedAnswers;
        });
        setShowResult(false);
        setSelectedOptionIndex(null);
        setCurrentQuestionIndex(index => index + 1);
      }, 2000);
      return () => clearTimeout(timeout);
    }
  }, [showResult, currentQuestionIndex, questions.length, selectedOptionIndex]);

  /**
   * Marks the quiz as answered for the current episode and category.
   * Sends progress update to the server.
   */
  const markQuizAnswered = async () => {
    const token = localStorage.getItem("token");
    if (!token || !episodeId) return;
    let episodeTitle = "";
    if (category === "professional") {
      const episode = episodesProfessional.find((e: any) => String(e.id) === String(episodeId));
      episodeTitle = episode?.title || `פרק ${episodeId}`;
    } else if (category === "mikrahot") {
      const episode = episodesMikrahot.find((e: any) => String(e.id) === String(episodeId));
      episodeTitle = episode?.title || `פרק ${episodeId}`;
    }
    try {
      const response = await fetch("/api/booklet-progress", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          category,
          episodeId,
          title: episodeTitle,
          quizAnswered: true,
        }),
      });
      if (!response.ok) throw new Error(`Progress save failed: ${response.status}`);
    } catch (error) {
      console.error("Failed to save quiz progress:", error);
    }
  };

  /**
   * Renders a message if there are no questions for the episode.
   */
  if (!questions || questions.length === 0) {
    return (
      <div className="questionsModalOverlay">
        <div className="questionsModalBox">
          <div>אין שאלות לפרק זה.</div>
          <button className="questionsModalButton" onClick={onClose}>
            סגור
          </button>
        </div>
      </div>
    );
  }

  /**
   * Renders the quiz results and feedback after completion.
   * Displays score and incorrect answers.
   */
  if (quizFinished) {
    const wrongAnswers = questions
      .map((question, index) => ({
        ...question,
        userAnswer: userAnswers[index],
      }))
      .filter(question => question.userAnswer !== question.answer);

    const correctCount = questions.length - wrongAnswers.length;
    const grade = Math.round((correctCount / questions.length) * 100);

    return (
      <div className="questionsModalOverlay">
        <div className="questionsModalBox">
          <button
            onClick={onClose}
            className="questionsModalCloseBtn"
            aria-label="סגור"
            title="סגור"
          >
            ×
          </button>
          <h2 className="questionsModalTitle">סיימת את המבחן!</h2>
          <div className="questionsModalScore">
            הציון שלך: <b>{grade}</b>
          </div>
          {wrongAnswers.length > 0 ? (
            <>
              <div style={{ marginBottom: 10, color: "#c00" }}>
                טעית ב-{wrongAnswers.length} שאלות:
              </div>
              <ul className="questionsModalWrongList">
                {wrongAnswers.map((question, idx) => (
                  <li key={idx} className="questionsModalWrongItem">
                    <div className="questionsModalWrongQuestion">{question.question}</div>
                    <div>
                      <span className="questionsModalWrongUser">
                        התשובה שלך: {question.options[question.userAnswer!] ?? "לא ענית"}
                      </span>
                    </div>
                    <div>
                      <span className="questionsModalWrongCorrect">
                        התשובה הנכונה: {question.options[question.answer]}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="questionsModalSuccess">כל התשובות נכונות! כל הכבוד!</div>
          )}
          <button className="questionsModalButton" onClick={onClose}>
            סגור
          </button>
        </div>
      </div>
    );
  }

  // Current question object
  const currentQuestion = questions[currentQuestionIndex];

  /**
   * Renders the current question, options, and feedback.
   * Handles answer selection and navigation between questions.
   */
  return (
    <div className="questionsModalOverlay">
      <div className="questionsModalBox">
        <button
          onClick={onClose}
          className="questionsModalCloseBtn"
          aria-label="סגור"
          title="סגור"
        >
          ×
        </button>
        <h3 className="questionsModalQuestion">{currentQuestion.question}</h3>
        <div className="questionsModalOptions">
          {currentQuestion.options.map((optionText: string, optionIndex: number) => {
            let optionClass = "questionsModalOptionBtn";
            if (showResult && selectedOptionIndex === optionIndex) {
              optionClass += selectedOptionIndex === currentQuestion.answer
                ? " correct"
                : " wrong";
            } else if (selectedOptionIndex === optionIndex) {
              optionClass += " selected";
            }
            return (
              <button
                key={optionIndex}
                className={optionClass}
                onClick={() => setSelectedOptionIndex(optionIndex)}
                disabled={showResult}
              >
                {optionText}
              </button>
            );
          })}
        </div>
        {!showResult ? (
          <button
            className="questionsModalContinueBtn"
            onClick={() => setShowResult(true)}
            disabled={selectedOptionIndex === null}
          >
            המשך
          </button>
        ) : (
          <div style={{ marginBottom: 8 }}>
            <div style={{ marginBottom: 8 }}>
              {selectedOptionIndex === currentQuestion.answer ? (
                "נכון!"
              ) : (
                <>
                  לא נכון<br />
                  <span style={{ color: "#27ae60", fontWeight: "bold" }}>
                    התשובה הנכונה: {currentQuestion.options[currentQuestion.answer]}
                  </span>
                </>
              )}
            </div>
            <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
              {currentQuestionIndex < questions.length - 1 && (
                <span className="questionsModalNextText">
                  עובר לשאלה הבאה...
                </span>
              )}
              {currentQuestionIndex === questions.length - 1 && (
                <button
                  className="questionsModalContinueBtn"
                  onClick={() => {
                    setUserAnswers(prevAnswers => {
                      const updatedAnswers = [...prevAnswers];
                      updatedAnswers[currentQuestionIndex] = selectedOptionIndex;
                      return updatedAnswers;
                    });
                    setQuizFinished(true);
                    markQuizAnswered();
                  }}
                >
                  סיים מבחן
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default QuestionsModal;
